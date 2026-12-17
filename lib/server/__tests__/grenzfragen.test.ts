// Die Frage „Gehören diese beiden Seiten zusammen?“ am Server. ADR 0524, Issue #1777.
//
// Ohne Datenbank und ohne Modell, wie zusammenfuegen.test.ts: die Datenbank ist
// der Nachbau, das Textmodell antwortet, was der Fall vorgibt. Gerufen werden
// die echten Wege: `fuegeZusammenNachDemLesen`, dann `grenzfragenZu` und
// `beantworteGrenzfrage` wie die Route.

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
import { fuegeZusammenNachDemLesen } from '@/lib/server/zusammenfuegen';
import { beantworteGrenzfrage, grenzfragenZu } from '@/lib/server/grenzfragen';
import { listeBelege } from '@/lib/server/belege';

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

/** Eine Kennung in der Form, die das Verbinden verlangt, aus einem kurzen Namen. */
const I = (name: string) => `00000000-0000-4000-8000-${Buffer.from(name).toString('hex').padStart(12, '0')}`;

function lege(id: string, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, objekt_id: null, erklaerte_art: 'mietvertrag',
    datei_pfad: `${NUTZER}/eingang/${id}.heic`, original_dateiname: `${id}.HEIC`,
    dokumentart: 'mietvertrag', lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
    bruttobetrag_cent: null, nettobetrag_cent: null, erfassungsquelle: 'ocr', ocr_konfidenz: null,
    vom_nutzer_geprueft: false, teil_von: null, seite: 1, seitenzahl: 1, seiten_erwartet: null,
    anschluss_grund: null, aufgenommen_am: null, erstellt_am: db.jetzt(), name_von_hand: null,
    hinweis_antworten: null, hinweis_antworten_fassung: 0,
    ...teil,
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

function lies(belegId: string, text: string): void {
  db.tabellen.beleg_extraktion.push({
    id: randomUUID(), benutzer_id: NUTZER, beleg_id: belegId, herkunft: 'modell', modell: 'nachbau',
    rohantwort: { pages: [{ index: 0, markdown: text }], documentAnnotation: {} },
    einordnung_rohantwort: { pages: [{ index: 0, markdown: text }] },
    einordnung: { dokumentart: 'mietvertrag' },
    gelesen: {}, vorschlag: { form: 'mietvertrag' },
    befunde: [], konfidenz: 1, verankerung: null, fehler: null, erstellt_am: db.jetzt(),
  });
}

const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id) as Zeile;
const antwortDesModells = (...dokumente: string[][]) =>
  JSON.stringify({ dokumente: dokumente.map((blaetter) => ({ blaetter, grund: 'Nachbau' })) });

/**
 * Zwei Seiten eines Vertrags, gedruckt „Seite 1 von 8“ und „Seite 2 von 8“,
 * gelesen „von 3“ und „von 9“ (der Vertrag A vom 2026-11-16). Das Modell
 * trennt, wie es am 2026-11-16 der Regel gefolgt ist.
 */
async function vertragMitFalschemVon(): Promise<string> {
  const a = I('v1');
  const b = I('v2');
  lege(a);
  lies(a, '# § 1 Mietsache\n\nDie Wohnung im ersten Stock.\n\n# § 2 Mietzeit\n\nUnbefristet.\n\nSeite 1 von 3');
  lege(b);
  lies(b, '# § 3 Miete\n\nDie Miete beträgt monatlich.\n\n# § 4 Betriebskosten\n\nVorauszahlung.\n\nSeite 2 von 9');
  modell.zusammen = antwortDesModells(['B01'], ['B02']);
  await fuegeZusammenNachDemLesen(db.als(), b, vermerk);
  return `zusammengehoeren|${a}|${b}`;
}

describe('Die Frage entsteht beim Zusammenfuegen', () => {
  it('steht an den Koepfen beider Dokumente, und die beiden bleiben bis zur Antwort getrennt', async () => {
    const schluessel = await vertragMitFalschemVon();
    expect(zeile(I('v1')).teil_von).toBeNull();
    expect(zeile(I('v2')).teil_von).toBeNull();
    for (const id of [I('v1'), I('v2')]) {
      expect((zeile(id).hinweis_antworten as Record<string, unknown>)[schluessel])
        .toMatchObject({ antwort: 'offen', wert: 'zeichen_widersprechen' });
    }
    const v = vermerke.find((x) => 'grenzfragen' in x) as { grenzfragen: unknown[] };
    expect(v.grenzfragen).toEqual([expect.objectContaining({ blaetter: [I('v1'), I('v2')] })]);
  });

  it('GET nennt die Frage mit beiden Seiten und dem Satz aus dem Katalog', async () => {
    const schluessel = await vertragMitFalschemVon();
    const r = await grenzfragenZu(db.als(), I('v2'));
    expect(r).toEqual({
      ok: true, kopf_id: I('v2'),
      fragen: [{
        schluessel, grund: 'zeichen_widersprechen', satz: 'Gehören diese beiden Seiten zusammen?',
        blaetter: [{ id: I('v1'), kopf_id: I('v1'), seite: 1 }, { id: I('v2'), kopf_id: I('v2'), seite: 1 }],
      }],
    });
  });

  it('die Liste zaehlt sie am Kopf', async () => {
    await vertragMitFalschemVon();
    const liste = await listeBelege(db.als());
    if (!liste.ok) throw new Error('Liste');
    expect(liste.belege.find((x) => x.id === I('v1'))?.grenzfragen_offen).toBe(1);
  });
});

describe('Die Antwort', () => {
  it('„ja“ verbindet die beiden Dokumente; danach steht die Frage nicht mehr da', async () => {
    const schluessel = await vertragMitFalschemVon();
    const r = await beantworteGrenzfrage(db.als(), I('v2'), { schluessel, antwort: 'ja' }, vermerk);
    expect(r).toMatchObject({ ok: true, kopf_id: I('v1'), antwort: 'ja', verbunden: { ok: true, blaetter: [I('v1'), I('v2')] } });
    expect(zeile(I('v2'))).toMatchObject({ teil_von: I('v1'), seite: 2 });
    expect((zeile(I('v1')).hinweis_antworten as Record<string, { antwort: string }>)[schluessel].antwort).toBe('ja');
    expect(await grenzfragenZu(db.als(), I('v1'))).toMatchObject({ ok: true, fragen: [] });
  });

  it('„nein“ laesst sie getrennt und legt die Antwort an beiden ab', async () => {
    const schluessel = await vertragMitFalschemVon();
    const r = await beantworteGrenzfrage(db.als(), I('v1'), { schluessel, antwort: 'nein' }, vermerk);
    expect(r).toMatchObject({ ok: true, kopf_id: I('v1'), antwort: 'nein', verbunden: null });
    expect(zeile(I('v2')).teil_von).toBeNull();
    for (const id of [I('v1'), I('v2')]) {
      expect((zeile(id).hinweis_antworten as Record<string, { antwort: string }>)[schluessel].antwort).toBe('nein');
    }
    expect(await grenzfragenZu(db.als(), I('v2'))).toMatchObject({ ok: true, fragen: [] });
  });

  it('eine Frage, die nicht offen ist, und eine Antwort, die es nicht gibt, werden abgewiesen', async () => {
    const schluessel = await vertragMitFalschemVon();
    expect(await beantworteGrenzfrage(db.als(), I('v1'), { schluessel, antwort: 'vielleicht' }, vermerk))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'antwort' });
    expect(await beantworteGrenzfrage(db.als(), I('v1'), { schluessel: 'zusammengehoeren|x|y', antwort: 'ja' }, vermerk))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'frage_erledigt' });
    await beantworteGrenzfrage(db.als(), I('v1'), { schluessel, antwort: 'nein' }, vermerk);
    expect(await beantworteGrenzfrage(db.als(), I('v1'), { schluessel, antwort: 'ja' }, vermerk))
      .toMatchObject({ ok: false, kennung: 'frage_erledigt' });
  });

  it('„ja“ verbindet auch, wenn nur eines der beiden ein Objekt hat', async () => {
    const schluessel = await vertragMitFalschemVon();
    zeile(I('v1')).objekt_id = 'haus';
    const r = await beantworteGrenzfrage(db.als(), I('v1'), { schluessel, antwort: 'ja' }, vermerk);
    expect(r).toMatchObject({ ok: true });
    expect(zeile(I('v2'))).toMatchObject({ teil_von: I('v1'), objekt_id: 'haus' });
  });
});
