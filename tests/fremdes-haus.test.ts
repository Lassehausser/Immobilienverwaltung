// Dokumente eines fremden Hauses, schon in der Liste. Issue #794.
//
// Lasse am 2026-10-07: Der Server liefert fuer jedes Dokument ohne Objekt
// schon in der Liste, zu welchem Haus es passt oder zu keinem, mit der
// Anschrift, die es nennt, neu gerechnet gegen den Bestand von heute. Passt die
// Anschrift nicht, wird nichts vorgewaehlt, auch nicht bei nur einem Haus im
// Konto. Dasselbe fuer Dokumente, die nie Kosten tragen (ein Wirtschaftsplan,
// ADR 0250). Und die Messung unterscheidet „vorbelegt“ von „gesehen und
// genommen“ (ADR 0265, Migration 0103).
//
// Gegen einen Nachbau des Clients, der Filter anwendet und Schreibvorgaenge
// ausfuehrt, ohne Datenbank. Dass die Spalte `vorbelegt` in der Datenbank
// ankommt, prueft tests/verlauf.test.ts in der CI.

import { beforeEach, describe, expect, it } from 'vitest';
import { listeBelege, ordneBelegZu } from '@/lib/server/belege';
import { bestaetigeBeleg } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import type { Beleg, BestaetigungEingang } from '@/lib/vertrag';

// --- Ein Nachbau des Clients -------------------------------------------------

type Zeile = Record<string, unknown>;

const db = {
  tabellen: {} as Record<string, Zeile[]>,
  /** Welche Tabellen wie oft gefragt wurden, je Aufruf von `from`. */
  abfragen: [] as string[],
  /** Die Werte jeder `in`-Bedingung, mit den Spalten der Abfrage. */
  inWerte: [] as { spalten: string; werte: unknown[] }[],
  /** Laesst eine Abfrage scheitern, wenn sie wahr ergibt. */
  scheitert: (() => false) as (tabelle: string, spalten: string) => boolean,
};

function from(tabelle: string) {
  db.abfragen.push(tabelle);
  const alle = (db.tabellen[tabelle] ??= []);
  let zeilen = [...alle];
  let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
  let naechste = 1;
  let spalten = '*';
  const ausfuehren = () => {
    if (db.scheitert(tabelle, spalten)) return { data: null, error: { message: 'Nachbau: gescheitert' } };
    if (!schreiben) return { data: zeilen, error: null };
    if (schreiben.art === 'update') {
      for (const z of zeilen) Object.assign(z, structuredClone(schreiben.werte));
      return { data: zeilen, error: null };
    }
    if (schreiben.art === 'delete') {
      for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
      return { data: zeilen, error: null };
    }
    const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte])
      .map((w) => ({ id: `neu-${tabelle}-${naechste++}`, ...structuredClone(w as Zeile) }));
    alle.push(...neu);
    return { data: neu, error: null };
  };
  const kette: Record<string, unknown> = {};
  const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
  Object.assign(kette, {
    select: (s: string = '*') => { spalten = s; return kette; },
    order: () => kette,
    limit: () => kette,
    eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
    neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
    in: (s: string, w: unknown[]) => { db.inWerte.push({ spalten, werte: w }); return nimm((z) => w.includes(z[s])); },
    is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
    not: (s: string, op: string, w: unknown) => nimm((z) => (op === 'is' ? (z[s] ?? null) !== w : z[s] !== w)),
    or: (ausdruck: string) => nimm((z) => ausdruck.split(',').some((t) => {
      const [spalte, , ...wert] = t.split('.');
      return String(z[spalte]) === wert.join('.');
    })),
    update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
    insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
    delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
    maybeSingle: async () => {
      const { data } = ausfuehren();
      return { data: data?.[0] ? structuredClone(data[0]) : null, error: null };
    },
    single: async () => {
      const { data } = ausfuehren();
      return { data: data?.[0] ? structuredClone(data[0]) : null, error: null };
    },
    then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
      Promise.resolve(ausfuehren()).then(fertig, fehlt),
  });
  return kette;
}

const als = { client: { from }, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;

// --- Bestand -----------------------------------------------------------------

const VORNE = 'objekt-vorne';
const HINTEN = 'objekt-hinten';

const haus = (id: string, teil: Zeile = {}): Zeile => ({
  id, benutzer_id: 'nutzer-1', bezeichnung: 'Haus', strasse: 'Lindenallee', hausnummer: '7',
  plz: '34117', ort: 'Uebungsstadt', anschrift_nr: null,
  wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, ...teil,
});

function beleg(id: string, teil: Zeile = {}): Zeile {
  return {
    id, benutzer_id: 'nutzer-1', objekt_id: null, dokumentart: 'rechnung', geltende_art: 'rechnung',
    bestaetigte_art: null, erklaerte_art: 'rechnung', original_dateiname: `${id}.pdf`, lieferant: null,
    rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null, bezahlt_im_jahr: null,
    bruttobetrag_cent: 5_000, nettobetrag_cent: null, ocr_konfidenz: null, vom_nutzer_geprueft: false,
    notiz: null, erstellt_am: '2026-10-06T10:00:00Z', teil_von: null, seite: 1, seitenzahl: 1,
    seiten_erwartet: null, anschluss_grund: null, groesse_bytes: 1000, datei_pfad: null,
    frueherer_vertrag: false, automatisch_uebernommen_am: null, datei_sha256: null, art_bestaetigt_am: null,
    entwurf: null, entwurf_geaendert_am: null, name_von_hand: null, ...teil,
  };
}

/** Eine Lesung mit dem Text einer Seite, wie der Anbieter ihn abgelegt hat. */
function lesung(belegId: string, text: string, teil: Zeile = {}): Zeile {
  return {
    id: `lesung-${belegId}`, beleg_id: belegId, erstellt_am: '2026-10-06T10:01:00Z', herkunft: 'modell',
    vorschlag: null, befunde: [], verankerung: {}, gelesen: null, fehler: null, modell: 'nachbau',
    rohantwort: { pages: [{ index: 0, markdown: text }] }, einordnung_rohantwort: null, objektvorschlag: null,
    ...teil,
  };
}

const WASSER_EIGEN = 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
  + 'Verbrauchsstelle: Lindenallee 7, 34117 Uebungsstadt\n\nWasser 2025';
const WASSER_FREMD = 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
  + 'Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt\n\nWasser 2025';
const WIRTSCHAFTSPLAN_FREMD = '# Wirtschaftsplan 2027\n\nWEG Musterweg 12, 34119 Uebungsstadt\n\nHausgeld je Monat';

beforeEach(() => {
  db.abfragen = [];
  db.inWerte = [];
  db.scheitert = () => false;
  db.tabellen = {
    beleg: [], beleg_extraktion: [], kostenposition: [], kostenposition_einheit: [],
    kostenart: [{ id: 'k-wasser', code: 'wasserversorgung', benutzer_id: null }],
    objekt: [haus(VORNE)], einheit: [{ id: 'einheit-1', objekt_id: VORNE }],
    zuordnungsabgleich: [], protokoll: [],
  };
});

async function liste(): Promise<Beleg[]> {
  const a = await listeBelege(als);
  if (!a.ok) throw new Error(a.meldung);
  return a.belege;
}

const eintrag = async (id: string) => (await liste()).find((b) => b.id === id)!;

// --- In der Liste ------------------------------------------------------------

describe('Zu welchem Haus ein Dokument passt, schon in der Liste', () => {
  it('nennt ein sicher erkanntes Haus, mit der Anschrift, die das Dokument nennt', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_EIGEN));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('sicher');
    expect(b.vorschlag_objekt?.objekt_id).toBe(VORNE);
    expect(b.objekt_erkennung).toMatchObject({ antwort: 'sicher', kandidat: VORNE });
    expect(b.passende_objekte).toEqual([]);
    expect(b.gelesene_anschrift).toBe('Lindenallee 7, 34117 Uebungsstadt');
  });

  it('sagt bei einem fremden Haus „keines“ und nennt dessen Anschrift', async () => {
    db.tabellen.objekt.push(haus(HINTEN, { strasse: 'Birkenweg', hausnummer: '3' }));
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_FREMD));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('keines');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
    expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  it('nimmt die beschriftete Anschrift, nicht die des Empfaengers in einem eigenen Haus', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
      + 'Herrn Vermieter\nLindenallee 7\n34117 Uebungsstadt\n\n'
      + 'Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt\n\nWasser 2025'));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('keines');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.objekt_erkennung?.kandidat).toBeNull();
    expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  it('nimmt bei einer beschrifteten eigenen Anschrift nur dieses Haus, nicht das des Empfaengers', async () => {
    db.tabellen.objekt.push(haus(HINTEN, { strasse: 'Musterweg', hausnummer: '12', plz: '34119' }));
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', 'Herrn Vermieter\nLindenallee 7\n34117 Uebungsstadt\n\n'
      + 'Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt'));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('sicher');
    expect(b.vorschlag_objekt?.objekt_id).toBe(HINTEN);
  });

  it('waehlt bei nur einem Haus im Konto nichts vor, wenn die Anschrift nicht passt', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_FREMD));

    const b = await eintrag('wasser');
    expect(db.tabellen.objekt).toHaveLength(1);
    expect(b.objekt_fall).toBe('keines');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.objekt_erkennung?.kandidat).toBeNull();
    expect(b.objekt_id).toBeNull();
  });

  it('nennt beide Objekte, wenn die Anschrift auf zwei passt, und schlaegt keines vor', async () => {
    db.tabellen.objekt.push(haus(HINTEN, { bezeichnung: 'Hinterhaus', anschrift_nr: 2 }));
    db.tabellen.objekt[0].anschrift_nr = 1;
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_EIGEN));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('mehrere');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.passende_objekte?.map((p) => p.objekt_id).sort()).toEqual([HINTEN, VORNE].sort());
  });

  it('liefert dasselbe fuer einen fremden Wirtschaftsplan, der nie Kosten traegt', async () => {
    db.tabellen.beleg.push(beleg('plan', {
      dokumentart: 'wirtschaftsplan', geltende_art: 'wirtschaftsplan', erklaerte_art: 'rechnung', bruttobetrag_cent: null,
    }));
    // Ein Sperrfach wird nur eingeordnet: sein Text steht allein in der
    // Rohantwort der Einordnung. Nach dem Bestaetigen der Art kommt eine Zeile
    // ohne Modellaufruf und ohne Text dazu (ADR 0234).
    db.tabellen.beleg_extraktion.push(
      lesung('plan', '', {
        herkunft: 'nur-eingeordnet', rohantwort: null,
        einordnung_rohantwort: { pages: [{ index: 0, markdown: WIRTSCHAFTSPLAN_FREMD }] },
      }),
      { ...lesung('plan', ''), id: 'nach-bestaetigung', herkunft: 'nur-eingeordnet', modell: null, rohantwort: null,
        erstellt_am: '2026-10-06T10:05:00Z' },
    );

    const b = await eintrag('plan');
    expect(b.kostenbeleg).toBe(false);
    expect(b.status).toBe('im_eingang');
    expect(b.objekt_fall).toBe('keines');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  // ADR 0322: die Anschrift des Hauses aus dem Urteil des Textmodells, wo der
  // Fragebogen keine liest und der Text keine Beschriftung hat.
  describe('mit der Anschrift des Textmodells', () => {
    const RECHNUNG_OHNE_BESCHRIFTUNG = 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
      + 'Rechnung Nr. 4711\n\nWasser 2025';
    const AN_DEN_VERMIETER = 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
      + 'Herrn Vermieter\nLindenallee 7\n34117 Uebungsstadt\n\nRechnung Nr. 4711\n\nWasser 2025';

    /** Die Einordnung einer Lesung mit dem Urteil des Textmodells, wie `verarbeitung.ts` sie ablegt. */
    const urteil = (anschrift: Zeile | null, art = 'rechnung'): Zeile => ({
      dokumentart: art,
      textmodell: {
        art, dokumentart: art, regel: false, absender_rolle: 'versorger_oder_dienstleister',
        empfaenger_rolle: 'vermieter', kostenaufstellung: true, aenderung_ab_stichtag: false,
        objekt_anschrift: anschrift, begruendung: 'Nachgebaut.',
      },
    });
    const musterweg: Zeile = {
      strasse: 'Musterweg', hausnummer: '12', plz: '34119', ort: 'Uebungsstadt', fundstelle: 'Objekt 1: Musterweg 12',
    };
    const lindenallee: Zeile = {
      strasse: 'Lindenallee', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt', fundstelle: 'Haus: Lindenallee 7',
    };

    it('sagt bei einer Rechnung ohne Beschriftung „keines“ und nennt die Anschrift des fremden Hauses', async () => {
      db.tabellen.beleg.push(beleg('wasser'));
      db.tabellen.beleg_extraktion.push(lesung('wasser', RECHNUNG_OHNE_BESCHRIFTUNG, { einordnung: urteil(musterweg) }));

      const b = await eintrag('wasser');
      expect(b.objekt_fall).toBe('keines');
      expect(b.vorschlag_objekt).toBeNull();
      expect(b.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
      expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('macht eine Rechnung eines fremden Hauses, an den Vermieter in seinem Haus gerichtet, nie „sicher“', async () => {
      db.tabellen.beleg.push(beleg('wasser'));
      db.tabellen.beleg_extraktion.push(lesung('wasser', AN_DEN_VERMIETER, { einordnung: urteil(musterweg) }));

      const b = await eintrag('wasser');
      expect(b.objekt_fall).toBe('keines');
      expect(b.vorschlag_objekt).toBeNull();
      expect(b.objekt_erkennung?.kandidat).toBeNull();
      expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('bleibt ohne die Anschrift des Textmodells bei der Empfaengeranschrift, die das eigene Haus nennt (Gegenprobe)', async () => {
      db.tabellen.beleg.push(beleg('wasser'));
      db.tabellen.beleg_extraktion.push(lesung('wasser', AN_DEN_VERMIETER, { einordnung: urteil(null) }));

      const b = await eintrag('wasser');
      expect(b.objekt_fall).toBe('sicher');
      expect(b.gelesene_anschrift).toBeNull();
    });

    it('nennt ein Haus des Vermieters „sicher“ und waehlt es vor', async () => {
      db.tabellen.beleg.push(beleg('wasser'));
      db.tabellen.beleg_extraktion.push(lesung('wasser', RECHNUNG_OHNE_BESCHRIFTUNG, { einordnung: urteil(lindenallee) }));

      const b = await eintrag('wasser');
      expect(b.objekt_fall).toBe('sicher');
      expect(b.vorschlag_objekt?.objekt_id).toBe(VORNE);
      expect(b.gelesene_anschrift).toBe('Lindenallee 7, 34117 Uebungsstadt');
    });

    it('laesst den Fragebogen gelten, wenn er selbst eine Anschrift liest und das Textmodell abweicht', async () => {
      db.tabellen.beleg.push(beleg('messdienst', {
        dokumentart: 'messdienstabrechnung', geltende_art: 'messdienstabrechnung', erklaerte_art: 'messdienstabrechnung',
      }));
      db.tabellen.beleg_extraktion.push(lesung('messdienst', RECHNUNG_OHNE_BESCHRIFTUNG, {
        rohantwort: {
          pages: [{ index: 0, markdown: RECHNUNG_OHNE_BESCHRIFTUNG }],
          documentAnnotation: { liegenschaft: 'Musterweg 12, 34119 Uebungsstadt' },
        },
        einordnung: urteil(lindenallee, 'messdienstabrechnung'),
      }));

      const b = await eintrag('messdienst');
      expect(b.objekt_fall).toBe('keines');
      expect(b.vorschlag_objekt).toBeNull();
      expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('faellt auf die Beschriftung zurueck, wenn das Textmodell ausgefallen ist', async () => {
      db.tabellen.beleg.push(beleg('wasser'));
      db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_FREMD, {
        einordnung: { dokumentart: 'rechnung', textmodell: null, textmodell_grund: 'Keine Antwort des Textmodells.' },
      }));

      const b = await eintrag('wasser');
      expect(b.objekt_fall).toBe('keines');
      expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('faellt auf die Beschriftung zurueck, wo das Textmodell nicht gefragt wurde oder nichts nannte', async () => {
      db.tabellen.beleg.push(beleg('ungefragt'), beleg('leer'));
      db.tabellen.beleg_extraktion.push(
        lesung('ungefragt', WASSER_FREMD, { einordnung: { dokumentart: 'rechnung' } }),
        lesung('leer', WASSER_FREMD, { einordnung: urteil(null) }),
      );

      for (const id of ['ungefragt', 'leer']) {
        const b = await eintrag(id);
        expect(b.objekt_fall, id).toBe('keines');
        expect(b.gelesene_anschrift, id).toBe('Musterweg 12, 34119 Uebungsstadt');
      }
    });

    it('nimmt die Anschrift des ersten Blattes, das eine nennt, und holt sie ohne weitere Abfrage', async () => {
      db.tabellen.beleg.push(beleg('kopf', { seitenzahl: 2 }), beleg('blatt-2', { teil_von: 'kopf', seite: 2 }));
      db.tabellen.beleg_extraktion.push(
        lesung('kopf', RECHNUNG_OHNE_BESCHRIFTUNG, { einordnung: urteil(null) }),
        lesung('blatt-2', 'Seite 2', { einordnung: urteil(musterweg) }),
      );

      const alle = await liste();
      expect(alle[0].objekt_fall).toBe('keines');
      expect(alle[0].gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
      expect(db.abfragen.filter((t) => t === 'beleg_extraktion')).toHaveLength(2);
    });

    it('holt die Einordnung mit der Abfrage fuer den Text, nicht je Dokument', async () => {
      for (let i = 0; i < 12; i++) {
        db.tabellen.beleg.push(beleg(`dok-${i}`));
        db.tabellen.beleg_extraktion.push(lesung(`dok-${i}`, RECHNUNG_OHNE_BESCHRIFTUNG, { einordnung: urteil(musterweg) }));
      }

      const alle = await liste();
      expect(alle.filter((b) => b.objekt_fall === 'keines')).toHaveLength(12);
      expect(db.abfragen.filter((t) => t === 'beleg_extraktion')).toHaveLength(2);
      expect(db.abfragen.filter((t) => t === 'objekt')).toHaveLength(1);
    });
  });

  it('erkennt das Dokument wieder, sobald das Haus angelegt ist', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_FREMD));
    expect((await eintrag('wasser')).objekt_fall).toBe('keines');

    db.tabellen.objekt.push(haus('objekt-neu', { strasse: 'Musterweg', hausnummer: '12', plz: '34119' }));
    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('sicher');
    expect(b.vorschlag_objekt?.objekt_id).toBe('objekt-neu');
  });

  it('nimmt die Seiten aller Blaetter, nicht nur die des Kopfes', async () => {
    db.tabellen.beleg.push(beleg('kopf'), beleg('blatt-2', { teil_von: 'kopf', seite: 2 }));
    db.tabellen.beleg_extraktion.push(
      lesung('kopf', 'Rechnung Nr. 4711\n\nWasser 2025'),
      lesung('blatt-2', 'Seite 2\n\nVerbrauchsstelle: Lindenallee 7'),
    );

    const alle = await liste();
    expect(alle.map((b) => b.id)).toEqual(['kopf']);
    expect(alle[0].objekt_fall).toBe('sicher');
    expect(alle[0].gelesene_anschrift).toBe('Lindenallee 7');
  });

  it('nimmt am Kopf die Seiten der Lesung davor, wenn die juengste die vereinigte ohne Seiten ist', async () => {
    db.tabellen.beleg.push(beleg('kopf', { seitenzahl: 2 }), beleg('blatt-2', { teil_von: 'kopf', seite: 2 }));
    db.tabellen.beleg_extraktion.push(
      lesung('kopf', 'Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt'),
      lesung('blatt-2', 'Seite 2'),
      { ...lesung('kopf', ''), id: 'vereinigt', herkunft: 'zusammengefuehrt', rohantwort: null, modell: null,
        erstellt_am: '2026-10-06T10:02:00Z', gelesen: { lieferant: 'Stadtwerke' } },
    );

    const b = await eintrag('kopf');
    expect(b.objekt_fall).toBe('keines');
    expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  it('sagt ohne abgelegten Text „unbekannt“, nicht „keines“', async () => {
    db.tabellen.beleg.push(beleg('e-rechnung'));
    db.tabellen.beleg_extraktion.push(lesung('e-rechnung', '', { rohantwort: null, modell: null }));

    const b = await eintrag('e-rechnung');
    expect(b.objekt_fall).toBe('unbekannt');
    expect(b.objekt_erkennung).toBeNull();
    expect(b.vorschlag_objekt).toBeNull();
  });

  it('sagt „unbekannt“, wenn das Dokument keine Anschrift nennt', async () => {
    db.tabellen.beleg.push(beleg('auszug'));
    db.tabellen.beleg_extraktion.push(lesung('auszug', 'Kontoauszug Nr. 12\n\nSaldo alt 1.234,56\nSaldo neu 987,65'));

    const b = await eintrag('auszug');
    expect(b.objekt_fall).toBe('unbekannt');
    expect(b.gelesene_anschrift).toBeNull();
    expect(b.vorschlag_objekt).toBeNull();
  });

  it('sagt „unbekannt“ bei einer fremden Anschrift ohne Beschriftung: dann ist nicht gesagt, dass sie das Objekt ist', async () => {
    db.tabellen.beleg.push(beleg('brief'));
    db.tabellen.beleg_extraktion.push(lesung('brief', 'Stadtwerke Uebungsstadt\nMusterweg 12, 34119 Uebungsstadt\n\nWasser 2025'));

    expect((await eintrag('brief')).objekt_fall).toBe('unbekannt');
  });

  it('sagt „unbekannt“ in einem Konto ohne Objekt, auch mit gelesener Anschrift', async () => {
    db.tabellen.objekt = [];
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_FREMD));

    const b = await eintrag('wasser');
    expect(b.objekt_fall).toBe('unbekannt');
    expect(b.gelesene_anschrift).toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  it('fragt nicht an einem Dokument mit Objekt, an einem bestaetigten und an Mietvertrag, Mieterhoehung und eigener Abrechnung', async () => {
    db.tabellen.beleg.push(
      beleg('mit-objekt', { objekt_id: VORNE }),
      beleg('bestaetigt', { vom_nutzer_geprueft: true, objekt_id: VORNE }),
      beleg('vertrag', { dokumentart: 'mietvertrag', geltende_art: 'mietvertrag', erklaerte_art: 'mietvertrag' }),
      beleg('erhoehung', { dokumentart: 'mietanpassung', geltende_art: 'mietanpassung', erklaerte_art: 'mietvertrag' }),
      beleg('eigene', { dokumentart: 'eigene_abrechnung', geltende_art: 'eigene_abrechnung', erklaerte_art: 'betriebskostenabrechnung' }),
    );
    for (const id of ['mit-objekt', 'bestaetigt', 'vertrag', 'erhoehung', 'eigene']) {
      db.tabellen.beleg_extraktion.push({ ...lesung(id, WASSER_FREMD), id: `lesung-${id}` });
    }

    for (const b of await liste()) {
      expect(b.vorschlag_objekt, b.id).toBeNull();
      for (const feld of ['objekt_erkennung', 'passende_objekte', 'objekt_fall', 'gelesene_anschrift']) {
        expect(feld in b, `${b.id}: ${feld}`).toBe(false);
      }
    }
  });

  it('laedt die Objekte einmal und die Lesungen fuer den Text einmal, gleich fuer wie viele Dokumente', async () => {
    for (let i = 0; i < 12; i++) {
      db.tabellen.beleg.push(beleg(`dok-${i}`));
      db.tabellen.beleg_extraktion.push(lesung(`dok-${i}`, i % 2 ? WASSER_EIGEN : WASSER_FREMD));
    }

    const alle = await liste();
    expect(alle.filter((b) => b.objekt_fall === 'sicher')).toHaveLength(6);
    expect(alle.filter((b) => b.objekt_fall === 'keines')).toHaveLength(6);
    expect(db.abfragen.filter((t) => t === 'objekt')).toHaveLength(1);
    // Eine fuer die Lesungen aller Dokumente (wie bisher), eine fuer die
    // Rohantworten der je Blatt gewaehlten Lesung, nur fuer Dokumente ohne
    // Objekt. `gelesen` wird dafuer nicht geholt (#449).
    expect(db.abfragen.filter((t) => t === 'beleg_extraktion')).toHaveLength(2);
  });

  it('holt je Blatt nur eine Lesung, die juengste fehlerfreie mit Modellaufruf', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(
      { ...lesung('wasser', 'Einordnung'), id: 'alt' },
      { ...lesung('wasser', WASSER_EIGEN), id: 'zweiter' },
      { ...lesung('wasser', ''), id: 'fehlversuch', fehler: 'Zeitueberschreitung', rohantwort: null },
    );

    expect((await eintrag('wasser')).objekt_fall).toBe('sicher');
    const roh = db.inWerte.filter((a) => a.spalten.includes('rohantwort'));
    expect(roh.map((a) => a.werte)).toEqual([['zweiter']]);
    expect(roh[0].spalten).not.toContain('gelesen');
  });

  it('fragt nach einem grossen Upload in Stuecken zu hoechstens 80 Kennungen', async () => {
    for (let i = 0; i < 170; i++) {
      db.tabellen.beleg.push(beleg(`dok-${i}`));
      db.tabellen.beleg_extraktion.push(lesung(`dok-${i}`, i % 2 ? WASSER_EIGEN : WASSER_FREMD));
    }

    const alle = await liste();
    expect(alle).toHaveLength(170);
    expect(alle.filter((b) => b.objekt_fall === 'sicher')).toHaveLength(85);
    expect(alle.filter((b) => b.objekt_fall === 'keines')).toHaveLength(85);
    expect(Math.max(...db.inWerte.map((a) => a.werte.length))).toBeLessThanOrEqual(80);
    // Drei Stuecke fuer die Rohantworten, dazu die Lesungen aller Dokumente.
    expect(db.abfragen.filter((t) => t === 'beleg_extraktion')).toHaveLength(4);
  });

  it('liefert die Liste und „unbekannt“, wenn die Lesungen fuer die Erkennung nicht zu holen sind', async () => {
    db.tabellen.beleg.push(beleg('wasser'), beleg('mit-objekt', { objekt_id: VORNE }));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_EIGEN));
    db.scheitert = (tabelle, spalten) => tabelle === 'beleg_extraktion' && spalten.includes('rohantwort');

    const alle = await liste();
    expect(alle).toHaveLength(2);
    const b = alle.find((x) => x.id === 'wasser')!;
    expect(b.objekt_fall).toBe('unbekannt');
    expect(b.vorschlag_objekt).toBeNull();
    expect(b.objekt_erkennung).toBeNull();
    expect('objekt_fall' in alle.find((x) => x.id === 'mit-objekt')!).toBe(false);
  });

  it('fragt gar nicht nach dem Text, wenn jedes Dokument ein Objekt hat', async () => {
    db.tabellen.beleg.push(beleg('mit-objekt', { objekt_id: VORNE }));
    db.tabellen.beleg_extraktion.push(lesung('mit-objekt', WASSER_EIGEN));

    await liste();
    expect(db.abfragen.filter((t) => t === 'beleg_extraktion')).toHaveLength(1);
  });
});

// --- Die Messung ---------------------------------------------------------------

describe('Vorbelegt oder gesehen und genommen (ADR 0265, Migration 0103)', () => {
  beforeEach(() => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', WASSER_EIGEN, {
      objektvorschlag: { vorschlag: { objekt_id: VORNE, grund: 'strasse_hausnummer_und_plz' }, passende: [] },
    }));
  });

  it('haelt beim Zuordnen fest, dass das Objekt nur vorbelegt war', async () => {
    expect((await ordneBelegZu(als, 'wasser', VORNE, true)).ok).toBe(true);
    expect(db.tabellen.zuordnungsabgleich).toEqual([
      expect.objectContaining({ art: 'haus', ausgang: 'bestaetigt', vorbelegt: true }),
    ]);
  });

  it('haelt fest, dass der Vermieter es selbst genommen hat', async () => {
    expect((await ordneBelegZu(als, 'wasser', VORNE, false)).ok).toBe(true);
    expect(db.tabellen.zuordnungsabgleich).toEqual([
      expect.objectContaining({ ausgang: 'bestaetigt', vorbelegt: false }),
    ]);
  });

  it('laesst es leer, wenn die Seite nichts meldet', async () => {
    expect((await ordneBelegZu(als, 'wasser', VORNE)).ok).toBe(true);
    expect(db.tabellen.zuordnungsabgleich).toHaveLength(1);
    // Nicht mitgeschickt: die Spalte bleibt bei ihrer Vorgabe, null.
    expect('vorbelegt' in db.tabellen.zuordnungsabgleich[0]).toBe(false);
  });

  it('nimmt die Meldung auch beim Bestaetigen, und eine falsche Angabe kippt nichts', async () => {
    const eingang = (vorbelegt: unknown): BestaetigungEingang => ({
      objekt_id: VORNE, lieferant: 'Stadtwerke', rechnungsdatum: '2026-01-20', bruttobetrag_cent: 5_000,
      zahlungsdatum: '2026-02-01',
      positionen: [{
        kostenart_code: 'wasserversorgung', betrag_cent: 5_000, leistungszeitraum_von: '2025-01-01',
        leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'einheiten',
      }],
      objekt_vorbelegt: vorbelegt as boolean,
    });
    const erste = await bestaetigeBeleg(als, 'wasser', eingang(true), 2026);
    expect(erste).toMatchObject({ ok: true });
    expect(db.tabellen.zuordnungsabgleich).toEqual([expect.objectContaining({ vorbelegt: true })]);

    db.tabellen.beleg.push(beleg('zweite'));
    db.tabellen.beleg_extraktion.push({ ...lesung('zweite', WASSER_EIGEN), id: 'lesung-zweite' });
    const zweite = await bestaetigeBeleg(als, 'zweite', eingang('ja'), 2026);
    expect(zweite).toMatchObject({ ok: true });
    expect(db.tabellen.beleg.find((b) => b.id === 'zweite')).toMatchObject({ objekt_id: VORNE, vom_nutzer_geprueft: true });
  });
});
