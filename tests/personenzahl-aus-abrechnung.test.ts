// Die Personenzahl der Wohnung aus der alten Abrechnung, still eingetragen.
// ADR 0323, Issue #485; seit dem 2026-10-10 nach ADR 0338 (Issue #915): fuer
// genau den Zeitraum, den das Blatt belegt, auch mit Komma und als Kopfzahl.
//
// Drei Teile. Der erste haelt die reinen Bedingungen fest
// (lib/personen-aus-abrechnung.ts). Der zweite laeuft den Serverweg gegen den
// Nachbau der Datenbank im Speicher: was gelesen, verkuerzt, angelegt und
// vermerkt wird, und dass die Herkunft beim Abgleich der Reihe an einer Stufe
// mit derselben Zahl bleibt. Der dritte laeuft gegen eine echte Datenbank, von
// der Uebernahme bis zum Objektformular, weil ein Spaltenname und die
// Zugriffsregel nirgends sonst auffallen; lokal ohne .env laeuft er nicht.
// Daten erfunden.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  personenzahlDerAbrechnung, stufeAusAbrechnung,
  type AbrechnungFuerPersonen, type Personenstufe, type Personenzeile,
} from '../lib/personen-aus-abrechnung.ts';
import { personenzahlAusAbrechnung } from '../lib/server/personenzahl.ts';
import { gleicheAb, ladeReihe } from '../lib/server/reihe.ts';
import { pruefeEigeneAbrechnung, type RohEigeneAbrechnung } from '../lib/beleg/pruefung.ts';
import { eingabeOhneKarte, uebernimmAbrechnung } from '../lib/server/eigene-abrechnung.ts';
import { ladeObjektbaeume } from '../lib/server/stammdaten.ts';
import type { AbrechnungUebernahmeeingabe } from '../lib/vertrag.ts';
import { Nachbau, type Zeile } from '../lib/server/__tests__/nachbau-datenbank.ts';

const zeile = (text: string | null, schluessel: string | null = 'personen'): Personenzeile =>
  ({ schluessel, bezugsgroesse_text: text });

/** Das Blatt 2024 einer Wohnung, drei Zeilen nach Personen, eine nach Flaeche. */
function abrechnung(ueber: Partial<AbrechnungFuerPersonen> = {}): AbrechnungFuerPersonen {
  return {
    zeitraum_von: '2024-01-01',
    zeitraum_bis: '2024-12-31',
    nutzung_von: null,
    nutzung_bis: null,
    positionen: [
      zeile('1,00 Pers.'), zeile('1,00 Pers.'), zeile('72,50 m²', 'wohnflaeche'), zeile('1,00 Pers.'),
    ],
    ...ueber,
  };
}

// --- Punkt 1: die Zahl, die das Blatt belegt, und fuer welchen Zeitraum ------

describe('personenzahlDerAbrechnung', () => {
  it('liest „1,00 Pers.“ in allen Zeilen nach Personen als eine Person', () => {
    expect(personenzahlDerAbrechnung(abrechnung())).toEqual({ hundertstel: 100, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('liest „3 Personen“ und einen Nutzungszeitraum gleich dem Abrechnungszeitraum', () => {
    expect(personenzahlDerAbrechnung(abrechnung({
      nutzung_von: '2024-01-01', nutzung_bis: '2024-12-31',
      positionen: [zeile('3 Personen'), zeile('3,00 Pers.')],
    }))).toEqual({ hundertstel: 300, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('nimmt ein Wirtschaftsjahr ueber den Jahreswechsel', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ zeitraum_von: '2023-07-01', zeitraum_bis: '2024-06-30' })))
      .toEqual({ hundertstel: 100, von: '2023-07-01', bis: '2024-06-30' });
  });

  it('gibt nichts bei zwei verschiedenen Zahlen', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('1,00 Pers.'), zeile('2,00 Pers.')] })))
      .toEqual({ grund: 'zahlen_verschieden' });
  });

  it('nimmt „2,58 Pers.“ bei ganzjaehriger Nutzung: der Durchschnitt ueber das Jahr (ADR 0338)', () => {
    // Bis zum 2026-10-10 gab eine Zahl mit Komma nichts (ADR 0323). Lasse:
    // „kommazahlen sollten auch übernommen werden“.
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('2,58 Pers.'), zeile('2,58 Pers.')] })))
      .toEqual({ hundertstel: 258, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('nimmt die Kopfzahl „Ihre Personen 3 (99 Tage)“ fuer den Nutzungszeitraum (ADR 0338)', () => {
    // Der Fall aus dem Lauf vom 2026-10-08: Haus A, 1. OG mitte, Einzug am
    // 22.11.2025. In den Zeilen steht 0,81, aufs Jahr gerechnet.
    expect(personenzahlDerAbrechnung(abrechnung({
      zeitraum_von: '2025-03-01', zeitraum_bis: '2026-02-28',
      nutzung_von: '2025-11-22', nutzung_bis: '2026-02-28',
      positionen: [zeile('0,81 Pers.'), zeile('0,81 Pers.')],
      personen_wohnung_hundertstel: 300,
    }))).toEqual({ hundertstel: 300, von: '2025-11-22', bis: '2026-02-28' });
  });

  it('nimmt bei kuerzerer Nutzung ohne Kopfzahl nichts aus den Zeilen', () => {
    expect(personenzahlDerAbrechnung(abrechnung({
      zeitraum_von: '2025-03-01', zeitraum_bis: '2026-02-28',
      nutzung_von: '2025-11-22', nutzung_bis: '2026-02-28',
      positionen: [zeile('0,81 Pers.')],
    }))).toEqual({ grund: 'nutzung_kuerzer' });
  });

  it('gibt nichts bei einer Kopfzahl von null Personen, wenn die Zeilen keine Zahl ergeben', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ personen_wohnung_hundertstel: 0, positionen: [zeile('72,50 m²', 'wohnflaeche')] })))
      .toEqual({ grund: 'keine_personen' });
  });

  // ADR 0430, Lasse am 2026-10-27 (#919): die Kopfzahl nur als Rueckfall.
  // Ergeben die Zeilen nach Personen eine Zahl, gilt die.
  it('nimmt die Zahl der Zeilen, auch wenn der Kopf eine andere nennt', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ personen_wohnung_hundertstel: 300 })))
      .toEqual({ hundertstel: 100, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('nimmt die Kopfzahl, wenn keine Zeile nach Personen verteilt', () => {
    expect(personenzahlDerAbrechnung(abrechnung({
      personen_wohnung_hundertstel: 300, positionen: [zeile('72,50 m²', 'wohnflaeche')],
    }))).toEqual({ hundertstel: 300, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('gibt nichts bei einem kuerzeren Nutzungszeitraum', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ nutzung_von: '2024-03-01', nutzung_bis: '2024-12-31' })))
      .toEqual({ grund: 'nutzung_kuerzer' });
  });

  it('gibt nichts bei einem Rumpfjahr', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ zeitraum_von: '2024-04-01', zeitraum_bis: '2024-12-31' })))
      .toEqual({ grund: 'kein_ganzes_jahr' });
  });

  it('gibt nichts bei Personentagen', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('366 Personentage')] })))
      .toEqual({ grund: 'personentage' });
  });

  it('gibt nichts, wenn eine Zeile keine Zahl nennt oder zwei', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('1,00 Pers.'), zeile(null)] })))
      .toEqual({ grund: 'zahl_fehlt' });
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('1,00 Pers. von 8,75 Pers.')] })))
      .toEqual({ grund: 'zahl_unklar' });
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('1,00 m²')] })))
      .toEqual({ grund: 'zahl_unklar' });
  });

  it('liest die Zahl aus dem, was ohne Karte uebernommen wuerde', () => {
    // Vom gelesenen Blatt ueber `eingabeOhneKarte`: der Schluessel aus
    // „Personen“, die Bezugsgroesse der Wohnung als Text.
    const e = eingabeOhneKarte(pruefeEigeneAbrechnung(blatt()), 'o-1');
    expect(e.positionen.map((p) => [p.schluessel, p.bezugsgroesse_text])).toEqual([
      ['personen', '1,00 Pers.'], ['personen', '1,00 Pers.'],
    ]);
    expect(personenzahlDerAbrechnung({
      ...e, nutzung_von: e.nutzung_von ?? null, nutzung_bis: e.nutzung_bis ?? null,
    })).toEqual({ hundertstel: 100, von: '2024-01-01', bis: '2024-12-31' });
  });

  it('gibt nichts ohne Zeile nach Personen und nichts bei null Personen', () => {
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('72,50 m²', 'wohnflaeche')] })))
      .toEqual({ grund: 'keine_personenzeile' });
    expect(personenzahlDerAbrechnung(abrechnung({ positionen: [zeile('0,00 Pers.')] })))
      .toEqual({ grund: 'keine_personen' });
  });
});

// --- Punkte 2 bis 4 ----------------------------------------------------------

const MV = { id: 'mv-1', beginn: '2020-01-01', ende: null };
const vertrag = (ueber: Partial<Personenstufe> = {}): Personenstufe => ({
  id: 'pz-vertrag', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2020-01-01', gueltig_bis: null,
  personen_hundertstel: 200, ...ueber,
});
const lage = (ueber: Partial<Parameters<typeof stufeAusAbrechnung>[0]> = {}) => ({
  von: '2024-01-01', bis: '2024-12-31', personen_hundertstel: 100,
  mietverhaeltnisse: [MV], abrechnungen: [], stufen: [vertrag()], ...ueber,
});

describe('stufeAusAbrechnung', () => {
  it('setzt die Zahl fuer genau das Jahr vor die Zahl aus dem Vertrag, bestaetigt, und nicht weiter', () => {
    // Bis zum 2026-10-10 galt die Stufe offen weiter (ADR 0323). Seit ADR 0338
    // endet sie mit dem belegten Zeitraum; danach fragt die Abrechnung.
    expect(stufeAusAbrechnung(lage())).toEqual({
      art: 'anlegen',
      mietverhaeltnis_id: 'mv-1',
      neu: { gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31', personen_hundertstel: 100, bestaetigt_bis: '2024-12-31' },
      verkuerzt: { id: 'pz-vertrag', gueltig_bis: '2023-12-31', vorher: null },
    });
  });

  it('endet mit dem Jahr, auch wenn spaeter eine Stufe folgt', () => {
    const plan = stufeAusAbrechnung(lage({
      stufen: [
        vertrag({ gueltig_bis: '2025-05-31' }),
        vertrag({ id: 'pz-2025', gueltig_ab: '2025-06-01', personen_hundertstel: 300 }),
      ],
    }));
    expect(plan).toEqual({
      art: 'anlegen',
      mietverhaeltnis_id: 'mv-1',
      neu: { gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31', personen_hundertstel: 100, bestaetigt_bis: '2024-12-31' },
      verkuerzt: { id: 'pz-vertrag', gueltig_bis: '2023-12-31', vorher: '2025-05-31' },
    });
  });

  it('traegt ein, wo noch keine Stufe gilt, ohne etwas zu verkuerzen', () => {
    expect(stufeAusAbrechnung(lage({ stufen: [] }))).toMatchObject({
      art: 'anlegen', neu: { gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31' }, verkuerzt: null,
    });
  });

  it('traegt die Kopfzahl fuer einen Teil des Jahres ein (ADR 0338)', () => {
    expect(stufeAusAbrechnung(lage({
      von: '2025-11-22', bis: '2026-02-28', personen_hundertstel: 300,
      mietverhaeltnisse: [{ id: 'mv-1', beginn: '2025-11-22', ende: null }],
      stufen: [vertrag({ gueltig_ab: '2025-11-22' })],
    }))).toEqual({ grund: 'stufe_im_jahr' });
    expect(stufeAusAbrechnung(lage({
      von: '2025-11-22', bis: '2026-02-28', personen_hundertstel: 300,
      mietverhaeltnisse: [{ id: 'mv-1', beginn: '2025-11-22', ende: null }], stufen: [],
    }))).toEqual({
      art: 'anlegen', mietverhaeltnis_id: 'mv-1',
      neu: { gueltig_ab: '2025-11-22', gueltig_bis: '2026-02-28', personen_hundertstel: 300, bestaetigt_bis: '2026-02-28' },
      verkuerzt: null,
    });
  });

  it('ueberschreibt keine Zahl, die der Vermieter fuer einen Tag des Jahres bestaetigt hat', () => {
    expect(stufeAusAbrechnung(lage({ stufen: [vertrag({ bestaetigt_bis: '2024-06-30' })] })))
      .toEqual({ grund: 'stufe_im_jahr' });
  });

  it('gibt nichts beim Mieterwechsel im Jahr', () => {
    expect(stufeAusAbrechnung(lage({
      mietverhaeltnisse: [{ ...MV, ende: '2024-06-30' }, { id: 'mv-2', beginn: '2024-07-01', ende: null }],
    }))).toEqual({ grund: 'mieterwechsel' });
  });

  it('gibt nichts, wenn das eine Mietverhaeltnis nicht das ganze Jahr lief', () => {
    expect(stufeAusAbrechnung(lage({ mietverhaeltnisse: [{ ...MV, beginn: '2024-02-01' }] })))
      .toEqual({ grund: 'kein_mietverhaeltnis' });
    expect(stufeAusAbrechnung(lage({ mietverhaeltnisse: [] }))).toEqual({ grund: 'kein_mietverhaeltnis' });
  });

  it('gibt nichts, wenn eine Abrechnung des Hauses das Jahr oder ein spaeteres beruehrt', () => {
    expect(stufeAusAbrechnung(lage({ abrechnungen: [{ zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' }] })))
      .toEqual({ grund: 'jahr_abgerechnet' });
    // Ein Wirtschaftsjahr, das nur zur Haelfte im Jahr liegt, beruehrt es auch.
    expect(stufeAusAbrechnung(lage({ abrechnungen: [{ zeitraum_von: '2023-07-01', zeitraum_bis: '2024-06-30' }] })))
      .toEqual({ grund: 'jahr_abgerechnet' });
    // Das Vorjahr nicht.
    expect(stufeAusAbrechnung(lage({ abrechnungen: [{ zeitraum_von: '2023-01-01', zeitraum_bis: '2023-12-31' }] })))
      .not.toHaveProperty('grund');
    // Ein spaeteres Jahr seit ADR 0338 auch nicht mehr: die Stufe endet mit
    // dem Jahr und aendert die Abrechnung 2025 nicht (bis zum 2026-10-10
    // galt sie offen weiter, Durchsicht 2026-10-07).
    expect(stufeAusAbrechnung(lage({ abrechnungen: [{ zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' }] })))
      .not.toHaveProperty('grund');
  });

  it('gibt nichts, wenn im Jahr schon eine Stufe beginnt, auch am ersten Tag', () => {
    expect(stufeAusAbrechnung(lage({
      stufen: [vertrag({ gueltig_bis: '2024-08-31' }), vertrag({ id: 'pz-sep', gueltig_ab: '2024-09-01', personen_hundertstel: 300 })],
    }))).toEqual({ grund: 'stufe_im_jahr' });
    expect(stufeAusAbrechnung(lage({
      stufen: [vertrag({ gueltig_bis: '2023-12-31' }), vertrag({ id: 'pz-jan', gueltig_ab: '2024-01-01', personen_hundertstel: 300 })],
    }))).toEqual({ grund: 'stufe_im_jahr' });
  });

  it('bestaetigt dieselbe Zahl fuer das Jahr, statt eine Stufe anzulegen (ADR 0338)', () => {
    expect(stufeAusAbrechnung(lage({ stufen: [vertrag({ personen_hundertstel: 100 })] }))).toEqual({
      art: 'bestaetigen', mietverhaeltnis_id: 'mv-1', stufe_id: 'pz-vertrag', bestaetigt_bis: '2024-12-31', vorher: null,
    });
    expect(stufeAusAbrechnung(lage({ stufen: [vertrag({ personen_hundertstel: 100, bestaetigt_bis: '2025-12-31' })] })))
      .toEqual({ grund: 'gilt_schon' });
  });

  it('sieht nur die Stufen des einen Mietverhaeltnisses', () => {
    // Eine Stufe eines frueheren Mietverhaeltnisses derselben Wohnung, die im
    // Jahr beginnt, gibt es nicht; eine fremde im Jahr haelt nichts an.
    const plan = stufeAusAbrechnung(lage({
      mietverhaeltnisse: [MV, { id: 'mv-alt', beginn: '2010-01-01', ende: '2019-12-31' }],
      stufen: [vertrag(), vertrag({ id: 'pz-fremd', mietverhaeltnis_id: 'mv-anders', gueltig_ab: '2024-05-01' })],
    }));
    expect(plan).toMatchObject({ mietverhaeltnis_id: 'mv-1', verkuerzt: { id: 'pz-vertrag' } });
  });
});

// --- Der Serverweg im Nachbau ------------------------------------------------

/** Ein Haus mit einer Wohnung „DG rechts“, ein Mietverhaeltnis seit 2020, zwei Personen laut Vertrag. */
function bestand(): Nachbau {
  const db = new Nachbau();
  db.tabellen.einheit.push({ id: 'e-dg', objekt_id: 'o-1', bezeichnung: 'DG rechts', wird_vermietet: true, etage: null });
  db.tabellen.mietverhaeltnis = [{ id: 'mv-1', einheit_id: 'e-dg', beginn: '2020-01-01', ende: null }];
  db.tabellen.personenzahl_zeitraum = [{
    id: 'pz-vertrag', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2020-01-01', gueltig_bis: null,
    personen_hundertstel: 200, aus_beleg_id: null,
  }];
  db.tabellen.abrechnung = [];
  return db;
}

const blattDerWohnung = (ueber: Record<string, unknown> = {}) => ({
  ...abrechnung(), belegId: 'b-2024', objektId: 'o-1', einheitId: null, gelesen: 'DG rechts', ...ueber,
});

/** Keine zwei Stufen eines Mietverhaeltnisses ueberschneiden sich (`pz_keine_ueberlappung`). */
function ueberschneidungsfrei(stufen: Zeile[]): boolean {
  const s = [...stufen].sort((a, b) => String(a.gueltig_ab).localeCompare(String(b.gueltig_ab)));
  return s.every((z, i) => i === 0 || (s[i - 1].gueltig_bis !== null && String(s[i - 1].gueltig_bis) < String(z.gueltig_ab)));
}

describe('personenzahlAusAbrechnung', () => {
  it('traegt die Zahl mit Herkunft ein, verkuerzt die Vertragsstufe und vermerkt es', async () => {
    const db = bestand();
    const ergebnis = await personenzahlAusAbrechnung(db.als(), blattDerWohnung());
    expect(ergebnis).toEqual({
      eingetragen: true, mietverhaeltnis_id: 'mv-1', gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31',
      personen_hundertstel: 100, bestaetigt_bis: '2024-12-31',
    });
    const stufen = db.tabellen.personenzahl_zeitraum;
    expect(stufen).toHaveLength(2);
    expect(stufen.find((s) => s.id === 'pz-vertrag')).toMatchObject({ gueltig_bis: '2023-12-31', aus_beleg_id: null });
    expect(stufen.find((s) => s.id !== 'pz-vertrag')).toMatchObject({
      gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31', personen_hundertstel: 100, aus_beleg_id: 'b-2024',
      bestaetigt_bis: '2024-12-31',
    });
    expect(ueberschneidungsfrei(stufen)).toBe(true);
    expect(db.tabellen.protokoll).toEqual([expect.objectContaining({
      handlung: 'mietverhaeltnis.personenzahl_aus_abrechnung', gegenstand: 'mietverhaeltnis', gegenstand_id: 'mv-1',
      einzelheiten: expect.objectContaining({ beleg_id: 'b-2024', personen_hundertstel: 100, vorige_stufe_bis: '2023-12-31' }),
    })]);
  });

  it('nimmt die gewaehlte Wohnung vor der gelesenen', async () => {
    const db = bestand();
    db.tabellen.einheit.push({ id: 'e-eg', objekt_id: 'o-1', bezeichnung: 'EG', wird_vermietet: true, etage: null });
    const ergebnis = await personenzahlAusAbrechnung(db.als(), blattDerWohnung({ einheitId: 'e-eg', gelesen: 'DG rechts' }));
    // Die gewaehlte hat kein Mietverhaeltnis.
    expect(ergebnis).toEqual({ eingetragen: false, grund: 'kein_mietverhaeltnis' });
    expect(db.tabellen.personenzahl_zeitraum).toHaveLength(1);
  });

  it('schreibt nichts ohne eindeutige Wohnung', async () => {
    const db = bestand();
    db.tabellen.einheit.push({ id: 'e-eg', objekt_id: 'o-1', bezeichnung: 'EG', wird_vermietet: true, etage: null });
    const ergebnis = await personenzahlAusAbrechnung(db.als(), blattDerWohnung({ gelesen: null }));
    expect(ergebnis).toEqual({ eingetragen: false, grund: 'keine_wohnung' });
    expect(db.tabellen.personenzahl_zeitraum).toHaveLength(1);
    expect(db.tabellen.protokoll ?? []).toEqual([]);
  });

  it('schreibt nichts, wenn eine Abrechnung des Hauses das Jahr beruehrt, gleich in welchem Zustand', async () => {
    const db = bestand();
    db.tabellen.abrechnung = [{ id: 'a-1', objekt_id: 'o-1', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', status: 'entwurf' }];
    expect(await personenzahlAusAbrechnung(db.als(), blattDerWohnung())).toEqual({ eingetragen: false, grund: 'jahr_abgerechnet' });
    expect(db.tabellen.personenzahl_zeitraum[0].gueltig_bis).toBeNull();
  });

  it('gibt der verkuerzten Stufe ihr Ende zurueck, wenn das Anlegen scheitert', async () => {
    const db = bestand();
    db.scheitert = (tabelle, art) => (tabelle === 'personenzahl_zeitraum' && art === 'insert' ? 'Verbindung weg' : null);
    const ergebnis = await personenzahlAusAbrechnung(db.als(), blattDerWohnung());
    expect(ergebnis).toMatchObject({ ok: false, code: 'serverfehler' });
    expect(db.tabellen.personenzahl_zeitraum).toEqual([expect.objectContaining({ id: 'pz-vertrag', gueltig_bis: null })]);
    expect(db.tabellen.protokoll ?? []).toEqual([]);
  });
});

describe('Die Herkunft beim Abgleich der Reihe (ADR 0191, ADR 0323)', () => {
  async function eingetragen(): Promise<Nachbau> {
    const db = bestand();
    db.tabellen.personenzahl_zeitraum.push({
      id: 'pz-2024', mietverhaeltnis_id: 'mv-1', gueltig_ab: '2024-01-01', gueltig_bis: null,
      personen_hundertstel: 100, aus_beleg_id: 'b-2024',
    });
    db.tabellen.personenzahl_zeitraum[0].gueltig_bis = '2023-12-31';
    return db;
  }
  const herkunft = (db: Nachbau) => db.tabellen.personenzahl_zeitraum.find((s) => s.gueltig_ab === '2024-01-01')?.aus_beleg_id;

  it('bleibt an der Stufe mit demselben Beginn und derselben Zahl, auch wenn ihr Ende sich verschiebt', async () => {
    const db = await eingetragen();
    const alt = await ladeReihe(db.als(), 'personenzahl_zeitraum', 'mv-1');
    if (!Array.isArray(alt)) throw new Error(alt.meldung);
    const abgeglichen = await gleicheAb(db.als(), 'personenzahl_zeitraum', 'mv-1', alt, [
      { gueltig_ab: '2020-01-01', gueltig_bis: '2023-12-31', personen_hundertstel: 200 },
      { gueltig_ab: '2024-01-01', gueltig_bis: '2025-12-31', personen_hundertstel: 100 },
      { gueltig_ab: '2026-01-01', gueltig_bis: null, personen_hundertstel: 300 },
    ], undefined, undefined, true);
    expect(abgeglichen.ok).toBe(true);
    expect(herkunft(db)).toBe('b-2024');
    // Die neue Stufe von Hand hat keine.
    expect(db.tabellen.personenzahl_zeitraum.find((s) => s.gueltig_ab === '2026-01-01')?.aus_beleg_id ?? null).toBeNull();
  });

  it('faellt weg, wenn sich die Zahl aendert', async () => {
    const db = await eingetragen();
    const alt = await ladeReihe(db.als(), 'personenzahl_zeitraum', 'mv-1');
    if (!Array.isArray(alt)) throw new Error(alt.meldung);
    await gleicheAb(db.als(), 'personenzahl_zeitraum', 'mv-1', alt, [
      { gueltig_ab: '2020-01-01', gueltig_bis: '2023-12-31', personen_hundertstel: 200 },
      { gueltig_ab: '2024-01-01', gueltig_bis: null, personen_hundertstel: 200 },
    ], undefined, undefined, true);
    expect(herkunft(db)).toBeNull();
  });
});

// --- Mit Datenbank: von der Uebernahme bis zum Objektformular ---------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `personen-${kennung}@example.invalid`, passwort: `P!${kennung}xyz`, token: '' };
let client: SupabaseClient | null = null;
let objektId = '';
let einheitId = '';
let mvId = '';
let blattId = '';

function angemeldet() {
  return { client: client!, benutzerId: konto.id, email: konto.email, token: konto.token };
}

/** Das Blatt 2024 der Wohnung „DG rechts“, eine Person das ganze Jahr. */
function blatt(): RohEigeneAbrechnung {
  const kosten = (text: string, gesamt: string, einheit: string) => ({
    kostenart_text: text, gesamtbetrag: gesamt, schluessel_text: 'Personen', grundanteil_prozent: null,
    bezugsgroesse_gesamt: '8,75 Pers.', bezugsgroesse_einheit: '1,00 Pers.', betrag_einheit: einheit,
    fundstelle: `${text} ${gesamt} 8,75 Pers. 1,00 Pers. ${einheit}`,
  });
  return {
    dokumentart: 'eigene_abrechnung', anmerkung: null, absender: 'Hausverwaltung Beispiel GbR',
    objekt_strasse: 'Teststraße', objekt_hausnummer: '12', objekt_plz: '12345', objekt_ort: 'Teststadt',
    einheit_bezeichnung: 'DG rechts',
    abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31', erstellt_am: '2025-06-30',
    gesamtflaeche: null, gesamt_personen: null, einheiten_gesamt: null, bezugsgroesse_einheit: null,
    miteigentumsanteile_gesamt: null, miteigentumsanteil_einheit: null, miteigentumsanteile_fundstelle: null,
    vorauszahlung: null, saldo: null,
    kostenarten: [kosten('Müllabfuhr', '875,00', '100,00'), kosten('Allgemeinstrom', '175,00', '20,00')],
    co2_menge_kg: null, co2_kostenanteil_vermieter: null, co2_kostenanteil_mieter: null,
  };
}

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;
  const { error: pf } = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: 'Personen' });
  if (pf) throw new Error(`Profil: ${pf.message}`);
  client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error || !an.data.session) throw new Error(`Anmeldung: ${an.error?.message}`);
  konto.token = an.data.session.access_token;

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konto.id, bezeichnung: 'Haus', strasse: 'Teststraße', hausnummer: '12', plz: '12345', ort: 'Teststadt',
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  objektId = objekt.data.id;

  const einheit = await dienst!.from('einheit').insert({
    benutzer_id: konto.id, objekt_id: objektId, bezeichnung: 'DG rechts',
  }).select('id').single();
  if (einheit.error) throw new Error(`Einheit: ${einheit.error.message}`);
  einheitId = einheit.data.id;

  const mv = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: konto.id, einheit_id: einheitId, beginn: '2020-01-01',
  }).select('id').single();
  if (mv.error) throw new Error(`Mietverhaeltnis: ${mv.error.message}`);
  mvId = mv.data.id;
  const pz = await dienst!.from('personenzahl_zeitraum').insert({
    benutzer_id: konto.id, mietverhaeltnis_id: mvId, gueltig_ab: '2020-01-01', personen_hundertstel: 200,
  });
  if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);

  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konto.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  blattId = beleg.data.id;

  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konto.id, beleg_id: blattId, herkunft: 'modell', konfidenz: 1,
    vorschlag: pruefeEigeneAbrechnung(blatt()),
    gelesen: { dokumentart: 'eigene_abrechnung' },
  }).select('id').single();
  if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
});

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

describe.runIf(laufen)('Von der Uebernahme bis zum Objektformular (ADR 0323, ADR 0338)', () => {
  it('traegt beim Uebernehmen die Stufe mit Herkunft ein', async () => {
    // Mit Karte und ohne gewaehlte Wohnung: sie kommt aus der Lage auf dem Blatt.
    const eingang: AbrechnungUebernahmeeingabe = {
      ...eingabeOhneKarte(pruefeEigeneAbrechnung(blatt()), objektId), angesehen: true,
    };
    const antwort = await uebernimmAbrechnung(angemeldet(), blattId, eingang);
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);

    const stufen = await client!.from('personenzahl_zeitraum')
      .select('gueltig_ab, gueltig_bis, personen_hundertstel, aus_beleg_id')
      .eq('mietverhaeltnis_id', mvId).order('gueltig_ab');
    expect(stufen.error).toBeNull();
    expect(stufen.data).toEqual([
      { gueltig_ab: '2020-01-01', gueltig_bis: '2023-12-31', personen_hundertstel: 200, aus_beleg_id: null },
      { gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31', personen_hundertstel: 100, aus_beleg_id: blattId },
    ]);
  });

  it('nennt die Herkunft an der Stufe im Objektformular', async () => {
    const liste = await ladeObjektbaeume(angemeldet());
    if (!liste.ok) throw new Error(`Absage: ${JSON.stringify(liste)}`);
    const mv = liste.objekte.find((o) => o.id === objektId)!
      .einheiten.find((e) => e.id === einheitId)!
      .mietverhaeltnisse.find((m) => m.id === mvId)!;
    expect(mv.personenzahlen.map((p) => [p.gueltig_ab, p.aus_abrechnung])).toEqual([
      ['2020-01-01', null],
      ['2024-01-01', { beleg_id: blattId, jahr: '2024' }],
    ]);
  });
});
