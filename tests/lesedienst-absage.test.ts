// Was geschieht, wenn der Lesedienst absagt. Issues #310 und #318.
//
// Bis zum 2026-09-24 hing die Absage des Anbieters unveraendert an unserem
// Satz, und der Vermieter las "API error occurred: Status 401. Body:
// {"detail":"Invalid API Key"}". Und bei 429 wartete die Wiederholung einen
// geratenen Abstand, auch wenn der Anbieter sagte, wie lange.
//
// Geprueft wird ohne Netz: `wartezeit` und `lesefehlerMeldung` sind rein, und
// die Frist beim Lesen (ADR 0298) laeuft gegen ein nachgebautes `fetch`.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hoechstensFuer, istNetzabbruch, istZeitueberschreitung, LAENGSTE_WARTEZEIT_MS, LESEN_HOECHSTENS_MS,
  MESSDIENST_HOECHSTENS_MS, mitEigenerUhr, modellaufruf, retryAfterMs, wartezeit, Zeitueberschreitung, type Aufruf,
} from '@/lib/server/modell';
import { lesefehlerAbsage, lesefehlerKennung, lesefehlerMeldung, mitAusfallvermerk } from '@/lib/server/belege';
import { warAusfall } from '@/lib/beleg/lesezustand';

/** Eine Absage in der Form, die das SDK wirft: Zustand und Antwortkoepfe. */
function absage(statusCode: number, koepfe: Record<string, string> = {}) {
  return { statusCode, headers: new Headers(koepfe) };
}

describe('Die Wiederholung beim Lesedienst', () => {
  it('wiederholt einen abgelehnten Schluessel nicht', () => {
    expect(wartezeit(absage(401), 0)).toBeNull();
  });

  it('wartet ohne Retry-After wie bisher 2, 4 und 8 Sekunden', () => {
    expect(wartezeit(absage(429), 0)).toBe(2000);
    expect(wartezeit(absage(503), 1)).toBe(4000);
    expect(wartezeit(absage(500), 2)).toBe(8000);
  });

  it('gibt nach dem vierten Versuch auf', () => {
    expect(wartezeit(absage(429), 3)).toBeNull();
  });

  it('wartet so lange, wie der Anbieter im Retry-After sagt', () => {
    expect(wartezeit(absage(429, { 'retry-after': '20' }), 0)).toBe(20_000);
  });

  it('wartet nicht, wenn der Anbieter laenger verlangt, als eine Anfrage warten soll', () => {
    const sekunden = String(LAENGSTE_WARTEZEIT_MS / 1000 + 1);
    expect(wartezeit(absage(429, { 'retry-after': sekunden }), 0)).toBeNull();
  });

  // Issue #658, B1: im Lauf vom 2026-10-04 scheiterte das erste Lesen nach
  // 1,7 s mit "Unable to make request: TypeError: fetch failed", ein Versuch.
  // Nachgebaut in der Form, die das SDK wirft: ConnectionError, darunter der
  // TypeError von undici, darunter der Code. Wiederholt wird nur, was vor dem
  // Beginn einer Antwort abbrach (Durchsicht vom 2026-10-05).
  const sdk = (name: string, code?: string) => Object.assign(
    new Error(name === 'ConnectionError' ? 'Unable to make request: TypeError: fetch failed' : 'Unexpected HTTP client error: TypeError: fetch failed'),
    { name, cause: Object.assign(new TypeError('fetch failed'), code ? { cause: { code } } : {}) },
  );

  it('wiederholt einen Abbruch vor der Antwort wie ein 5xx', () => {
    for (const code of [
      'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT',
      'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_SOCKET', undefined,
    ]) {
      expect(istNetzabbruch(sdk('ConnectionError', code))).toBe(true);
    }
    const abbruch = sdk('ConnectionError');
    expect([0, 1, 2, 3].map((i) => wartezeit(abbruch, i))).toEqual([2000, 4000, 8000, null]);
    // Der nackte Fehler von undici, ohne SDK darum.
    expect(istNetzabbruch(new TypeError('fetch failed'))).toBe(true);
    expect(istNetzabbruch(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }))).toBe(true);
  });

  it('wiederholt nicht, was nach Beginn der Antwort abbrach oder kein Netzfehler ist', () => {
    // Der Anbieter hat die Anfrage schon, vielleicht schon gelesen und berechnet.
    for (const code of ['UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'UND_ERR_REQ_CONTENT_LENGTH_MISMATCH']) {
      expect(istNetzabbruch(sdk('ConnectionError', code))).toBe(false);
      expect(wartezeit(sdk('ConnectionError', code), 0)).toBeNull();
    }
    // UnexpectedClientError ohne Netzcode, auch mit "fetch failed" im Text.
    expect(istNetzabbruch(sdk('UnexpectedClientError'))).toBe(false);
    expect(istNetzabbruch(Object.assign(new Error('Unexpected HTTP client error: TypeError: fetch failed'), { name: 'UnexpectedClientError' }))).toBe(false);
    // Was unsere Seite abbricht, und was einen Zustand hat.
    expect(wartezeit(Object.assign(new Error('Request timed out'), { name: 'RequestTimeoutError' }), 0)).toBeNull();
    expect(wartezeit(Object.assign(new Error('Request aborted by client'), { name: 'RequestAbortedError' }), 0)).toBeNull();
    expect(wartezeit(Object.assign(new Error('API error occurred: fetch failed'), { name: 'SDKError', statusCode: 401 }), 0)).toBeNull();
    expect(wartezeit(new Error('JSON parse: fetch failed in body'), 0)).toBeNull();
    expect(wartezeit(Object.assign(new Error('Response validation failed'), { name: 'ResponseValidationError' }), 0)).toBeNull();
    expect(istNetzabbruch('fetch failed')).toBe(false);
  });

  it('liest Retry-After als Sekunden oder als Datum', () => {
    const jetzt = Date.parse('2026-09-24T10:00:00Z');
    expect(retryAfterMs('5', jetzt)).toBe(5000);
    expect(retryAfterMs('Thu, 24 Sep 2026 10:00:12 GMT', jetzt)).toBe(12_000);
    expect(retryAfterMs('Thu, 24 Sep 2026 09:59:00 GMT', jetzt)).toBe(0);
    expect(retryAfterMs('bald', jetzt)).toBeNull();
    expect(retryAfterMs(null, jetzt)).toBeNull();
  });
});

describe('Der Satz an den Vermieter, wenn nicht gelesen werden konnte', () => {
  it.each([0, 413, 500, 503])('nennt bei %i keine Schnittstelle und keinen Anbieter', (zustand) => {
    const satz = lesefehlerMeldung(zustand);
    expect(satz).toBe('Das Dokument ließ sich gerade nicht lesen.');
    expect(satz).not.toMatch(/API|Status|Body|Key|Mistral|\{|Bitte/);
  });

  /* Ein Ausfall des Lesedienstes ist ein eigener Zustand (ADR 0420, Issue
     #1321), mit Lasses Satz vom 2026-10-22. Bis zum 2026-10-26 sagte 401 wie
     jeder Fehler „Das Dokument ließ sich gerade nicht lesen.“, und 402 ging
     in vier Versuche. */
  it.each([401, 402, 403])('sagt bei %i, dass das System nicht erreichbar ist, ohne Anbieter und Grund', (zustand) => {
    expect(lesefehlerKennung(zustand)).toBe('lesedienst_ausgefallen');
    const satz = lesefehlerMeldung(zustand);
    expect(satz).toBe('Das System ist gerade nicht erreichbar. Versuchen Sie es später erneut oder kontaktieren Sie uns.');
    expect(satz).not.toMatch(/API|Status|Body|Key|Mistral|Limit|Credit|\{|Bitte/);
  });

  it('haelt einen Ausfall am Fehler der Lesung fest, und nur ihn', () => {
    expect(warAusfall(mitAusfallvermerk('API error occurred: Status 402. Customer monthly spending limit reached', 402))).toBe(true);
    expect(warAusfall(mitAusfallvermerk('MISTRAL_API_KEY ist nicht gesetzt.', 0))).toBe(true);
    expect(warAusfall(mitAusfallvermerk('Nachbau: 503', 503))).toBe(false);
    expect(warAusfall(mitAusfallvermerk('Request timed out', 0))).toBe(false);
    expect(lesefehlerMeldung(0, false, false, true)).toBe(lesefehlerMeldung(402));
  });

  it('sagt bei 429, dass der Lesedienst nichts annimmt, und an der Zeitgrenze, dass es zu lange dauerte', () => {
    expect(lesefehlerKennung(429)).toBe('lesedienst_ueberlastet');
    expect(lesefehlerMeldung(429)).toBe('Der Lesedienst nimmt gerade keine weiteren Dokumente an.');
    expect(lesefehlerKennung(0, true)).toBe('lesen_zu_lange');
    expect(lesefehlerKennung(429, true)).toBe('lesen_zu_lange');
    expect(lesefehlerMeldung(0, true)).toBe('Das Dokument ließ sich nicht lesen. Das Lesen hat zu lange gedauert.');
  });

  it('geht mit Kennung und als voruebergehend hinaus (ADR 0334, #983)', () => {
    expect(lesefehlerAbsage('b-1', 0, true)).toEqual({
      ok: false, code: 'nicht_lesbar', beleg_id: 'b-1', kennung: 'lesen_zu_lange', werte: {},
      meldung: 'Das Dokument ließ sich nicht lesen. Das Lesen hat zu lange gedauert.', voruebergehend: true,
    });
  });
});

// ADR 0361, Punkt 3 (vorher ADR 0298). Ohne Netz: das nachgebaute `fetch`
// antwortet nie, und die eigene Uhr bricht ab. Bis zum 2026-10-14 hielt die
// Frist allein `AbortSignal.timeout` im SDK; am 2026-10-12 griff sie im
// Hintergrund nicht (Issue #1035, B10-A).
describe('Die Frist beim Lesen', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  /** Ein `fetch`, das erst antwortet, wenn sein Signal abbricht. */
  function nieAntworten() {
    const anfragen: AbortSignal[] = [];
    vi.stubGlobal('fetch', (eingabe: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal ?? (eingabe instanceof Request ? eingabe.signal : undefined);
      if (signal) anfragen.push(signal);
      return new Promise((_, nein) => {
        signal?.addEventListener('abort', () => nein(signal.reason));
      });
    });
    return anfragen;
  }

  it('gilt je Fragebogen: 240 Sekunden fuer die Messdienstabrechnung, sonst 120', () => {
    expect(LESEN_HOECHSTENS_MS).toBe(120_000);
    expect(MESSDIENST_HOECHSTENS_MS).toBe(240_000);
    expect(hoechstensFuer('messdienstabrechnung')).toBe(240_000);
    expect(['einordnung', 'rechnung', 'mietvertrag', 'eigene_abrechnung'].map(hoechstensFuer))
      .toEqual([120_000, 120_000, 120_000, 120_000]);
  });

  it.each([
    ['einordnung', LESEN_HOECHSTENS_MS],
    ['messdienstabrechnung', MESSDIENST_HOECHSTENS_MS],
  ] as const)('bricht %s nach seiner Frist selbst ab, wiederholt nicht und meldet die Zeit', async (fragebogen, frist) => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const anfragen = nieAntworten();
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    let grund = '';
    let zeit = false;
    const aufrufe: Aufruf[] = [];
    const laeuft = modellaufruf((g, _z, z) => { grund = g; zeit = z; }, (a) => aufrufe.push(a))(
      new Uint8Array([1, 2, 3]), 'image/png', fragebogen,
    );

    await vi.advanceTimersByTimeAsync(frist - 1);
    expect(aufrufe).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(await laeuft).toBeNull();

    expect(anfragen).toHaveLength(1);
    expect(anfragen[0].aborted).toBe(true);
    // Das SDK setzt keine eigene Frist mehr, wenn es ein Signal bekommt.
    expect(timeout).not.toHaveBeenCalled();
    expect(aufrufe.map((a) => a.versuche)).toEqual([1]);
    expect(grund).toMatch(/timed out/i);
    expect(zeit).toBe(true);
  });
});

describe('Die eigene Uhr', () => {
  afterEach(() => vi.useRealTimers());

  it('gibt die Antwort zurueck, wenn sie vor der Frist kommt, und raeumt den Zeitgeber weg', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    expect(await mitEigenerUhr(1000, async () => 'gelesen')).toBe('gelesen');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('bricht nach der Frist ab, auch wenn der Aufruf das Signal nicht beachtet', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let signal: AbortSignal | null = null;
    const laeuft = mitEigenerUhr(1000, (s) => { signal = s; return new Promise<string>(() => {}); });
    const ergebnis = laeuft.catch((f: unknown) => f);
    await vi.advanceTimersByTimeAsync(1000);
    const fehler = await ergebnis;
    expect(fehler).toBeInstanceOf(Zeitueberschreitung);
    expect(istZeitueberschreitung(fehler)).toBe(true);
    expect(istNetzabbruch(fehler)).toBe(false);
    expect(wartezeit(fehler, 0)).toBeNull();
    expect(signal!.aborted).toBe(true);
  });

  it('erkennt auch die Zeitueberschreitung des SDK', () => {
    expect(istZeitueberschreitung({ name: 'RequestTimeoutError' })).toBe(true);
    expect(istZeitueberschreitung({ name: 'ConnectionError' })).toBe(false);
  });
});

// Issue #923. Durch das echte SDK: ein Abbruch "other side closed", wie er im
// Lauf vom 2026-10-08 dreimal kam, wird im selben Aufruf wiederholt. Die
// zweite Antwort ist eine Absage, damit kein Lesen nachgebaut werden muss;
// es zaehlt, dass es einen zweiten Versuch gab.
describe('Ein Abbruch durch die Gegenseite', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('wird im selben Aufruf noch einmal versucht', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    let anfragen = 0;
    vi.stubGlobal('fetch', async () => {
      anfragen += 1;
      if (anfragen === 1) {
        throw Object.assign(new TypeError('fetch failed'), {
          cause: Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' }),
        });
      }
      return new Response(JSON.stringify({ message: 'Unauthorized' }), {
        status: 401, headers: { 'content-type': 'application/json' },
      });
    });

    const aufrufe: Aufruf[] = [];
    const laeuft = modellaufruf(() => {}, (a) => aufrufe.push(a))(new Uint8Array([1, 2, 3]), 'image/png', 'einordnung');
    await vi.runAllTimersAsync();
    expect(await laeuft).toBeNull();
    expect(anfragen).toBe(2);
    expect(aufrufe.map((a) => a.versuche)).toEqual([2]);
  });
});

// ADR 0395, Issue #1175 Punkt 3: gelesen wird hoechstens, was die Anzeige
// zeichnet. Ohne Netz: das nachgebaute `fetch` schlaegt an, wenn es doch
// gerufen wird. Das PDF ist von Hand gebaut, mit richtiger Querverweistabelle,
// damit PDFium es ohne Reparatur oeffnet.
describe('Die Seitengrenze beim Lesen', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  /** Ein leeres PDF mit so vielen Seiten. */
  function pdfMitSeiten(anzahl: number): Uint8Array {
    const objekte = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Count ${anzahl} /Kids [${Array.from({ length: anzahl }, (_, i) => `${i + 3} 0 R`).join(' ')}] >>`,
      ...Array.from({ length: anzahl }, () => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>'),
    ];
    let text = '%PDF-1.7\n';
    const stellen: number[] = [];
    objekte.forEach((o, i) => { stellen.push(text.length); text += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = text.length;
    text += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n`
      + stellen.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')
      + `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new TextEncoder().encode(text);
  }

  it('zaehlt die Seiten so, wie die Anzeige sie zeichnet', async () => {
    const { seitenzahl, HOECHSTENS_SEITEN } = await import('@/lib/server/anzeige');
    expect(HOECHSTENS_SEITEN).toBe(50);
    expect(await seitenzahl(pdfMitSeiten(3))).toBe(3);
    expect(await seitenzahl(new TextEncoder().encode('%PDF-1.7\nkaputt'))).toBeNull();
  });

  it('schickt ein PDF mit mehr als fuenfzig Seiten nicht hinaus und nennt die Grenze', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    const fetch = vi.fn(() => Promise.reject(new Error('darf nicht gerufen werden')));
    vi.stubGlobal('fetch', fetch);
    let grund = '';
    const aufrufe: Aufruf[] = [];
    const antwort = await modellaufruf((g) => { grund = g; }, (a) => aufrufe.push(a))(
      pdfMitSeiten(51), 'application/pdf', 'rechnung',
    );
    expect(antwort).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    // Kein Aufruf, also auch keiner im Protokoll der Aufrufe.
    expect(aufrufe).toEqual([]);
    const { istSeitengrenze } = await import('@/lib/server/anzeige');
    expect(istSeitengrenze(grund)).toBe(true);
    expect(grund).toContain('51 Seiten');
  });

  it('laesst fuenfzig Seiten durch', async () => {
    vi.stubEnv('MISTRAL_API_KEY', 'nur-im-test');
    const fetch = vi.fn(() => Promise.reject(Object.assign(new Error('abgewiesen'), { statusCode: 401 })));
    vi.stubGlobal('fetch', fetch);
    let grund = '';
    await modellaufruf((g) => { grund = g; })(pdfMitSeiten(50), 'application/pdf', 'rechnung');
    expect(fetch).toHaveBeenCalled();
    const { istSeitengrenze } = await import('@/lib/server/anzeige');
    expect(istSeitengrenze(grund)).toBe(false);
  });

  it('sagt es mit eigener Kennung und nicht als voruebergehend', () => {
    expect(lesefehlerKennung(0, false, true)).toBe('zu_viele_seiten');
    expect(lesefehlerMeldung(0, false, true)).toBe('Das Dokument hat mehr als 50 Seiten und wird deshalb nicht gelesen. Enthält die Datei mehrere Dokumente, laden Sie diese einzeln hoch.');
    expect(lesefehlerAbsage('b-1', 0, false, true)).toEqual({
      ok: false, code: 'nicht_lesbar', beleg_id: 'b-1', kennung: 'zu_viele_seiten', werte: { hoechstens: 50 },
      meldung: 'Das Dokument hat mehr als 50 Seiten und wird deshalb nicht gelesen. Enthält die Datei mehrere Dokumente, laden Sie diese einzeln hoch.', voruebergehend: false,
    });
  });
});
