// Das Lesen auf dem Server: Versuche, das Blatt nehmen, die Arbeit je Station.
// ADR 0311, ADR 0310; Issue #311, Issue #686.
//
// Ohne Datenbank und ohne Modell, wie lib/server/__tests__/zusammenfuegen.test.ts:
// die Datenbank ist der Nachbau aus `nachbau-datenbank.ts`, die Texterkennung
// antwortet je Blatt, was der Fall vorgibt, und die Uhr wartet nicht wirklich.
// Gerufen wird der echte Weg bis zum Zusammenfuegen. Die Uebernahme danach
// (`nachDemLesenVermerkt`) ist ersetzt und zaehlt nur, wann sie gerufen wird.

import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const modell = vi.hoisted(() => ({
  /** Blaetter, deren Lesen scheitert, und wie oft noch; Infinity: immer. */
  kaputt: new Map<string, number>(),
  /** Wie oft ein Blatt noch an der Zeitgrenze scheitert (ADR 0361). */
  zuLange: new Map<string, number>(),
  /** Blaetter mit mehr Seiten, als gelesen werden (ADR 0395). */
  zuVieleSeiten: new Set<string>(),
  /** Abgelehnte Blaetter: die Einordnung sagt, es kommt nicht in Frage. */
  abgelehnt: new Set<string>(),
  /** Blaetter, an denen der Lesedienst ausgefallen ist: 402 wie am 2026-10-22 (ADR 0420). */
  ausgefallen: new Set<string>(),
  /** Je Aufruf: Fragebogen und Blatt. */
  gefragt: [] as string[],
  /** Wie viele Aufrufe gerade zugleich laufen, und hoechstens liefen. */
  zugleich: 0,
  hoechstens: 0,
  zusammen: null as string | null,
}));

const uebernahme = vi.hoisted(() => ({ gerufen: [] as string[], rechnungen: [] as string[] }));

const blattAus = (daten: Uint8Array) => {
  const text = new TextDecoder().decode(daten);
  return /eingang\/([^.]+)\./.exec(text)?.[1] ?? '?';
};

vi.mock('@/lib/server/modell', () => ({
  MODELL: 'nachbau',
  // Das Textmodell fuer die Art (ADR 0321) faellt im Nachbau aus: es gilt die
  // Einordnung, wie vor ADR 0321. Seine Wirkung pruefen lib/beleg/__tests__/art.test.ts
  // und verarbeitung.test.ts.
  artaufruf: () => async () => null,
  fassung: () => ({ modell: 'nachbau', server: 'eu', koernung: 'word', fragebogen: {}, code: null }),
  modellaufruf: (beiFehler?: (grund: string, zustand: number, zeit: boolean) => void) =>
    async (daten: Uint8Array, _medientyp: string, fragebogen: string) => {
      const blatt = blattAus(daten);
      modell.gefragt.push(`${fragebogen}:${blatt}`);
      modell.zugleich += 1;
      modell.hoechstens = Math.max(modell.hoechstens, modell.zugleich);
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      modell.zugleich -= 1;
      if (modell.zuVieleSeiten.has(blatt)) {
        // Der Satz, den der echte Aufruf vor dem Lesedienst gibt.
        beiFehler?.('Seitengrenze: 51 Seiten, gelesen werden höchstens 50.', 0, false);
        return null;
      }
      if (modell.ausgefallen.has(blatt)) {
        beiFehler?.('API error occurred: Status 402. Customer monthly spending limit reached', 402, false);
        return null;
      }
      // Gezaehlt an der Einordnung, wie bis zum vorgezogenen Fragebogen
      // (ADR 0444): ein gescheiterter Versuch ist einer, dessen Einordnung
      // scheitert, und der vorgezogene Aufruf verbraucht keinen.
      const rest = modell.kaputt.get(blatt) ?? 0;
      if (rest > 0 && fragebogen === 'einordnung') {
        modell.kaputt.set(blatt, rest - 1);
        beiFehler?.('Nachbau: 503', 503, false);
        return null;
      }
      const zuLange = modell.zuLange.get(blatt) ?? 0;
      if (zuLange > 0 && fragebogen !== 'einordnung') {
        modell.zuLange.set(blatt, zuLange - 1);
        beiFehler?.('Request timed out: Nachbau', 0, true);
        return null;
      }
      const text = `# Mietvertrag ${blatt}\n\nDie Miete beträgt 600 Euro.`;
      const gelesen = fragebogen === 'einordnung'
        ? { dokumentart: modell.abgelehnt.has(blatt) ? 'kein_dokument' : 'mietvertrag' }
        : { dokumentart: 'mietvertrag', [`feld_${blatt}`]: blatt };
      return { rohantwort: { pages: [{ index: 0, markdown: text }], documentAnnotation: gelesen }, gelesen };
    },
  frageTextmodell: async () => {
    const fassung = { modell: 'nachbau-text', server: 'eu', anweisung: 'x', antwortform: 'y', code: null };
    const aufruf = {
      fragebogen: 'zusammenfuegen', am: '2026-10-06T10:00:00Z', dauer_ms: 1, versuche: 1, zustand: 0,
      fehler: null, seiten: null, bytes: null, modell_geantwortet: 'nachbau-text', tokens_ein: 1, tokens_aus: 1,
    };
    return modell.zusammen === null
      ? { ok: false, grund: 'Nachbau: ausgefallen', aufruf: null, fassung }
      : { ok: true, inhalt: modell.zusammen, aufruf, fassung };
  },
}));

vi.mock('@/lib/server/eigene-abrechnung', () => ({
  nachDemLesenVermerkt: async (_angemeldet: unknown, belegId: string) => {
    uebernahme.gerufen.push(belegId);
    return { stand: null, alle: [] };
  },
}));

// Die Rechnung ohne Karte nach dem Lesen (ADR 0315, Folgen vom 2026-10-07):
// ersetzt wie die eigene Abrechnung, gezaehlt wird, wann sie gerufen wird.
// Ihre Pruefung steht in tests/rechnung-ohne-karte.test.ts.
vi.mock('@/lib/server/rechnung-ohne-karte', () => ({
  rechnungenNachDemLesen: async (_angemeldet: unknown, belegId: string, nur: readonly string[] | null = null) => {
    // Ohne Station nennt der Schluss die Koepfe, die er bewerten laesst.
    const welche = nur ?? [belegId];
    uebernahme.rechnungen.push(...welche);
    return [...welche];
  },
}));
// Das Anwenden klar gelesener Schreiben (ADR 0407) hat seine Pruefung in
// lib/server/__tests__/schreiben-selbst-anwenden.test.ts; hier tut es nichts.
vi.mock('@/lib/server/schreiben-selbst-anwenden', () => ({
  wendeSchreibenSelbstAn: async () => [],
}));

import { Nachbau, NUTZER, PDF, type Zeile } from './nachbau-datenbank';
import {
  gibBlattFrei, liesAufAnstoss, liesReihe, nimmBlatt, nimmLesenWiederAuf, stelleUhr, stoesseStationAn,
  type Nacharbeit,
} from '@/lib/server/lesen';
import { ladeLesestand } from '@/lib/server/upload';
import { stelleLesetakt } from '@/lib/server/lesetakt';
import type { Angemeldet } from '@/lib/server/supabase';

let db: Nachbau;
let geschlafen: number[];
let zeit: number;
/** Nimmt die Arbeit an und fuehrt sie gleich aus; der Aufruf kehrt erst danach zurueck. */
const SOFORT: Nacharbeit = async (aufgabe) => { await aufgabe(); return true; };

beforeEach(() => {
  db = new Nachbau();
  db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
  modell.kaputt.clear();
  modell.zuLange.clear();
  modell.zuVieleSeiten.clear();
  modell.abgelehnt.clear();
  modell.ausgefallen.clear();
  modell.gefragt.length = 0;
  modell.zugleich = 0;
  modell.hoechstens = 0;
  modell.zusammen = null;
  uebernahme.gerufen.length = 0;
  uebernahme.rechnungen.length = 0;
  geschlafen = [];
  zeit = Date.now();
  stelleUhr({ jetzt: () => zeit, schlafe: async (ms) => { geschlafen.push(ms); zeit += ms; } });
});

afterEach(() => {
  stelleUhr();
});

/** Der Nachbau, dessen Ablage je Blatt eine eigene Datei liefert: das Modell erkennt daran, welches es liest. */
function als(): Angemeldet {
  const angemeldet = db.als();
  const client = angemeldet.client as unknown as { storage: { from: () => Record<string, unknown> } };
  const ablage = client.storage.from();
  client.storage.from = () => ({
    ...ablage,
    download: async (pfad: string) => ({
      data: new Blob([PDF, new TextEncoder().encode(` ${pfad}`)]), error: null,
    }),
  });
  return angemeldet;
}

function lege(id: string, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, objekt_id: null, erklaerte_art: 'mietvertrag',
    datei_pfad: `${NUTZER}/eingang/${id}.pdf`, original_dateiname: `${id}.pdf`,
    dokumentart: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
    bruttobetrag_cent: null, nettobetrag_cent: null, erfassungsquelle: 'ocr', ocr_konfidenz: null,
    vom_nutzer_geprueft: false, teil_von: null, seite: null, seitenzahl: null,
    seiten_erwartet: null, anschluss_grund: null, aufgenommen_am: null, erstellt_am: db.jetzt(),
    lesen_seit: null, ...teil,
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id);
const versucheAn = (id: string) => modell.gefragt.filter((f) => f === `einordnung:${id}`).length;
const antwortDesModells = (...dokumente: string[][]) =>
  JSON.stringify({ dokumente: dokumente.map((blaetter) => ({ blaetter, grund: 'Nachbau' })) });

// --- Das Blatt nehmen ----------------------------------------------------------------

describe('Das Blatt nehmen (Migration 0098)', () => {
  it('gibt es nur einem, bis es frei oder der Vermerk verwaist ist', async () => {
    lege('a', { lesen_aufgegeben_am: '2026-10-06T08:00:00Z' });
    const client = als().client;
    const erstes = await nimmBlatt(client, 'a');
    expect(erstes).toEqual(expect.any(String));
    // Ein neues Nehmen beginnt eine neue Reihe.
    expect(zeile('a')?.lesen_aufgegeben_am).toBeNull();
    expect(await nimmBlatt(client, 'a')).toBe(false);
    await gibBlattFrei(client, 'a', erstes as string);
    expect(zeile('a')?.lesen_seit).toBeNull();
    const zweites = await nimmBlatt(client, 'a');
    expect(zweites).toEqual(expect.any(String));
    zeit += 31 * 60_000;
    const drittes = await nimmBlatt(client, 'a');
    expect(drittes).toEqual(expect.any(String));
    // Wer verwaist war, gibt das fremde Nehmen nicht frei.
    await gibBlattFrei(client, 'a', zweites as string);
    expect(zeile('a')?.lesen_seit).toBe(drittes);
  });
});

// --- Die Versuche --------------------------------------------------------------------

describe('Eine Reihe von Versuchen (ADR 0311, Punkt 3)', () => {
  it('wiederholt nach 30, 60 und 120 Sekunden und gibt danach auf', async () => {
    lege('k');
    modell.kaputt.set('k', Infinity);

    const antwort = await liesReihe(als(), 'k');

    expect(antwort).toMatchObject({ ok: false, code: 'nicht_lesbar' });
    expect(versucheAn('k')).toBe(4);
    expect(geschlafen).toEqual([30_000, 60_000, 120_000]);
    expect(zeile('k')?.lesen_seit).toBeNull();
    expect(zeile('k')?.lesen_aufgegeben_am).toEqual(expect.any(String));
    const stand = await ladeLesestand(als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ nicht_lesbar: ['k'], gescheitert: 0 });
  });

  it('versucht es an der Seitengrenze kein zweites Mal und sagt nicht "Wiederholen" (ADR 0395)', async () => {
    lege('k');
    modell.zuVieleSeiten.add('k');

    const antwort = await liesReihe(als(), 'k');

    expect(antwort).toMatchObject({ ok: false, code: 'nicht_lesbar', kennung: 'zu_viele_seiten', voruebergehend: false });
    expect(versucheAn('k')).toBe(1);
    expect(geschlafen).toEqual([]);
    expect(zeile('k')?.lesen_aufgegeben_am).toEqual(expect.any(String));
  });

  it('versucht nach einer Zeitueberschreitung nur noch einmal (ADR 0361)', async () => {
    lege('k');
    modell.zuLange.set('k', Infinity);

    const antwort = await liesReihe(als(), 'k');

    expect(antwort).toMatchObject({ ok: false, code: 'nicht_lesbar', kennung: 'lesen_zu_lange', voruebergehend: true });
    expect(antwort).toMatchObject({ meldung: 'Das Dokument ließ sich nicht lesen. Das Lesen hat zu lange gedauert.' });
    expect(versucheAn('k')).toBe(2);
    expect(geschlafen).toEqual([30_000]);
    expect(zeile('k')?.lesen_aufgegeben_am).toEqual(expect.any(String));
  });

  it('liest im zweiten Versuch nach einer Zeitueberschreitung', async () => {
    lege('k');
    modell.zuLange.set('k', 1);

    expect(await liesReihe(als(), 'k')).toMatchObject({ ok: true });
    expect(versucheAn('k')).toBe(2);
    expect(zeile('k')?.lesen_aufgegeben_am).toBeNull();
  });

  it('zaehlt eine Zeitueberschreitung nach anderen Fehlern als eine', async () => {
    lege('k');
    modell.kaputt.set('k', 1);
    modell.zuLange.set('k', Infinity);

    await liesReihe(als(), 'k');
    // 503, dann zu lange, dann noch einmal zu lange: Schluss.
    expect(versucheAn('k')).toBe(3);
    expect(geschlafen).toEqual([30_000, 60_000]);
  });

  it('hoert auf, sobald ein Versuch gelingt', async () => {
    lege('k');
    modell.kaputt.set('k', 2);

    expect(await liesReihe(als(), 'k')).toMatchObject({ ok: true });
    expect(versucheAn('k')).toBe(3);
    expect(geschlafen).toEqual([30_000, 60_000]);
    expect(zeile('k')?.lesen_aufgegeben_am).toBeNull();
  });

  // Durchsicht vom 2026-10-06, Befund 1: ein Fehlschlag, der keine Lesung
  // ablegt (hier die Ablage), wird genauso aufgegeben.
  it('gibt auch auf, wenn schon die Datei nicht zu holen ist, und haelt die Station dann nicht an', async () => {
    lege('weg');
    lege('m1');
    modell.zusammen = antwortDesModells(['B01']);
    const angemeldet = als();
    const client = angemeldet.client as unknown as { storage: { from: () => Record<string, unknown> } };
    const ablage = client.storage.from();
    client.storage.from = () => ({
      ...ablage,
      download: async (pfad: string) => (pfad.includes('/weg.')
        ? { data: null, error: { message: 'nicht erreichbar' } }
        : (ablage.download as (p: string) => Promise<unknown>)(pfad)),
    });

    await stoesseStationAn(angemeldet, 'mietvertrag', SOFORT);

    expect(geschlafen).toEqual([30_000, 60_000, 120_000]);
    expect(zeile('weg')).toMatchObject({ lesen_seit: null, lesen_aufgegeben_am: expect.any(String) });
    const stand = await ladeLesestand(angemeldet);
    expect(stand.ok && stand.stationen[0]).toMatchObject({ fertig: true, nicht_lesbar: ['weg'] });
    // Die naechste Wiederaufnahme liest es nicht noch einmal.
    zeit += 60_000;
    await nimmLesenWiederAuf(angemeldet, SOFORT);
    expect(geschlafen).toHaveLength(3);
  });

  // Befund 2: "Noch einmal lesen" beginnt eine ganze neue Reihe.
  it('beginnt nach dem Aufgeben auf einen neuen Anstoss eine ganze Reihe', async () => {
    lege('k', { erklaerte_art: null, lesen_aufgegeben_am: '2026-10-06T08:00:00Z' });
    for (let i = 0; i < 4; i += 1) {
      db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'k', herkunft: 'modellfehler', fehler: 'x', erstellt_am: db.jetzt() });
    }
    modell.kaputt.set('k', 3);

    const { ergebnis } = await liesAufAnstoss(als(), 'k', SOFORT);

    expect(ergebnis).toMatchObject({ ok: false, naechster_versuch: expect.any(String) });
    expect(versucheAn('k')).toBe(4);
    expect(zeile('k')).toMatchObject({ dokumentart: 'mietvertrag', lesen_seit: null, lesen_aufgegeben_am: null });
    // Ohne Station stoesst die Reihe an ihrem Ende den Stapel an (Befund 4,
    // seit ADR 0362): zusammengefuegt und uebernommen wird dort.
    expect(zeile('k')?.anschluss_grund).toBe('zusammengefuegt');
    expect(uebernahme.rechnungen).toContain('k');
  });

  it('wiederholt kein abgelehntes Blatt', async () => {
    lege('weg');
    modell.abgelehnt.add('weg');

    await liesReihe(als(), 'weg');
    expect(versucheAn('weg')).toBe(1);
    expect(geschlafen).toEqual([]);
  });

  it('liest kein Blatt, das schon jemand liest', async () => {
    lege('a', { lesen_seit: new Date(zeit).toISOString() });
    expect(await liesReihe(als(), 'a')).toBeNull();
    expect(modell.gefragt).toEqual([]);
  });
});

// --- Der Anstoss eines einzelnen Blattes ------------------------------------------------

/* **TF3 aus dem Testlauf vom 2026-10-22, Issue #1321.** Der Lesedienst lehnt
   jeden Aufruf ab (402, Ausgabegrenze). Bis zum 2026-10-26: vier Versuche je
   Blatt, 3,5 Minuten Pause, 36 Absagen an drei Dokumenten, und „Wiederholen“
   hing bis zu vier Minuten. Jetzt ein eigener Zustand, keine Wiederholung,
   und ein neuer Anstoss antwortet sofort (ADR 0420). */
describe('Ein Ausfall des Lesedienstes (ADR 0420)', () => {
  it('versucht es kein zweites Mal, gibt das Blatt auf und nennt den Ausfall', async () => {
    lege('k');
    modell.ausgefallen.add('k');

    const antwort = await liesReihe(als(), 'k');

    expect(antwort).toMatchObject({ ok: false, code: 'nicht_lesbar', kennung: 'lesedienst_ausgefallen', voruebergehend: true });
    expect(antwort && !antwort.ok && antwort.meldung)
      .toBe('Das System ist gerade nicht erreichbar. Versuchen Sie es später erneut oder kontaktieren Sie uns.');
    expect(versucheAn('k')).toBe(1);
    expect(geschlafen).toEqual([]);
    expect(zeile('k')?.lesen_aufgegeben_am).toEqual(expect.any(String));
    const stand = await ladeLesestand(als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({
      nicht_lesbar: ['k'], ausgefallen: ['k'], gescheitert: 0,
      nicht_lesbar_dokumente: [{ beleg_id: 'k', name: 'k.pdf', ausfall: true }],
    });
  });

  it('haelt die Station nicht an: die uebrigen werden zusammengefuegt und uebernommen', async () => {
    lege('m1');
    lege('m2');
    modell.ausgefallen.add('m2');
    modell.zusammen = antwortDesModells(['m1']);

    await stoesseStationAn(als(), 'mietvertrag', SOFORT);

    expect(versucheAn('m2')).toBe(1);
    expect(geschlafen).toEqual([]);
    const stand = await ladeLesestand(als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ nicht_lesbar: ['m2'], ausgefallen: ['m2'] });
  });

  it('antwortet auf einen Anstoss gleich danach sofort, ohne den Lesedienst zu rufen, und spaeter einmal', async () => {
    // Die Uhr der Anwendung auf die des Nachbaus: an ihr stehen die Lesungen.
    zeit = Date.parse(db.jetzt());
    lege('w', { erklaerte_art: null });
    modell.ausgefallen.add('w');

    const erst = await liesAufAnstoss(als(), 'w', SOFORT);
    expect(erst.ergebnis).toMatchObject({ ok: false, kennung: 'lesedienst_ausgefallen' });
    expect(erst.ergebnis).not.toHaveProperty('naechster_versuch');
    expect(versucheAn('w')).toBe(1);

    zeit += 60_000;
    const gleich = await liesAufAnstoss(als(), 'w', SOFORT);
    expect(gleich.ergebnis).toMatchObject({ ok: false, kennung: 'lesedienst_ausgefallen' });
    expect(versucheAn('w')).toBe(1);

    // Nach der Frist ein Versuch, und ist der Dienst wieder da, ist es gelesen.
    zeit += 5 * 60_000;
    modell.ausgefallen.delete('w');
    const spaeter = await liesAufAnstoss(als(), 'w', SOFORT);
    expect(spaeter.ergebnis).toMatchObject({ ok: true });
    expect(versucheAn('w')).toBe(2);
  });

  it('antwortet sofort mit dem naechsten Versuch, wenn eine Reihe nur auf ihn wartet', async () => {
    lege('a', { lesen_seit: new Date(zeit - 5_000).toISOString() });
    db.tabellen.beleg_extraktion.push({
      id: 'l1', beleg_id: 'a', benutzer_id: NUTZER, herkunft: 'modellfehler', fehler: 'Nachbau: 503',
      erstellt_am: new Date(zeit - 4_000).toISOString(),
    });

    const { ergebnis } = await liesAufAnstoss(als(), 'a', () => false);

    expect(ergebnis).toMatchObject({ ok: false, kennung: 'lesen_naechster_versuch', naechster_versuch: expect.any(String) });
    expect(geschlafen).toEqual([]);
    expect(modell.gefragt).toEqual([]);
  });
});

describe('Der Anstoss eines Blattes', () => {
  // ADR 0315, Folgen vom 2026-10-07, seit ADR 0362: ein Blatt ohne Station
  // versucht die Rechnung ohne Karte erst, wenn sein Stapel zusammengefuegt
  // ist, im Hintergrund; die Antwort sagt es nicht mehr.
  it('versucht nach dem Lesen eines Blattes ohne Station die Rechnung ohne Karte, wenn der Stapel fertig ist', async () => {
    lege('r', { erklaerte_art: null });
    const anstoss = await liesAufAnstoss(als(), 'r', SOFORT);
    expect(anstoss.ergebnis.ok).toBe(true);
    expect(anstoss.rechnungen).toEqual([]);
    expect(zeile('r')?.anschluss_grund).toBe('zusammengefuegt');
    expect(uebernahme.rechnungen).toEqual(['r']);
  });

  it('ohne Station: haengt sich beim Lesen nicht an, und fuegt erst zusammen, wenn alles gelesen ist (ADR 0362)', async () => {
    // Eben hochgeladen: s2 wartet in der Frist darauf, dass die Oberflaeche es
    // lesen laesst, und gilt nicht als liegengeblieben.
    const eben = new Date(zeit).toISOString();
    lege('s1', { erklaerte_art: null, original_dateiname: 'IMG_1.jpg', datei_pfad: `${NUTZER}/eingang/s1.jpg`, erstellt_am: eben });
    lege('s2', { erklaerte_art: null, original_dateiname: 'IMG_2.jpg', datei_pfad: `${NUTZER}/eingang/s2.jpg`, erstellt_am: eben });
    // Das Modell legt beide in ein Dokument.
    modell.zusammen = antwortDesModells(['B01', 'B02']);

    await liesAufAnstoss(als(), 's1', SOFORT);
    // s2 ist noch ungelesen und wartet: nichts zusammengefuegt, nichts uebernommen.
    expect(zeile('s1')).toMatchObject({ teil_von: null, anschluss_grund: null });
    expect(uebernahme.rechnungen).toEqual([]);

    await liesAufAnstoss(als(), 's2', SOFORT);
    // Jetzt ist der Stapel gelesen: ein Dokument aus beiden Blaettern.
    const kopf = [zeile('s1'), zeile('s2')].find((z) => z?.teil_von === null);
    const seite = [zeile('s1'), zeile('s2')].find((z) => z?.teil_von !== null);
    expect(kopf).toMatchObject({ anschluss_grund: 'zusammengefuegt' });
    expect(seite).toMatchObject({ teil_von: kopf?.id, seite: 2 });
    expect(uebernahme.rechnungen.length).toBeGreaterThan(0);
  });

  it('ohne Station: ein endgueltig gescheitertes Blatt haelt den Stapel nicht an (Durchsicht, Befund 1)', async () => {
    const eben = new Date(zeit).toISOString();
    lege('kaputt', { erklaerte_art: null, erstellt_am: eben });
    lege('gut', { erklaerte_art: null, erstellt_am: eben });
    modell.kaputt.set('kaputt', Infinity);
    modell.zusammen = antwortDesModells(['B01']);

    await liesAufAnstoss(als(), 'kaputt', SOFORT);
    expect(zeile('kaputt')?.lesen_aufgegeben_am).toEqual(expect.any(String));
    await liesAufAnstoss(als(), 'gut', SOFORT);
    expect(zeile('gut')).toMatchObject({ teil_von: null, anschluss_grund: 'zusammengefuegt' });
    // Das gescheiterte bleibt fuer sich, ohne Vermerk.
    expect(zeile('kaputt')).toMatchObject({ teil_von: null, anschluss_grund: null });
    expect(uebernahme.rechnungen.length).toBeGreaterThan(0);
  });

  it('ohne Station: jedes zusammengefuegte Dokument wird einmal bewertet, auch ohne neues Zusammenfuegen (zweite Durchsicht, Befund 1)', async () => {
    // Zusammengefuegt, aber nie bewertet: etwa weil beim Schluss damals noch
    // ein Blatt im Stapel stand.
    lege('liegt', { erklaerte_art: null, anschluss_grund: 'zusammengefuegt', seite: 1, seitenzahl: 1, dokumentart: 'rechnung' });
    db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'liegt', herkunft: 'modell', fehler: null, erstellt_am: db.jetzt(), vorschlag: { form: 'rechnung' } });

    await stoesseStationAn(als(), null, SOFORT);
    expect(uebernahme.rechnungen).toEqual(['liegt']);
    // Ein zweiter Durchlauf bewertet es nicht noch einmal.
    await stoesseStationAn(als(), null, SOFORT);
    expect(uebernahme.rechnungen).toEqual(['liegt']);
  });

  it('ohne Station: ein schon zusammengefuegtes Dokument geht in keinen neuen Stapel ein', async () => {
    lege('alt', { erklaerte_art: null, anschluss_grund: 'zusammengefuegt', seite: 1, seitenzahl: 1, dokumentart: 'rechnung' });
    lege('neu', { erklaerte_art: null });
    modell.zusammen = antwortDesModells(['B01']);
    await liesAufAnstoss(als(), 'neu', SOFORT);
    expect(zeile('neu')).toMatchObject({ teil_von: null, anschluss_grund: 'zusammengefuegt' });
    expect(zeile('alt')).toMatchObject({ teil_von: null });
  });

  it('in einer Station nicht beim einzelnen Blatt, sondern erst, wenn sie fertig ist', async () => {
    lege('m1');
    const anstoss = await liesAufAnstoss(als(), 'm1', () => false);
    expect(anstoss.rechnungen).toEqual([]);
    expect(uebernahme.rechnungen).toEqual([]);
  });

  it('wartet auf ein Blatt, das der Server liest, und liest es nicht noch einmal', async () => {
    lege('a', { lesen_seit: new Date(zeit).toISOString() });
    const { ergebnis } = await liesAufAnstoss(als(), 'a', () => false);
    expect(modell.gefragt).toEqual([]);
    expect(ergebnis).toMatchObject({ ok: false, code: 'nicht_lesbar', beleg_id: 'a' });
  });

  // Ausserhalb einer Anfrage nimmt niemand Arbeit an: dann keine Zusage und kein liegengebliebenes Nehmen.
  it('gibt das Blatt frei und sagt keinen Versuch zu, wenn niemand die Wiederholung annimmt', async () => {
    lege('r', { erklaerte_art: null });
    modell.kaputt.set('r', 1);

    const { ergebnis } = await liesAufAnstoss(als(), 'r', () => false);

    expect(ergebnis).toMatchObject({ ok: false, code: 'nicht_lesbar' });
    expect(ergebnis).not.toHaveProperty('naechster_versuch');
    expect(versucheAn('r')).toBe(1);
    expect(geschlafen).toEqual([]);
    expect(zeile('r')?.lesen_seit).toBeNull();
  });

  it('liest beim Abschicken ausserhalb einer Anfrage nichts im Hintergrund', async () => {
    lege('m1');
    await stoesseStationAn(als(), 'mietvertrag', () => false);
    expect(modell.gefragt).toEqual([]);
    // Und haelt die Station nicht fuer laufend.
    await stoesseStationAn(als(), 'mietvertrag', SOFORT);
    expect(versucheAn('m1')).toBe(1);
  });

  it('antwortet nach einem gescheiterten ersten Versuch mit dem naechsten und wiederholt danach', async () => {
    lege('r', { erklaerte_art: null });
    modell.kaputt.set('r', 1);
    const danach: (() => Promise<void>)[] = [];

    const { ergebnis } = await liesAufAnstoss(als(), 'r', (aufgabe) => { danach.push(aufgabe); return true; });

    expect(ergebnis).toMatchObject({ ok: false, code: 'nicht_lesbar', naechster_versuch: expect.any(String) });
    expect(versucheAn('r')).toBe(1);
    // Waehrend die Wiederholung aussteht, haelt der Server das Blatt.
    expect(zeile('r')?.lesen_seit).not.toBeNull();
    for (const aufgabe of danach) await aufgabe();
    expect(versucheAn('r')).toBe(2);
    expect(zeile('r')?.lesen_seit).toBeNull();
    expect(zeile('r')?.dokumentart).toBe('mietvertrag');
  });
});

// --- Die Arbeit der Station -------------------------------------------------------------

describe('Die Arbeit einer abgeschickten Station (ADR 0311, ADR 0310)', () => {
  it('liest alles zugleich, fuegt ohne das endgueltig gescheiterte Blatt zusammen und uebernimmt danach', async () => {
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'k']) lege(id);
    modell.kaputt.set('k', Infinity);
    modell.zusammen = antwortDesModells(['B01'], ['B02'], ['B03'], ['B04'], ['B05']);

    await stoesseStationAn(als(), 'mietvertrag', SOFORT);

    // Zugleich. Seit ADR 0444 laufen je Blatt bis zu zwei Aufrufe zugleich:
    // die Einordnung und der vorgezogene Fragebogen. Wie viele Blaetter,
    // begrenzt seit ADR 0489 der Takt fuer alle Konten (Fall unten); bis
    // dahin hoechstens vier je Station.
    expect(modell.hoechstens).toBeGreaterThan(1);
    expect(modell.hoechstens).toBeLessThanOrEqual(2 * 6);
    expect(versucheAn('k')).toBe(4);
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5']) {
      expect(versucheAn(id)).toBe(1);
      expect(zeile(id)).toMatchObject({ anschluss_grund: 'zusammengefuegt', lesen_seit: null });
    }
    // Das gescheiterte Blatt bleibt fuer sich, ohne Vermerk, als offener Punkt.
    expect(zeile('k')).toMatchObject({ teil_von: null, anschluss_grund: null, lesen_seit: null });
    const stand = await ladeLesestand(als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ fertig: true, nicht_lesbar: ['k'] });
    // Uebernommen wird einmal, nach dem Zusammenfuegen; die Rechnungen der
    // Station ebenso, und erst dann (ADR 0315).
    expect(uebernahme.gerufen).toHaveLength(1);
    expect(uebernahme.rechnungen).toHaveLength(1);
    const protokoll = (db.tabellen.protokoll ?? []).map((p) => p.handlung);
    expect(protokoll).toContain('stapel.zusammengefuegt');
  });

  // ADR 0489: hoechstens so viele Blaetter zugleich, wie der Takt Plaetze
  // gibt, ueber alle Konten; ein Blatt wird erst genommen, wenn es einen hat.
  it('liest hoechstens so viele Blaetter zugleich, wie der Takt Plaetze gibt (ADR 0489)', async () => {
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']) lege(id);
    modell.zusammen = antwortDesModells(['B01'], ['B02'], ['B03'], ['B04'], ['B05'], ['B06']);
    const takt = stelleLesetakt(undefined, { blaetter_zugleich: 2, bytes_zugleich: 48 * 1024 * 1024 });

    await stoesseStationAn(als(), 'mietvertrag', SOFORT, 'abgeschickt');

    expect(modell.hoechstens).toBeGreaterThan(1);
    expect(modell.hoechstens).toBeLessThanOrEqual(2 * 2);
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']) expect(versucheAn(id)).toBe(1);
    // Jeder Platz ist zurueck.
    expect(takt.stand()).toMatchObject({ belegt: 0, wartend: 0 });
  });

  // ADR 0489, Punkt 6: je Lauf die Minuten je zehn Blaetter ins Protokoll,
  // vom Anstoss bis zum letzten fertigen Blatt, mit dem ungelesenen.
  it('vermerkt je Lauf, wie lange er je zehn Blaetter brauchte und welche nicht gelesen sind (ADR 0489)', async () => {
    for (const id of ['m1', 'm2', 'm3', 'k']) lege(id);
    modell.kaputt.set('k', Infinity);
    modell.zusammen = antwortDesModells(['B01'], ['B02'], ['B03']);

    await stoesseStationAn(als(), 'mietvertrag', SOFORT, 'abgeschickt');

    const vermerk = (db.tabellen.protokoll ?? []).find((p) => p.handlung === 'stapel.gelesen');
    expect(vermerk?.einzelheiten).toMatchObject({
      stufe: 'mietvertrag', anlass: 'abgeschickt', blaetter: 4, gelesen: 3, nicht_gelesen: ['k'],
    });
    // Die Uhr der Faelle springt nur in den Pausen vor einer Wiederholung:
    // 30 + 60 + 120 s fuer das kaputte Blatt, 3,5 Minuten fuer vier Blaetter.
    expect(vermerk?.einzelheiten).toMatchObject({ minuten: 3.5, minuten_je_10: 8.75 });
    // Einmal je Lauf, vor dem Zusammenfuegen.
    expect((db.tabellen.protokoll ?? []).filter((p) => p.handlung === 'stapel.gelesen')).toHaveLength(1);
  });

  it('liest nichts, solange die Station nicht abgeschickt ist', async () => {
    db.tabellen.upload_abschluss.length = 0;
    lege('m1');
    await stoesseStationAn(als(), 'mietvertrag', SOFORT);
    expect(modell.gefragt).toEqual([]);
    expect(uebernahme.gerufen).toEqual([]);
  });

  it('laeuft je Station nur einmal und sieht nach, was waehrenddessen dazukam', async () => {
    lege('m1');
    modell.zusammen = antwortDesModells(['B01'], ['B02']);
    const danach: (() => Promise<void>)[] = [];
    const merken: Nacharbeit = (aufgabe) => { danach.push(aufgabe); return true; };

    await stoesseStationAn(als(), 'mietvertrag', merken);
    lege('m2');
    await stoesseStationAn(als(), 'mietvertrag', merken);
    expect(danach).toHaveLength(1);
    await danach[0]();

    expect(versucheAn('m1')).toBe(1);
    expect(versucheAn('m2')).toBe(1);
    expect(uebernahme.gerufen).toHaveLength(1);
  });

  // ADR 0489, Punkt 5: die Wiederaufnahme liest keine Datei, die nach dem
  // Abschicken nachgeschickt wurde und noch keinen Versuch hatte; die liest
  // erst das naechste Abschicken (auch das von selbst).
  it('nimmt beim Abruf kein nachgeschicktes, ungelesenes Blatt auf, erst nach dem Abschicken (ADR 0489)', async () => {
    db.tabellen.upload_abschluss[0].abgeschlossen_am = '2026-09-29T08:00:00Z';
    lege('neu');
    modell.zusammen = antwortDesModells(['B01']);

    await nimmLesenWiederAuf(als(), SOFORT);
    expect(versucheAn('neu')).toBe(0);

    await stoesseStationAn(als(), 'mietvertrag', SOFORT, 'abgeschickt');
    expect(versucheAn('neu')).toBe(1);
  });

  it('nimmt beim Abruf wieder auf, was nach einem Abbruch liegengeblieben ist (Punkt 5)', async () => {
    lege('m1');
    // Ein Fehlversuch aus einer Reihe, die nie zu Ende kam.
    db.tabellen.beleg_extraktion.push({
      id: randomUUID(), beleg_id: 'm1', herkunft: 'modellfehler', fehler: 'x', erstellt_am: db.jetzt(),
    });
    modell.zusammen = antwortDesModells(['B01']);

    await nimmLesenWiederAuf(als(), SOFORT);

    expect(versucheAn('m1')).toBe(1);
    const stand = await ladeLesestand(als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ fertig: true, gelesen: 1 });
  });
});
