// Mehrere Antworten der Abrechnung in einer Anfrage, ganz oder gar nicht.
// ADR 0374, Issue #976.
//
// Ohne Datenbank, gegen einen Nachbau des Clients wie in
// tests/rechnung-ohne-karte.test.ts, durch die Routen. Der Nachbau zaehlt die
// Schreibbefehle je Tabelle und haelt, was Postgres bei einem `upsert` haelt:
// die Bedingungen der Tabelle gelten fuer den ganzen Satz, bevor der Konflikt
// mit der vorhandenen Zeile erkannt wird. Fehlt dort eine Pflichtspalte, oder
// steht ein Entwurf ohne seinen Zeitpunkt, scheitert der ganze Befehl. Ob das
// echte Postgres es ebenso sieht, prueft tests/listenantworten-datenbank.test.ts
// in der CI.
//
// Zugesagt wird je Route:
//
// 1. Alle Antworten gehen mit **einem** Schreibbefehl an die Tabelle.
// 2. Hat eine Antwort einen Mangel, wird **nichts** geschrieben, und jeder
//    Mangel nennt sein Feld `antworten.N…`.
// 3. Dieselben Regeln wie auf dem Einzelweg.
//
// Fuer den Schluessel je Kostenart sagt `ladeUndRechne`, welche Zeilen keinen
// Schluessel haben; hier gibt der Fall die Hindernisse vor. Welche Zeilen das
// sind, prueft tests/abrechnung-server.test.ts an der Rechnung selbst.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  BelegzahlungenGesetzt, FlaechenabweichungenBeantwortet, FlaechenUndAnteileGesetzt, MaengelGefunden,
  SchluesselJeKostenartGesetzt, Serverhindernis, VorauszahlungenEingetragen,
} from '@/lib/vertrag';

type Zeile = Record<string, unknown>;

const db = {
  tabellen: {} as Record<string, Zeile[]>,
  naechste: 1,
  /** Jeder ausgefuehrte Schreibbefehl, ausser ins Protokoll. */
  befehle: [] as { tabelle: string; art: string; zeilen: number }[],
};

/** Was Postgres am ganzen Satz eines `insert` oder `upsert` prueft, bevor es einen Konflikt sieht. */
const PFLICHT: Record<string, string[]> = {
  einheit: ['benutzer_id', 'objekt_id', 'bezeichnung'],
  beleg: ['benutzer_id'],
  vorauszahlung_zeitraum: ['benutzer_id', 'mietverhaeltnis_id', 'gueltig_ab'],
};
function satzVerletzt(tabelle: string, satz: Zeile): string | null {
  for (const s of PFLICHT[tabelle] ?? []) if (satz[s] === undefined || satz[s] === null) return `null value in column "${s}"`;
  if (tabelle === 'beleg' && ((satz.entwurf ?? null) === null) !== ((satz.entwurf_geaendert_am ?? null) === null)) {
    return 'violates check constraint "beleg_entwurf_mit_zeitpunkt"';
  }
  return null;
}

function from(tabelle: string) {
  const alle = (db.tabellen[tabelle] ??= []);
  let zeilen = [...alle];
  let schreiben: { art: 'update' | 'insert' | 'delete' | 'upsert'; werte: unknown } | null = null;
  let mitAuswahl = false;
  const ausfuehren = (): { data: Zeile[] | null; error: { message: string } | null } => {
    if (!schreiben) return { data: zeilen, error: null };
    if (tabelle !== 'protokoll') {
      const n = Array.isArray(schreiben.werte) ? schreiben.werte.length : schreiben.art === 'insert' || schreiben.art === 'upsert' ? 1 : zeilen.length;
      db.befehle.push({ tabelle, art: schreiben.art, zeilen: n });
    }
    if (schreiben.art === 'update') {
      for (const z of zeilen) Object.assign(z, structuredClone(schreiben.werte));
      return { data: mitAuswahl ? zeilen : null, error: null };
    }
    if (schreiben.art === 'delete') {
      for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
      return { data: null, error: null };
    }
    const saetze = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte]) as Zeile[];
    // Alles oder nichts, wie eine Anweisung in Postgres.
    for (const s of saetze) {
      const verletzt = satzVerletzt(tabelle, s);
      if (verletzt) return { data: null, error: { message: verletzt } };
    }
    if (schreiben.art === 'upsert') {
      const raus: Zeile[] = [];
      for (const s of saetze) {
        const da = alle.find((z) => z.id === s.id);
        if (da) { Object.assign(da, structuredClone(s)); raus.push(da); } else {
          const neu = structuredClone(s); alle.push(neu); raus.push(neu);
        }
      }
      return { data: mitAuswahl ? raus : null, error: null };
    }
    const neu = saetze.map((w) => ({ id: `neu-${db.naechste++}`, ...structuredClone(w) }));
    alle.push(...neu);
    return { data: mitAuswahl ? neu : null, error: null };
  };
  const kette: Record<string, unknown> = {};
  const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
  Object.assign(kette, {
    select: () => { mitAuswahl = true; return kette; },
    order: () => kette,
    limit: () => kette,
    eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
    neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
    in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
    is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
    not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
    update: (werte: unknown) => { schreiben = { art: 'update', werte }; mitAuswahl = false; return kette; },
    insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; mitAuswahl = false; return kette; },
    upsert: (werte: unknown) => { schreiben = { art: 'upsert', werte }; mitAuswahl = false; return kette; },
    delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
    maybeSingle: async () => {
      const { data, error } = ausfuehren();
      return { data: data?.[0] ? structuredClone(data[0]) : null, error };
    },
    single: async () => {
      const { data, error } = ausfuehren();
      return { data: data?.[0] ? structuredClone(data[0]) : null, error };
    },
    then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) => {
      const r = ausfuehren();
      return Promise.resolve({ ...r, data: r.data === null ? null : structuredClone(r.data) }).then(fertig, fehlt);
    },
  });
  return kette;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: NUTZER, email: '' } }, error: null }) },
    from,
  }),
}));

// Welche Zeilen ohne Schluessel sind, sagt sonst die ganze Abrechnung.
const befund = vi.hoisted(() => ({ gruende: [] as Serverhindernis[] }));
vi.mock('@/lib/server/abrechnung', async (original) => {
  const echt = await original<typeof import('@/lib/server/abrechnung')>();
  return {
    ...echt,
    ladeUndRechne: async () => (befund.gruende.length === 0 ? { ok: true } : { ok: false, gruende: befund.gruende }),
  };
});

import { POST as vorauszahlungen } from '@/app/api/objekte/[id]/vorauszahlungen/[jahr]/route';
import { POST as flaechen } from '@/app/api/objekte/[id]/flaechen-und-anteile/route';
import { POST as zahlungsmonate } from '@/app/api/objekte/[id]/zahlungsmonate/route';
import { POST as schluessel } from '@/app/api/objekte/[id]/schluessel-je-kostenart/[jahr]/route';
import { POST as einzelzahlung } from '@/app/api/belege/[id]/zahlung/route';
import { POST as flaechenabweichungen } from '@/app/api/objekte/[id]/flaechenabweichungen/route';

const NUTZER = 'a0000000-0000-4000-8000-000000000001';
const OBJEKT = 'b0000000-0000-4000-8000-000000000001';
const FREMD = 'b0000000-0000-4000-8000-000000000002';
const E1 = 'c0000000-0000-4000-8000-000000000001';
const E2 = 'c0000000-0000-4000-8000-000000000002';
const E_FREMD = 'c0000000-0000-4000-8000-000000000009';
const MV1 = 'd0000000-0000-4000-8000-000000000001';
const MV2 = 'd0000000-0000-4000-8000-000000000002';
const B1 = 'e0000000-0000-4000-8000-000000000001';
const B2 = 'e0000000-0000-4000-8000-000000000002';
const B_FREMD = 'e0000000-0000-4000-8000-000000000009';
const P1 = 'f0000000-0000-4000-8000-000000000001';
const P2 = 'f0000000-0000-4000-8000-000000000002';
const P3 = 'f0000000-0000-4000-8000-000000000003';

function beleg(id: string, teil: Zeile = {}): Zeile {
  return {
    id, benutzer_id: NUTZER, objekt_id: OBJEKT, objekt_vorbelegt_id: null, teil_von: null,
    lieferant: 'Stadtwerke', geltende_art: 'rechnung', rechnungsdatum: null, bruttobetrag_cent: 10_000,
    zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: null,
    vom_nutzer_geprueft: true, automatisch_uebernommen_am: null, entwurf: null, entwurf_geaendert_am: null, ...teil,
  };
}

function kostenzeile(id: string, belegId: string, teil: Zeile = {}): Zeile {
  return {
    id, benutzer_id: NUTZER, beleg_id: belegId, objekt_id: OBJEKT, kostenart_id: 'ka-muell', betrag_cent: 5_000,
    leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
    umlageschluessel: null, einheit_id: null, schluessel_herkunft: null, klaerung_antwort: null, ...teil,
  };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://dienst.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  db.naechste = 1;
  db.befehle = [];
  befund.gruende = [];
  db.tabellen = {
    objekt: [
      { id: OBJEKT, benutzer_id: NUTZER, wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' },
      { id: FREMD, benutzer_id: NUTZER, wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' },
    ],
    einheit: [
      {
        id: E1, benutzer_id: NUTZER, objekt_id: OBJEKT, bezeichnung: 'EG links', wohnflaeche_m2: null,
        miteigentumsanteil: null, wohnflaeche_herkunft: null, wohnflaeche_aus_beleg_id: null,
      },
      {
        id: E2, benutzer_id: NUTZER, objekt_id: OBJEKT, bezeichnung: 'OG rechts', wohnflaeche_m2: 61.5,
        miteigentumsanteil: null, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: B2,
      },
      {
        id: E_FREMD, benutzer_id: NUTZER, objekt_id: FREMD, bezeichnung: 'Anderes Objekt', wohnflaeche_m2: null,
        miteigentumsanteil: null, wohnflaeche_herkunft: null, wohnflaeche_aus_beleg_id: null,
      },
    ],
    mietverhaeltnis: [
      { id: MV1, einheit_id: E1, beginn: '2024-03-01', ende: null },
      { id: MV2, einheit_id: E2, beginn: '2023-01-01', ende: '2025-06-30' },
    ],
    vorauszahlung_zeitraum: [],
    beleg: [beleg(B1), beleg(B2, { lieferant: 'Gasversorger' }), beleg(B_FREMD, { objekt_id: FREMD })],
    beleg_extraktion: [],
    kostenposition: [kostenzeile(P1, B1), kostenzeile(P2, B1), kostenzeile(P3, B2, { umlageschluessel: 'einheiten' })],
    kostenposition_einheit: [],
    kostenposition_anteil: [],
    kostenart: [{ id: 'ka-muell', code: 'muellbeseitigung', benutzer_id: null }],
    abrechnung: [],
    ausgangsfassung: [],
    abrechnung_position: [],
    protokoll: [],
  };
});

function anfrage(rumpf: unknown, params: Record<string, string> = { id: OBJEKT }): [Request, { params: Promise<never> }] {
  return [
    new Request('http://pruefung.invalid/api/objekte/x', {
      method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify(rumpf),
    }),
    { params: Promise.resolve(params) as Promise<never> },
  ];
}

/** Fuer die Vorauszahlungen: das Jahr steht im Pfad. */
const anfrage2025 = (rumpf: unknown) => anfrage(rumpf, { id: OBJEKT, jahr: '2025' });

const geschrieben = (tabelle: string) => db.befehle.filter((b) => b.tabelle === tabelle);
const zeile = (tabelle: string, id: string) => db.tabellen[tabelle].find((z) => z.id === id)!;

describe('Vorauszahlungen fuer mehrere Mietverhaeltnisse', () => {
  it('legt je Mietverhaeltnis eine Stufe ab Zeitraumbeginn an, mit einem Befehl', async () => {
    const antwort = await vorauszahlungen(...anfrage2025({
      antworten: [
        { mietverhaeltnis_id: MV1, betriebskosten_cent: 15_000, heizkosten_cent: 8_000 },
        { mietverhaeltnis_id: MV2, betriebskosten_cent: 12_000 },
      ],
    }));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as VorauszahlungenEingetragen;
    expect(r.eingetragen).toEqual([
      { mietverhaeltnis_id: MV1, gueltig_ab: '2025-01-01', gueltig_bis: null, betriebskosten_cent: 15_000, heizkosten_cent: 8_000 },
      { mietverhaeltnis_id: MV2, gueltig_ab: '2025-01-01', gueltig_bis: '2025-06-30', betriebskosten_cent: 12_000, heizkosten_cent: 0 },
    ]);
    expect(geschrieben('vorauszahlung_zeitraum')).toEqual([{ tabelle: 'vorauszahlung_zeitraum', art: 'insert', zeilen: 2 }]);
    expect(db.tabellen.vorauszahlung_zeitraum.every((v) => v.benutzer_id === NUTZER)).toBe(true);
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'mietverhaeltnis.vorauszahlung_eingetragen')).toHaveLength(2);
  });

  it('schreibt nichts, wenn ein Betrag nicht passt, und nennt das Feld', async () => {
    const antwort = await vorauszahlungen(...anfrage2025({
      antworten: [
        { mietverhaeltnis_id: MV1, betriebskosten_cent: 15_000 },
        { mietverhaeltnis_id: MV2, betriebskosten_cent: -1, heizkosten_cent: 12.5 },
      ],
    }));
    expect(antwort.status).toBe(422);
    const r = await antwort.json() as MaengelGefunden;
    expect(r.maengel_mit_kennung?.map((m) => [m.kennung, m.feld])).toEqual([
      ['kein_betrag', 'antworten.2.betriebskosten_cent'],
      ['kein_betrag', 'antworten.2.heizkosten_cent'],
    ]);
    expect(r.maengel[0]).toBe('OG rechts: die Vorauszahlung für Betriebskosten ist kein Betrag in Euro.');
    expect(db.befehle).toEqual([]);
  });

  it('beginnt am Mietbeginn, wenn der im Zeitraum liegt, und endet vor der naechsten Stufe', async () => {
    db.tabellen.mietverhaeltnis.push({ id: 'd0000000-0000-4000-8000-000000000003', einheit_id: E1, beginn: '2025-03-01', ende: null });
    db.tabellen.vorauszahlung_zeitraum.push({ id: 'vz-spaeter', mietverhaeltnis_id: MV1, gueltig_ab: '2025-07-01' });
    const r = await (await vorauszahlungen(...anfrage2025({
      antworten: [
        { mietverhaeltnis_id: 'd0000000-0000-4000-8000-000000000003', betriebskosten_cent: 1 },
        { mietverhaeltnis_id: MV1, betriebskosten_cent: 2 },
      ],
    }))).json() as VorauszahlungenEingetragen;
    expect(r.eingetragen.map((z) => [z.gueltig_ab, z.gueltig_bis])).toEqual([['2025-03-01', null], ['2025-01-01', '2025-06-30']]);
  });

  it('nimmt kein Mietverhaeltnis, das den Zeitraum nicht beruehrt, und keines ohne Jahr', async () => {
    const vorher = await (await vorauszahlungen(...anfrage(
      { antworten: [{ mietverhaeltnis_id: MV1, betriebskosten_cent: 1 }] }, { id: OBJEKT, jahr: '2023' },
    ))).json() as MaengelGefunden;
    expect([vorher.kennung, vorher.meldung]).toEqual(['nicht_im_zeitraum', 'Dieses Mietverhältnis liegt nicht im Abrechnungszeitraum.']);
    const ohneJahr = await (await vorauszahlungen(...anfrage(
      { antworten: [{ mietverhaeltnis_id: MV1, betriebskosten_cent: 1 }] }, { id: OBJEKT, jahr: 'x' },
    ))).json() as MaengelGefunden;
    expect([ohneJahr.kennung, ohneJahr.feld]).toEqual(['angabe_fehlt', 'jahr']);
    expect(db.befehle).toEqual([]);
  });

  it('nimmt kein Mietverhaeltnis, das am ersten Tag im Zeitraum schon eine Vorauszahlung hat', async () => {
    db.tabellen.vorauszahlung_zeitraum.push({ id: 'vz', mietverhaeltnis_id: MV2, gueltig_ab: '2023-01-01' });
    const antwort = await vorauszahlungen(...anfrage2025({
      antworten: [{ mietverhaeltnis_id: MV1, betriebskosten_cent: 1 }, { mietverhaeltnis_id: MV2, betriebskosten_cent: 1 }],
    }));
    const r = await antwort.json() as MaengelGefunden;
    expect([r.code, r.kennung, r.feld]).toEqual(['stand_geaendert', 'stand_geaendert', 'antworten.2.mietverhaeltnis_id']);
    expect(db.befehle).toEqual([]);
  });

  it('weist eine leere Liste, eine doppelte und eine fremde Antwort ab', async () => {
    const leer = await (await vorauszahlungen(...anfrage2025({ antworten: [] }))).json() as MaengelGefunden;
    expect([leer.code, leer.kennung, leer.meldung]).toEqual(['rumpf_ungueltig', 'angabe_fehlt', 'Die Antworten fehlen.']);
    const doppelt = await (await vorauszahlungen(...anfrage2025({
      antworten: [{ mietverhaeltnis_id: MV1, betriebskosten_cent: 1 }, { mietverhaeltnis_id: MV1, betriebskosten_cent: 2 }],
    }))).json() as MaengelGefunden;
    expect([doppelt.kennung, doppelt.feld]).toEqual(['doppelt_beantwortet', 'antworten.2.mietverhaeltnis_id']);
    const fremd = await (await vorauszahlungen(...anfrage(
      { antworten: [{ mietverhaeltnis_id: MV1, betriebskosten_cent: 1 }] }, { id: FREMD, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect([fremd.kennung, fremd.meldung]).toEqual(['nicht_in_diesem_objekt', 'Dieses Mietverhältnis gehört nicht zu diesem Objekt.']);
    expect(db.befehle).toEqual([]);
  });
});

describe('Wohnflaeche und Miteigentumsanteil fuer mehrere Einheiten', () => {
  it('setzt beide mit einem Befehl und laesst die Herkunft einer unveraenderten Flaeche stehen', async () => {
    const antwort = await flaechen(...anfrage({
      antworten: [
        { einheit_id: E1, wohnflaeche_m2: 72.5, miteigentumsanteil: 120.25 },
        { einheit_id: E2, miteigentumsanteil: 98 },
      ],
    }));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as FlaechenUndAnteileGesetzt;
    expect(r.einheiten).toEqual([
      { einheit_id: E1, wohnflaeche_m2: 72.5, miteigentumsanteil: 120.25, wohnflaeche_herkunft: 'hand' },
      { einheit_id: E2, wohnflaeche_m2: 61.5, miteigentumsanteil: 98, wohnflaeche_herkunft: 'abrechnung' },
    ]);
    expect(geschrieben('einheit')).toEqual([{ tabelle: 'einheit', art: 'upsert', zeilen: 2 }]);
    expect(zeile('einheit', E1)).toMatchObject({ wohnflaeche_m2: 72.5, miteigentumsanteil: 120.25, wohnflaeche_herkunft: 'hand', bezeichnung: 'EG links' });
    expect(zeile('einheit', E2)).toMatchObject({ wohnflaeche_m2: 61.5, miteigentumsanteil: 98, wohnflaeche_aus_beleg_id: B2 });
    // Kein neuer Satz: jede Zeile gab es schon.
    expect(db.tabellen.einheit).toHaveLength(3);
  });

  it('eine geaenderte Flaeche stammt danach von Hand', async () => {
    await flaechen(...anfrage({ antworten: [{ einheit_id: E2, wohnflaeche_m2: 63 }] }));
    expect(zeile('einheit', E2)).toMatchObject({ wohnflaeche_m2: 63, wohnflaeche_herkunft: 'hand', wohnflaeche_aus_beleg_id: null });
  });

  it('schreibt nichts, wenn eine Angabe nicht passt, mit denselben Regeln wie im Objektformular', async () => {
    const antwort = await flaechen(...anfrage({
      antworten: [
        { einheit_id: E1, wohnflaeche_m2: 0 },
        { einheit_id: E2, miteigentumsanteil: 1.23456 },
      ],
    }));
    const r = await antwort.json() as MaengelGefunden;
    expect(r.code).toBe('angaben_unvollstaendig');
    expect(r.maengel_mit_kennung?.map((m) => m.feld)).toEqual(['antworten.1.wohnflaeche_m2', 'antworten.2.miteigentumsanteil']);
    expect(r.maengel[0]).toContain('EG links: die Wohnfläche ist 0.');
    expect(db.befehle).toEqual([]);
  });

  it('verlangt eine Zahl und mindestens eine Angabe je Einheit', async () => {
    const r = await (await flaechen(...anfrage({
      antworten: [{ einheit_id: E1, wohnflaeche_m2: '72' }, { einheit_id: E2 }],
    }))).json() as MaengelGefunden;
    expect(r.maengel_mit_kennung?.map((m) => [m.kennung, m.feld])).toEqual([
      ['keine_zahl', 'antworten.1.wohnflaeche_m2'],
      ['angabe_fehlt', 'antworten.2.wohnflaeche_m2'],
    ]);
    expect(r.maengel[0]).toBe('EG links: die Wohnfläche ist keine Zahl.');
    expect(db.befehle).toEqual([]);
  });

  it('nimmt keine Einheit eines anderen Objekts', async () => {
    const r = await (await flaechen(...anfrage({
      antworten: [{ einheit_id: E1, wohnflaeche_m2: 70 }, { einheit_id: E_FREMD, wohnflaeche_m2: 70 }],
    }))).json() as MaengelGefunden;
    expect([r.kennung, r.feld]).toEqual(['nicht_in_diesem_objekt', 'antworten.2.einheit_id']);
    expect(db.befehle).toEqual([]);
  });
});

describe('Die Antworten auf eine abweichende Wohnflaeche (ADR 0385)', () => {
  // OG rechts traegt 61,50 m² aus einer frueheren Abrechnung (B2); die
  // juengste ganzjaehrige eigene Abrechnung (B1) nennt 62,00 m².
  beforeEach(() => {
    db.tabellen.eigene_abrechnung = [{
      id: 'ea-1', beleg_id: B1, objekt_id: OBJEKT, einheit_id: E2, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      nutzung_von: null, nutzung_bis: null, gesamtflaeche_m2: 130, bezugsgroesse_einheit_m2: 62, vorauszahlung_cent: null,
    }];
  });
  const behaltenSpalten = (id: string) => {
    const z = zeile('einheit', id);
    return [z.wohnflaeche_behalten_m2 ?? null, z.wohnflaeche_behalten_abrechnung_m2 ?? null, z.wohnflaeche_behalten_beleg_id ?? null];
  };

  it('behalten: die Flaeche bleibt mit ihrer Herkunft, die Antwort ist gemerkt, die Frage kommt nicht wieder', async () => {
    const antwort = await flaechenabweichungen(...anfrage({ antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'behalten' }] }));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as FlaechenabweichungenBeantwortet;
    expect(r.einheiten).toEqual([{
      einheit_id: E2, antwort: 'behalten', beleg_id: B1, wohnflaeche_m2: 61.5,
      wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: B2, behalten: true,
    }]);
    expect(geschrieben('einheit')).toEqual([{ tabelle: 'einheit', art: 'upsert', zeilen: 1 }]);
    expect(zeile('einheit', E2)).toMatchObject({ wohnflaeche_m2: 61.5, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: B2 });
    expect(behaltenSpalten(E2)).toEqual([61.5, 62, B1]);
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'einheit.flaechenabweichung_beantwortet')).toHaveLength(1);

    // Dieselbe Antwort noch einmal: es weicht nichts mehr ab, das gemerkt ist.
    db.befehle = [];
    const nochmal = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'behalten' }],
    }))).json() as MaengelGefunden;
    expect(nochmal.maengel_mit_kennung?.map((m) => [m.kennung, m.feld])).toEqual([['wohnflaeche_abweichung_entfallen', 'antworten.1']]);
    expect(db.befehle).toEqual([]);

    // Eine Aenderung von Hand nimmt die Antwort weg.
    await flaechen(...anfrage({ antworten: [{ einheit_id: E2, wohnflaeche_m2: 63 }] }));
    expect(behaltenSpalten(E2)).toEqual([null, null, null]);
  });

  it('uebernehmen: die Flaeche der Abrechnung wird die Wohnflaeche, mit Herkunft und Verweis', async () => {
    const r = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'uebernehmen', wohnflaeche_m2: 99 }],
    }))).json() as FlaechenabweichungenBeantwortet;
    // Die Zahl kommt vom Server, nie aus der Anfrage.
    expect(r.einheiten[0]).toMatchObject({ wohnflaeche_m2: 62, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: B1, behalten: false });
    // Die Bedenken wie am Hindernis `keine_wohnflaeche` (`flaechenvorschlaege`):
    // ohne Lesung nicht klar, und EG links hat keine Flaeche, die Summe ist offen.
    expect(zeile('einheit', E2)).toMatchObject({
      wohnflaeche_m2: 62, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: B1, wohnflaeche_still: false,
      wohnflaeche_bedenken: ['nicht_klar', 'summe_offen'],
    });
    expect(behaltenSpalten(E2)).toEqual([null, null, null]);
  });

  it('uebernehmen: geht die Summe mit der neuen Flaeche auf, bleibt nur, was gegen die Lesung spricht', async () => {
    // 68 + 62 = 130, die Gesamtflaeche der Abrechnung.
    zeile('einheit', E1).wohnflaeche_m2 = 68;
    await flaechenabweichungen(...anfrage({ antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'uebernehmen' }] }));
    expect(zeile('einheit', E2).wohnflaeche_bedenken).toEqual(['nicht_klar']);
  });

  it('eigene: auf Hundertstel gerundet, gespeichert und gemerkt derselbe Wert', async () => {
    const r = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'eigene', wohnflaeche_m2: 61.234 }],
    }))).json() as FlaechenabweichungenBeantwortet;
    expect(r.einheiten[0]).toMatchObject({ wohnflaeche_m2: 61.23, behalten: true });
    expect(zeile('einheit', E2).wohnflaeche_m2).toBe(61.23);
    expect(behaltenSpalten(E2)).toEqual([61.23, 62, B1]);
  });

  it('eigene, die nur in Hundertsteln von der Abrechnung abweicht: nichts zu merken', async () => {
    await flaechenabweichungen(...anfrage({ antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'eigene', wohnflaeche_m2: 62.04 }] }));
    expect(zeile('einheit', E2).wohnflaeche_m2).toBe(62.04);
    expect(behaltenSpalten(E2)).toEqual([null, null, null]);
  });

  it('eigene: gilt wie von Hand, und weicht sie weiter ab, ist sie zugleich behalten', async () => {
    const r = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'eigene', wohnflaeche_m2: 61 }],
    }))).json() as FlaechenabweichungenBeantwortet;
    expect(r.einheiten[0]).toMatchObject({ wohnflaeche_m2: 61, wohnflaeche_herkunft: 'hand', wohnflaeche_aus_beleg_id: null, behalten: true });
    expect(zeile('einheit', E2)).toMatchObject({ wohnflaeche_m2: 61, wohnflaeche_herkunft: 'hand', wohnflaeche_aus_beleg_id: null });
    expect(behaltenSpalten(E2)).toEqual([61, 62, B1]);
  });

  it('eigene mit der Zahl der Abrechnung: von Hand, nichts zu merken', async () => {
    await flaechenabweichungen(...anfrage({ antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'eigene', wohnflaeche_m2: 62 }] }));
    expect(zeile('einheit', E2)).toMatchObject({ wohnflaeche_m2: 62, wohnflaeche_herkunft: 'hand' });
    expect(behaltenSpalten(E2)).toEqual([null, null, null]);
  });

  it('schreibt nichts, wenn eine Antwort nicht passt, und nennt jedes Feld', async () => {
    const antwort = await flaechenabweichungen(...anfrage({
      antworten: [
        { einheit_id: E2, beleg_id: B1, antwort: 'eigene' },
        { einheit_id: E1, beleg_id: B1, antwort: 'behalten' },
      ],
    }));
    expect(antwort.status).toBe(422);
    const r = await antwort.json() as MaengelGefunden;
    expect(r.maengel_mit_kennung?.map((m) => [m.kennung, m.feld])).toEqual([
      ['angabe_fehlt', 'antworten.1.wohnflaeche_m2'],
      ['wohnflaeche_abweichung_entfallen', 'antworten.2'],
    ]);
    expect(r.maengel[1]).toBe('EG links: die Wohnfläche weicht inzwischen nicht mehr so von der Abrechnung ab.');
    expect(db.befehle).toEqual([]);

    const ohneAntwort = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B1, antwort: 'egal' }, { einheit_id: E1, antwort: 'behalten' }],
    }))).json() as MaengelGefunden;
    expect(ohneAntwort.maengel_mit_kennung?.map((m) => [m.kennung, m.feld])).toEqual([
      ['angabe_fehlt', 'antworten.1.antwort'], ['angabe_fehlt', 'antworten.2.beleg_id'],
    ]);
    // Eine andere Abrechnung als die, gegen die abweicht: die Seite ist veraltet.
    const andere = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E2, beleg_id: B2, antwort: 'behalten' }],
    }))).json() as MaengelGefunden;
    expect(andere.maengel_mit_kennung?.[0]?.kennung).toBe('wohnflaeche_abweichung_entfallen');
    const fremd = await (await flaechenabweichungen(...anfrage({
      antworten: [{ einheit_id: E_FREMD, beleg_id: B1, antwort: 'behalten' }],
    }))).json() as MaengelGefunden;
    expect(fremd.kennung).toBe('nicht_in_diesem_objekt');
    expect(db.befehle).toEqual([]);
  });
});

describe('Der Monat der Zahlung fuer mehrere Rechnungen', () => {
  it('setzt alle mit einem Befehl und antwortet je Rechnung wie der Einzelweg', async () => {
    const antwort = await zahlungsmonate(...anfrage({
      antworten: [{ beleg_id: B1, bezahlt_im_monat: '2025-03' }, { beleg_id: B2, zahlungsdatum: '2025-11-20' }],
    }));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as BelegzahlungenGesetzt;
    expect(r.belege.map((b) => [b.beleg_id, b.bezahlt_im_monat, b.zahlungsdatum, b.abflussjahr, b.zeitraum])).toEqual([
      [B1, '2025-03', null, 2025, { von: '2025-01-01', bis: '2025-12-31' }],
      [B2, null, '2025-11-20', 2025, { von: '2025-01-01', bis: '2025-12-31' }],
    ]);
    expect(geschrieben('beleg')).toEqual([{ tabelle: 'beleg', art: 'upsert', zeilen: 2 }]);
    expect(zeile('beleg', B1)).toMatchObject({ bezahlt_im_monat: '2025-03-01', zahlungsdatum: null, lieferant: 'Stadtwerke' });
    expect(zeile('beleg', B2)).toMatchObject({ zahlungsdatum: '2025-11-20', vom_nutzer_geprueft: true });
    expect(db.tabellen.beleg).toHaveLength(3);
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'beleg.zahlung_gesetzt')).toHaveLength(2);
  });

  it('schreibt dasselbe wie der Einzelweg', async () => {
    await zahlungsmonate(...anfrage({ antworten: [{ beleg_id: B1, bezahlt_im_monat: '2025-03' }] }));
    const liste = structuredClone(zeile('beleg', B1));
    beforeEachZuruecksetzen();
    await einzelzahlung(...anfrage({ bezahlt_im_monat: '2025-03' }, { id: B1 }));
    expect(zeile('beleg', B1)).toEqual(liste);
  });

  it('ein gespeicherter Entwurf zieht mit und behaelt seinen Zeitpunkt', async () => {
    Object.assign(zeile('beleg', B2), {
      vom_nutzer_geprueft: false, entwurf: { lieferant: 'Gasversorger', bezahlt_im_monat: null }, entwurf_geaendert_am: '2026-10-01T10:00:00Z',
    });
    await zahlungsmonate(...anfrage({
      antworten: [{ beleg_id: B1, bezahlt_im_monat: '2025-03' }, { beleg_id: B2, bezahlt_im_monat: '2025-04' }],
    }));
    expect(geschrieben('beleg')).toHaveLength(1);
    expect(zeile('beleg', B2)).toMatchObject({
      entwurf: { lieferant: 'Gasversorger', bezahlt_im_monat: '2025-04', bezahlt_im_jahr: null, zahlungsdatum: null },
      entwurf_geaendert_am: '2026-10-01T10:00:00Z',
    });
    expect(zeile('beleg', B1)).toMatchObject({ entwurf: null, entwurf_geaendert_am: null });
  });

  it('schreibt nichts, wenn eine Antwort einen Mangel hat, und nennt die Antwort', async () => {
    const antwort = await zahlungsmonate(...anfrage({
      antworten: [{ beleg_id: B1, bezahlt_im_monat: '2025-03' }, { beleg_id: B2, bezahlt_im_monat: 'März' }],
    }));
    const r = await antwort.json() as MaengelGefunden;
    expect(r.code).toBe('angaben_unvollstaendig');
    expect(r.maengel).toEqual(['Der Monat der Zahlung ist kein Monat.']);
    expect(r.maengel_mit_kennung?.map((m) => m.feld)).toEqual(['antworten.2']);
    expect(db.befehle).toEqual([]);
    expect(zeile('beleg', B1).bezahlt_im_monat).toBeNull();
  });

  it('nimmt keine Rechnung eines anderen Objekts und keine, die es nicht gibt', async () => {
    const fremd = await (await zahlungsmonate(...anfrage({
      antworten: [{ beleg_id: B1, bezahlt_im_monat: '2025-03' }, { beleg_id: B_FREMD, bezahlt_im_monat: '2025-03' }],
    }))).json() as MaengelGefunden;
    expect([fremd.kennung, fremd.feld, fremd.meldung])
      .toEqual(['nicht_in_diesem_objekt', 'antworten.2.beleg_id', 'Diese Rechnung gehört nicht zu diesem Objekt.']);
    const weg = await (await zahlungsmonate(...anfrage({
      antworten: [{ beleg_id: 'e0000000-0000-4000-8000-00000000000f', bezahlt_im_monat: '2025-03' }],
    }))).json() as MaengelGefunden;
    expect([weg.code, weg.kennung, weg.feld]).toEqual(['beleg_nicht_gefunden', 'gibt_es_nicht_mehr', 'antworten.1']);
    expect(db.befehle).toEqual([]);
  });
});

describe('Der Schluessel je Kostenart', () => {
  const ohne: Serverhindernis[] = [
    { art: 'kein_schluessel', position: P1, beleg: B1, lieferant: 'Stadtwerke', kostenart_code: 'muellbeseitigung' },
    { art: 'kein_schluessel', position: P2, beleg: B1, lieferant: 'Stadtwerke', kostenart_code: 'muellbeseitigung' },
  ];

  it('setzt ihn an jeder Zeile ohne Schluessel, mit einem Befehl, Herkunft vermieter', async () => {
    befund.gruende = ohne;
    const antwort = await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'personen' }, { id: OBJEKT, jahr: '2025' },
    ));
    expect(antwort.status).toBe(200);
    const r = await antwort.json() as SchluesselJeKostenartGesetzt;
    expect(r).toEqual({
      ok: true, kostenart_code: 'muellbeseitigung', umlageschluessel: 'personen', positionen: [P1, P2], freigegebene_fassungen: [],
    });
    expect(geschrieben('kostenposition')).toEqual([{ tabelle: 'kostenposition', art: 'update', zeilen: 2 }]);
    expect(zeile('kostenposition', P1)).toMatchObject({ umlageschluessel: 'personen', schluessel_herkunft: 'vermieter', einheit_id: null });
    expect(zeile('kostenposition', P3).umlageschluessel).toBe('einheiten');
    expect(db.tabellen.protokoll.filter((p) => p.handlung === 'kostenposition.schluessel_je_kostenart')).toHaveLength(1);
  });

  it('laesst eine Zeile stehen, die inzwischen einen Schluessel hat', async () => {
    befund.gruende = ohne;
    zeile('kostenposition', P2).umlageschluessel = 'wohnflaeche';
    const r = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'personen' }, { id: OBJEKT, jahr: '2025' },
    ))).json() as SchluesselJeKostenartGesetzt;
    expect(r.positionen).toEqual([P1]);
    expect(zeile('kostenposition', P2).umlageschluessel).toBe('wohnflaeche');
  });

  it('eine Direktzuordnung braucht eine Einheit dieses Objekts', async () => {
    befund.gruende = ohne;
    const ohneEinheit = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'direktzuordnung' }, { id: OBJEKT, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect(ohneEinheit.maengel).toEqual(['Eine Direktzuordnung braucht die Einheit, die die Kosten trägt.']);
    const fremd = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'direktzuordnung', einheit_id: E_FREMD }, { id: OBJEKT, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect([fremd.kennung, fremd.feld]).toEqual(['nicht_in_diesem_objekt', 'einheit_id']);
    expect(db.befehle).toEqual([]);

    await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'direktzuordnung', einheit_id: E1 }, { id: OBJEKT, jahr: '2025' },
    ));
    expect(zeile('kostenposition', P1)).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: E1 });
  });

  it('„laut Messdienst“ nur, wenn jede Zeile Betraege je Einheit hat', async () => {
    befund.gruende = ohne;
    db.tabellen.kostenposition_einheit.push({ id: 'je-1', kostenposition_id: P1, einheit_id: E1, betrag_cent: 5_000 });
    const r = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'externe_abrechnung' }, { id: OBJEKT, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect(r.code).toBe('angaben_unvollstaendig');
    expect(r.maengel[0]).toMatch(/^Bei externer Abrechnung fehlen die Beträge je Einheit/);
    expect(db.befehle).toEqual([]);
  });

  it('bei einer Kostenart mit Rueckfrage ist der Schluessel die Antwort', async () => {
    db.tabellen.kostenart.push({ id: 'ka-hauswart', code: 'hauswart', benutzer_id: null });
    Object.assign(zeile('kostenposition', P1), { kostenart_id: 'ka-hauswart' });
    befund.gruende = [{ art: 'kein_schluessel', position: P1, beleg: B1, lieferant: null, kostenart_code: 'hauswart' }];
    await schluessel(...anfrage({ kostenart_code: 'hauswart', umlagefaehig: false }, { id: OBJEKT, jahr: '2025' }));
    expect(zeile('kostenposition', P1)).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' });
  });

  it('sagt „erledigt“, wenn keine Zeile dieser Kostenart mehr ohne Schluessel ist', async () => {
    befund.gruende = [{ art: 'kein_schluessel', position: P1, beleg: B1, lieferant: null, kostenart_code: 'grundsteuer' }];
    const r = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'personen' }, { id: OBJEKT, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect([r.code, r.kennung]).toEqual(['zustand_unmoeglich', 'frage_erledigt']);
    expect(db.befehle).toEqual([]);
  });

  it('weist einen unbekannten Schluessel und ein Jahr ab, das keines ist', async () => {
    befund.gruende = ohne;
    const falsch = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'nach_gefuehl' }, { id: OBJEKT, jahr: '2025' },
    ))).json() as MaengelGefunden;
    expect(falsch.code).toBe('angaben_unvollstaendig');
    const jahr = await (await schluessel(...anfrage(
      { kostenart_code: 'muellbeseitigung', umlageschluessel: 'personen' }, { id: OBJEKT, jahr: '25' },
    ))).json() as MaengelGefunden;
    expect([jahr.kennung, jahr.feld]).toEqual(['angabe_fehlt', 'jahr']);
    expect(db.befehle).toEqual([]);
  });
});

/** Die Belege wie vor dem Fall, fuer den Vergleich mit dem Einzelweg. */
function beforeEachZuruecksetzen(): void {
  db.tabellen.beleg = [beleg(B1), beleg(B2, { lieferant: 'Gasversorger' }), beleg(B_FREMD, { objekt_id: FREMD })];
  db.befehle = [];
}
