// Ein Dokument, das mit Objekt hochgeladen wurde, durchlaeuft die Erkennung
// trotzdem (ADR 0352, Issue #1036). Nennt es ausdruecklich die Anschrift eines
// anderen Objekts, wird es dort zugeordnet; die Anschrift des Empfaengers
// haengt nichts um. Mit dem Weg zurueck.
//
// Gegen denselben Nachbau des Clients wie tests/fremdes-haus.test.ts. Dass die
// Spalte `objekt_vorbelegt_id` beim Hochladen in der Datenbank ankommt,
// prueft tests/belegroute.test.ts in der CI.

import { beforeEach, describe, expect, it } from 'vitest';
import { listeBelege } from '@/lib/server/belege';
import { darfUmhaengen, objektNachDemLesen, objektZurueck } from '@/lib/server/vorbelegtes-objekt';
import type { Angemeldet } from '@/lib/server/supabase';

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

const als = {
  client: { from, storage: { from: () => ({ move: async () => ({ error: null }) }) } },
  benutzerId: 'nutzer-1', email: '', token: '',
} as unknown as Angemeldet;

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

const HINTEN_ANSCHRIFT = { strasse: 'Musterweg', hausnummer: '12', plz: '34119' };
/** Die Stadtwerke an den Vermieter in der Lindenallee, fuer die Verbrauchsstelle im Musterweg. */
const AN_VORNE_FUER_HINTEN = 'Stadtwerke Uebungsstadt\nHauptstrasse 1, 34117 Uebungsstadt\n\n'
  + 'Herrn Vermieter\nLindenallee 7\n34117 Uebungsstadt\n\n'
  + 'Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt\n\nWasser 2025';
/** Dieselbe Rechnung ohne Beschriftung: im Text steht nur der Empfaenger, im Musterweg. */
const NUR_EMPFAENGER = 'Versicherung AG\nAm Ring 3, 10115 Berlin\n\n'
  + 'Herrn Vermieter\nMusterweg 12\n34119 Uebungsstadt\n\nBeitrag 2025';

beforeEach(() => {
  db.abfragen = [];
  db.inWerte = [];
  db.scheitert = () => false;
  db.tabellen = {
    beleg: [], beleg_extraktion: [], kostenposition: [], kostenposition_einheit: [],
    kostenart: [{ id: 'k-wasser', code: 'wasserversorgung', benutzer_id: null }],
    objekt: [haus(VORNE), haus(HINTEN, HINTEN_ANSCHRIFT)], einheit: [{ id: 'einheit-1', objekt_id: VORNE }],
    zuordnungsabgleich: [], protokoll: [],
  };
});

const zeile = (id: string) => db.tabellen.beleg.find((b) => b.id === id)!;

describe('Nach dem Lesen: ein vorbelegtes Objekt wird weiter erkannt (ADR 0352)', () => {
  it('haengt eine Rechnung um, die ausdruecklich ein anderes Haus nennt, und merkt sich die Vorgabe', async () => {
    db.tabellen.beleg.push(beleg('wasser', { objekt_id: VORNE, objekt_vorbelegt_id: VORNE }));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));

    expect(await objektNachDemLesen(als, 'wasser')).toBe(HINTEN);
    expect(zeile('wasser')).toMatchObject({ objekt_id: HINTEN, objekt_vorbelegt_id: VORNE });
    expect(db.tabellen.protokoll.some((p) => p.handlung === 'beleg.objekt_umgehaengt')).toBe(true);

    const liste = await listeBelege(als);
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.belege.find((b) => b.id === 'wasser')?.objekt_umgehaengt_von).toBe(VORNE);
  });

  it('haengt nichts um, wenn nur die Anschrift des Empfaengers ein anderes Haus nennt (Frage 25)', async () => {
    db.tabellen.beleg.push(beleg('vers', { objekt_id: VORNE, objekt_vorbelegt_id: VORNE }));
    db.tabellen.beleg_extraktion.push(lesung('vers', NUR_EMPFAENGER));

    expect(await objektNachDemLesen(als, 'vers')).toBeNull();
    expect(zeile('vers').objekt_id).toBe(VORNE);
  });

  it('haengt nichts um, wenn die genannte Anschrift die des vorbelegten Hauses ist', async () => {
    db.tabellen.beleg.push(beleg('wasser', { objekt_id: HINTEN, objekt_vorbelegt_id: HINTEN }));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));

    expect(await objektNachDemLesen(als, 'wasser')).toBeNull();
    expect(zeile('wasser').objekt_id).toBe(HINTEN);
  });

  it('haengt nur ungepruefte Koepfe mit Vorgabe um, die ihr Haus nicht selbst erkennen', () => {
    const k = {
      id: 'x', objekt_id: VORNE, objekt_vorbelegt_id: VORNE, vom_nutzer_geprueft: false,
      automatisch_uebernommen_am: null, teil_von: null, geltende_art: 'rechnung', datei_pfad: null,
    };
    expect(darfUmhaengen(k)).toBe(true);
    expect(darfUmhaengen({ ...k, vom_nutzer_geprueft: true })).toBe(false);
    expect(darfUmhaengen({ ...k, automatisch_uebernommen_am: '2026-10-14T10:00:00Z' })).toBe(false);
    expect(darfUmhaengen({ ...k, teil_von: 'kopf' })).toBe(false);
    expect(darfUmhaengen({ ...k, objekt_vorbelegt_id: null })).toBe(false);
    // Schon einmal umgehaengt: nicht noch einmal.
    expect(darfUmhaengen({ ...k, objekt_id: HINTEN })).toBe(false);
    expect(darfUmhaengen({ ...k, geltende_art: 'mietvertrag' })).toBe(false);
  });
});

describe('Der Weg zurueck (ADR 0352, Punkt 4)', () => {
  it('stellt die Vorgabe wieder her, und danach haengt die Erkennung nicht noch einmal um', async () => {
    db.tabellen.beleg.push(beleg('wasser', { objekt_id: VORNE, objekt_vorbelegt_id: VORNE }));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));
    await objektNachDemLesen(als, 'wasser');

    const zurueck = await objektZurueck(als, 'wasser');
    expect(zurueck).toEqual({ ok: true, beleg_id: 'wasser', objekt_id: VORNE });
    expect(zeile('wasser')).toMatchObject({ objekt_id: VORNE, objekt_vorbelegt_id: null });
    expect(await objektNachDemLesen(als, 'wasser')).toBeNull();
    expect(zeile('wasser').objekt_id).toBe(VORNE);
  });

  it('gibt es nicht, wenn nichts umgehaengt ist oder das Dokument im neuen Haus geprueft ist', async () => {
    db.tabellen.beleg.push(beleg('still', { objekt_id: VORNE, objekt_vorbelegt_id: VORNE }));
    const nichts = await objektZurueck(als, 'still');
    expect(nichts.ok ? 'ok' : nichts.code).toBe('zustand_unmoeglich');

    db.tabellen.beleg.push(beleg('geprueft', { objekt_id: HINTEN, objekt_vorbelegt_id: VORNE, vom_nutzer_geprueft: true }));
    const geprueft = await objektZurueck(als, 'geprueft');
    expect(geprueft.ok ? 'ok' : geprueft.code).toBe('bereits_bestaetigt');
    expect(zeile('geprueft').objekt_id).toBe(HINTEN);
  });
});
