// Das Zusammenfuegen am Server, der Name von Hand und der Zaehler.
// ADR 0277, ADR 0278.
//
// Ohne Datenbank und ohne Modell: die Datenbank ist der Nachbau aus
// `nachbau-datenbank.ts`, der die Pruefregeln der Tabelle `beleg` einhaelt,
// und beide Modelle — die Texterkennung zum Neulesen und das Textmodell zum
// Zusammenfuegen — antworten, was der Fall ihnen vorgibt. Gerufen wird der
// echte Weg: `fuegeZusammenNachDemLesen` und dahinter die reinen Funktionen
// aus lib/beleg/zusammenfuegen.ts.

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

import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import { fuegeZusammenNachDemLesen, leseNachDemZusammenfuegen } from '@/lib/server/zusammenfuegen';
import { benenneVonHand, listeBelege } from '@/lib/server/belege';
import { ladeLesestand } from '@/lib/server/upload';
import { stelleLesetakt } from '@/lib/server/lesetakt';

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

const vordruck = (x: number, paragraphen: number[]) => [
  ...paragraphen.map((p) => `# § ${p} Abschnitt ${p}\n\nDer Mieter verpflichtet sich zu diesem Abschnitt.`),
  String(x), `Fortsetzung Seite ${x + 1}`,
].join('\n\n');

const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id) as Zeile;
const lesungen = (id: string) => db.tabellen.beleg_extraktion.filter((e) => e.beleg_id === id);
const antwortDesModells = (...dokumente: string[][]) =>
  JSON.stringify({ dokumente: dokumente.map((blaetter) => ({ blaetter, grund: 'Nachbau' })) });

/**
 * Der alte EG-Vordruck aus dem Lauf vom 2026-10-04, wie das Lesen ihn
 * hinterlaesst: Seiten 1 bis 3 verbunden ueber die Gliederung, Seiten 8 und 9
 * ein zweites Dokument; 8 und 9 nur eingeordnet (`sonstiges`, kein Fragebogen).
 */
function eingVordruck(): void {
  lege('e1', { dokumentart: 'mietvertrag', seitenzahl: 3 });
  lies('e1', vordruck(1, [1]), 'mietvertrag', 'mietvertrag', { einheit_lage: 'EG', mietbeginn: '1998-07-01' });
  lege('e2', { dokumentart: 'mietvertrag', teil_von: 'e1', seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
  lies('e2', vordruck(2, [2]), 'sonstiges', 'mietvertrag');
  lege('e3', { dokumentart: 'mietvertrag', teil_von: 'e1', seite: 3, seitenzahl: null, anschluss_grund: 'gliederung' });
  lies('e3', vordruck(3, [3]), 'sonstiges', 'mietvertrag');
  vereinigt('e1');
  lege('e8', { dokumentart: 'sonstiges', seitenzahl: 2 });
  lies('e8', vordruck(8, [20, 21, 22, 23]), 'sonstiges', null);
  lege('e9', { dokumentart: 'sonstiges', teil_von: 'e8', seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
  lies('e9', `# § 23 Sonstige Vereinbarungen (Fortsetzung)\n\nOrt, den 25.05.1998\n\n9`, 'sonstiges', null);
}

// --- Das Zusammenfuegen ------------------------------------------------------------

const neuGelesen = () => modell.antworten.set('mietvertrag', {
  rohantwort: { pages: [{ index: 0, markdown: 'neu' }] }, gelesen: { dokumentart: 'mietvertrag', kaution: '600 DM' },
});

describe('Das Zusammenfuegen einer gelesenen Station', () => {
  it('fuegt den Vordruck mit dem Modell zu einem Dokument und liest die nur eingeordneten Seiten erst im zweiten Anstoss neu', async () => {
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    neuGelesen();

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);

    expect(ergebnis).toEqual({
      stufe: 'mietvertrag', blaetter: 5, dokumente: 1, quelle: 'modell', geaendert: 1,
      nachzulesen: ['e1'], vollstaendig: true,
    });
    // In der Anfrage, die zusammenfuegt, wird nichts neu gelesen.
    expect(modell.gefragt).toEqual([]);
    // Die Stellen: e1 Kopf von fuenf, mit dem Vermerk; Seite 8 hat das Modell
    // angeschlossen, Seite 9 die Gliederung (an Seite 8).
    expect(zeile('e1')).toMatchObject({ teil_von: null, seite: 1, seitenzahl: 5, anschluss_grund: 'zusammengefuegt' });
    expect(zeile('e8')).toMatchObject({ teil_von: 'e1', seite: 4, seitenzahl: null, anschluss_grund: 'sprachmodell' });
    expect(zeile('e9')).toMatchObject({ teil_von: 'e1', seite: 5, anschluss_grund: 'gliederung' });
    expect(zeile('e2')).toMatchObject({ teil_von: 'e1', seite: 2, anschluss_grund: 'gliederung' });

    // Der zweite Anstoss liest die beiden ohne Fragebogen nach, legt sie ab und
    // bildet die vereinigte Lesung am Kopf.
    const vorher = lesungen('e1').filter((e) => e.herkunft === 'zusammengefuehrt').length;
    const nach = await leseNachDemZusammenfuegen(db.als(), 'e1');
    expect(nach).toMatchObject({ ok: true, beleg_id: 'e1', noch_nachzulesen: 0 });
    expect(modell.gefragt).toEqual(['mietvertrag', 'mietvertrag']);
    expect(lesungen('e1').filter((e) => e.herkunft === 'zusammengefuehrt')).toHaveLength(vorher + 1);
    expect(lesungen('e8').filter((e) => e.herkunft === 'zusammengefuehrt')).toHaveLength(0);
    // Ein dritter Anstoss hat nichts mehr nachzuholen.
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toBeNull();

    // Der Vermerk nennt Kennungen, Grenzen mit Signalen und Gewichtsfassung, keinen Text.
    expect(vermerke).toHaveLength(1);
    expect(vermerke[0]).toMatchObject({
      stufe: 'mietvertrag', blaetter: 5, quelle: 'modell', grund_regeln: null, gewichte_fassung: '2026-10-05',
      regelvorschlag: [['e1', 'e2', 'e3'], ['e8', 'e9']], ergebnis: [['e1', 'e2', 'e3', 'e8', 'e9']],
      nachzulesen: ['e1'], vollstaendig: true,
    });
    const grenzen = vermerke[0].grenzen as { zwischen: string[]; regeln: string; modell: string; ergebnis: string; summe: number }[];
    expect(grenzen).toHaveLength(4);
    expect(grenzen[2]).toMatchObject({ zwischen: ['e3', 'e8'], regeln: 'getrennt', modell: 'zusammen', ergebnis: 'zusammen' });
    expect(JSON.stringify(vermerke[0])).not.toContain('verpflichtet');
  });

  it('setzt beim Nachlesen fort, wo ein abgebrochener Anstoss aufgehoert hat', async () => {
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    // Das erste Nachlesen scheitert am Anbieter: nichts wird falsch abgelegt.
    modell.antworten.set('mietvertrag', null);
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toMatchObject({ ok: false, code: 'nicht_lesbar' });
    expect(zeile('e8')).toMatchObject({ teil_von: 'e1' });
    // Der naechste Anstoss liest, was fehlt.
    neuGelesen();
    expect(await leseNachDemZusammenfuegen(db.als(), 'e8')).toMatchObject({ ok: true, noch_nachzulesen: 0 });
  });

  it('setzt eine vereinigte Lesung nach, die beim ersten Anstoss nicht entstand', async () => {
    eingVordruck();
    for (const id of ['e8', 'e9']) {
      const l = lesungen(id)[0];
      l.herkunft = 'modell';
      l.vorschlag = { form: 'mietvertrag' };
      l.rohantwort = l.einordnung_rohantwort;
    }
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    // Das Ablegen der vereinigten Lesung scheitert beim ersten Mal.
    let einmal = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.scheitert = (tabelle, art, nutzlast) => {
      if (einmal && tabelle === 'beleg_extraktion' && art === 'insert' && nutzlast?.herkunft === 'zusammengefuehrt') {
        einmal = false;
        return 'Leitung weg';
      }
      return null;
    };
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    expect(ergebnis).toMatchObject({ vollstaendig: false, nachzulesen: [] });
    const vorher = lesungen('e1').filter((e) => e.herkunft === 'zusammengefuehrt').length;
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toMatchObject({ ok: true, noch_nachzulesen: 0 });
    const amKopf = lesungen('e1').filter((e) => e.herkunft === 'zusammengefuehrt');
    expect(amKopf.length).toBe(vorher + 1);
    expect(modell.gefragt).toEqual([]);
    // Mit dem Hinweis auf die fehlenden Seiten (1, 2, 3, 8, 9).
    expect((amKopf[amKopf.length - 1].befunde as { text: string }[]).map((b) => b.text))
      .toContain('Laut den Seitenzahlen fehlen die Seiten 4 bis 7.');
  });

  it('nimmt den Vorschlag der Regeln, wenn das Modell ausfaellt, und vermerkt nur die Koepfe', async () => {
    eingVordruck();
    modell.zusammen = null;
    const stellen = () => JSON.stringify(db.tabellen.beleg.map((z) => [z.id, z.teil_von, z.seite, z.seitenzahl]));
    const vorher = stellen();

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);

    expect(ergebnis).toMatchObject({ quelle: 'regeln', dokumente: 2, geaendert: 0, nachzulesen: [], vollstaendig: true });
    expect(stellen()).toBe(vorher);
    expect(zeile('e1').anschluss_grund).toBe('zusammengefuegt');
    expect(zeile('e8').anschluss_grund).toBe('zusammengefuegt');
    expect(vermerke[0]).toMatchObject({ quelle: 'regeln', grund_regeln: 'Nachbau: ausgefallen' });
  });

  it('nimmt den Vorschlag der Regeln, wenn das Modell ein Blatt vergisst', async () => {
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04']);
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    expect(ergebnis).toMatchObject({ quelle: 'regeln', geaendert: 0 });
    expect(vermerke[0].grund_regeln).toBe('Die Antwort nennt 4 von 5 Blättern.');
  });

  it('fuegt kein zweites Mal zusammen, und ein Modellausfall beim zweiten Anstoss kippt nichts zurueck', async () => {
    // Darf nicht (Durchsicht, 4).
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    modell.zusammen = null;
    expect(await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk)).toBeNull();
    expect(modell.nachrichten).toHaveLength(1);
    expect(zeile('e8')).toMatchObject({ teil_von: 'e1' });
    expect(vermerke).toHaveLength(1);
  });

  it('laesst bei zwei gleichzeitigen Anstoessen nie einen Kreis ohne Kopf zurueck', async () => {
    // Darf nicht (Durchsicht, 5). Zwei Laeufe mit verschiedenen Antworten
    // laufen verschraenkt; geschrieben wird bedingt.
    for (const i of [1, 2]) {
      lege(`p${i}`, { dokumentart: 'mietvertrag' });
      lies(`p${i}`, `# Abschnitt ${i}\n\nText ohne Seitenzahl.`, 'mietvertrag', 'mietvertrag');
    }
    const antworten = [antwortDesModells(['B01', 'B02']), antwortDesModells(['B02', 'B01'])];
    let n = 0;
    modell.zusammen = null;
    const echt = modell;
    Object.defineProperty(echt, 'zusammen', { get: () => antworten[n++ % 2], configurable: true });
    const [x, y] = await Promise.all([
      fuegeZusammenNachDemLesen(db.als(), 'p2', vermerk),
      fuegeZusammenNachDemLesen(db.als(), 'p2', vermerk),
    ]);
    Object.defineProperty(echt, 'zusammen', { value: null, writable: true, configurable: true });
    const koepfe = db.tabellen.beleg.filter((z) => z.teil_von === null);
    expect(koepfe.length).toBeGreaterThanOrEqual(1);
    for (const z of db.tabellen.beleg) {
      if (z.teil_von !== null) expect(zeile(z.teil_von as string).teil_von).toBeNull();
    }
    expect([x?.vollstaendig, y?.vollstaendig]).toContain(true);
  });

  it('legt eine Mieterhoehung nicht in den Vertrag, auch wenn das Modell es will', async () => {
    lege('v1', { dokumentart: 'mietvertrag' });
    lies('v1', '# § 1 Mietsache\n\nVermietet wird im Obergeschoss.\n\nSeite 1 von 1', 'mietvertrag', 'mietvertrag',
      { einheit_lage: 'Obergeschoss' });
    lege('b1', { dokumentart: 'mietanpassung' });
    lies('b1', 'Sehr geehrter Herr Beispiel,\n\nwir bitten um Zustimmung zur Erhöhung.', 'mietanpassung', 'mietanpassung');
    modell.zusammen = antwortDesModells(['B01', 'B02']);

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'b1', vermerk);

    expect(ergebnis).toMatchObject({ quelle: 'modell', dokumente: 2, geaendert: 0 });
    expect(zeile('b1')).toMatchObject({ teil_von: null });
    expect(vermerke[0].verstoesse).toEqual([{ grenze: 'art', blaetter: ['v1', 'b1'] }]);
  });

  it('legt nie Blaetter zweier Wohnungen in ein Dokument', async () => {
    lege('og', { dokumentart: 'mietvertrag' });
    lies('og', '# § 1 Mietsache\n\nSeite 1 von 2', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Obergeschoss' });
    lege('eg', { dokumentart: 'mietvertrag' });
    lies('eg', '# Mietvertrag\n\n# § 1 Mieträume', 'mietvertrag', 'mietvertrag', { einheit_lage: 'Erdgeschoss' });
    modell.zusammen = antwortDesModells(['B01', 'B02']);

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'eg', vermerk);

    expect(ergebnis).toMatchObject({ dokumente: 2, geaendert: 0 });
    expect(zeile('eg')).toMatchObject({ teil_von: null });
    expect(vermerke[0].verstoesse).toContainEqual({ grenze: 'wohnung', blaetter: ['og', 'eg'] });
  });

  it('macht die niedrigste gedruckte Seite zum Kopf, auch wenn das Modell anders ordnet', async () => {
    // Darf nicht (Durchsicht, 7).
    for (const i of [1, 2, 3]) {
      lege(`p${i}`, { dokumentart: 'mietvertrag' });
      lies(`p${i}`, `# § ${i}\n\nText\n\nSeite ${i} von 3`, 'mietvertrag', 'mietvertrag', { einheit_lage: 'OG' });
    }
    modell.zusammen = antwortDesModells(['B03', 'B01', 'B02']);
    await fuegeZusammenNachDemLesen(db.als(), 'p3', vermerk);
    expect(zeile('p1')).toMatchObject({ teil_von: null, seite: 1, seitenzahl: 3 });
    expect(zeile('p2')).toMatchObject({ teil_von: 'p1', seite: 2 });
    expect(zeile('p3')).toMatchObject({ teil_von: 'p1', seite: 3 });
  });

  it('trennt, was das Modell trennt, und gibt dem abgetrennten Blatt seine eigene Lesung zurueck', async () => {
    eingVordruck();
    // Das Modell trennt Seite 3 ab (erfunden): sie wird ein Dokument fuer sich.
    modell.zusammen = antwortDesModells(['B01', 'B02'], ['B03'], ['B04', 'B05']);

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);

    expect(ergebnis).toMatchObject({ quelle: 'modell', dokumente: 3, geaendert: 2, nachzulesen: [] });
    expect(zeile('e3')).toMatchObject({ teil_von: null, seite: 1, seitenzahl: 1, anschluss_grund: 'zusammengefuegt' });
    expect(zeile('e1')).toMatchObject({ seitenzahl: 2 });
    // Seite 3 traegt ihre eigene Einordnung (`sonstiges`) und hat keinen
    // Fragebogen: ihre Lesung als Mietvertragsseite gilt nicht mehr fuer sie.
    const eigene = lesungen('e3');
    expect(eigene[eigene.length - 1].herkunft).toBe('nur-eingeordnet');
  });

  it('laesst bestaetigte, uebernommene, art-bestaetigte, abgespaltene und angefasste Dokumente aus', async () => {
    // Darf nicht (Durchsicht, 6): ein automatisch uebernommenes Dokument
    // behaelt Kopf, Haus und Vermerk.
    eingVordruck();
    lege('fest', { dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: 'o1' });
    lies('fest', '# § 1 Mietsache\n\nVermietet wird.', 'mietvertrag', 'mietvertrag');
    lege('auto', { dokumentart: 'mietvertrag', automatisch_uebernommen_am: '2026-10-05T09:00:00Z', objekt_id: 'o1' });
    lies('auto', 'Automatisch übernommen.\n\nSeite 1 von 2', 'mietvertrag', 'mietvertrag');
    lege('los', { dokumentart: 'mietvertrag', anschluss_grund: 'von_hand_geloest' });
    lies('los', '# § 2 Mietzeit\n\nDas Mietverhältnis beginnt.', 'sonstiges', 'mietvertrag');
    lege('art', { dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag' });
    lies('art', 'Anlage zum Vertrag.', 'sonstiges', 'mietvertrag');
    lege('entw', { dokumentart: 'rechnung', entwurf_geaendert_am: '2026-10-05T09:00:00Z' });
    lies('entw', 'Rechnung mit Entwurf.', 'rechnung', 'rechnung');
    lege('hinw', { dokumentart: 'rechnung', hinweis_antworten: { a: 1 } });
    lies('hinw', 'Rechnung mit Antwort.', 'rechnung', 'rechnung');
    // Die juengste Lesung gehoert zu e9: sie hat die Station fertig gemacht.
    lies('e9', `# § 23 Sonstige Vereinbarungen (Fortsetzung)\n\n9`, 'sonstiges', null);
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03'], ['B04', 'B05']);

    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);

    expect(ergebnis).toMatchObject({ blaetter: 5 });
    for (const text of ['Vermietet wird.', 'Automatisch übernommen.', 'Anlage zum Vertrag.', 'Rechnung mit']) {
      expect(modell.nachrichten[0]).not.toContain(text);
    }
    expect(zeile('auto')).toMatchObject({ teil_von: null, objekt_id: 'o1', anschluss_grund: null });
    expect(zeile('fest')).toMatchObject({ teil_von: null, vom_nutzer_geprueft: true });
  });

  it('tut nichts, solange ein Blatt der Station nicht fertig ist', async () => {
    eingVordruck();
    lege('neu');
    modell.zusammen = antwortDesModells(['B01']);
    expect(await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk)).toBeNull();
    expect(modell.nachrichten).toEqual([]);
  });

  it('tut nichts, wenn ein schon gelesenes Blatt noch einmal angestossen wird', async () => {
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    expect(await fuegeZusammenNachDemLesen(db.als(), 'e2', vermerk)).toBeNull();
    expect(modell.nachrichten).toEqual([]);
  });

  it('fragt das Modell ueber der Obergrenze in Stuecken, die Naht im naechsten Stueck', async () => {
    // Bis zum 2026-11-09 galt hier der Vorschlag der Regeln, ohne Modell
    // (Durchsicht, 8). Seit ADR 0478 (Issue #1608) geht der Stapel in
    // Stuecken von hoechstens 60 Blaettern ans Modell.
    for (let i = 0; i < 61; i += 1) {
      lege(`r${i}`, { dokumentart: 'rechnung' });
      lies(`r${i}`, i === 60 ? 'Fortsetzung\n\nSumme der Leistungen' : `Rechnung\n\nRechnungsnummer: B-${1000 + i}`, 'rechnung', 'rechnung');
    }
    // Erstes Stueck: jedes Blatt fuer sich. Zweites: die fuenf Blaetter von
    // der Naht und das eine danach; die letzten beiden gehoeren zusammen.
    modell.antwortFuer = (n) => n === 1
      ? JSON.stringify({ dokumente: Array.from({ length: 60 }, (_, i) => ({ blaetter: [`B${String(i + 1).padStart(2, '0')}`], grund: 'x' })) })
      : JSON.stringify({ dokumente: [
        ...['B01', 'B02', 'B03', 'B04'].map((k) => ({ blaetter: [k], grund: 'x' })),
        { blaetter: ['B05', 'B06'], grund: 'x' },
      ] });
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'r60', vermerk);
    expect(modell.nachrichten).toHaveLength(2);
    expect(JSON.parse(modell.nachrichten[1]).blaetter).toHaveLength(6);
    expect(ergebnis).toMatchObject({ quelle: 'modell', dokumente: 60 });
    expect(vermerke[0].stuecke).toEqual([
      { blaetter: 60, quelle: 'modell', grund: null },
      { blaetter: 6, quelle: 'modell', grund: null },
    ]);
  });

  it('nimmt fuer ein Stueck ohne brauchbare Antwort den Vorschlag der Regeln', async () => {
    for (let i = 0; i < 61; i += 1) {
      lege(`r${i}`, { dokumentart: 'rechnung' });
      lies(`r${i}`, `Rechnung\n\nRechnungsnummer: B-${1000 + i}`, 'rechnung', 'rechnung');
    }
    modell.zusammen = null;
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'r60', vermerk);
    expect(modell.nachrichten).toHaveLength(2);
    expect(ergebnis).toMatchObject({ quelle: 'regeln', dokumente: 61 });
    expect(vermerke[0].grund_regeln).toBe('61 Blätter, höchstens 60 gehen an das Modell.');
  });

  it('schreibt nach einem Schreibfehler nichts zurueck, und der naechste Anstoss setzt fort', async () => {
    // Bis zur dritten Durchsicht vom 2026-10-05 stand hier: nach dem Fehler
    // wird alles zurueckgeschrieben. Der Rueckweg konnte mit einem zweiten
    // Anstoss eine Kette bauen; seitdem bleibt das Geschriebene stehen, ohne
    // Kette, und der naechste Leseanstoss vollendet es.
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    // Das Umschreiben von Seite 9 scheitert einmal.
    let einmal = true;
    db.scheitert = (tabelle, art, nutzlast, treffer) => {
      if (einmal && tabelle === 'beleg' && art === 'update' && treffer.some((z) => z.id === 'e9')
        && nutzlast !== null && nutzlast.teil_von === 'e1') {
        einmal = false;
        return 'Leitung weg';
      }
      return null;
    };

    expect(await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk)).toMatchObject({ vollstaendig: false });
    // Halb geschrieben, ohne Kette: e1 ist Kopf mit Vermerk, e8 haengt noch nicht daran.
    expect(zeile('e1')).toMatchObject({ teil_von: null, anschluss_grund: 'zusammengefuegt' });
    for (const z of db.tabellen.beleg) if (z.teil_von !== null) expect(zeile(z.teil_von as string).teil_von).toBeNull();

    // Der naechste Anstoss setzt fort: ein Dokument, lueckenlos, jeder Kopf mit Vermerk.
    expect(await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk)).toMatchObject({ vollstaendig: true });
    expect(db.tabellen.beleg.map((z) => [z.id, z.teil_von, z.seite])).toEqual([
      ['e1', null, 1], ['e2', 'e1', 2], ['e3', 'e1', 3], ['e8', 'e1', 4], ['e9', 'e1', 5],
    ]);
    expect(verstoesstGegenDenStand()).toEqual([]);
  });
});

describe('Die Reihenfolge eines gemischten Stapels (Festlegung von Lasse, 2026-10-05)', () => {
  it('nimmt die Fotos nach Aufnahmezeit und laesst die PDF zunaechst fuer sich', async () => {
    // Abgelegt in fremder Reihenfolge, fotografiert der Reihe nach: die Regeln
    // verbinden den Vertrag, die PDF steht fuer sich.
    lege('pdf', { dokumentart: 'mietvertrag', original_dateiname: 'scan.pdf', datei_pfad: `${NUTZER}/eingang/pdf.pdf` });
    lies('pdf', 'Seite 2 von 2\n\nFortsetzung eines anderen Vertrags.', 'mietvertrag', 'mietvertrag');
    lege('s2', { dokumentart: 'mietvertrag', aufgenommen_am: '2026-09-18T17:47:40Z' });
    lies('s2', '# § 2\n\nSeite 2 von 2', 'mietvertrag', 'mietvertrag');
    lege('s1', { dokumentart: 'mietvertrag', aufgenommen_am: '2026-09-18T17:47:30Z' });
    lies('s1', '# § 1\n\nSeite 1 von 2', 'mietvertrag', 'mietvertrag');
    modell.zusammen = null;
    await fuegeZusammenNachDemLesen(db.als(), 's1', vermerk);
    expect(vermerke[0].regelvorschlag).toEqual([['s1', 's2'], ['pdf']]);
  });
});

// --- Der Zaehler -------------------------------------------------------------------

describe('Der Zaehler je Station', () => {
  it('zaehlt gelesen, gescheitert und offen nach der juengsten Lesung', async () => {
    eingVordruck();
    lege('offen');
    lege('kaputt');
    db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'kaputt', herkunft: 'modellfehler', fehler: 'x', erstellt_am: db.jetzt() });
    lege('abgelehnt');
    db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'abgelehnt', herkunft: 'abgelehnt', fehler: 'kein Beleg', erstellt_am: db.jetzt() });
    lege('ohne', { erklaerte_art: null });

    const stand = await ladeLesestand(db.als());

    expect(stand).toEqual({
      ok: true,
      stationen: [{
        stufe: 'mietvertrag', insgesamt: 8, gelesen: 6, gescheitert: 1, offen: 1, wird_gelesen: 0, nicht_lesbar: [],
        // ADR 0420: kein Blatt im Ausfall, kein nicht lesbares Dokument.
        ausgefallen: [], nicht_lesbar_dokumente: [],
        offene_blaetter: [
          { beleg_id: 'offen', zustand: 'ungelesen', naechster_versuch: null },
          { beleg_id: 'kaputt', zustand: 'gescheitert', naechster_versuch: null },
        ],
        zusammengefuegt: false,
        nachzulesen: [], noch_nachzulesen: 0, nicht_nachgelesen: 0, zu_gross: false, fertig: false,
        // ADR 0326: ohne Zeitpunkt des Abschickens keine Restzeit.
        zustand: 'lesen', restzeit: null,
        // #904, #1150: abgeschickt ist sie, die Zeile in upload_abschluss steht.
        abgeschickt: true, abgeschickt_am: null,
      }],
    });
  });

  // ADR 0326, Punkt 3 und 4; Issue #904. Mit der echten Uhr, weil der
  // Lesestand sie nimmt: Zeitpunkte relativ zu jetzt.
  it('nennt den Zustand der Station und die Restzeit aus dem Durchsatz dieses Laufs', async () => {
    const jetzt = Date.now();
    const vor = (s: number) => new Date(jetzt - s * 1000).toISOString();
    db.tabellen.upload_abschluss[0].abgeschlossen_am = vor(100);
    // Vier Blaetter in 100 s fertig, je 25 s; sechs offen.
    for (const [i, s] of [80, 60, 40, 20].entries()) {
      lege(`g${i}`, { erstellt_am: vor(200) });
      db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: `g${i}`, herkunft: 'modell', fehler: null, erstellt_am: vor(s) });
    }
    for (let i = 0; i < 6; i += 1) lege(`o${i}`, { erstellt_am: vor(200) });

    // Vier zugleich, wie bis ADR 0489 fuer jede Station: dann reichen vier
    // fertige Blaetter fuer eine Zahl.
    stelleLesetakt(undefined, { blaetter_zugleich: 4, bytes_zugleich: 48 * 1024 * 1024 });
    const stand = await ladeLesestand(db.als());
    stelleLesetakt();
    // Sechs zu je 25 s und danach 16 s und 1 s je Blatt der Station
    // (ADR 0501, zehn Blaetter): 176 s, als Spanne 2 bis 4 Minuten.
    expect(stand.ok && stand.stationen[0]).toMatchObject({
      gelesen: 4, offen: 6, zustand: 'lesen', restzeit: { von_minuten: 2, bis_minuten: 4 },
    });
  });

  // ADR 0489: liest das Konto mehr als vier zugleich, wartet die Zahl auf
  // eine volle Runde, hoechstens auf alle Blaetter des Laufs.
  it('wartet mit der Restzeit auf eine Runde, so viele, wie das Konto zugleich liest (ADR 0489)', async () => {
    const jetzt = Date.now();
    const vor = (s: number) => new Date(jetzt - s * 1000).toISOString();
    db.tabellen.upload_abschluss[0].abgeschlossen_am = vor(100);
    for (const [i, s] of [80, 60, 40, 20].entries()) {
      lege(`g${i}`, { erstellt_am: vor(200) });
      db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: `g${i}`, herkunft: 'modell', fehler: null, erstellt_am: vor(s) });
    }
    for (let i = 0; i < 6; i += 1) lege(`o${i}`, { erstellt_am: vor(200) });

    stelleLesetakt(undefined, { blaetter_zugleich: 8, bytes_zugleich: 48 * 1024 * 1024 });
    const acht = await ladeLesestand(db.als());
    stelleLesetakt();
    expect(acht.ok && acht.stationen[0]).toMatchObject({ gelesen: 4, offen: 6, zustand: 'lesen', restzeit: null });
  });

  // ADR 0489: das Abschicken zaehlt nur das erste Mal (ADR 0080). Laedt der
  // Vermieter spaeter in dieselbe Station, misst der Durchsatz ab dem Beginn
  // dieses Laufs, nicht ab dem ersten Hochladen.
  it('misst den Durchsatz ab dem Beginn des Laufs, den der Server sich merkt (ADR 0489)', async () => {
    const jetzt = Date.now();
    const vor = (s: number) => new Date(jetzt - s * 1000).toISOString();
    db.tabellen.upload_abschluss[0].abgeschlossen_am = '2026-11-09T14:39:51Z';
    // Hochgeladen vor 400 s, gelesen ab vor 100 s: vier in 100 s, je 25 s.
    for (const [i, s] of [80, 60, 40, 20].entries()) {
      lege(`g${i}`, { erstellt_am: vor(400) });
      db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: `g${i}`, herkunft: 'modell', fehler: null, erstellt_am: vor(s) });
    }
    for (let i = 0; i < 6; i += 1) lege(`o${i}`, { erstellt_am: vor(400) });

    const takt = stelleLesetakt(undefined, { blaetter_zugleich: 4, bytes_zugleich: 48 * 1024 * 1024 });
    const ohne = await ladeLesestand(db.als());
    takt.merkeLaufbeginn(NUTZER, 'mietvertrag', jetzt - 100_000);
    const mit = await ladeLesestand(db.als());
    stelleLesetakt();
    // Ohne Beginn ab dem Hochladen: 400 s fuer vier, 100 s je Blatt, sechs
    // offen und 26 s danach (ADR 0501): 626 s, als Spanne 8 bis 14 Minuten.
    expect(ohne.ok && ohne.stationen[0].restzeit).toEqual({ von_minuten: 8, bis_minuten: 14 });
    // Mit Beginn: 25 s je Blatt, wie oben.
    expect(mit.ok && mit.stationen[0].restzeit).toEqual({ von_minuten: 2, bis_minuten: 4 });
  });

  // #904, Nachpruefung vom 2026-10-15 (#1150): eine Station ohne Abschluss
  // liest niemand; die Oberflaeche erkennt sie an `abgeschickt`.
  it('sagt, ob und wann die Station abgeschickt ist', async () => {
    lege('o');
    db.tabellen.upload_abschluss[0].abgeschlossen_am = '2026-10-15T09:00:00Z';
    const ab = await ladeLesestand(db.als());
    expect(ab.ok && ab.stationen[0]).toMatchObject({ abgeschickt: true, abgeschickt_am: '2026-10-15T09:00:00Z' });

    db.tabellen.upload_abschluss.length = 0;
    const nicht = await ladeLesestand(db.als());
    expect(nicht.ok && nicht.stationen[0]).toMatchObject({ abgeschickt: false, abgeschickt_am: null, restzeit: null });
  });

  it('nennt "wird geschaetzt", solange weniger als vier Blaetter fertig sind', async () => {
    const jetzt = Date.now();
    const vor = (s: number) => new Date(jetzt - s * 1000).toISOString();
    db.tabellen.upload_abschluss[0].abgeschlossen_am = vor(100);
    lege('g', { erstellt_am: vor(200) });
    db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'g', herkunft: 'modell', fehler: null, erstellt_am: vor(50) });
    lege('o', { erstellt_am: vor(200) });

    const stand = await ladeLesestand(db.als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ zustand: 'lesen', restzeit: null });
  });

  // ADR 0310: endgueltig gescheitert haelt die Station nicht an; ADR 0311:
  // was der Server gerade liest, schon.
  it('zaehlt ein endgueltig gescheitertes Blatt als offenen Punkt und nicht als offen', async () => {
    eingVordruck();
    // Die Reihe hat aufgegeben (Migration 0098).
    lege('kaputt', { lesen_aufgegeben_am: '2026-09-29T09:30:00Z' });
    for (let i = 0; i < 4; i += 1) {
      db.tabellen.beleg_extraktion.push({ id: randomUUID(), beleg_id: 'kaputt', herkunft: 'modellfehler', fehler: 'x', erstellt_am: db.jetzt() });
    }
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    await fuegeZusammenNachDemLesen(db.als(), 'e1', vermerk, { ohneTor: true });
    neuGelesen();
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toMatchObject({ ok: true, noch_nachzulesen: 0 });

    const stand = await ladeLesestand(db.als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({
      gescheitert: 0, offen: 0, wird_gelesen: 0, nicht_lesbar: ['kaputt'], zusammengefuegt: true, fertig: true,
      offene_blaetter: [{ beleg_id: 'kaputt', zustand: 'aufgegeben', naechster_versuch: null }],
    });
    // Es bleibt ein Dokument fuer sich, ohne Vermerk.
    expect(db.tabellen.beleg.find((z) => z.id === 'kaputt')).toMatchObject({ teil_von: null, anschluss_grund: null });
  });

  it('haelt die Station an, solange der Server ein Blatt liest', async () => {
    eingVordruck();
    lege('liest', { lesen_seit: new Date().toISOString() });
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);

    expect(await fuegeZusammenNachDemLesen(db.als(), 'e1', vermerk, { ohneTor: true })).toBeNull();
    const stand = await ladeLesestand(db.als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({ wird_gelesen: 1, offen: 0, fertig: false });
  });
});

// --- Zweite Durchsicht vom 2026-10-05 ------------------------------------------------

/**
 * Was nach jedem Zusammenfuegen gelten muss, gleich wie verschraenkt: kein Blatt
 * haengt an einem angehaengten Blatt (Kette), keines an einem, das es nicht
 * gibt, jedes Dokument hat einen Kopf (kein Kreis), jeder Kopf traegt den
 * Vermerk, und die angehaengten Blaetter eines Kopfes tragen die Seiten 2 bis n.
 */
function verstoesstGegenDenStand(): string[] {
  const nachId = new Map(db.tabellen.beleg.map((z) => [z.id as string, z]));
  const fehler: string[] = [];
  for (const z of db.tabellen.beleg) {
    if (z.teil_von === null) {
      if (z.anschluss_grund !== 'zusammengefuegt') fehler.push(`Kopf ohne Vermerk: ${z.id}`);
      const seiten = db.tabellen.beleg.filter((b) => b.teil_von === z.id).map((b) => b.seite as number).sort((a, b) => a - b);
      if (seiten.some((n, i) => n !== i + 2)) fehler.push(`Seiten an ${z.id}: ${seiten.join(',')}`);
      if (z.seitenzahl !== seiten.length + 1) fehler.push(`Seitenzahl an ${z.id}: ${z.seitenzahl} statt ${seiten.length + 1}`);
      continue;
    }
    const kopf = nachId.get(z.teil_von as string);
    if (kopf === undefined) fehler.push(`haengt an nichts: ${z.id}`);
    else if (kopf.teil_von !== null) fehler.push(`Kette: ${z.id} -> ${kopf.id} -> ${kopf.teil_von}`);
  }
  if (db.tabellen.beleg.length > 0 && !db.tabellen.beleg.some((z) => z.teil_von === null)) fehler.push('kein Kopf');
  return fehler;
}

/** s1 Kopf mit s2 und s3, s4 fuer sich; jedes Blatt ohne Merkmal. */
function vierBlaetter(): void {
  lege('s1', { dokumentart: 'mietvertrag', seitenzahl: 3 });
  lege('s2', { dokumentart: 'mietvertrag', teil_von: 's1', seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
  lege('s3', { dokumentart: 'mietvertrag', teil_von: 's1', seite: 3, seitenzahl: null, anschluss_grund: 'gliederung' });
  lege('s4', { dokumentart: 'mietvertrag' });
  for (const id of ['s1', 's2', 's3', 's4']) lies(id, `# Abschnitt ${id}\n\nText ohne Zahl.`, 'mietvertrag', 'mietvertrag');
}

const nachTakten = async <T>(takte: number, f: () => Promise<T>): Promise<T> => {
  for (let i = 0; i < takte; i += 1) await Promise.resolve();
  return f();
};

describe('Zwei Anstoesse am selben Stapel (zweite Durchsicht, A)', () => {
  it('hinterlaesst keine Kette, wenn der zweite vor dem ersten liest und nach ihm schreibt', async () => {
    // Fall P der Durchsicht: Wiederholung nach einer Zeitueberschreitung. Vorher
    // schob der zweite die Zeile, die er nicht schreiben konnte, trotzdem in
    // seinen Rueckweg und setzte s2 zurueck an s1: s3 -> s2 -> s1.
    vierBlaetter();
    modell.zusammen = antwortDesModells(['B02', 'B03'], ['B01'], ['B04']);
    modell.warten = (n) => (n === 2 ? 3000 : 0);
    const [x, y] = await Promise.all([
      fuegeZusammenNachDemLesen(db.als(), 's4', vermerk),
      fuegeZusammenNachDemLesen(db.als(), 's4', vermerk),
    ]);
    expect(verstoesstGegenDenStand()).toEqual([]);
    expect(zeile('s2')).toMatchObject({ teil_von: null, seitenzahl: 2, anschluss_grund: 'zusammengefuegt' });
    expect(zeile('s3')).toMatchObject({ teil_von: 's2', seite: 2 });
    expect(zeile('s1')).toMatchObject({ teil_von: null, seitenzahl: 1 });
    expect([x?.vollstaendig, y?.vollstaendig]).toEqual([true, true]);
  });

  it('hinterlaesst bei gleicher Antwort und jedem Versatz dasselbe Ergebnis wie ein Anstoss', async () => {
    // Fall N der Durchsicht, Versatz 0 bis 3 Takte.
    for (const versatz of [0, 1, 2, 3, 5, 8]) {
      db = new Nachbau();
      db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
      vierBlaetter();
      modell.zusammen = antwortDesModells(['B02', 'B03'], ['B01'], ['B04']);
      await Promise.all([
        fuegeZusammenNachDemLesen(db.als(), 's4', vermerk),
        nachTakten(versatz, () => fuegeZusammenNachDemLesen(db.als(), 's4', vermerk)),
      ]);
      expect(verstoesstGegenDenStand()).toEqual([]);
      expect(db.tabellen.beleg.map((z) => [z.id, z.teil_von, z.seite])).toEqual([
        ['s1', null, 1], ['s2', null, 1], ['s3', 's2', 2], ['s4', null, 1],
      ]);
    }
  });

  it('haelt im Zufallslauf mit verschiedenen und gleichen Antworten jede Zusage', async () => {
    // Wie in der Durchsicht: 400 Laeufe, Ausgangslage, Antworten und Versatz
    // zufaellig, aber fest gesaet. Vorher fehlte in 400 von 400 der Vermerk.
    let saat = 12345;
    const zufall = (n: number) => {
      saat = (saat * 1103515245 + 12345) & 0x7fffffff;
      return saat % n;
    };
    const ids = ['s1', 's2', 's3', 's4', 's5'];
    const verstoesse: string[] = [];
    for (let lauf = 0; lauf < 400; lauf += 1) {
      db = new Nachbau();
      db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
      let kopf: string | null = null;
      let seite = 1;
      for (const id of ids) {
        if (kopf === null || zufall(2) === 0) {
          kopf = id;
          seite = 1;
          lege(id, { dokumentart: 'mietvertrag' });
        } else {
          seite += 1;
          lege(id, { dokumentart: 'mietvertrag', teil_von: kopf, seite, seitenzahl: null, anschluss_grund: 'gliederung' });
        }
      }
      for (const z of db.tabellen.beleg) {
        if (z.teil_von === null) z.seitenzahl = db.tabellen.beleg.filter((b) => b.teil_von === z.id).length + 1;
      }
      for (const id of ids) lies(id, `# Abschnitt ${id}\n\nText ohne Zahl.`, 'mietvertrag', 'mietvertrag');
      const teile = () => {
        const reihe = [...ids].sort(() => zufall(3) - 1);
        const dokumente: string[][] = [[]];
        for (const id of reihe) {
          if (zufall(3) === 0 && dokumente[dokumente.length - 1].length > 0) dokumente.push([]);
          dokumente[dokumente.length - 1].push(`B0${ids.indexOf(id) + 1}`);
        }
        return antwortDesModells(...dokumente);
      };
      const erste = teile();
      const zweite = lauf % 2 === 0 ? erste : teile();
      modell.antwortFuer = (n) => (n === 1 ? erste : zweite);
      const warten = zufall(6);
      modell.warten = (n) => (n === 2 ? warten : 0);
      const versatz = zufall(5);
      await Promise.all([
        fuegeZusammenNachDemLesen(db.als(), 's5', vermerk),
        nachTakten(versatz, () => fuegeZusammenNachDemLesen(db.als(), 's5', vermerk)),
      ]);
      verstoesse.push(...verstoesstGegenDenStand().map((v) => `Lauf ${lauf}: ${v}`));
    }
    expect(verstoesse).toEqual([]);
  });
});

/** Ketten, Kreise und verwaiste Blaetter — was auch mitten in einem abgebrochenen Stand nie sein darf. */
function ohneKetteUndKreis(): string[] {
  const nachId = new Map(db.tabellen.beleg.map((z) => [z.id as string, z]));
  return db.tabellen.beleg.flatMap((z) => {
    if (z.teil_von === null) return [];
    const kopf = nachId.get(z.teil_von as string);
    if (kopf === undefined) return [`verwaist: ${z.id}`];
    return kopf.teil_von === null ? [] : [`Kette: ${z.id} -> ${kopf.id} -> ${kopf.teil_von}`];
  });
}

describe('Schreibfehler und zwei Anstoesse (dritte Durchsicht, A)', () => {
  it('baut im Minimalfall der Durchsicht keine Kette, und der naechste Anstoss vollendet', async () => {
    // s1 mit s2, dazu s3 und s4; beide Anstoesse dieselbe Antwort; der m-te
    // Schreibvorgang scheitert, der zweite Anstoss beginnt d Takte spaeter.
    // Vorher baute der Rueckweg in 78 von 4536 Faellen s2 -> s1 -> s3.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fehler: string[] = [];
    for (const gleich of [true, false]) {
      for (let m = 1; m <= 14; m += 1) {
        for (let d = 0; d <= 80; d += 1) {
          db = new Nachbau();
          db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
          lege('s1', { dokumentart: 'mietvertrag', seitenzahl: 2 });
          lege('s2', { dokumentart: 'mietvertrag', teil_von: 's1', seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
          lege('s3', { dokumentart: 'mietvertrag' });
          lege('s4', { dokumentart: 'mietvertrag' });
          for (const id of ['s1', 's2', 's3', 's4']) lies(id, `# Abschnitt ${id}\n\nText ohne Zahl.`, 'mietvertrag', 'mietvertrag');
          const a1 = antwortDesModells(['B03', 'B01'], ['B02'], ['B04']);
          const a2 = gleich ? a1 : antwortDesModells(['B02', 'B04'], ['B03'], ['B01']);
          modell.nachrichten.length = 0;
          modell.antwortFuer = (n) => (n === 1 ? a1 : a2);
          let n = 0;
          db.scheitert = (tabelle, art) => {
            if (tabelle !== 'beleg' || art !== 'update') return null;
            n += 1;
            return n === m ? 'Leitung weg' : null;
          };
          await Promise.all([
            fuegeZusammenNachDemLesen(db.als(), 's4', vermerk),
            nachTakten(d, () => fuegeZusammenNachDemLesen(db.als(), 's4', vermerk)),
          ]);
          db.scheitert = () => null;
          fehler.push(...ohneKetteUndKreis().map((f) => `gleich=${gleich} m=${m} d=${d}: ${f}`));
          await fuegeZusammenNachDemLesen(db.als(), 's4', vermerk);
          fehler.push(...verstoesstGegenDenStand().map((f) => `danach gleich=${gleich} m=${m} d=${d}: ${f}`));
        }
      }
    }
    expect(fehler.slice(0, 5)).toEqual([]);
  }, 60000);

  it('haelt im Zufallslauf mit Schreibfehlern jede Zusage, und ein Anstoss danach vollendet', async () => {
    // Wie die dritte Durchsicht: zwei oder drei Anstoesse, zufaellige
    // Verzoegerung, Antworten verschieden, gleich oder ausgefallen, 3 Prozent
    // der Schreibvorgaenge scheitern (die Haelfte davon kam an, nur die Antwort
    // ging verloren). Danach ein Anstoss ohne Fehler.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let saat = 777;
    const zufall = (n: number) => {
      saat = (saat * 1103515245 + 12345) & 0x7fffffff;
      return saat % n;
    };
    const fehler: string[] = [];
    for (let lauf = 0; lauf < 600; lauf += 1) {
      db = new Nachbau();
      db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
      const anzahl = 4 + zufall(4);
      const ids = Array.from({ length: anzahl }, (_, i) => `s${i + 1}`);
      let kopf: string | null = null;
      let seite = 1;
      for (const id of ids) {
        if (kopf === null || zufall(2) === 0) {
          kopf = id;
          seite = 1;
          lege(id, { dokumentart: 'mietvertrag' });
        } else {
          seite += 1;
          lege(id, { dokumentart: 'mietvertrag', teil_von: kopf, seite, seitenzahl: null, anschluss_grund: 'gliederung' });
        }
      }
      for (const z of db.tabellen.beleg) {
        if (z.teil_von === null) z.seitenzahl = db.tabellen.beleg.filter((b) => b.teil_von === z.id).length + 1;
      }
      for (const id of ids) lies(id, `# Abschnitt ${id}\n\nText ohne Zahl.`, 'mietvertrag', 'mietvertrag');
      const teile = (): string | null => {
        if (zufall(7) === 0) return null;
        const reihe = [...ids].sort(() => zufall(3) - 1);
        const dokumente: string[][] = [[]];
        for (const id of reihe) {
          if (zufall(3) === 0 && dokumente[dokumente.length - 1].length > 0) dokumente.push([]);
          dokumente[dokumente.length - 1].push(`B0${ids.indexOf(id) + 1}`);
        }
        return antwortDesModells(...dokumente);
      };
      const anstoesse = 2 + zufall(2);
      const gleich = zufall(3) === 0;
      const erste = teile();
      const antworten = Array.from({ length: anstoesse + 1 }, (_, i) => (gleich && i < anstoesse ? erste : teile()));
      const warten = antworten.map(() => (zufall(4) === 0 ? zufall(300) : zufall(40)));
      modell.nachrichten.length = 0;
      modell.antwortFuer = (n) => antworten[Math.min(n, antworten.length) - 1];
      modell.warten = (n) => warten[Math.min(n, warten.length) - 1];
      db.scheitert = (tabelle, art, nutzlast, treffer) => {
        if (tabelle !== 'beleg' || art !== 'update' || zufall(1000) >= 30) return null;
        if (zufall(2) === 0 && nutzlast) for (const t of treffer) Object.assign(t, nutzlast);
        return 'Leitung weg';
      };
      await Promise.all(Array.from({ length: anstoesse }, () => zufall(5) === 0 ? zufall(400) : zufall(20))
        .map((takte) => nachTakten(takte, () => fuegeZusammenNachDemLesen(db.als(), `s${anzahl}`, vermerk))));
      db.scheitert = () => null;
      fehler.push(...ohneKetteUndKreis().map((f) => `Lauf ${lauf}: ${f}`));
      modell.warten = () => 0;
      await fuegeZusammenNachDemLesen(db.als(), `s${anzahl}`, vermerk);
      fehler.push(...verstoesstGegenDenStand().map((f) => `Lauf ${lauf} danach: ${f}`));
    }
    expect(fehler.slice(0, 5)).toEqual([]);
  }, 60000);
});

describe('Der Lesestand und das Nachlesen (zweite Durchsicht, B)', () => {
  it('meldet aus der Datenbank, was nachzulesen ist, und ist erst danach zusammengefuegt', async () => {
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    // Die Antwort des Anstosses ist verloren (Tab zu): der Lesestand weiss es trotzdem.
    const vorher = await ladeLesestand(db.als());
    expect(vorher.ok && vorher.stationen[0]).toMatchObject({
      gelesen: 5, zusammengefuegt: false, nachzulesen: ['e1'], noch_nachzulesen: 2, fertig: false,
    });
    neuGelesen();
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toMatchObject({ ok: true, noch_nachzulesen: 0 });
    const nachher = await ladeLesestand(db.als());
    expect(nachher.ok && nachher.stationen[0]).toMatchObject({
      zusammengefuegt: true, nachzulesen: [], noch_nachzulesen: 0, nicht_nachgelesen: 0, fertig: true,
    });
  });

  it('gibt ein Blatt nach drei gescheiterten Versuchen auf, statt ohne Ende nachzulesen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    eingVordruck();
    modell.zusammen = antwortDesModells(['B01', 'B02', 'B03', 'B04', 'B05']);
    await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk);
    modell.antworten.set('mietvertrag', null);
    const antworten: unknown[] = [];
    for (let i = 0; i < 10; i += 1) {
      const a = await leseNachDemZusammenfuegen(db.als(), 'e1');
      antworten.push(a);
      if (a === null || (a as { ok: boolean }).ok) break;
      // Waehrend es scheitert, zaehlt das Blatt als gelesen und steht unter `nachzulesen`.
      const zwischen = await ladeLesestand(db.als());
      expect(zwischen.ok && zwischen.stationen[0]).toMatchObject({ gelesen: 5, gescheitert: 0, nachzulesen: ['e1'] });
    }
    // Zwei Blaetter, je drei Versuche, drei Blaetter je Anstoss: fuenf Anstoesse.
    expect(antworten).toHaveLength(5);
    expect(antworten[4]).toMatchObject({ ok: true, noch_nachzulesen: 0, nicht_nachgelesen: 2 });
    expect(lesungen('e8').filter((l) => String(l.fehler ?? '').startsWith('Nachlesen gescheitert: '))).toHaveLength(3);
    // Die eigene Lesung gilt wieder, als juengste; der Kopf hat seine vereinigte.
    expect(lesungen('e8').at(-1)).toMatchObject({ herkunft: 'nur-eingeordnet', fehler: null });
    expect(lesungen('e1').at(-1)).toMatchObject({ herkunft: 'zusammengefuehrt' });
    const stand = await ladeLesestand(db.als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({
      zusammengefuegt: true, nachzulesen: [], noch_nachzulesen: 0, nicht_nachgelesen: 2, fertig: true,
    });
    // Danach ist nichts mehr zu tun: der gewohnte Weg antwortet, ohne `noch_nachzulesen`.
    expect(await leseNachDemZusammenfuegen(db.als(), 'e1')).toBeNull();
    // Und ein Anstoss am letzten Blatt fuegt nichts noch einmal zusammen.
    expect(await fuegeZusammenNachDemLesen(db.als(), 'e9', vermerk)).toBeNull();
  });
});

describe('Kopf, Grenzen und Groesse (zweite Durchsicht, E bis G)', () => {
  it('ordnet erst nach der gedruckten Seite und prueft dann: Seite 5 vor Seite 1 schneidet nichts ab (E)', async () => {
    lege('p1', { dokumentart: 'mietvertrag' });
    lies('p1', '# Mietvertrag\n\n# § 1 Mietsache\n\nVermietet wird die Wohnung.\n\n1', 'mietvertrag', 'mietvertrag');
    lege('p5', { dokumentart: 'sonstiges' });
    lies('p5', '# § 9 Schlussbestimmungen\n\nAenderungen beduerfen der Schriftform.\n\n5', 'sonstiges', 'mietvertrag');
    modell.zusammen = antwortDesModells(['B02', 'B01']);
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'p5', vermerk);
    expect(ergebnis).toMatchObject({ quelle: 'modell', dokumente: 1 });
    expect(vermerke[0].verstoesse).toEqual([]);
    expect(zeile('p1')).toMatchObject({ teil_von: null, seitenzahl: 2 });
    expect(zeile('p5')).toMatchObject({ teil_von: 'p1', seite: 2 });
  });

  it('haelt die harten Grenzen auch im Rueckfall auf die Regeln (F)', async () => {
    // Die Regeln haben beim Lesen zwei Blaetter mit derselben gedruckten
    // Seite verbunden (ueber die Gliederung); das Modell faellt aus.
    lege('a', { dokumentart: 'mietvertrag', seitenzahl: 2 });
    lies('a', '# § 3 Mietzeit\n\nDas Mietverhaeltnis beginnt am Ersten des Monats und\n\n3', 'mietvertrag', 'mietvertrag');
    lege('b', { dokumentart: 'mietvertrag', teil_von: 'a', seite: 2, seitenzahl: null, anschluss_grund: 'gliederung' });
    lies('b', '# § 4 Kuendigung\n\nDie Kuendigung richtet sich nach dem Gesetz.\n\n3', 'mietvertrag', 'mietvertrag');
    modell.zusammen = null;
    await fuegeZusammenNachDemLesen(db.als(), 'b', vermerk);
    expect(vermerke[0]).toMatchObject({ quelle: 'regeln', regelvorschlag: [['a', 'b']], ergebnis: [['a'], ['b']] });
    expect(zeile('b')).toMatchObject({ teil_von: null, anschluss_grund: 'zusammengefuegt' });
    expect(verstoesstGegenDenStand()).toEqual([]);
  });

  it('fuegt eine Station mit mehr als 200 Blaettern nicht zusammen und sagt es (G)', async () => {
    for (let i = 0; i < 201; i += 1) {
      lege(`r${i}`, { dokumentart: 'rechnung' });
      lies(`r${i}`, `Rechnung\n\nRechnungsnummer: B-${1000 + i}`, 'rechnung', 'rechnung');
    }
    modell.zusammen = antwortDesModells();
    const ergebnis = await fuegeZusammenNachDemLesen(db.als(), 'r200', vermerk);
    expect(ergebnis).toMatchObject({ zu_gross: true, vollstaendig: false, dokumente: 0 });
    expect(modell.nachrichten).toEqual([]);
    expect(db.tabellen.beleg.some((z) => z.anschluss_grund === 'zusammengefuegt')).toBe(false);
    expect(vermerke[0]).toMatchObject({ zu_gross: true, blaetter: 201 });
    const stand = await ladeLesestand(db.als());
    expect(stand.ok && stand.stationen[0]).toMatchObject({
      insgesamt: 201, gelesen: 201, zusammengefuegt: false, zu_gross: true, fertig: true,
    });
  });
});

// --- Der Name von Hand -------------------------------------------------------------

describe('Der Name von Hand', () => {
  it('gilt nach dem Umbenennen in der Liste, und der Name nach der Regel steht daneben', async () => {
    eingVordruck();
    const antwort = await benenneVonHand(db.als(), 'e1', { name: '  Mietvertrag   EG 1998 ' });
    expect(antwort).toMatchObject({ ok: true, beleg_id: 'e1', name: 'Mietvertrag EG 1998', name_von_hand: true });
    const liste = await listeBelege(db.als());
    if (!liste.ok) throw new Error('Liste');
    const e1 = liste.belege.find((b) => b.id === 'e1');
    expect(e1).toMatchObject({ name: 'Mietvertrag EG 1998', name_von_hand: true, original_dateiname: 'e1.HEIC' });
    expect(e1?.name_nach_regel).not.toBe('Mietvertrag EG 1998');
  });

  it('setzt mit leerem Namen auf die Regel zurueck, im ganzen Dokument', async () => {
    eingVordruck();
    zeile('e2').name_von_hand = 'Aus der Zeit, als e2 Kopf war';
    await benenneVonHand(db.als(), 'e1', { name: 'Von Hand' });
    expect(zeile('e2').name_von_hand).toBeNull();
    const antwort = await benenneVonHand(db.als(), 'e1', { name: '' });
    expect(antwort).toMatchObject({ ok: true, name_von_hand: false });
    if (antwort.ok) expect(antwort.name).toBe(antwort.name_nach_regel);
    expect(zeile('e1').name_von_hand).toBeNull();
  });

  it('wandert nicht, wird aber gefunden, wenn ein anderes Blatt Kopf geworden ist', async () => {
    eingVordruck();
    zeile('e2').name_von_hand = 'Mietvertrag EG';
    const liste = await listeBelege(db.als());
    if (!liste.ok) throw new Error('Liste');
    expect(liste.belege.find((b) => b.id === 'e1')).toMatchObject({ name: 'Mietvertrag EG', name_von_hand: true });
  });

  it('weist ein angehaengtes Blatt, einen kaputten Rumpf und zu Langes ab', async () => {
    eingVordruck();
    expect(await benenneVonHand(db.als(), 'e2', { name: 'x' })).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(await benenneVonHand(db.als(), 'e1', null)).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await benenneVonHand(db.als(), 'e1', { name: 'x'.repeat(121) })).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'name' });
    expect(await benenneVonHand(db.als(), 'fehlt', { name: 'x' })).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(zeile('e1').name_von_hand).toBeNull();
  });
});

// --- Rueckseiten (ADR 0512, Issue #1722) -------------------------------------------

describe('Eine Rueckseite haengt an dem Blatt, das direkt davor aufgenommen ist (ADR 0512)', () => {
  const RECHNUNG = (seite: string) => `Stadtwerke Musterstadt\n\nJahresrechnung 2025\n\nRechnungsnummer: R-4711\nRechnungsdatum: 12.02.2026\n\n${seite}`;
  const KUNDENINFO = (zusatz = '') => 'Kundeninformation\n\n1. Fälligkeit: Der Betrag wird zum genannten Termin abgebucht.\n\n'
    + '11. Beispiel: Abnahmestelle in Musterstadt mit einer geographischen Höhe von 464 m.' + zusatz;
  const angaben = { rechnungsnummer: 'R-4711', rechnungsdatum: '2026-02-12', bruttobetrag: 812.4 };

  function stapel(sekundenRueckseite: number, zusatz = ''): void {
    lege('v', { dokumentart: 'rechnung', aufgenommen_am: '2026-11-15T09:00:00Z' });
    lies('v', RECHNUNG('Verbrauch Strom'), 'rechnung', 'rechnung', angaben);
    const t = new Date(Date.parse('2026-11-15T09:00:00Z') + sekundenRueckseite * 1000).toISOString();
    lege('r', { dokumentart: 'informationsblatt', aufgenommen_am: t });
    lies('r', KUNDENINFO(zusatz), 'informationsblatt', 'rechnung', {});
    const f = new Date(Date.parse(t) + 5000).toISOString();
    lege('f', { dokumentart: 'rechnung', aufgenommen_am: f });
    lies('f', RECHNUNG('Abwassergebühren'), 'rechnung', 'rechnung', angaben);
    modell.zusammen = antwortDesModells(['v'], ['r'], ['f']);
  }

  it('Vorderblatt, Rueckseite nach 5 Sekunden, Folgeblatt: ein Dokument aus drei Blaettern', async () => {
    stapel(5);
    await fuegeZusammenNachDemLesen(db.als(), 'f', vermerk);
    expect(zeile('v')).toMatchObject({ teil_von: null, seitenzahl: 3 });
    expect(zeile('r')).toMatchObject({ teil_von: 'v', seite: 2, anschluss_grund: 'rueckseite' });
    expect(zeile('f')).toMatchObject({ teil_von: 'v', seite: 3 });
    expect(verstoesstGegenDenStand()).toEqual([]);
  });

  it('nach mehr als 15 Sekunden ohne zweiten Hinweis bleibt sie allein', async () => {
    stapel(40);
    await fuegeZusammenNachDemLesen(db.als(), 'f', vermerk);
    expect(zeile('r').teil_von).toBeNull();
    expect(zeile('f')).toMatchObject({ teil_von: 'v' });
  });

  it('nach mehr als 15 Sekunden mit einem Verweis auf die Rechnung („umseitig“) haengt sie an', async () => {
    stapel(40, '\n\n5. Die umseitige Rechnung ist sofort fällig.');
    await fuegeZusammenNachDemLesen(db.als(), 'f', vermerk);
    expect(zeile('r')).toMatchObject({ teil_von: 'v', anschluss_grund: 'rueckseite' });
  });
});
