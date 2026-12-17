// Zwei Dokumente von Hand verbinden. ADR 0302, Issue #682.
//
// Ohne Datenbank und ohne Modell, wie lib/server/__tests__/zusammenfuegen.test.ts:
// die Datenbank ist der Nachbau aus `nachbau-datenbank.ts`, die Texterkennung
// antwortet, was der Fall vorgibt. Gerufen wird der echte Weg:
// `verbindeVonHand`, danach `leseNachDemZusammenfuegen` wie die Oberflaeche.

import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const modell = vi.hoisted(() => ({
  /** Antwort der Texterkennung je Fragebogen; null heisst, der Aufruf scheitert. */
  antworten: new Map<string, { rohantwort: unknown; gelesen: unknown } | null>(),
  gefragt: [] as string[],
  /** Was das Textmodell antwortet; null heisst, es faellt aus. */
  zusammen: null as string | null,
  /** Was das Textmodell bekam. */
  nachrichten: [] as string[],
  /** Wie viele Takte der n-te Aufruf des Textmodells wartet (ab 1); fuer verschraenkte Anstoesse. */
  warten: (() => 0) as (n: number) => number,
  /** Was der n-te Aufruf des Textmodells antwortet (ab 1); null: `zusammen` gilt. */
  antwortFuer: null as ((n: number) => string | null) | null,
}));

vi.mock('@/lib/server/modell', () => ({
  MODELL: 'nachbau',
  // Das Textmodell fuer die Art (ADR 0321) faellt im Nachbau aus: es gilt die
  // Einordnung, wie vor ADR 0321. Seine Wirkung pruefen lib/beleg/__tests__/art.test.ts
  // und verarbeitung.test.ts.
  artaufruf: () => async () => null,
  fassung: () => ({ modell: 'nachbau', server: 'eu', koernung: 'word', fragebogen: {}, code: null }),
  modellaufruf: (beiFehler?: (grund: string, zustand: number) => void) =>
    async (_daten: Uint8Array, _medientyp: string, fragebogen: string) => {
      modell.gefragt.push(fragebogen);
      const antwort = modell.antworten.get(fragebogen) ?? null;
      if (antwort === null) beiFehler?.('Nachbau: abgesagt', 500);
      return antwort;
    },
  frageTextmodell: async (_anweisung: string, nachricht: string) => {
    modell.nachrichten.push(nachricht);
    for (let i = modell.warten(modell.nachrichten.length); i > 0; i -= 1) await Promise.resolve();
    const fassung = { modell: 'nachbau-text', server: 'eu', anweisung: 'x', antwortform: 'y', code: null };
    const aufruf = {
      fragebogen: 'zusammenfuegen', am: '2026-10-05T10:00:00Z', dauer_ms: 1, versuche: 1, zustand: 0,
      fehler: null, seiten: null, bytes: null, modell_geantwortet: 'nachbau-text', tokens_ein: 1, tokens_aus: 1,
    };
    const inhalt = modell.antwortFuer === null ? modell.zusammen : modell.antwortFuer(modell.nachrichten.length);
    return inhalt === null
      ? { ok: false, grund: 'Nachbau: ausgefallen', aufruf: null, fassung }
      : { ok: true, inhalt, aufruf, fassung };
  },
}));

/** Das Ablegen beim Nachreichen (ADR 0446): der Nachbau hat keine Ablage, die Zeile legt der Fall an. */
const ablage = vi.hoisted(() => ({
  lege: null as null | ((eingang: { objektId?: string | null; art?: string | null; anschlussGrund?: string | null }) => string),
}));
vi.mock('@/lib/server/belege', async (original) => {
  const echt = await original<typeof import('@/lib/server/belege')>();
  return {
    ...echt,
    nimmBelegAn: async (_angemeldet: unknown, eingang: Parameters<NonNullable<typeof ablage.lege>>[0]) => {
      const id = (ablage.lege as NonNullable<typeof ablage.lege>)(eingang);
      return { ok: true, beleg_id: id, erklaerte_art: eingang.art ?? null, dieselbe_datei: null };
    },
  };
});

import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import { leseNachDemZusammenfuegen, verbindeVonHand } from '@/lib/server/zusammenfuegen';
import { reicheSeiteNach } from '@/lib/server/nachreichen';

let db: Nachbau;
let vermerke: Record<string, unknown>[];
const vermerk = async (e: Record<string, unknown>) => { vermerke.push(e); };

beforeEach(() => {
  db = new Nachbau();
  db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
  modell.antworten.clear();
  modell.gefragt.length = 0;
  modell.nachrichten.length = 0;
  modell.zusammen = null;
  modell.warten = () => 0;
  modell.antwortFuer = null;
  vermerke = [];
});

// --- Bausteine ---------------------------------------------------------------------

function lege(id: string, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, objekt_id: null, erklaerte_art: 'mietvertrag',
    datei_pfad: `${NUTZER}/eingang/${id}.heic`, original_dateiname: `${id}.HEIC`,
    dokumentart: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
    bruttobetrag_cent: null, nettobetrag_cent: null, erfassungsquelle: 'ocr', ocr_konfidenz: null,
    vom_nutzer_geprueft: false, teil_von: null, seite: 1, seitenzahl: 1, seiten_erwartet: null,
    anschluss_grund: null, aufgenommen_am: null, erstellt_am: db.jetzt(), name_von_hand: null,
    ...teil,
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

/** Die eigene Lesung eines Blattes: Text, Einordnung, Fragebogen. */
function lies(belegId: string, text: string, art: string, form: string | null, gelesen: Zeile = {}): void {
  db.tabellen.beleg_extraktion.push({
    id: randomUUID(), benutzer_id: NUTZER, beleg_id: belegId, herkunft: form === null ? 'nur-eingeordnet' : 'modell',
    modell: 'nachbau',
    rohantwort: form === null ? null : { pages: [{ index: 0, markdown: text }], documentAnnotation: gelesen },
    einordnung_rohantwort: { pages: [{ index: 0, markdown: text }] },
    einordnung: { dokumentart: art },
    gelesen: form === null ? null : gelesen,
    vorschlag: form === null ? null : { form },
    befunde: [], konfidenz: 1, verankerung: null, fehler: null, erstellt_am: db.jetzt(),
  });
}

function vereinigt(kopfId: string): void {
  db.tabellen.beleg_extraktion.push({
    id: randomUUID(), benutzer_id: NUTZER, beleg_id: kopfId, herkunft: 'zusammengefuehrt', modell: null,
    rohantwort: null, gelesen: {}, vorschlag: { form: 'mietvertrag' }, befunde: [], konfidenz: 1,
    verankerung: null, fehler: null, erstellt_am: db.jetzt(),
  });
}

/** Eine Kennung in der Form, die das Verbinden verlangt, aus einem kurzen Namen. */
const I = (name: string) => `00000000-0000-4000-8000-${Buffer.from(name).toString('hex').padStart(12, '0')}`;

const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id) as Zeile;
const lesungen = (id: string) => db.tabellen.beleg_extraktion.filter((e) => e.beleg_id === id);

/*
 * Der Fall aus #682: ein Vertrag, dessen dritte Seite (Staffelmiete) fuer sich
 * als Mieterhoehung gelesen und abgeschnitten wurde. Dokument A: Seiten 1 und
 * 2, zusammengefuegt. Dokument B: Seite 3, als Mieterhoehung gelesen.
 */
function falscherSchnitt(): void {
  lege(I('a1'), { dokumentart: 'mietvertrag', seitenzahl: 2, anschluss_grund: 'zusammengefuegt' });
  lies(I('a1'), '# Mietvertrag\n\n§ 1 Mietsache\n\nSeite 1 von 3', 'mietvertrag', 'mietvertrag', { einheit_lage: 'EG' });
  lege(I('a2'), { dokumentart: 'mietvertrag', teil_von: I('a1'), seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
  lies(I('a2'), '§ 2 Miete\n\nSeite 2 von 3', 'mietvertrag', 'mietvertrag');
  vereinigt(I('a1'));
  lege(I('b3'), { dokumentart: 'mietanpassung', anschluss_grund: 'zusammengefuegt' });
  lies(I('b3'), '§ 3 Staffelmiete\n\nDie Miete erhöht sich jährlich.\n\nSeite 3 von 3', 'mietanpassung', 'mietanpassung');
}

const verbinde = (kopf: string, rumpf: Record<string, unknown>) => verbindeVonHand(db.als(), kopf, rumpf, vermerk);

describe('Ein falscher Schnitt wird von Hand behoben', () => {
  it('haengt das zweite Dokument an, mit fortlaufenden Seiten und dem Vermerk am Kopf', async () => {
    falscherSchnitt();
    const ergebnis = await verbinde(I('a1'), { mit: I('b3') });

    expect(ergebnis).toMatchObject({ ok: true, kopf_id: I('a1'), blaetter: [I('a1'), I('a2'), I('b3')], nachzulesen: true });
    expect(zeile(I('a1'))).toMatchObject({ teil_von: null, seite: 1, seitenzahl: 3, anschluss_grund: 'zusammengefuegt' });
    expect(zeile(I('a2'))).toMatchObject({ teil_von: I('a1'), seite: 2 });
    expect(zeile(I('b3'))).toMatchObject({ teil_von: I('a1'), seite: 3, seitenzahl: null, anschluss_grund: 'von_hand_verbunden' });
    // Gelesen wird nicht in dieser Anfrage.
    expect(modell.gefragt).toEqual([]);
  });

  it('liest danach mit dem Fragebogen des Kopfes nach und bildet die vereinigte Lesung', async () => {
    falscherSchnitt();
    await verbinde(I('a1'), { mit: I('b3') });
    modell.antworten.set('mietvertrag', {
      rohantwort: { pages: [{ index: 0, markdown: 'neu' }] }, gelesen: { dokumentart: 'mietvertrag' },
    });
    const vereinigteVorher = lesungen(I('a1')).filter((e) => e.herkunft === 'zusammengefuehrt').length;

    const nach = await leseNachDemZusammenfuegen(db.als(), I('a1'));

    expect(nach).toMatchObject({ ok: true, beleg_id: I('a1'), noch_nachzulesen: 0 });
    expect(modell.gefragt).toEqual(['mietvertrag']);
    expect(lesungen(I('a1')).filter((e) => e.herkunft === 'zusammengefuehrt')).toHaveLength(vereinigteVorher + 1);
  });

  it('bildet die vereinigte Lesung neu, wenn ein Einzelblatt mit demselben Fragebogen dazukommt', async () => {
    // Durchsicht vom 2026-10-06: vorne zusammengefuegt mit vereinigter Lesung,
    // hinten ein Blatt, gelesen vor ihr. Die alte vereinigte Lesung deckte nur
    // die vorderen Seiten und galt trotzdem als die juengste.
    lege(I('b3'), { dokumentart: 'mietvertrag' });
    lies(I('b3'), 'Schluss\n\nSeite 3 von 3', 'mietvertrag', 'mietvertrag');
    lege(I('a1'), { dokumentart: 'mietvertrag', seitenzahl: 2, anschluss_grund: 'zusammengefuegt' });
    lies(I('a1'), 'Mietvertrag\n\nSeite 1 von 3', 'mietvertrag', 'mietvertrag');
    lege(I('a2'), { dokumentart: 'mietvertrag', teil_von: I('a1'), seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
    lies(I('a2'), 'Miete\n\nSeite 2 von 3', 'mietvertrag', 'mietvertrag');
    vereinigt(I('a1'));
    const alt = lesungen(I('a1')).find((e) => e.herkunft === 'zusammengefuehrt')!.id;

    const ergebnis = await verbinde(I('a1'), { mit: I('b3') });

    expect(ergebnis).toMatchObject({ ok: true, nachzulesen: false });
    const vereinigte = lesungen(I('a1')).filter((e) => e.herkunft === 'zusammengefuehrt');
    expect(vereinigte).toHaveLength(1);
    expect(vereinigte[0].id).not.toBe(alt);
    expect(modell.gefragt).toEqual([]);
  });

  it('laesst den Grund schon angehaengter Blaetter stehen; nur das neue traegt von_hand_verbunden', async () => {
    falscherSchnitt();
    await verbinde(I('a1'), { mit: I('b3') });
    expect(zeile(I('a2')).anschluss_grund).toBe('gliederung');
    expect(zeile(I('b3')).anschluss_grund).toBe('von_hand_verbunden');
  });

  it('verbindet auch ein von Hand abgespaltenes Dokument', async () => {
    falscherSchnitt();
    zeile(I('b3')).anschluss_grund = 'von_hand_geloest';
    expect(await verbinde(I('a1'), { mit: I('b3') })).toMatchObject({ ok: true, blaetter: [I('a1'), I('a2'), I('b3')] });
  });

  it('ordnet nach der gedruckten Seitenzahl; der Kopf bleibt', async () => {
    lege(I('k1'), { dokumentart: 'mietvertrag', seitenzahl: 2, anschluss_grund: 'zusammengefuegt' });
    lies(I('k1'), 'Mietvertrag\n\nSeite 1 von 3', 'mietvertrag', 'mietvertrag');
    lege(I('k3'), { dokumentart: 'mietvertrag', teil_von: I('k1'), seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
    lies(I('k3'), 'Schluss\n\nSeite 3 von 3', 'mietvertrag', 'mietvertrag');
    lege(I('x2'), { dokumentart: 'mietvertrag' });
    lies(I('x2'), 'Mitte\n\nSeite 2 von 3', 'mietvertrag', 'mietvertrag');

    const ergebnis = await verbinde(I('k1'), { mit: I('x2') });

    expect(ergebnis).toMatchObject({ ok: true, blaetter: [I('k1'), I('x2'), I('k3')], nachzulesen: false });
    expect(zeile(I('x2'))).toMatchObject({ teil_von: I('k1'), seite: 2 });
    expect(zeile(I('k3'))).toMatchObject({ teil_von: I('k1'), seite: 3 });
  });

  it('verbindet trotz einer harten Grenze und nennt sie als Hinweis', async () => {
    lege(I('og'), { dokumentart: 'mietvertrag' });
    lies(I('og'), '# Mietvertrag\n\n§ 1 Mietsache', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Obergeschoss' });
    lege(I('eg'), { dokumentart: 'mietvertrag', original_dateiname: 'eg.HEIC' });
    lies(I('eg'), '§ 2 Miete', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Erdgeschoss' });

    const ergebnis = await verbinde(I('og'), { mit: I('eg') });

    if (!ergebnis.ok) throw new Error(JSON.stringify(ergebnis));
    expect(zeile(I('eg'))).toMatchObject({ teil_von: I('og'), seite: 2 });
    expect(ergebnis.hinweise).toEqual([{
      blatt: I('eg'), seite: 2, grenze: 'wohnung', text: 'Seite 2 (eg.HEIC) nennt eine andere Einheit als die Seite davor.',
    }]);
  });

  it('haelt im Vermerk Kennungen, Grenzen und Gewichte fest, aber keinen Satz und keinen Text', async () => {
    lege(I('og'), { dokumentart: 'mietvertrag', original_dateiname: 'Vertrag Mueller.pdf' });
    lies(I('og'), '# Mietvertrag\n\n§ 1 Mietsache', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Obergeschoss' });
    lege(I('eg'), { dokumentart: 'mietvertrag', original_dateiname: 'Vertrag Schmidt.pdf' });
    lies(I('eg'), '§ 2 Miete', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Erdgeschoss' });

    await verbinde(I('og'), { mit: I('eg') });

    expect(vermerke).toHaveLength(1);
    expect(vermerke[0]).toMatchObject({
      vorne: [I('og')], hinten: [I('eg')], ergebnis: [I('og'), I('eg')], gewichte_fassung: expect.any(String),
      hinweise: [{ blatt: I('eg'), seite: 2, grenze: 'wohnung' }],
    });
    expect((vermerke[0].grenzen as unknown[])).toHaveLength(1);
    const text = JSON.stringify(vermerke[0]);
    expect(text).not.toContain('Schmidt');
    expect(text).not.toContain('Miete');
  });
});

describe('Was nicht verbunden wird', () => {
  const absage = async (kopf: string, rumpf: Record<string, unknown>) => {
    const vorher = JSON.stringify(db.tabellen.beleg);
    const ergebnis = await verbinde(kopf, rumpf);
    // Abgewiesen wird, bevor etwas geschrieben ist.
    expect(JSON.stringify(db.tabellen.beleg)).toBe(vorher);
    expect(vermerke).toEqual([]);
    return ergebnis;
  };

  it('ohne zweites Dokument, und mit sich selbst', async () => {
    falscherSchnitt();
    expect(await absage(I('a1'), {})).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mit' });
    expect(await absage(I('a1'), { mit: I('a1') })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });

  it('ein Dokument, das es nicht gibt', async () => {
    falscherSchnitt();
    expect(await absage(I('a1'), { mit: I('zz') })).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
  });

  it('eine Angabe, die keine Kennung ist, ohne dass sie in die Abfrage geht', async () => {
    falscherSchnitt();
    expect(await absage(I('a1'), { mit: 'x,teil_von.eq.y' })).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mit' });
  });

  it('an einem angehaengten Blatt statt am Kopf', async () => {
    falscherSchnitt();
    expect(await absage(I('a1'), { mit: I('a2') })).toMatchObject({ ok: false, code: 'zustand_unmoeglich', feld: 'mit' });
  });

  it('aus zwei verschiedenen Schritten', async () => {
    falscherSchnitt();
    zeile(I('b3')).erklaerte_art = 'rechnung';
    expect(await absage(I('a1'), { mit: I('b3') })).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mit' });
  });

  it('bei zwei verschiedenen Objekten', async () => {
    // Seit ADR 0524 (Issue #1777) beide mit Objekt: hat nur eines eines,
    // wird verbunden (unten, „Ein Teil ohne Objekt“).
    falscherSchnitt();
    zeile(I('a1')).objekt_id = 'haus';
    zeile(I('a2')).objekt_id = 'haus';
    zeile(I('b3')).objekt_id = 'anderes-haus';
    expect(await absage(I('a1'), { mit: I('b3') })).toMatchObject({
      ok: false, code: 'rumpf_ungueltig', feld: 'mit', kennung: 'dokumente_verschiedene_objekte',
    });
  });

  it('ein geprueftes oder uebernommenes Dokument, vorne wie hinten', async () => {
    falscherSchnitt();
    zeile(I('b3')).automatisch_uebernommen_am = '2026-10-06T10:00:00Z';
    expect(await absage(I('a1'), { mit: I('b3') })).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    zeile(I('b3')).automatisch_uebernommen_am = null;
    zeile(I('a2')).vom_nutzer_geprueft = true;
    zeile(I('a2')).objekt_id = 'haus';
    zeile(I('a2')).bruttobetrag_cent = 0;
    expect(await absage(I('a1'), { mit: I('b3') })).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
  });

  it('ein zweites Dokument mit Angaben des Vermieters, die am Kopf verloren gingen', async () => {
    falscherSchnitt();
    zeile(I('b3')).notiz = 'Staffel pruefen';
    expect(await absage(I('a1'), { mit: I('b3') })).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mit' });
  });

  it('nicht aber ein vorderes mit solchen Angaben: die bleiben am Kopf', async () => {
    falscherSchnitt();
    zeile(I('a1')).notiz = 'Original im Ordner';
    expect(await verbinde(I('a1'), { mit: I('b3') })).toMatchObject({ ok: true });
    expect(zeile(I('a1')).notiz).toBe('Original im Ordner');
  });
});

/*
 * ADR 0435, Issue #1379: eine Seite, die beim Hochladen fehlte, an einen
 * schon uebernommenen Vertrag. Der Vertrag v1 ist uebernommen und hat ein
 * Mietverhaeltnis; die Seite p2 kam spaeter in den Eingang.
 */
function uebernommenUndNachgereicht(): void {
  lege(I('v1'), { dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: 'haus' });
  lies(I('v1'), '# Mietvertrag\n\n§ 3 Miete 650,00\n\nSeite 1 von 2', 'mietvertrag', 'mietvertrag');
  (db.tabellen.mietverhaeltnis ??= []).push({ id: 'mv', benutzer_id: NUTZER, beleg_id: I('v1'), beginn: '2020-01-01' });
  lege(I('p2'), { dokumentart: 'mietvertrag' });
  lies(I('p2'), '§ 20 Kaution 1.560,00\n\nSeite 2 von 2', 'mietvertrag', 'mietvertrag', { kaution: '1.560,00' });
}

describe('Eine nachgereichte Seite an einem uebernommenen Vertrag (ADR 0435)', () => {
  it('haengt die Seite an, auch wenn an ihr verbunden wird: der Vertrag bleibt der Kopf', async () => {
    uebernommenUndNachgereicht();
    const ergebnis = await verbinde(I('p2'), { mit: I('v1') });
    expect(ergebnis).toMatchObject({ ok: true, kopf_id: I('v1'), blaetter: [I('v1'), I('p2')], nachgereicht: true });
    expect(zeile(I('v1'))).toMatchObject({ teil_von: null, vom_nutzer_geprueft: true, anschluss_grund: 'zusammengefuegt' });
    expect(zeile(I('p2'))).toMatchObject({ teil_von: I('v1'), seite: 2, anschluss_grund: 'nachgereicht' });
    expect(vermerke[0]).toMatchObject({ nachgereicht: true });
  });

  it('holt eine Seite aus dem Eingang zum Haus des Vertrags', async () => {
    uebernommenUndNachgereicht();
    await verbinde(I('v1'), { mit: I('p2') });
    expect(zeile(I('p2')).objekt_id).toBe('haus');
  });

  it('liest dabei nichts am Vertrag neu', async () => {
    uebernommenUndNachgereicht();
    await verbinde(I('v1'), { mit: I('p2') });
    expect(modell.gefragt).toEqual([]);
    expect(lesungen(I('v1')).filter((l) => l.herkunft === 'modell')).toHaveLength(1);
  });

  it('nicht ohne Mietverhaeltnis, nicht zwei uebernommene, nicht mit einem schon gepruefen zweiten Blatt', async () => {
    uebernommenUndNachgereicht();
    const ohne = db.tabellen.mietverhaeltnis.splice(0);
    expect(await verbinde(I('v1'), { mit: I('p2') })).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    db.tabellen.mietverhaeltnis.push(...ohne);
    zeile(I('p2')).automatisch_uebernommen_am = '2026-10-06T10:00:00Z';
    expect(await verbinde(I('v1'), { mit: I('p2') })).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(zeile(I('p2')).teil_von).toBeNull();
    expect(vermerke).toEqual([]);
  });

  it('nicht aus einem anderen Haus', async () => {
    uebernommenUndNachgereicht();
    zeile(I('p2')).objekt_id = 'anderes-haus';
    expect(await verbinde(I('v1'), { mit: I('p2') })).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'mit' });
  });
});

/*
 * ADR 0524, Issue #1777: ein Teil ohne Objekt. Im Lauf vom 2026-11-16 wurden
 * acht Verbindungen abgelehnt, weil die Fortsetzung ohne Objekt geblieben war.
 */
describe('Ein Teil ohne Objekt (ADR 0524)', () => {
  it('nimmt das Objekt des anderen an, mit seiner Datei, wenn das vordere eines hat', async () => {
    falscherSchnitt();
    zeile(I('a1')).objekt_id = 'haus';
    zeile(I('a2')).objekt_id = 'haus';
    const ergebnis = await verbinde(I('a1'), { mit: I('b3') });
    expect(ergebnis).toMatchObject({ ok: true, kopf_id: I('a1'), blaetter: [I('a1'), I('a2'), I('b3')] });
    expect(zeile(I('b3'))).toMatchObject({ objekt_id: 'haus', teil_von: I('a1') });
    expect(String(zeile(I('b3')).datei_pfad)).toContain('/haus/');
  });

  it('und ebenso, wenn nur das hintere eines hat: dann kommen Kopf und Seiten dorthin', async () => {
    falscherSchnitt();
    zeile(I('b3')).objekt_id = 'haus';
    const ergebnis = await verbinde(I('a1'), { mit: I('b3') });
    expect(ergebnis).toMatchObject({ ok: true, kopf_id: I('a1') });
    for (const id of [I('a1'), I('a2'), I('b3')]) expect(zeile(id).objekt_id).toBe('haus');
  });

  it('beide ohne Objekt bleiben ohne', async () => {
    falscherSchnitt();
    expect(await verbinde(I('a1'), { mit: I('b3') })).toMatchObject({ ok: true });
    for (const id of [I('a1'), I('a2'), I('b3')]) expect(zeile(id).objekt_id).toBeNull();
  });

  it('eine offene Frage an der Blattgrenze sperrt das Verbinden nicht', async () => {
    falscherSchnitt();
    zeile(I('b3')).hinweis_antworten = { [`zusammengehoeren|${I('a2')}|${I('b3')}`]: { antwort: 'offen', am: '2026-11-17T10:00:00Z', wert: 'zeichen_widersprechen' } };
    expect(await verbinde(I('a1'), { mit: I('b3') })).toMatchObject({ ok: true });
  });
});

/*
 * ADR 0446, Issue #1464: eine Seite am Dokument selbst nachreichen. Der
 * Vertrag v1 ist uebernommen, hat ein Mietverhaeltnis und die Seiten 1 und 3
 * von 3; Seite 2 mit der Kaution fehlte.
 */
describe('Eine Seite am Dokument nachreichen (ADR 0446)', () => {
  const sofort = (aufgabe: () => Promise<void>) => aufgabe();
  let abgelegt: Zeile[];
  beforeEach(() => {
    abgelegt = [];
    ablage.lege = (eingang) => {
      const z = lege(I(`neu${abgelegt.length}`), {
        objekt_id: eingang.objektId ?? null, erklaerte_art: eingang.art ?? null, anschluss_grund: eingang.anschlussGrund ?? null,
      });
      abgelegt.push(z);
      return z.id as string;
    };
  });

  function vertragOhneSeiteZwei(): void {
    lege(I('v1'), { dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: 'haus', seitenzahl: 2, anschluss_grund: 'zusammengefuegt' });
    lies(I('v1'), '# Mietvertrag\n\n§ 3 Miete 650,00\n\nSeite 1 von 3', 'mietvertrag', 'mietvertrag');
    lege(I('v3'), { dokumentart: 'mietvertrag', objekt_id: 'haus', teil_von: I('v1'), seite: 2, seitenzahl: null, anschluss_grund: 'seitenangabe' });
    lies(I('v3'), '§ 25 Schluss\n\nSeite 3 von 3', 'mietvertrag', 'mietvertrag');
    vereinigt(I('v1'));
    (db.tabellen.mietverhaeltnis ??= []).push({ id: 'mv', benutzer_id: NUTZER, beleg_id: I('v1'), beginn: '2020-01-01' });
  }
  const reiche = (an: string) => reicheSeiteNach(db.als(), an, { daten: new Uint8Array([1]), dateiname: 'kaution.jpg' }, sofort, vermerk);

  it('legt die Seite im Schritt und beim Haus des Vertrags ab, liest sie mit dessen Fragebogen und ordnet sie ein', async () => {
    vertragOhneSeiteZwei();
    modell.antworten.set('mietvertrag', {
      rohantwort: { pages: [{ index: 0, markdown: '§ 20 Kaution 1.560,00\n\nSeite 2 von 3' }] },
      gelesen: { dokumentart: 'mietvertrag', kaution: '1.560,00' },
    });

    const ergebnis = await reiche(I('v1'));

    const neu = abgelegt[0].id as string;
    expect(ergebnis).toMatchObject({
      ok: true, kopf_id: I('v1'), beleg_id: neu, gelesen: true, nachgereicht: true, nachzulesen: false,
      blaetter: [I('v1'), neu, I('v3')],
    });
    expect(modell.gefragt).toEqual(['mietvertrag']);
    // Die Seite traegt hier nichts, was der Vertragsvorschlag ihr zuordnet: kein Neues,
    // also ist ihr Nachtrag gleich erledigt (ADR 0446, Punkt 9).
    expect(zeile(neu)).toMatchObject({
      teil_von: I('v1'), seite: 2, anschluss_grund: 'nachgetragen', objekt_id: 'haus', erklaerte_art: 'mietvertrag',
    });
    expect(zeile(I('v1'))).toMatchObject({ vom_nutzer_geprueft: true, teil_von: null });
  });

  it('nimmt auch ein Blatt als Ziel und reicht dann am Kopf nach', async () => {
    vertragOhneSeiteZwei();
    modell.antworten.set('mietvertrag', { rohantwort: { pages: [{ index: 0, markdown: 'Seite 2 von 3' }] }, gelesen: {} });
    expect(await reiche(I('v3'))).toMatchObject({ ok: true, kopf_id: I('v1') });
  });

  it('haengt die Seite ans Ende, wenn das Lesen scheitert, und sagt, dass nachzulesen ist', async () => {
    vertragOhneSeiteZwei();
    const ergebnis = await reiche(I('v1'));
    const neu = abgelegt[0].id as string;
    expect(ergebnis).toMatchObject({ ok: true, gelesen: false, nachzulesen: true, blaetter: [I('v1'), I('v3'), neu] });
  });

  it('liest an einem Dokument mit bestaetigter Art mit deren Fragebogen (Durchsicht vom 2026-10-30, Befund 1)', async () => {
    lege(I('s1'), { dokumentart: 'sonstiges', bestaetigte_art: 'rechnung', vom_nutzer_geprueft: true, objekt_id: 'haus', bruttobetrag_cent: 5000 });
    lies(I('s1'), 'Rechnung\n\nSeite 1 von 2', 'sonstiges', 'rechnung');
    modell.antworten.set('rechnung', { rohantwort: { pages: [{ index: 0, markdown: 'Seite 2 von 2' }] }, gelesen: {} });
    expect(await reiche(I('s1'))).toMatchObject({ ok: true, kopf_id: I('s1'), gelesen: true, nachgereicht: true });
    expect(modell.gefragt).toEqual(['rechnung']);
  });

  it('legt nichts ab an einem uebernommenen Dokument, das nichts nimmt', async () => {
    lege(I('m1'), { dokumentart: 'messdienstabrechnung', vom_nutzer_geprueft: true, objekt_id: 'haus' });
    expect(await reiche(I('m1'))).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(abgelegt).toEqual([]);
  });

  it('und nichts an einem Dokument, das es nicht gibt', async () => {
    expect(await reiche(I('weg'))).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(await reiche('keine-kennung')).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(abgelegt).toEqual([]);
  });
});

describe('Eine nachgereichte Seite an einer uebernommenen Rechnung (ADR 0446, Punkt 2)', () => {
  it('haengt die Seite an; die Rechnung bleibt der Kopf und bleibt bestaetigt', async () => {
    lege(I('r1'), { dokumentart: 'rechnung', vom_nutzer_geprueft: true, objekt_id: 'haus', bruttobetrag_cent: 11900, lieferant: 'Stadtwerke' });
    lies(I('r1'), 'Rechnung 4711\n\nSeite 1 von 2', 'rechnung', 'rechnung');
    lege(I('r2'), { dokumentart: 'rechnung', objekt_id: 'haus' });
    lies(I('r2'), 'Position 3\n\nSeite 2 von 2', 'rechnung', 'rechnung');

    expect(await verbinde(I('r2'), { mit: I('r1') })).toMatchObject({ ok: true, kopf_id: I('r1'), nachgereicht: true });
    // Die bestaetigten Angaben bleiben, auch wenn die vereinigte Lesung neu entsteht (ADR 0446, Punkt 16).
    expect(zeile(I('r1'))).toMatchObject({
      vom_nutzer_geprueft: true, teil_von: null, bruttobetrag_cent: 11900, lieferant: 'Stadtwerke', dokumentart: 'rechnung',
    });
    expect(lesungen(I('r1')).some((l) => l.herkunft === 'zusammengefuehrt')).toBe(true);
    expect(zeile(I('r2'))).toMatchObject({ teil_von: I('r1'), anschluss_grund: 'nachgereicht' });
  });

  it('nicht an einer anderen uebernommenen Art', async () => {
    lege(I('m1'), { dokumentart: 'messdienstabrechnung', vom_nutzer_geprueft: true, objekt_id: 'haus' });
    lege(I('m2'), { dokumentart: 'messdienstabrechnung', objekt_id: 'haus' });
    expect(await verbinde(I('m1'), { mit: I('m2') })).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
  });
});
