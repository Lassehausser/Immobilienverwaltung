// Rechnungen aus dem Stapel von „Objekt anlegen“ gehen nach dem letzten
// Vertrag an ihr Objekt (ADR 0481, Issue #1585). Erst wenn jeder Mietvertrag
// des Stapels entschieden ist; nur eine gekennzeichnete Anschrift, nur sicher
// (ADR 0352). Gegen denselben Nachbau des Clients wie
// tests/vorbelegtes-objekt.test.ts.

import { beforeEach, describe, expect, it } from 'vitest';
import {
  anDenVermieter, istGrundsteuerbescheid, ohneUnternummer,
  artMitKosten, darfUebernehmen, darfZuordnen, offenerStapel, rechnungenDesStapelsZuordnen, stapelAusRumpf, stapelEntschieden, stapelWiederaufnehmen,
  zielDerRechnung, type Stapelkopf,
  grundDerObjektfrage, hatWirkung, wegDerArt, wegDesKopfes, zaehleDenStapel, zielDerAbrechnung, zielDesBegleiters,
  zielDesSchreibens, zielNachAnschrift, nachzuordnenAus, type Stapelzeile,
} from '@/lib/server/stapel-zuordnen';
import { objektfrageUnbekannt, type Objektfrage } from '@/lib/server/belege';
import type { AbrechnungImStapel } from '@/lib/server/eigene-abrechnung';
import type { Bestandsziel, SchreibenImStapel, Vertragsziel } from '@/lib/server/mietanpassung';
import { erkenneHaus, hauskandidatenAus } from '@/lib/server/wiedererkennung';
import { abrechnungsrueckfragen, abrechnungsvorschlag, hausOhneKarte, rueckfrageOhneKandidat, type Objektzeichen } from '@/lib/server/eigene-abrechnung';
import { hausklaerungAbrechnung } from '@/lib/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';
import { mitArchivvermerk } from '@/lib/fremde-abrechnung';
import { satzZu } from '@/lib/meldungen';
import type { MietverhaeltnisMitMietern } from '@/lib/mietername';
import type { Schreibenzeichen } from '@/lib/mietanpassung';
import type { Hauserkennung } from '@/lib/anschrift';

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

const kopf = (teil: Partial<Stapelkopf>): Stapelkopf => ({
  id: 'x', objekt_id: null, vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, teil_von: null,
  geltende_art: 'rechnung', frueherer_vertrag: false, ...teil,
});

const sicher = (objekt: string, anschrift: string | null): Objektfrage => ({
  ...objektfrageUnbekannt(), objekt_fall: 'sicher', gelesene_anschrift: anschrift,
  vorschlag_objekt: { objekt_id: objekt, grund: 'strasse_und_hausnummer' } as Objektfrage['vorschlag_objekt'],
});

describe('Die reine Regel (ADR 0481)', () => {
  it('wartet, solange ein Mietvertrag des Stapels offen ist', () => {
    expect(stapelEntschieden([kopf({ geltende_art: 'mietvertrag' }), kopf({ id: 'r' })])).toBe(false);
  });
  it('ist so weit, wenn jeder Vertrag uebernommen oder als frueherer abgelegt ist', () => {
    expect(stapelEntschieden([
      kopf({ id: 'a', geltende_art: 'mietvertrag', vom_nutzer_geprueft: true }),
      kopf({ id: 'b', geltende_art: 'mietvertrag', frueherer_vertrag: true }),
      kopf({ id: 'r' }),
    ])).toBe(true);
  });
  it('ein Stapel ohne Mietvertrag ist sofort so weit, ein angehaengtes Vertragsblatt zaehlt nicht', () => {
    expect(stapelEntschieden([kopf({ id: 'r' })])).toBe(true);
    expect(stapelEntschieden([kopf({ geltende_art: 'mietvertrag', teil_von: 'v' })])).toBe(true);
  });
  it('ordnet nur eine ungepruefte Rechnung ohne Objekt zu, die kein Blatt und nicht uebernommen ist', () => {
    expect(darfZuordnen(kopf({}))).toBe(true);
    expect(darfZuordnen(kopf({ objekt_id: 'o' }))).toBe(false);
    expect(darfZuordnen(kopf({ vom_nutzer_geprueft: true }))).toBe(false);
    expect(darfZuordnen(kopf({ automatisch_uebernommen_am: '2026-11-09T10:00:00Z' }))).toBe(false);
    expect(darfZuordnen(kopf({ teil_von: 'k' }))).toBe(false);
    expect(darfZuordnen(kopf({ geltende_art: 'energieausweis' }))).toBe(false);
    // Jede Art mit Kosten, nicht nur `rechnung` (Lasse, 2026-11-09).
    expect(darfZuordnen(kopf({ geltende_art: 'gebuehrenbescheid' }))).toBe(true);
    expect(darfZuordnen(kopf({ geltende_art: 'hausgeldabrechnung' }))).toBe(true);
    expect(darfZuordnen(kopf({ geltende_art: 'messdienstabrechnung' }))).toBe(true);
    expect(darfZuordnen(kopf({ geltende_art: 'leistungsnachweis' }))).toBe(false);
    expect(darfZuordnen(kopf({ geltende_art: 'mietvertrag' }))).toBe(false);
  });
  it('nur sicher und nur mit gekennzeichneter Anschrift', () => {
    expect(zielDerRechnung(sicher('o', 'Musterweg 12'))).toBe('o');
    expect(zielDerRechnung(sicher('o', null))).toBeNull();
    expect(zielDerRechnung({ ...sicher('o', 'Musterweg 12'), objekt_fall: 'nicht_sicher' })).toBeNull();
    expect(zielDerRechnung(objektfrageUnbekannt())).toBeNull();
  });
  it('nimmt nur eine Liste von Kennungen', () => {
    expect(stapelAusRumpf({ beleg_ids: ['a', 'a', 'b'] })).toEqual(['a', 'b']);
    expect(stapelAusRumpf({ beleg_ids: [] })).toBeNull();
    expect(stapelAusRumpf({ beleg_ids: [1] })).toBeNull();
    expect(stapelAusRumpf(null)).toBeNull();
    expect(stapelAusRumpf({ beleg_ids: Array.from({ length: 201 }, (_, i) => `b${i}`) })).toBeNull();
  });
});

describe('Am Nachbau: der Stapel aus „Objekt anlegen“', () => {
  it('tut nichts, solange ein Vertrag offen ist', async () => {
    db.tabellen.beleg.push(beleg('vertrag', { geltende_art: 'mietvertrag', dokumentart: 'mietvertrag' }));
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));

    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'wasser'] });
    expect(r).toEqual({ ok: true, entschieden: false, zugeordnet: [], weitere_zugeordnet: [], uebernommen: [], je_objekt: [], ohne_objekt: [] });
    expect(zeile('wasser').objekt_id).toBeNull();
  });

  it('ordnet nach dem letzten Vertrag die Rechnung mit Verbrauchsstelle zu, die mit nur dem Empfaenger nicht', async () => {
    db.tabellen.beleg.push(beleg('vertrag', { geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: HINTEN }));
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg.push(beleg('vers'));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));
    db.tabellen.beleg_extraktion.push(lesung('vers', NUR_EMPFAENGER));

    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'wasser', 'vers'] });
    // Seit ADR 0485 mit den Zahlen je Objekt und dem Grund fuer das Dokument ohne
    // Objekt: im Text der Versicherung steht nur der Empfaenger, keine
    // gekennzeichnete Anschrift.
    const zahlen = {
      weitere_zugeordnet: [],
      je_objekt: [{ objekt_id: HINTEN, dokumente: 2, uebernommen: 1, zu_pruefen: 1, abgelegt: 0, abrechnungen_zu_pruefen: [] }],
      ohne_objekt: [{ beleg_id: 'vers', kennung: 'keine_anschrift', satz: satzZu('keine_anschrift', {}) }],
    };
    expect(r).toEqual({ ok: true, entschieden: true, zugeordnet: [{ beleg_id: 'wasser', objekt_id: HINTEN }], uebernommen: [], ...zahlen });
    expect(zeile('wasser').objekt_id).toBe(HINTEN);
    expect(zeile('vers').objekt_id).toBeNull();
    // Ohne Vorbelegung nicht durchweg klar: bleibt zu pruefen (ADR 0315).
    expect(zeile('wasser')).toMatchObject({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null });
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'beleg.objekt_erkannt')).toHaveLength(1);

    // Ein zweiter Aufruf findet nichts mehr.
    const noch = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'wasser', 'vers'] });
    expect(noch).toEqual({ ok: true, entschieden: true, zugeordnet: [], uebernommen: [], ...zahlen });
  });

  it('nimmt die Seiten einer mehrseitigen Rechnung mit', async () => {
    db.tabellen.beleg.push(beleg('wasser'));
    db.tabellen.beleg.push(beleg('wasser-2', { teil_von: 'wasser', seite: 2 }));
    db.tabellen.beleg_extraktion.push(lesung('wasser', AN_VORNE_FUER_HINTEN));

    await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['wasser', 'wasser-2'] });
    expect(zeile('wasser').objekt_id).toBe(HINTEN);
    expect(zeile('wasser-2').objekt_id).toBe(HINTEN);
  });

  it('lehnt einen ungeformten Rumpf ab', async () => {
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: 'wasser' });
    expect(r).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'beleg_ids' });
  });
});

describe('Der offene Stapel nach dem Neuladen (ADR 0481, Folgen vom 2026-11-09)', () => {
  it('wird wieder aufgenommen, solange gelesen wird oder ein Vertrag offen ist', () => {
    expect(stapelWiederaufnehmen([{ id: 'r', geltende_art: 'rechnung' }], true)).toBe(true);
    expect(stapelWiederaufnehmen([{ id: 'v', geltende_art: 'mietvertrag' }], false)).toBe(true);
    expect(stapelWiederaufnehmen([{ id: 'r', geltende_art: 'rechnung' }], false)).toBe(false);
    expect(stapelWiederaufnehmen([], true)).toBe(false);
  });

  it('ohne offenen Kopf der Station gibt es nichts wieder aufzunehmen, die Rechnung mit Objekt geht in den Schritt ohne Karte', async () => {
    db.tabellen.beleg.push(beleg('fertig', { erklaerte_art: 'stammdaten', objekt_id: HINTEN }));
    db.tabellen.beleg.push(beleg('geprueft', { erklaerte_art: 'stammdaten', objekt_id: HINTEN, vom_nutzer_geprueft: true }));
    db.tabellen.beleg.push(beleg('andere', { erklaerte_art: 'rechnung' }));
    expect(await offenerStapel(als)).toEqual({ ok: true, wiederaufnehmen: false, liest: false, beleg_ids: [], nachzuordnen: ['fertig'] });
  });
});

describe('Welche Arten zugeordnet werden (ADR 0481, Folgen vom 2026-11-09)', () => {
  it('jede mit Kosten, keine ohne Geld, keine, die ihr Haus selbst erkennt', () => {
    for (const art of ['rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag', 'mahnung', 'messdienstabrechnung', 'hausgeldabrechnung']) {
      expect(artMitKosten(art)).toBe(true);
    }
    for (const art of ['mietvertrag', 'mietanpassung', 'eigene_abrechnung', 'informationsblatt', 'wirtschaftsplan', 'sonstiges', 'unlesbar', null]) {
      expect(artMitKosten(art)).toBe(false);
    }
  });
});

describe('Nach der Zuordnung ohne Karte (ADR 0481, Folgen vom 2026-11-09)', () => {
  it('nur ein ungepruefter, nicht uebernommener Kopf mit Kosten und Objekt', () => {
    expect(darfUebernehmen(kopf({ objekt_id: 'o' }), false)).toBe(true);
    expect(darfUebernehmen(kopf({}), true)).toBe(true);
    expect(darfUebernehmen(kopf({}), false)).toBe(false);
    expect(darfUebernehmen(kopf({ objekt_id: 'o', vom_nutzer_geprueft: true }), false)).toBe(false);
    expect(darfUebernehmen(kopf({ objekt_id: 'o', automatisch_uebernommen_am: '2026-11-09T10:00:00Z' }), false)).toBe(false);
    expect(darfUebernehmen(kopf({ objekt_id: 'o', geltende_art: 'informationsblatt' }), false)).toBe(false);
    expect(darfUebernehmen(kopf({ objekt_id: 'o', teil_von: 'k' }), false)).toBe(false);
  });
});

describe('Der Grundsteuerbescheid nach seinem Adressaten (ADR 0478, #1608)', () => {
  const lage = {
    profil: { anzeigename: 'Muster GbR', gesellschaft_name: 'Muster GbR', vorname: null, nachname: null },
    namen: [
      { id: 'n1', name: 'Erika Beispiel', schluessel: 'beispiel erika', rolle: 'vertrete_ich' as const, geaendert_am: '2026-11-01' },
      { id: 'n2', name: 'Otto Fremd', schluessel: 'fremd otto', rolle: 'fremd' as const, geaendert_am: '2026-11-01' },
    ],
  };

  it('erkennt einen Bescheid oder eine Rechnung, die Grundsteuer nennt', () => {
    expect(istGrundsteuerbescheid('gebuehrenbescheid', 'Bescheid über Grundsteuer für 2026')).toBe(true);
    expect(istGrundsteuerbescheid('gebuehrenbescheid', 'Abfallgebühren 2026')).toBe(false);
    expect(istGrundsteuerbescheid('mietvertrag', 'Grundsteuer ist umlegbar')).toBe(false);
  });

  it('an den Vermieter: Profildaten oder ein Name, den er als seinen beantwortet hat', () => {
    expect(anDenVermieter('Muster GbR', lage)).toBe(true);
    expect(anDenVermieter('Erika Beispiel', lage)).toBe(true);
    expect(anDenVermieter('Otto Fremd', lage)).toBe(false);
    expect(anDenVermieter('Jemand Unbekannt', lage)).toBe(false);
    expect(anDenVermieter(null, lage)).toBe(false);
  });

  it('laesst die Unternummer offen, die Hausnummer selbst nicht', () => {
    const o = { id: 'o', strasse: 'Weg', plz: '12345', ort: 'Ort', anschrift_nr: null, bezeichnung: 'Reihenhaus' };
    expect(ohneUnternummer([{ ...o, hausnummer: '18/1' }, { ...o, hausnummer: '18 / 2' }, { ...o, hausnummer: '18a' }])
      .map((x) => x.hausnummer)).toEqual(['18', '18', '18a']);
  });
});

describe('Am Nachbau: der Grundsteuerbescheid ohne Unternummer (ADR 0478, #1608)', () => {
  const BESCHEID = 'Stadt Uebungsstadt, Steueramt\n\nMuster GbR\nLindenallee 7\n34117 Uebungsstadt\n\n'
    + 'Grundsteuerbescheid für 2026\n\nGrundstück: Musterweg 12, Wohnung 3, 34119 Uebungsstadt\n\nGrundsteuer 179,82 €';
  beforeEach(() => {
    db.tabellen.objekt = [haus(VORNE), haus(HINTEN, { ...HINTEN_ANSCHRIFT, hausnummer: '12/1' })];
    db.tabellen.profil = [{ id: 'nutzer-1', anzeigename: 'Muster GbR', gesellschaft_name: 'Muster GbR', vorname: null, nachname: null }];
    db.tabellen.bekannter_name = [];
    db.tabellen.beleg.push(beleg('steuer', { geltende_art: 'gebuehrenbescheid', dokumentart: 'gebuehrenbescheid' }));
  });

  it('an den Vermieter: zum Haus mit derselben Hausnummer, die Unternummer offen', async () => {
    db.tabellen.beleg_extraktion.push(lesung('steuer', BESCHEID, { rohantwort: { pages: [{ index: 0, markdown: BESCHEID }], documentAnnotation: { empfaenger: 'Muster GbR' } } }));
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['steuer'] });
    expect(r).toMatchObject({ ok: true, zugeordnet: [{ beleg_id: 'steuer', objekt_id: HINTEN }] });
  });

  it('an jemand anderen: ohne Objekt', async () => {
    db.tabellen.beleg_extraktion.push(lesung('steuer', BESCHEID, { rohantwort: { pages: [{ index: 0, markdown: BESCHEID }], documentAnnotation: { empfaenger: 'Otto Nachbar' } } }));
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['steuer'] });
    expect(r).toMatchObject({ ok: true, zugeordnet: [] });
    expect(zeile('steuer').objekt_id).toBeNull();
  });
});

// --- ADR 0485 (#1652, #1365): Abrechnungen, Schreiben, begleitende Dokumente --

/** Die Objekte der Sollwerte aus #1652, erfunden: eine Eigentumswohnung und ein Reihenhaus mit Unternummer. */
const ZWEI = hauskandidatenAus([
  { id: 'etw', strasse: 'Lindenallee', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt' },
  { id: 'reihenhaus', strasse: 'Musterweg', hausnummer: '12/1', plz: '34119', ort: 'Uebungsstadt' },
]);

const mvMit = (id: string, einheit: string, mieter: [string, string][], beginn = '2020-01-01', ende: string | null = null): MietverhaeltnisMitMietern => ({
  id, einheit_id: einheit, beginn, ende, mieter: mieter.map(([vorname, nachname]) => ({ vorname, nachname })),
});

/** Eine eigene Abrechnung, wie `abrechnungImStapel` sie liefert, mit der echten Erkennung der Anschrift. */
function abrechnung(
  hausnummer: string | null,
  namen: [string, string][],
  objekt: Objektzeichen | null,
  strasse = hausnummer === '7' ? 'Lindenallee' : 'Musterweg',
  lage: string | null = null,
): AbrechnungImStapel {
  const plz = strasse === 'Lindenallee' ? '34117' : '34119';
  return {
    erkennung: hausnummer === null ? null : erkenneHaus({ strasse, hausnummer, plz, ort: 'Uebungsstadt' }, ZWEI, 'Die Abrechnung'),
    lage,
    namen: namen.map(([vorname, nachname]) => ({ vorname, nachname })),
    zeitraum: { von: '2024-01-01', bis: '2024-12-31' },
    objekt,
  };
}

const einheit = (id: string, bezeichnung: string) => ({ id, bezeichnung, wird_vermietet: true });
/** Die Eigentumswohnung und das Reihenhaus: je eine Einheit mit ihrem Mieter. */
const IN_DER_ETW: Objektzeichen = { einheiten: [einheit('einheit-etw', 'EG')], mietverhaeltnisse: [mvMit('mv-etw', 'einheit-etw', [['Erika', 'Beispiel']])] };
const IM_REIHENHAUS: Objektzeichen = { einheiten: [einheit('einheit-rh', 'Haus')], mietverhaeltnisse: [mvMit('mv-rh', 'einheit-rh', [['Karl', 'Muster']])] };
/** Ein Haus mit zwei Einheiten: unten Karl Muster, oben Eva Muster. */
const ZWEI_EINHEITEN: Objektzeichen = {
  einheiten: [einheit('eg', 'EG'), einheit('og', '1. OG')],
  mietverhaeltnisse: [mvMit('m-eg', 'eg', [['Karl', 'Muster']]), mvMit('m-og', 'og', [['Eva', 'Muster']])],
};

describe('Die eigene Abrechnung des Stapels (ADR 0485, Punkt 1, mit ADR 0491)', () => {
  it('Sollwert 1: die Abrechnung der Eigentumswohnung geht an deren Objekt', () => {
    expect(zielDerAbrechnung(abrechnung('7', [['Erika', 'Beispiel']], IN_DER_ETW))).toEqual({ objekt_id: 'etw', grund: null });
  });

  it('Sollwert 2: die Abrechnung des Nachbarhauses bleibt ohne Objekt, das Objekt ist nicht angelegt', () => {
    const a = abrechnung('12/2', [['Hans', 'Nachbar']], IM_REIHENHAUS);
    // Die Anschrift passt nur ungefaehr zum Reihenhaus, an der Unternummer.
    expect(a.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'reihenhaus' });
    expect(zielDerAbrechnung(a)).toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt' });
  });

  it('Sollwert 4, darf nicht: dem Reihenhaus ueber die Anschrift zugeordnet, obwohl ein lesbarer Name zu keinem Mieter passt', () => {
    // Die Unternummer als „12/1“ verlesen: die Anschrift passt sicher, und das Reihenhaus hat eine Einheit.
    const a = abrechnung('12/1', [['Hans', 'Nachbar']], IM_REIHENHAUS);
    expect(a.erkennung?.antwort).toBe('sicher');
    expect(zielDerAbrechnung(a)).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });

  it('bei einer Einheit genuegt die Anschrift, solange kein Mietername lesbar ist (ADR 0491, Lasse 2026-11-11)', () => {
    // Name fehlt: die Anschrift genuegt.
    expect(zielDerAbrechnung(abrechnung('7', [], IN_DER_ETW))).toEqual({ objekt_id: 'etw', grund: null });
    // Name lesbar und passt zu keinem Mieter dort, auch dem einer Vormieterin nicht: kein Objekt.
    expect(zielDerAbrechnung(abrechnung('7', [['Otto', 'Fremd']], IN_DER_ETW))).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
    const vormieterin = { ...IN_DER_ETW, mietverhaeltnisse: [mvMit('mv-alt', 'einheit-etw', [['Erika', 'Beispiel']], '2018-01-01', '2022-12-31')] };
    expect(zielDerAbrechnung(abrechnung('7', [['Erika', 'Beispiel']], vormieterin))).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });

  it('bei mehreren Einheiten muss der Mietername oder die Lage eindeutig passen (ADR 0491)', () => {
    expect(zielDerAbrechnung(abrechnung('12/1', [['Eva', 'Muster']], ZWEI_EINHEITEN))).toEqual({ objekt_id: 'reihenhaus', grund: null });
    expect(zielDerAbrechnung(abrechnung('12/1', [], ZWEI_EINHEITEN, 'Musterweg', '1. OG'))).toEqual({ objekt_id: 'reihenhaus', grund: null });
    // Weder Name noch Lage, oder nur der Familienname, der in beiden wohnt: nicht eindeutig.
    expect(zielDerAbrechnung(abrechnung('12/1', [], ZWEI_EINHEITEN))).toEqual({ objekt_id: null, grund: 'einheit_nicht_eindeutig' });
    expect(zielDerAbrechnung({ ...abrechnung('12/1', [], ZWEI_EINHEITEN), namen: [{ vorname: null, nachname: 'Muster' }] }))
      .toEqual({ objekt_id: null, grund: 'einheit_nicht_eindeutig' });
    // Ein fremder Name haelt auch bei mehreren Einheiten an (Nachdurchsicht A).
    expect(zielDerAbrechnung(abrechnung('12/1', [['Hans', 'Nachbar']], ZWEI_EINHEITEN))).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });

  it('Nachdurchsicht A: bei mehreren Einheiten genuegt die einzige vermietete nicht, und ein fremder Name haelt an', () => {
    const einVermietet: Objektzeichen = {
      einheiten: [einheit('eg', 'EG'), { ...einheit('og', '1. OG'), wird_vermietet: false }],
      mietverhaeltnisse: [mvMit('m-eg', 'eg', [['Karl', 'Muster']])],
    };
    // Weder Name noch Lage: bis zur Nachdurchsicht nahm die Erkennung die einzige vermietete Einheit.
    expect(zielDerAbrechnung(abrechnung('12/1', [], einVermietet))).toEqual({ objekt_id: null, grund: 'einheit_nicht_eindeutig' });
    expect(zielDerAbrechnung(abrechnung('12/1', [], einVermietet, 'Musterweg', 'EG'))).toEqual({ objekt_id: 'reihenhaus', grund: null });
    expect(zielDerAbrechnung(abrechnung('12/1', [['Hans', 'Nachbar']], einVermietet))).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });

  it('Nachdurchsicht B: ein fremder Name bei mehreren Einheiten: die Rueckfrage nennt kein Objekt', () => {
    const z = zielDerAbrechnung(abrechnung('12/1', [['Hans', 'Nachbar']], ZWEI_EINHEITEN, 'Musterweg', '1. OG'));
    expect(z).toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
    expect(rueckfrageOhneKandidat(z.grund)).toBe(true);
  });

  it('Nachdurchsicht C: nur ungefaehr, aber die Lage trifft eine Einheit dort: der Kandidat bleibt', () => {
    expect(zielDerAbrechnung(abrechnung('12/2', [], ZWEI_EINHEITEN, 'Musterweg', '1. OG')))
      .toEqual({ objekt_id: null, grund: 'anschrift_nicht_sicher' });
    expect(zielDerAbrechnung(abrechnung('12/2', [], ZWEI_EINHEITEN, 'Musterweg', 'Dachgeschoss')))
      .toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt' });
  });

  it('nur ungefaehr, aber der Name passt dort: ohne Objekt, die Anschrift ist nicht sicher', () => {
    expect(zielDerAbrechnung(abrechnung('12/2', [['Karl', 'Muster']], IM_REIHENHAUS)))
      .toEqual({ objekt_id: null, grund: 'anschrift_nicht_sicher' });
  });

  it('keine Anschrift, eine fremde, mehrere, oder der Kandidat nicht zu lesen', () => {
    const leer = { einheiten: [], mietverhaeltnisse: [] };
    expect(zielDerAbrechnung(abrechnung(null, [['Erika', 'Beispiel']], leer))).toEqual({ objekt_id: null, grund: 'keine_anschrift' });
    expect(zielDerAbrechnung(abrechnung('3', [['Erika', 'Beispiel']], leer, 'Fremdweg'))).toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt' });
    const mehrere = { antwort: 'mehrere', kandidat: null, kandidaten: ['etw', 'reihenhaus'] } as unknown as Hauserkennung;
    expect(zielDerAbrechnung({ ...abrechnung('7', [['Erika', 'Beispiel']], IN_DER_ETW), erkennung: mehrere }))
      .toEqual({ objekt_id: null, grund: 'mehrere_objekte' });
    expect(zielDerAbrechnung(abrechnung('7', [['Erika', 'Beispiel']], null))).toEqual({ objekt_id: null, grund: null });
  });
});

/** Ein Mietverhaeltnis des Bestands als Ziel eines Schreibens, so viel, wie die Regel braucht. */
const bestandsziel = (id: string, objekt: 'etw' | 'reihenhaus', nachname: string, vorname = 'Erika'): Bestandsziel => ({
  art: 'mietverhaeltnis', id, objekt_id: objekt,
  strasse: objekt === 'etw' ? 'Lindenallee' : 'Musterweg', hausnummer: objekt === 'etw' ? '7' : '12/1',
  plz: objekt === 'etw' ? '34117' : '34119', ort: 'Uebungsstadt',
  mieter: [{ vorname, nachname }], beginn: '2020-01-01', ende: null,
  einheit: 'EG', einheit_id: `einheit-${id}`, einheit_etage: null, nachname, beleg_id: null,
  mv: {} as Bestandsziel['mv'],
});
const ZIELE = [bestandsziel('mv-etw', 'etw', 'Beispiel'), bestandsziel('mv-rh', 'reihenhaus', 'Muster', 'Karl')];

const schreibenAn = (hausnummer: string | null, nachname: string, vorname = 'Erika', strasse = 'Lindenallee'): Schreibenzeichen => ({
  strasse: hausnummer === null ? null : strasse, hausnummer, plz: null, ort: null,
  empfaenger: [{ vorname, nachname }], datum: '2024-06-01', stichtag: '2024-09-01',
});

const imStapel = (briefe: Schreibenzeichen[], offen: Vertragsziel[] | null = []): SchreibenImStapel => ({ briefe, imBestand: ZIELE, offen });

describe('Die Mietanpassung des Stapels (ADR 0485, Punkt 2)', () => {
  it('geht an das Objekt des vorbelegten Mietverhaeltnisses', () => {
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel')]))).toEqual({ objekt_id: 'etw', grund: null });
  });

  it('ein Ziel, das nur ein noch nicht uebernommener Vertrag ist, zaehlt nicht', () => {
    const vertrag: Vertragsziel = {
      art: 'vertrag', id: 'vertrag-neu', strasse: 'Ahornweg', hausnummer: '3', plz: null, ort: null,
      mieter: [{ vorname: 'Otto', nachname: 'Neumann' }], beginn: '2021-01-01', ende: null,
    };
    // Der Empfaenger steht genau im offenen Vertrag: das ist der Grund (Durchsicht 1).
    expect(zielDesSchreibens(imStapel([schreibenAn('3', 'Neumann', 'Otto', 'Ahornweg')], [vertrag])))
      .toEqual({ objekt_id: null, grund: 'mieter_in_offenem_vertrag' });
    // Steht derselbe Mieter genau auch in einem offenen Vertrag, wird nichts vorbelegt (ADR 0226).
    const zweiter: Vertragsziel = { ...vertrag, strasse: 'Lindenallee', hausnummer: '7', mieter: [{ vorname: 'Erika', nachname: 'Beispiel' }] };
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel')], [zweiter])))
      .toEqual({ objekt_id: null, grund: 'mieter_in_offenem_vertrag' });
    // Ein offener Vertrag eines anderen Mieters aendert den Grund nicht.
    expect(zielDesSchreibens(imStapel([schreibenAn('12/2', 'Nachbar', 'Hans', 'Musterweg')], [vertrag])))
      .toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt' });
  });

  it('lassen sich die offenen Vertraege nicht lesen, nichts', () => {
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel')], null))).toEqual({ objekt_id: null, grund: null });
    expect(zielDesSchreibens(imStapel([]))).toEqual({ objekt_id: null, grund: null });
  });

  it('mehrere Schreiben in der Datei: alle vorbelegt und auf dasselbe Objekt', () => {
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel'), schreibenAn('7', 'Beispiel')])))
      .toEqual({ objekt_id: 'etw', grund: null });
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel'), schreibenAn('12/1', 'Muster', 'Karl', 'Musterweg')])))
      .toEqual({ objekt_id: null, grund: 'mehrere_objekte' });
    expect(zielDesSchreibens(imStapel([schreibenAn('7', 'Beispiel'), schreibenAn('7', 'Fremd', 'Otto')])))
      .toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });

  it('der Grund am ersten Schreiben ohne Ziel: keine Anschrift, nicht angelegt, kein Mieter dort', () => {
    expect(zielDesSchreibens(imStapel([schreibenAn(null, 'Beispiel')]))).toEqual({ objekt_id: null, grund: 'keine_anschrift' });
    expect(zielDesSchreibens(imStapel([schreibenAn('12/2', 'Nachbar', 'Hans', 'Musterweg')])))
      .toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt' });
    expect(zielDesSchreibens(imStapel([schreibenAn('12/1', 'Nachbar', 'Hans', 'Musterweg')])))
      .toEqual({ objekt_id: null, grund: 'mieter_passt_nicht' });
  });
});

const zeileMit = (id: string, objekt_id: string | null, lieferant: string | null, rechnungsdatum: string | null) =>
  ({ id, objekt_id, lieferant, rechnungsdatum });

describe('Die begleitenden Dokumente des Stapels (ADR 0485, Punkt 3)', () => {
  const RECHNUNG = zeileMit('rechnung', 'reihenhaus', 'Stadtwerke Übungsstadt GmbH', '2025-03-04');

  it('Sollwert 3: gleicher Absender und gleiches Datum wie eine zugeordnete Rechnung, dasselbe Objekt', () => {
    const nachweis = zeileMit('nachweis', null, 'STADTWERKE Übungsstadt GmbH.', '2025-03-04');
    expect(zielDesBegleiters(nachweis, [RECHNUNG], objektfrageUnbekannt()))
      .toEqual({ objekt_id: 'reihenhaus', grund: null, nach: 'absender_und_datum' });
  });

  it('der Absender allein zaehlt nie: ohne Datum oder mit anderem Datum die Anschrift', () => {
    const ohneDatum = zeileMit('nachweis', null, 'Stadtwerke Übungsstadt GmbH', null);
    expect(zielDesBegleiters(ohneDatum, [RECHNUNG], objektfrageUnbekannt())).toEqual({ objekt_id: null, grund: 'keine_anschrift', nach: null });
    const anderes = zeileMit('nachweis', null, 'Stadtwerke Übungsstadt GmbH', '2025-04-01');
    expect(zielDesBegleiters(anderes, [RECHNUNG], sicher('etw', 'Lindenallee 7'))).toEqual({ objekt_id: 'etw', grund: null, nach: 'anschrift' });
  });

  it('gleicher Absender und gleiches Datum in zwei Objekten: die Anschrift entscheidet', () => {
    const nachweis = zeileMit('nachweis', null, 'Stadtwerke Übungsstadt GmbH', '2025-03-04');
    const zwei = [RECHNUNG, zeileMit('rechnung-2', 'etw', 'Stadtwerke Übungsstadt GmbH', '2025-03-04')];
    expect(zielDesBegleiters(nachweis, zwei, { ...objektfrageUnbekannt(), objekt_fall: 'keines', gelesene_anschrift: 'Fremdweg 3' }))
      .toEqual({ objekt_id: null, grund: 'objekt_nicht_angelegt', nach: null });
  });

  it('ohne Objektfrage, weil die Lesungen nicht zu holen waren, ohne Grund', () => {
    expect(zielDesBegleiters(zeileMit('n', null, null, null), [RECHNUNG], null)).toEqual({ objekt_id: null, grund: null, nach: null });
  });
});

describe('Der Grund aus der Objektfrage (ADR 0485, Punkt 4)', () => {
  it('fuer Rechnungen und begleitende Dokumente', () => {
    const fall = (objekt_fall: Objektfrage['objekt_fall'], gelesene_anschrift: string | null = 'Musterweg 3'): Objektfrage =>
      ({ ...objektfrageUnbekannt(), objekt_fall, gelesene_anschrift });
    expect(grundDerObjektfrage(fall('keines'))).toBe('objekt_nicht_angelegt');
    expect(grundDerObjektfrage(fall('nicht_sicher'))).toBe('anschrift_nicht_sicher');
    expect(grundDerObjektfrage(fall('mehrere'))).toBe('mehrere_objekte');
    expect(grundDerObjektfrage(fall('unbekannt', null))).toBe('keine_anschrift');
    // Sicher nur im freien Text: das zaehlt nicht (ADR 0352).
    expect(grundDerObjektfrage(fall('sicher', null))).toBe('keine_anschrift');
    expect(zielNachAnschrift(sicher('o', 'Musterweg 12'))).toEqual({ objekt_id: 'o', grund: null });
  });
});

describe('Welcher Kopf auf welchem Weg zugeordnet wird (ADR 0485)', () => {
  it('Abrechnung, Schreiben, Leistungsnachweis und Informationsblatt dazu, sonst nichts Neues', () => {
    expect(wegDerArt('rechnung')).toBe('kosten');
    expect(wegDerArt('eigene_abrechnung')).toBe('abrechnung');
    expect(wegDerArt('mietanpassung')).toBe('schreiben');
    expect(wegDerArt('leistungsnachweis')).toBe('begleitend');
    expect(wegDerArt('informationsblatt')).toBe('begleitend');
    for (const art of ['mietvertrag', 'sonstiges', 'wirtschaftsplan', 'unlesbar', 'lieferschein', null]) expect(wegDerArt(art)).toBeNull();
  });

  it('nur ein offener Kopf ohne Objekt, keine Abrechnung im Archiv', () => {
    const abr = kopf({ id: 'a', geltende_art: 'eigene_abrechnung' });
    expect(wegDesKopfes(abr)).toBe('abrechnung');
    expect(wegDesKopfes({ ...abr, objekt_id: 'o' })).toBeNull();
    expect(wegDesKopfes({ ...abr, vom_nutzer_geprueft: true })).toBeNull();
    expect(wegDesKopfes({ ...abr, automatisch_uebernommen_am: '2026-11-10T10:00:00Z' })).toBeNull();
    expect(wegDesKopfes({ ...abr, teil_von: 'k' })).toBeNull();
    expect(wegDesKopfes({ ...abr, hinweis_antworten: mitArchivvermerk({}, 'kein_objekt', '2026-11-10T10:00:00Z') })).toBeNull();
  });

  it('ohne Karte weiter nur mit Kosten (Punkt 8)', () => {
    expect(darfUebernehmen(kopf({ geltende_art: 'eigene_abrechnung', objekt_id: 'o' }), false)).toBe(false);
    expect(darfUebernehmen(kopf({ geltende_art: 'mietanpassung' }), true)).toBe(false);
    expect(hatWirkung('eigene_abrechnung')).toBe(true);
    expect(hatWirkung('leistungsnachweis')).toBe(false);
  });
});

describe('Die Zahlen je Objekt (ADR 0485, Punkt 6)', () => {
  it('jeder Kopf in genau einer Zahl, ohne Objekt mit Grund, Abgelegtes nicht ohne Objekt', () => {
    const archiv = mitArchivvermerk({}, 'kein_objekt', '2026-11-10T10:00:00Z');
    const koepfe = [
      kopf({ id: 'vertrag', geltende_art: 'mietvertrag', objekt_id: 'A', vom_nutzer_geprueft: true }),
      kopf({ id: 'abr', geltende_art: 'eigene_abrechnung', objekt_id: 'A' }),
      kopf({ id: 'r1', objekt_id: 'A' }),
      kopf({ id: 'r2', objekt_id: 'A', automatisch_uebernommen_am: '2026-11-10T10:00:00Z' }),
      kopf({ id: 'r3', objekt_id: 'B' }),
      kopf({ id: 'nachweis', geltende_art: 'leistungsnachweis', objekt_id: 'A' }),
      kopf({ id: 'frueher', geltende_art: 'mietvertrag', objekt_id: 'A', frueherer_vertrag: true }),
      kopf({ id: 'blatt', objekt_id: 'A', teil_von: 'r1' }),
      kopf({ id: 'sonst', geltende_art: 'sonstiges' }),
      kopf({ id: 'nachbar', geltende_art: 'eigene_abrechnung' }),
      kopf({ id: 'imArchiv', geltende_art: 'eigene_abrechnung', hinweis_antworten: archiv }),
      kopf({ id: 'frueherOhne', geltende_art: 'mietvertrag', frueherer_vertrag: true }),
    ];
    const z = zaehleDenStapel(koepfe, new Set(['r1']), new Map([['nachbar', 'objekt_nicht_angelegt' as const]]));
    expect(z.je_objekt).toEqual([
      { objekt_id: 'A', dokumente: 6, uebernommen: 3, zu_pruefen: 1, abgelegt: 2, abrechnungen_zu_pruefen: ['abr'] },
      { objekt_id: 'B', dokumente: 1, uebernommen: 0, zu_pruefen: 1, abgelegt: 0, abrechnungen_zu_pruefen: [] },
    ]);
    expect(z.ohne_objekt).toEqual([
      { beleg_id: 'sonst', kennung: null, satz: null },
      { beleg_id: 'nachbar', kennung: 'objekt_nicht_angelegt', satz: satzZu('objekt_nicht_angelegt', {}) },
    ]);
  });

  it('ein Informationsblatt ohne eigene Angaben ist keine Aufgabe und steht nicht unter „ohne Objekt“ (ADR 0512)', () => {
    const koepfe = [kopf({ id: 'info', geltende_art: 'informationsblatt' }), kopf({ id: 'sonst', geltende_art: 'sonstiges' })];
    const z = zaehleDenStapel(koepfe, new Set(), new Map(), new Set(['info']));
    expect(z.ohne_objekt).toEqual([{ beleg_id: 'sonst', kennung: null, satz: null }]);
  });
});

describe('Am Nachbau: Abrechnungen und begleitende Dokumente nach dem letzten Vertrag (ADR 0485, #1652)', () => {
  const ETW = 'objekt-etw';
  const RH = 'objekt-reihenhaus';
  const abrechnungslesung = (belegId: string, hausnummer: string, strasse: string, plz: string, mieter: [string, string]) =>
    lesung(belegId, `Muster GbR · Lindenallee 7 · 34117 Uebungsstadt\n\nBetriebskostenabrechnung 2024\n${strasse} ${hausnummer}`, {
      vorschlag: {
        form: 'eigene_abrechnung', objektStrasse: strasse, objektHausnummer: hausnummer, objektPlz: plz, objektOrt: 'Uebungsstadt',
        mieter: [{ vorname: mieter[0], nachname: mieter[1] }], von: '2024-01-01', bis: '2024-12-31', nutzungVon: null, nutzungBis: null,
      },
    });

  beforeEach(() => {
    db.tabellen.objekt = [haus(ETW), haus(RH, { strasse: 'Musterweg', hausnummer: '12/1', plz: '34119' })];
    db.tabellen.einheit = [
      { id: 'einheit-etw', objekt_id: ETW, nutzungsart: 'wohnen' },
      { id: 'einheit-rh', objekt_id: RH, nutzungsart: 'wohnen' },
      { id: 'garage-rh', objekt_id: RH, nutzungsart: 'garage' },
    ];
    db.tabellen.mietverhaeltnis = [
      { id: 'mv-etw', einheit_id: 'einheit-etw', beginn: '2020-01-01', ende: null },
      { id: 'mv-rh', einheit_id: 'einheit-rh', beginn: '2020-01-01', ende: null },
      // Die Garage des Reihenhauses an jemand anderen: sie zaehlt nie (ADR 0346).
      { id: 'mv-garage', einheit_id: 'garage-rh', beginn: '2020-01-01', ende: null },
    ];
    db.tabellen.mietverhaeltnis_mieter = [
      { mietverhaeltnis_id: 'mv-etw', mieter_id: 'p-etw' },
      { mietverhaeltnis_id: 'mv-rh', mieter_id: 'p-rh' },
      { mietverhaeltnis_id: 'mv-garage', mieter_id: 'p-garage' },
    ];
    db.tabellen.mieter = [
      { id: 'p-etw', vorname: 'Erika', nachname: 'Beispiel' },
      { id: 'p-rh', vorname: 'Karl', nachname: 'Muster' },
      { id: 'p-garage', vorname: 'Hans', nachname: 'Nachbar' },
    ];
    db.tabellen.eigene_abrechnung = [];
    db.tabellen.umlagepraxis = [];
    const stapel = { erklaerte_art: 'stammdaten', hinweis_antworten: {} };
    db.tabellen.beleg.push(
      beleg('vertrag-etw', { ...stapel, geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: ETW }),
      beleg('vertrag-rh', { ...stapel, geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: RH }),
      beleg('abr-etw', { ...stapel, geltende_art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung' }),
      beleg('abr-nachbar', { ...stapel, geltende_art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung' }),
      beleg('abr-verlesen', { ...stapel, geltende_art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung' }),
      beleg('wasser', { ...stapel, objekt_id: RH, lieferant: 'Stadtwerke Übungsstadt GmbH', rechnungsdatum: '2025-03-04' }),
      beleg('nachweis', { ...stapel, geltende_art: 'leistungsnachweis', dokumentart: 'leistungsnachweis',
        lieferant: 'STADTWERKE Übungsstadt GmbH.', rechnungsdatum: '2025-03-04' }),
      beleg('sonst', { ...stapel, geltende_art: 'sonstiges', dokumentart: 'sonstiges' }),
    );
    db.tabellen.beleg_extraktion.push(
      abrechnungslesung('abr-etw', '7', 'Lindenallee', '34117', ['Erika', 'Beispiel']),
      // Das Nachbarhaus: eine andere Unternummer, eine andere Mieterin.
      abrechnungslesung('abr-nachbar', '12/2', 'Musterweg', '34119', ['Hanna', 'Nachbar']),
      // Dieselbe, aber die Unternummer als die des Reihenhauses verlesen. Der
      // Name passt nur zum Mieter der Garage, und die zaehlt nicht.
      abrechnungslesung('abr-verlesen', '12/1', 'Musterweg', '34119', ['Hans', 'Nachbar']),
      lesung('nachweis', 'Stadtwerke Übungsstadt GmbH\nArbeitsnachweis Zaehlerwechsel'),
    );
  });

  const STAPEL = ['vertrag-etw', 'vertrag-rh', 'abr-etw', 'abr-nachbar', 'abr-verlesen', 'wasser', 'nachweis', 'sonst'];

  it('Sollwerte 1 bis 4: die Abrechnung der Eigentumswohnung an ihr Objekt, die des Nachbarhauses mit Grund, der Nachweis zur Rechnung', async () => {
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: STAPEL });
    // `zugeordnet` nur mit Kosten: die Seite zeigt sie als Rechnungen (Durchsicht 1).
    expect(r).toMatchObject({
      ok: true, entschieden: true, zugeordnet: [],
      weitere_zugeordnet: [
        { beleg_id: 'abr-etw', objekt_id: ETW, art: 'eigene_abrechnung' },
        { beleg_id: 'nachweis', objekt_id: RH, art: 'leistungsnachweis' },
      ],
    });
    expect(zeile('abr-etw').objekt_id).toBe(ETW);
    expect(zeile('abr-nachbar').objekt_id).toBeNull();
    expect(zeile('abr-verlesen').objekt_id).toBeNull();
    expect(zeile('nachweis').objekt_id).toBe(RH);
    if (!r.ok) throw new Error('Absage');
    expect(r.ohne_objekt).toEqual([
      { beleg_id: 'abr-nachbar', kennung: 'objekt_nicht_angelegt', satz: satzZu('objekt_nicht_angelegt', {}) },
      { beleg_id: 'abr-verlesen', kennung: 'mieter_passt_nicht', satz: satzZu('mieter_passt_nicht', {}) },
      { beleg_id: 'sonst', kennung: null, satz: null },
    ]);
    expect(r.je_objekt).toEqual([
      { objekt_id: ETW, dokumente: 2, uebernommen: 1, zu_pruefen: 1, abgelegt: 0, abrechnungen_zu_pruefen: ['abr-etw'] },
      { objekt_id: RH, dokumente: 3, uebernommen: 1, zu_pruefen: 1, abgelegt: 1, abrechnungen_zu_pruefen: [] },
    ]);
    // Nur das Objekt: die Abrechnung bleibt zu pruefen, und aus keiner entsteht etwas (Punkte 1, 5 und 8).
    expect(zeile('abr-etw')).toMatchObject({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null });
    expect(db.tabellen.eigene_abrechnung).toEqual([]);
    expect(db.tabellen.umlagepraxis).toEqual([]);
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'beleg.objekt_erkannt').map((p) => (p.einzelheiten as { regel?: string }).regel))
      .toEqual(['eigene_abrechnung', 'absender_und_datum']);

    // Ein zweiter Aufruf ordnet nichts mehr zu und zaehlt dasselbe.
    const noch = await rechnungenDesStapelsZuordnen(als, { beleg_ids: STAPEL });
    expect(noch).toMatchObject({ ok: true, zugeordnet: [], weitere_zugeordnet: [], je_objekt: r.je_objekt, ohne_objekt: r.ohne_objekt });
  });

  it('nach dem Neuladen schickt die Seite die Abrechnung ohne Objekt mit, die im Archiv nicht', () => {
    const archiv = mitArchivvermerk({}, 'kein_objekt', '2026-11-10T10:00:00Z');
    expect(nachzuordnenAus(
      [
        { id: 'abr', geltende_art: 'eigene_abrechnung' }, { id: 'abr-archiv', geltende_art: 'eigene_abrechnung', hinweis_antworten: archiv },
        { id: 'schreiben', geltende_art: 'mietanpassung' }, { id: 'nachweis', geltende_art: 'leistungsnachweis' },
        { id: 'r', geltende_art: 'rechnung' }, { id: 'sonst', geltende_art: 'sonstiges' },
      ],
      // Mit Objekt, was ohne Karte durchgehen kann, und seit der Durchsicht die
      // Abrechnungen und Schreiben, damit die Antwort sie zaehlt (Punkt 7).
      [{ id: 'r-mit', geltende_art: 'rechnung' }, { id: 'abr-mit', geltende_art: 'eigene_abrechnung' },
        { id: 'nachweis-mit', geltende_art: 'leistungsnachweis' }, { id: 'vertrag-mit', geltende_art: 'mietvertrag' }],
    )).toEqual(['abr', 'schreiben', 'nachweis', 'r', 'r-mit', 'abr-mit']);
  });
});

// --- Durchsicht 1 zu ADR 0485 ---------------------------------------------------

describe('Die Grenze ohne Pruefseite, der Weg ohne Karte und die Rueckfrage (ADR 0485, Durchsichten 1 und 2; ADR 0491)', () => {
  const erkennung = (strasse: string, hausnummer: string, plz: string) =>
    erkenneHaus({ strasse, hausnummer, plz, ort: 'Uebungsstadt' }, ZWEI, 'Die Abrechnung');
  const mit = (e: Hauserkennung, namen: [string, string][], objekt: Objektzeichen): AbrechnungImStapel => ({
    erkennung: e, lage: null, namen: namen.map(([vorname, nachname]) => ({ vorname, nachname })),
    zeitraum: { von: '2024-01-01', bis: '2024-12-31' }, objekt,
  });

  it('sicher, aber die Postleitzahl verlesen oder die Strasse nur fast gleich: kein Objekt, die Anschrift ist nicht sicher', () => {
    const e = erkennung('Lindenallee', '7', '34177');
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'etw' });
    expect(zielDerAbrechnung(mit(e, [['Erika', 'Beispiel']], IN_DER_ETW))).toEqual({ objekt_id: null, grund: 'anschrift_nicht_sicher' });
    expect(zielDerAbrechnung(mit(erkennung('Lindenalee', '7', '34117'), [['Erika', 'Beispiel']], IN_DER_ETW)))
      .toEqual({ objekt_id: null, grund: 'anschrift_nicht_sicher' });
  });

  it('ohne Karte dieselbe Regel: die verlesene Unternummer mit fremdem Namen geht nicht ans Reihenhaus (Sollwert 4)', () => {
    const verlesen = {
      objektStrasse: 'Musterweg', objektHausnummer: '12/1', objektPlz: '34119', objektOrt: 'Uebungsstadt',
      mieter: [{ vorname: 'Hanna', nachname: 'Nachbar' }], von: '2024-01-01', bis: '2024-12-31',
    };
    // Bis zum 2026-11-11: { haus: 'reihenhaus' }, und danach der Praxisvorschlag dort (#942).
    expect(hausOhneKarte(null, verlesen, ZWEI, IM_REIHENHAUS)).toEqual({ haus: null, gruende: [] });
    expect(hausOhneKarte(null, { ...verlesen, mieter: [{ vorname: 'Karl', nachname: 'Muster' }] }, ZWEI, IM_REIHENHAUS))
      .toEqual({ haus: 'reihenhaus', gruende: [] });
    // Ohne Namen genuegt bei einer Einheit die Anschrift.
    expect(hausOhneKarte(null, { ...verlesen, mieter: [] }, ZWEI, IM_REIHENHAUS)).toEqual({ haus: 'reihenhaus', gruende: [] });
    // Die Postleitzahl verlesen: ohne Karte keines.
    const plz = { ...verlesen, objektStrasse: 'Lindenallee', objektHausnummer: '7', objektPlz: '34177', mieter: [{ vorname: 'Erika', nachname: 'Beispiel' }] };
    expect(hausOhneKarte(null, plz, ZWEI, IN_DER_ETW)).toEqual({ haus: null, gruende: [] });
    // Mit Objekt am Dokument bleibt alles wie bisher.
    expect(hausOhneKarte('reihenhaus', verlesen, ZWEI)).toEqual({ haus: 'reihenhaus', gruende: [] });
  });

  it('Durchsicht 2, A, darf nicht: die Rueckfrage bietet das Reihenhaus nicht an, wenn das Objekt nicht angelegt ist oder der Name nicht passt', () => {
    const haeuser = [{ objekt_id: 'etw', name: 'Eigentumswohnung' }, { objekt_id: 'reihenhaus', name: 'Reihenhaus' }];
    const anschrift = { strasse: 'Musterweg', hausnummer: '12/2', plz: '34119', ort: 'Uebungsstadt' };
    const e = erkennung('Musterweg', '12/2', '34119');
    // Ohne die Regel: „Gehoert die Abrechnung zum Objekt Reihenhaus?“, und ein Ja haette sie dort uebernommen.
    const vorher = hausklaerungAbrechnung(['objekt'], null, e, anschrift, haeuser, {});
    expect(vorher.frage).toMatchObject({ kandidat: { objekt_id: 'reihenhaus' } });
    for (const grund of ['objekt_nicht_angelegt', 'mieter_passt_nicht'] as const) {
      expect(rueckfrageOhneKandidat(grund)).toBe(true);
      const k = hausklaerungAbrechnung(['objekt'], null, e, anschrift, haeuser, {}, satzZu(grund, {}));
      expect(k.nicht_fragbar).toBeNull();
      expect(k.frage).toMatchObject({
        kandidat: null, satz: 'Zu welchem Ihrer Objekte gehört die Abrechnung?', begruendung: satzZu(grund, {}),
        antworten: ['dieses', 'keines'],
      });
      // Keines steht vorn: die Objekte in ihrer Reihenfolge.
      expect(k.frage?.auswahl.map((h) => h.objekt_id)).toEqual(['etw', 'reihenhaus']);
      // „keines“ fuehrt auf die Pruefseite.
      const keines = hausklaerungAbrechnung(['objekt'], null, e, anschrift, haeuser,
        { [k.frage!.schluessel]: { antwort: 'keines', am: '2026-11-11T10:00:00Z' } }, satzZu(grund, {}));
      expect(keines.nicht_fragbar).not.toBeNull();
    }
    // Passt die Anschrift und ist nur die Einheit nicht eindeutig, oder nur die Anschrift ungefaehr, bleibt der Kandidat.
    expect(rueckfrageOhneKandidat('einheit_nicht_eindeutig')).toBe(false);
    expect(rueckfrageOhneKandidat('anschrift_nicht_sicher')).toBe(false);
  });
});

describe('Am Nachbau: Durchsicht 1 zu ADR 0485 (Punkte 3, 4, 5, 7 und 8)', () => {
  const ETW = 'objekt-etw';
  const RH = 'objekt-reihenhaus';
  const stapel = { erklaerte_art: 'stammdaten', hinweis_antworten: {} };
  const FUNKE = { lieferant: 'Elektro Funke', rechnungsdatum: '2025-03-04' };
  const kopfe = () => db.tabellen.beleg.filter((b) => (b.teil_von ?? null) === null);

  beforeEach(() => {
    db.tabellen.objekt = [haus(ETW), haus(RH, { strasse: 'Musterweg', hausnummer: '12/1', plz: '34119' })];
    db.tabellen.einheit = [
      { id: 'einheit-etw', objekt_id: ETW, bezeichnung: 'EG', nutzungsart: 'wohnen' },
      { id: 'einheit-rh', objekt_id: RH, bezeichnung: 'Haus', nutzungsart: 'wohnen' },
    ];
    db.tabellen.mietverhaeltnis = [
      { id: 'mv-etw', einheit_id: 'einheit-etw', beginn: '2020-01-01', ende: null },
      { id: 'mv-rh', einheit_id: 'einheit-rh', beginn: '2020-01-01', ende: null },
    ];
    db.tabellen.mietverhaeltnis_mieter = [
      { mietverhaeltnis_id: 'mv-etw', mieter_id: 'p-etw', rolle: 'hauptmieter' },
      { mietverhaeltnis_id: 'mv-rh', mieter_id: 'p-rh', rolle: 'hauptmieter' },
    ];
    db.tabellen.mieter = [
      { id: 'p-etw', vorname: 'Erika', nachname: 'Beispiel' },
      { id: 'p-rh', vorname: 'Karl', nachname: 'Muster' },
    ];
    db.tabellen.eigene_abrechnung = [];
    db.tabellen.umlagepraxis = [];
    db.tabellen.mietanpassung = [];
    db.tabellen.profil = [{ id: 'nutzer-1', anzeigename: 'Muster GbR', gesellschaft_name: 'Muster GbR', vorname: null, nachname: null }];
    db.tabellen.bekannter_name = [];
  });

  it('Punkt 3: Absender und Datum gegen die Datenbank, nach dem Neuladen auch mit dem schon uebernommenen', async () => {
    db.tabellen.beleg.push(
      // R1 ist im ersten Aufruf ohne Karte uebernommen; nach dem Neuladen schickt die Seite sie nicht mehr.
      beleg('r1', { ...stapel, ...FUNKE, objekt_id: ETW, automatisch_uebernommen_am: '2026-11-10T10:00:00Z' }),
      beleg('r2', { ...stapel, ...FUNKE, objekt_id: RH }),
      beleg('nachweis', { ...stapel, ...FUNKE, geltende_art: 'leistungsnachweis', dokumentart: 'leistungsnachweis' }),
    );
    db.tabellen.beleg_extraktion.push(lesung('nachweis', 'Elektro Funke\nArbeitsnachweis'));
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['nachweis', 'r2'] });
    // Bis zur Durchsicht: nur R2 war im Vergleich, und der Nachweis bekam das Reihenhaus.
    expect(zeile('nachweis').objekt_id).toBeNull();
    expect(r).toMatchObject({ ok: true, weitere_zugeordnet: [], ohne_objekt: [{ beleg_id: 'nachweis', kennung: 'keine_anschrift' }] });
  });

  it('Punkt 3: steht der Absender mit diesem Datum nur bei einem Objekt, auch einem uebernommenen ausserhalb der Anfrage, dieses', async () => {
    db.tabellen.beleg.push(
      beleg('r1', { ...stapel, ...FUNKE, objekt_id: ETW, vom_nutzer_geprueft: true }),
      beleg('nachweis', { ...stapel, ...FUNKE, geltende_art: 'leistungsnachweis', dokumentart: 'leistungsnachweis' }),
      // Eine Rechnung desselben Absenders an anderem Tag und eine aus einer anderen Station zaehlen nicht.
      beleg('r-anderer-tag', { ...stapel, lieferant: 'Elektro Funke', rechnungsdatum: '2025-04-01', objekt_id: RH }),
      beleg('r-andere-station', { ...FUNKE, erklaerte_art: 'rechnung', objekt_id: RH }),
    );
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['nachweis'] });
    expect(r).toMatchObject({ ok: true, weitere_zugeordnet: [{ beleg_id: 'nachweis', objekt_id: ETW, art: 'leistungsnachweis' }] });
  });

  it('Punkt 8: eine Rechnung, die erst im selben Aufruf ihr Objekt bekommt, ist Bezug des Nachweises; Punkt 4: nur sie steht in `zugeordnet`', async () => {
    const VERBRAUCHSSTELLE_ETW = 'Elektro Funke\nHauptstrasse 1, 34117 Uebungsstadt\n\nHerrn Vermieter\nMusterweg 12/1\n34119 Uebungsstadt\n\n'
      + 'Verbrauchsstelle: Lindenallee 7, 34117 Uebungsstadt\n\nRechnung Zaehlerschrank';
    db.tabellen.beleg.push(
      beleg('vertrag', { ...stapel, geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: ETW }),
      beleg('r3', { ...stapel, ...FUNKE }),
      beleg('nachweis', { ...stapel, ...FUNKE, geltende_art: 'leistungsnachweis', dokumentart: 'leistungsnachweis' }),
    );
    db.tabellen.beleg_extraktion.push(lesung('r3', VERBRAUCHSSTELLE_ETW), lesung('nachweis', 'Elektro Funke\nArbeitsnachweis'));
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'r3', 'nachweis'] });
    expect(r).toMatchObject({
      ok: true,
      zugeordnet: [{ beleg_id: 'r3', objekt_id: ETW }],
      weitere_zugeordnet: [{ beleg_id: 'nachweis', objekt_id: ETW, art: 'leistungsnachweis' }],
    });
    expect(db.tabellen.protokoll.filter((x) => x.handlung === 'beleg.objekt_erkannt').map((x) => (x.einzelheiten as { regel?: string }).regel))
      .toEqual([undefined, 'absender_und_datum']);
  });

  it('Punkt 8: die Mietanpassung des Stapels geht an das Objekt des vorbelegten Mietverhaeltnisses', async () => {
    db.tabellen.beleg.push(
      beleg('vertrag', { ...stapel, geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: ETW }),
      beleg('schreiben', { ...stapel, geltende_art: 'mietanpassung', dokumentart: 'mietanpassung' }),
      beleg('schreiben-fremd', { ...stapel, geltende_art: 'mietanpassung', dokumentart: 'mietanpassung' }),
    );
    const brief = (an: [string, string], strasse: string, hausnummer: string, plz: string) => ({
      dokumentart: 'mietanpassung', anlass: 'vergleichsmiete', mieter: [{ vorname: an[0], nachname: an[1] }],
      objekt_strasse: strasse, objekt_hausnummer: hausnummer, objekt_plz: plz, objekt_ort: 'Uebungsstadt',
      schreiben_datum: '2024-06-01', gilt_ab: '2024-09-01', kaltmiete_alt: '500,00 €', kaltmiete_neu: '550,00 €',
    });
    db.tabellen.beleg_extraktion.push(
      lesung('schreiben', 'Mieterhoehung', { vorschlag: { form: 'mietanpassung' }, gelesen: brief(['Erika', 'Beispiel'], 'Lindenallee', '7', '34117') }),
      lesung('schreiben-fremd', 'Mieterhoehung', { vorschlag: { form: 'mietanpassung' }, gelesen: brief(['Hans', 'Nachbar'], 'Musterweg', '12/2', '34119') }),
    );
    const r = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'schreiben', 'schreiben-fremd'] });
    expect(r).toMatchObject({
      ok: true, zugeordnet: [],
      weitere_zugeordnet: [{ beleg_id: 'schreiben', objekt_id: ETW, art: 'mietanpassung' }],
      ohne_objekt: [{ beleg_id: 'schreiben-fremd', kennung: 'objekt_nicht_angelegt' }],
    });
    expect(zeile('schreiben')).toMatchObject({ objekt_id: ETW, vom_nutzer_geprueft: false });
  });

  describe('mit der Abrechnung der Eigentumswohnung und der des Nachbarhauses', () => {
    const abrechnungslesung = (belegId: string, strasse: string, hausnummer: string, plz: string, mieter: [string, string]) =>
      lesung(belegId, 'Betriebskostenabrechnung 2024', {
        vorschlag: {
          form: 'eigene_abrechnung', istEigeneAbrechnung: true, befunde: [], kostenarten: [], fehlend: [],
          objektStrasse: strasse, objektHausnummer: hausnummer, objektPlz: plz, objektOrt: 'Uebungsstadt',
          einheitBezeichnung: null, mieter: [{ vorname: mieter[0], nachname: mieter[1] }],
          von: '2024-01-01', bis: '2024-12-31', nutzungVon: null, nutzungBis: null, absender: 'Muster GbR',
        },
      });
    beforeEach(() => {
      db.tabellen.beleg.push(
        beleg('vertrag', { ...stapel, geltende_art: 'mietvertrag', dokumentart: 'mietvertrag', vom_nutzer_geprueft: true, objekt_id: ETW }),
        beleg('abr-etw', { ...stapel, geltende_art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung' }),
        beleg('abr-nachbar', { ...stapel, geltende_art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung' }),
        beleg('r-offen', { ...stapel, objekt_id: RH }),
      );
      db.tabellen.beleg_extraktion.push(
        abrechnungslesung('abr-etw', 'Lindenallee', '7', '34117', ['Erika', 'Beispiel']),
        abrechnungslesung('abr-nachbar', 'Musterweg', '12/2', '34119', ['Hanna', 'Nachbar']),
      );
    });

    it('Punkt 7: nach dem Neuladen nennt die Antwort die Abrechnung, die zu pruefen ist', async () => {
      await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'abr-etw', 'abr-nachbar', 'r-offen'] });
      expect(zeile('abr-etw').objekt_id).toBe(ETW);
      // Was `offenerStapel` nach dem Neuladen schickt (`nachzuordnenAus` ueber dieselben Zeilen).
      const ohne = kopfe().filter((b) => b.objekt_id === null && !b.vom_nutzer_geprueft) as Stapelzeile[];
      const mitObjekt = kopfe().filter((b) => b.objekt_id !== null && !b.vom_nutzer_geprueft && !b.automatisch_uebernommen_am) as Stapelzeile[];
      const ids = nachzuordnenAus(ohne, mitObjekt);
      expect(ids).toEqual(['abr-nachbar', 'abr-etw', 'r-offen']);
      const nachher = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ids });
      if (!nachher.ok) throw new Error('Absage');
      expect(nachher.je_objekt?.find((j) => j.objekt_id === ETW)?.abrechnungen_zu_pruefen).toEqual(['abr-etw']);
    });

    it('Durchsicht 2, C: nach dem Neuladen dieselben Zahlen je Objekt, auch mit dem, was die Seite nicht mehr schickt', async () => {
      // Eine gepruefte Rechnung der Station, die keine der beiden Anfragen nennt.
      db.tabellen.beleg.push(beleg('r-geprueft', { ...stapel, objekt_id: RH, vom_nutzer_geprueft: true }));
      const erster = await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'abr-etw', 'abr-nachbar', 'r-offen'] });
      if (!erster.ok) throw new Error('Absage');
      expect(erster.je_objekt).toEqual([
        { objekt_id: ETW, dokumente: 2, uebernommen: 1, zu_pruefen: 1, abgelegt: 0, abrechnungen_zu_pruefen: ['abr-etw'] },
        { objekt_id: RH, dokumente: 2, uebernommen: 1, zu_pruefen: 1, abgelegt: 0, abrechnungen_zu_pruefen: [] },
      ]);
      const ohne = kopfe().filter((b) => b.objekt_id === null && !b.vom_nutzer_geprueft) as Stapelzeile[];
      const mitObjekt = kopfe().filter((b) => b.objekt_id !== null && !b.vom_nutzer_geprueft && !b.automatisch_uebernommen_am) as Stapelzeile[];
      const zweiter = await rechnungenDesStapelsZuordnen(als, { beleg_ids: nachzuordnenAus(ohne, mitObjekt) });
      if (!zweiter.ok) throw new Error('Absage');
      // Bis zur Durchsicht: uebernommen 0 und weniger Dokumente.
      expect(zweiter.je_objekt).toEqual(erster.je_objekt);
    });

    it('Durchsicht 2, A, darf nicht: die Rueckfrage zur Abrechnung des Nachbarhauses bietet das Reihenhaus nicht an', async () => {
      // Ohne Station: den Lesestand einer Station kennt der Nachbau nicht. Und
      // klar gelesen bis auf das Objekt, damit es die Rueckfrage gibt und nicht
      // aus anderem Grund die Pruefseite.
      zeile('abr-nachbar').erklaerte_art = null;
      const KLAR = { gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 8, minimum: 0.97, mittel: 0.98, woerter: 2 };
      const l = db.tabellen.beleg_extraktion.find((x) => x.beleg_id === 'abr-nachbar')!;
      Object.assign(l.vorschlag as Zeile, {
        kostenarten: [{ text: 'Grundsteuer', gesamtCent: 10_000, schluesselText: 'Fläche', grundanteilHundertstel: null,
          bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 5_000 }],
        gesamtkostenCent: 10_000, vorauszahlungCent: 8_000, saldoCent: 2_000, saldoprobe: null, konfidenz: 1, einheitenGesamt: 2,
      });
      l.verankerung = {
        objekt_strasse: KLAR, objekt_hausnummer: KLAR, objekt_plz: KLAR, objekt_ort: KLAR,
        abrechnungszeitraum: KLAR, gesamtkosten: KLAR, vorauszahlung: KLAR, saldo: KLAR, 'kostenart.1': KLAR,
      };
      const r = await abrechnungsrueckfragen(als, 'abr-nachbar');
      if (!('beleg_id' in r)) throw new Error(`Absage: ${JSON.stringify(r)}`);
      const haus = r.stand?.rueckfragen.find((f) => f.art === 'rueckfrage_haus');
      expect(haus).toMatchObject({ kandidat: null, begruendung: satzZu('objekt_nicht_angelegt', {}) });
      expect(haus?.satz).not.toMatch(/Reihenhaus|Haus\b/);
    });

    it('Punkt 5: die Pruefseite sagt, warum die Abrechnung des Nachbarhauses kein Objekt hat, und ohne Grund bei der eigenen', async () => {
      const vorher = await abrechnungsvorschlag(als, 'abr-etw');
      if (!vorher.ok) throw new Error(`Absage: ${JSON.stringify(vorher)}`);
      // Die Regel ergibt ein Objekt: kein Grund.
      expect(vorher.ohne_objekt_grund).toBeNull();
      const nachbar = await abrechnungsvorschlag(als, 'abr-nachbar');
      if (!nachbar.ok) throw new Error(`Absage: ${JSON.stringify(nachbar)}`);
      expect(nachbar.objekt_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: RH });
      expect(nachbar.ohne_objekt_grund).toEqual({ kennung: 'objekt_nicht_angelegt', satz: satzZu('objekt_nicht_angelegt', {}) });
      // Mit Objekt am Dokument kein Grund.
      await rechnungenDesStapelsZuordnen(als, { beleg_ids: ['vertrag', 'abr-etw'] });
      const nachher = await abrechnungsvorschlag(als, 'abr-etw');
      if (!nachher.ok) throw new Error('Absage');
      expect(nachher.objekt_id).toBe(ETW);
      expect(nachher.ohne_objekt_grund).toBeNull();
    });
  });
});
