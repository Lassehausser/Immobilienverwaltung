// Die eigene Abrechnung findet ihre Wohnung und bringt die Flaeche mit.
// ADR 0356, Issues #1029 und #919.
//
// Ohne Datenbank. Nachgebaut ist das Haus aus dem Testlauf vom 2026-10-12:
// drei Wohnungen, die im Bestand "EG", "2 Geschoss" und "DG" heissen, und
// drei eigene Abrechnungen 01.08.2024 bis 31.07.2025, die "0. Erdgeschoss",
// "1. Obergeschoss" und "0. Dachgeschoss" lesen, mit 181, 104 und 76 m² bei
// 361 m² Gesamtflaeche und ohne gelesenen Mieternamen. Die Betraege sind die
// gelesenen; Namen sind erfunden (ADR 0224), Kennungen auch.

import { describe, expect, it } from 'vitest';
import { erkenneWohnung, wohnungUeberGeschosszaehlung, zerlegeLage } from '@/lib/beleg/wiedererkennung';
import { findeWohnungDerAbrechnung, waehleEinheitStreng } from '@/lib/eigene-abrechnung-zusammenfassung';
import type { MietverhaeltnisMitMietern } from '@/lib/mietername';
import {
  flaecheKlarGelesen, flaechenabweichung, flaechenvorschlaege, ganzjaehrig, type AbrechnungFuerFlaeche,
} from '@/lib/wohnflaeche';
import { vorauszahlungsvergleich } from '@/lib/vorauszahlungsvergleich';
import { flaechenherkunftBeimAendern } from '@/lib/server/stammdaten';

const EG = { id: 'eg', bezeichnung: 'EG', wird_vermietet: true, etage: 'EG' };
const OG = { id: 'og', bezeichnung: '2 Geschoss', wird_vermietet: true, etage: null };
const DG = { id: 'dg', bezeichnung: 'DG', wird_vermietet: true, etage: null };
const HAUS = [DG, OG, EG];
const ZEITRAUM = { von: '2024-08-01', bis: '2025-07-31' };

function mv(id: string, einheit_id: string, nachname: string, beginn = '2010-01-01', ende: string | null = null): MietverhaeltnisMitMietern {
  return { id, einheit_id, beginn, ende, mieter: [{ vorname: 'Erika', nachname }] };
}
const MIETER = [mv('m-eg', 'eg', 'Erdmann'), mv('m-og', 'og', 'Obermann'), mv('m-dg', 'dg', 'Dachmann')];

describe('"0. Erdgeschoss" ist das Erdgeschoss (ADR 0356, Folgen)', () => {
  it('zerlegt "0. Erdgeschoss" wie "0. Dachgeschoss"', () => {
    expect(zerlegeLage('0. Erdgeschoss')).toMatchObject({ geschoss: 'EG' });
    expect(zerlegeLage('0. Erdgeschoss, mitte')).toMatchObject({ geschoss: 'EG', seite: 'mitte' });
    expect(zerlegeLage('0 Parterre links')).toMatchObject({ geschoss: 'EG', seite: 'links' });
    expect(zerlegeLage('0. Dachgeschoss')).toMatchObject({ geschoss: 'DG' });
  });

  it('laesst eine andere Zahl vor dem Erdgeschoss unlesbar', () => {
    expect(zerlegeLage('2. Erdgeschoss')).toBeNull();
    expect(zerlegeLage('0. 1. Erdgeschoss')).toBeNull();
  });

  it('findet damit die Wohnung "EG", auch in der strengen Lesart', () => {
    expect(erkenneWohnung({ bezeichnung: '0. Erdgeschoss' }, HAUS, { zweck: 'anlegen', wer: 'Die Abrechnung', wo: 'Auf der Abrechnung' }))
      .toMatchObject({ antwort: 'sicher', kandidat: 'eg' });
    expect(waehleEinheitStreng(HAUS, '0. Erdgeschoss')?.id).toBe('eg');
    expect(waehleEinheitStreng(HAUS, '0. Dachgeschoss')?.id).toBe('dg');
  });
});

describe('Die Zaehlung der Geschosse vom Erdgeschoss an (ADR 0356, Punkt 1.3)', () => {
  it('nimmt "1. Obergeschoss" als zweites Geschoss', () => {
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss', HAUS)).toBe('og');
    expect(wohnungUeberGeschosszaehlung('1. OG', [EG, { ...OG, bezeichnung: '2. Geschoß' }, DG])).toBe('og');
    expect(wohnungUeberGeschosszaehlung('1. OG', [EG, { ...OG, bezeichnung: '2. Geschoss' }, DG])).toBe('og');
  });

  it('gilt in beide Richtungen und fuer das Erdgeschoss', () => {
    const gezaehlt = [{ id: 'a', bezeichnung: 'EG', etage: null }, { id: 'b', bezeichnung: '1. OG', etage: null }];
    expect(wohnungUeberGeschosszaehlung('2. Geschoss', gezaehlt)).toBe('b');
    expect(wohnungUeberGeschosszaehlung('0. Erdgeschoss', [{ id: 'g1', bezeichnung: '1 Geschoss', etage: null }, DG])).toBe('g1');
    // "1. Geschoss" ist ohne das Erdgeschoss gezaehlt das 1. OG: zwei Antworten, also keine.
    expect(wohnungUeberGeschosszaehlung('1. Geschoss', gezaehlt)).toBeNull();
  });

  it('ist keine, wenn die andere Zaehlung eine andere Wohnung trifft', () => {
    const geschosse = [
      { id: 'g1', bezeichnung: '1 Geschoss', etage: null },
      { id: 'g2', bezeichnung: '2 Geschoss', etage: null },
    ];
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss', geschosse)).toBeNull();
  });

  it('ist keine, wenn mehrere passen oder die Seite widerspricht', () => {
    const zwei = [
      { id: 'l', bezeichnung: '2 Geschoss links', etage: null },
      { id: 'r', bezeichnung: '2 Geschoss rechts', etage: null },
    ];
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss', zwei)).toBeNull();
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss links', zwei)).toBe('l');
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss mitte', zwei)).toBeNull();
  });

  // Durchsicht vom 2026-10-14: der Bestand zeigt, dass das Haus anders zaehlt.
  const w = (id: string, bezeichnung: string) => ({ id, bezeichnung, etage: null });

  it('ist keine, wenn eine Wohnung das Geschoss des Blattes schon so schreibt', () => {
    const bestand = [w('l', '1. OG links'), w('r', '1. OG rechts'), w('g', '2 Geschoss')];
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss', bestand)).toBeNull();
  });

  it('ist keine, wenn der Bestand ein Erdgeschoss und ein "1 Geschoss" hat', () => {
    const bestand = [w('e', 'EG rechts'), w('g1', '1 Geschoss links'), w('g2', '2 Geschoss links')];
    expect(wohnungUeberGeschosszaehlung('EG links', bestand)).toBeNull();
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss links', bestand)).toBeNull();
  });

  it('ist keine bei gemischter Schreibweise im Bestand', () => {
    expect(wohnungUeberGeschosszaehlung('2. Obergeschoss', [w('o', '1. OG'), w('g', '3 Geschoss')])).toBeNull();
  });

  it('trifft im Lauf weiter: "EG", "2 Geschoss", "DG" gegen die drei Blaetter', () => {
    expect(wohnungUeberGeschosszaehlung('1. Obergeschoss', HAUS)).toBe('og');
    expect(findeWohnungDerAbrechnung(HAUS, '0. Erdgeschoss', null).einheit_id).toBe('eg');
    expect(findeWohnungDerAbrechnung(HAUS, '1. Obergeschoss', null).einheit_id).toBe('og');
    expect(findeWohnungDerAbrechnung(HAUS, '0. Dachgeschoss', null).einheit_id).toBe('dg');
  });

  it('greift nicht, wo beide Seiten gleich zaehlen: das sagt schon die eine Regel', () => {
    expect(wohnungUeberGeschosszaehlung('1. OG', [{ id: 'o', bezeichnung: '1. Obergeschoss', etage: null }])).toBeNull();
    expect(wohnungUeberGeschosszaehlung('Dachgeschoss', HAUS)).toBeNull();
    expect(wohnungUeberGeschosszaehlung(null, HAUS)).toBeNull();
  });
});

describe('Die Wohnung einer eigenen Abrechnung (ADR 0356, Punkt 1)', () => {
  const zeichen = (namen: string[]) => ({ namen, mietverhaeltnisse: MIETER, zeitraum: ZEITRAUM });

  it('findet die drei Abrechnungen des Laufs ohne Namen ueber Lage und Zaehlung', () => {
    expect(findeWohnungDerAbrechnung(HAUS, '0. Erdgeschoss', null)).toEqual({ einheit_id: 'eg', grund: 'bezeichnung' });
    expect(findeWohnungDerAbrechnung(HAUS, '1. Obergeschoss', null)).toEqual({ einheit_id: 'og', grund: 'geschosszahl' });
    expect(findeWohnungDerAbrechnung(HAUS, '0. Dachgeschoss', null)).toEqual({ einheit_id: 'dg', grund: 'bezeichnung' });
  });

  it('nimmt den Namen zuerst, auch wenn die Lage nichts sagt', () => {
    expect(findeWohnungDerAbrechnung(HAUS, 'Wohnung links hinten oben', zeichen(['Erika Obermann'])))
      .toEqual({ einheit_id: 'og', grund: 'name' });
    expect(findeWohnungDerAbrechnung(HAUS, '0. Erdgeschoss', zeichen(['Erika Erdmann'])))
      .toEqual({ einheit_id: 'eg', grund: 'name' });
  });

  it('nimmt keine, wenn Name und sichere Lage auf verschiedene Wohnungen zeigen', () => {
    expect(findeWohnungDerAbrechnung(HAUS, '0. Dachgeschoss', zeichen(['Erika Erdmann'])))
      .toEqual({ einheit_id: null, grund: null, widerspruch: { bezeichnung: 'dg', name: 'eg' } });
  });

  it('nimmt keine, wenn die Lage der Wohnung des Namens eindeutig widerspricht, und zaehlt dann nicht', () => {
    expect(findeWohnungDerAbrechnung(HAUS, '1. Obergeschoss', zeichen(['Erika Dachmann'])))
      .toEqual({ einheit_id: null, grund: null, widerspruch: { bezeichnung: null, name: 'dg' } });
  });

  it('nimmt ohne Bezeichnung nie die einzige vermietete Einheit', () => {
    expect(findeWohnungDerAbrechnung([EG], null, null)).toEqual({ einheit_id: null, grund: null, widerspruch: null });
    expect(findeWohnungDerAbrechnung([EG, { ...DG, wird_vermietet: false }], '', null).einheit_id).toBeNull();
  });

  it('nimmt nie eine Garage, und ihr Mietverhaeltnis stoert den Namen nicht', () => {
    const garage = { id: 'ga', bezeichnung: 'Garage EG', wird_vermietet: true, etage: 'EG', nutzungsart: 'garage' };
    expect(findeWohnungDerAbrechnung([garage], 'Garage EG', null).einheit_id).toBeNull();
    const mitGarage = { namen: ['Erika Obermann'], mietverhaeltnisse: [...MIETER, mv('m-ga', 'ga', 'Obermann')], zeitraum: ZEITRAUM };
    expect(findeWohnungDerAbrechnung([...HAUS, garage], null, mitGarage)).toEqual({ einheit_id: 'og', grund: 'name' });
  });
});

// --- Die Flaeche aus der Abrechnung, ADR 0356, Punkt 2 ----------------------

/** Kostenzeilen nach Flaeche, wie sie im Lauf gelesen sind. */
const zeilen = (einheit: string) => [
  { bezugsgroesse_text: '2,58 Pers.', bezugsgroesse_gesamt_text: '5,58 Pers.' },
  { bezugsgroesse_text: `${einheit} m²`, bezugsgroesse_gesamt_text: '361,00 m²' },
  { bezugsgroesse_text: `${einheit} m²`, bezugsgroesse_gesamt_text: '361,00 m²' },
];

describe('Ob die Flaeche einer eigenen Abrechnung klar gelesen ist', () => {
  const grund = { flaeche_hundertstel: 18_100, gesamtflaeche_hundertstel: 36_100, gesamtflaeche_klar: true };

  it('ist klar, wenn die Gesamtflaeche klar ist und die Kostenzeilen dieselbe Flaeche nennen', () => {
    expect(flaecheKlarGelesen({ ...grund, zeilen: zeilen('181,00') })).toBe(true);
  });

  it('ist nicht klar, wenn die Gesamtflaeche nicht klar gelesen ist', () => {
    expect(flaecheKlarGelesen({ ...grund, gesamtflaeche_klar: false, zeilen: zeilen('181,00') })).toBe(false);
  });

  it('ist nicht klar, wenn eine Kostenzeile eine andere Flaeche nennt oder keine eine', () => {
    expect(flaecheKlarGelesen({ ...grund, zeilen: [...zeilen('181,00'), { bezugsgroesse_text: '104,00 m²', bezugsgroesse_gesamt_text: '361,00 m²' }] }))
      .toBe(false);
    expect(flaecheKlarGelesen({ ...grund, zeilen: [{ bezugsgroesse_text: '1,00 Pers.', bezugsgroesse_gesamt_text: '5,58 Pers.' }] })).toBe(false);
    expect(flaecheKlarGelesen({ ...grund, zeilen: [] })).toBe(false);
  });

  it('ist ohne Flaeche oder Gesamtflaeche nie klar', () => {
    expect(flaecheKlarGelesen({ ...grund, flaeche_hundertstel: null, zeilen: zeilen('181,00') })).toBe(false);
    expect(flaecheKlarGelesen({ ...grund, gesamtflaeche_hundertstel: null, zeilen: zeilen('181,00') })).toBe(false);
  });
});

function abrechnung(einheit: string | null, flaeche: number, a: Partial<AbrechnungFuerFlaeche> = {}): AbrechnungFuerFlaeche {
  return {
    beleg_id: `b-${einheit}`, zeitraum_von: ZEITRAUM.von, zeitraum_bis: ZEITRAUM.bis, nutzung_von: null, nutzung_bis: null,
    flaeche_hundertstel: flaeche, einheit_id: einheit, wohnung: einheit === null ? null : 'bezeichnung',
    gesamtflaeche_hundertstel: 36_100, flaeche_klar: true, ...a,
  };
}
const LAUF = [abrechnung('eg', 18_100), abrechnung('og', 10_400, { wohnung: 'geschosszahl' }), abrechnung('dg', 7_600)];
const LEER = [{ id: 'eg', flaeche_hundertstel: null }, { id: 'og', flaeche_hundertstel: null }, { id: 'dg', flaeche_hundertstel: null }];

describe('Was die eigenen Abrechnungen den Wohnungen ohne Flaeche mitbringen', () => {
  it('traegt im Lauf alle drei still ein: 181 + 104 + 76 = 361', () => {
    const v = flaechenvorschlaege(LEER, LAUF);
    expect(v.map((x) => [x.einheit_id, x.hundertstel, x.still])).toEqual([['eg', 18_100, true], ['og', 10_400, true], ['dg', 7_600, true]]);
    expect(v.every((x) => x.summe_hundertstel === 36_100 && x.bedenken.length === 0)).toBe(true);
    expect(v[1]).toMatchObject({ wohnung: 'geschosszahl', beleg_id: 'b-og', zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31' });
  });

  it('zaehlt vorhandene Flaechen in der Summe mit und schlaegt fuer sie nichts vor', () => {
    const v = flaechenvorschlaege([{ id: 'eg', flaeche_hundertstel: 18_100 }, ...LEER.slice(1)], LAUF);
    expect(v.map((x) => x.einheit_id)).toEqual(['og', 'dg']);
    expect(v.every((x) => x.still)).toBe(true);
  });

  it('schlaegt nur vor, wenn die Summe nicht aufgeht', () => {
    const v = flaechenvorschlaege([{ id: 'eg', flaeche_hundertstel: 18_000 }, ...LEER.slice(1)], LAUF);
    expect(v.every((x) => !x.still && x.bedenken.includes('summe_weicht_ab'))).toBe(true);
  });

  it('schlaegt nur vor, wenn eine Wohnung des Hauses gar keine Flaeche hat', () => {
    const v = flaechenvorschlaege([...LEER, { id: 'ug', flaeche_hundertstel: null }], LAUF);
    expect(v.every((x) => !x.still && x.bedenken.includes('summe_offen'))).toBe(true);
  });

  it('schlaegt nur vor, wenn die Flaeche nicht klar gelesen ist', () => {
    const v = flaechenvorschlaege(LEER, [abrechnung('eg', 18_100, { flaeche_klar: false }), ...LAUF.slice(1)]);
    expect(v[0]).toMatchObject({ einheit_id: 'eg', still: false, bedenken: ['nicht_klar'] });
    expect(v.slice(1).every((x) => x.still)).toBe(true);
  });

  it('bringt ohne gefundene Wohnung nichts mit', () => {
    expect(flaechenvorschlaege(LEER, [abrechnung(null, 18_100)])).toEqual([]);
  });

  it('nimmt nie eine Flaeche aus kurzer Nutzung, sondern die naechstaeltere ganzjaehrige', () => {
    // Im Bestand eines anderen Hauses stehen 0,99 und 9,86 m² aus wenigen Tagen Nutzung.
    const kurz = abrechnung('eg', 99, { beleg_id: 'b-kurz', zeitraum_von: '2025-08-01', zeitraum_bis: '2026-07-31', nutzung_von: '2025-11-22', nutzung_bis: '2025-11-30' });
    const auchKurz = abrechnung('eg', 986, { beleg_id: 'b-auch', zeitraum_von: '2025-08-01', zeitraum_bis: '2026-07-31', nutzung_von: '2025-12-01' });
    expect(ganzjaehrig(kurz)).toBe(false);
    expect(flaechenvorschlaege([{ id: 'eg', flaeche_hundertstel: null }], [kurz, auchKurz])).toEqual([]);
    const v = flaechenvorschlaege(LEER, [kurz, auchKurz, ...LAUF]);
    expect(v[0]).toMatchObject({ einheit_id: 'eg', hundertstel: 18_100, beleg_id: 'b-eg' });
  });

  it('nimmt die juengste ganzjaehrige', () => {
    const neuer = abrechnung('dg', 7_650, { beleg_id: 'b-neu', zeitraum_von: '2025-08-01', zeitraum_bis: '2026-07-31' });
    const v = flaechenvorschlaege(LEER, [...LAUF, neuer]);
    expect(v.find((x) => x.einheit_id === 'dg')).toMatchObject({ hundertstel: 7_650, beleg_id: 'b-neu', still: false });
  });

  it('der Abgleich einer vorhandenen Flaeche bleibt, wie er war', () => {
    expect(flaechenabweichung(18_000, [LAUF[0]])).toMatchObject({ abrechnung_hundertstel: 18_100, beleg_id: 'b-eg' });
    expect(flaechenabweichung(18_100, [LAUF[0]])).toBeNull();
  });
});

// --- Der Vergleich der Vorauszahlung, ADR 0356, Punkt 3 ---------------------

describe('Die Vorauszahlung wird auch ohne eingetragene Wohnung verglichen (Ablauf D6)', () => {
  /** Die Abrechnungen des Laufs mit der Wohnung, die Punkt 1 findet. */
  const abrechnungen = [
    { beleg_id: 'b-eg', lage: '0. Erdgeschoss', vorauszahlung_cent: 620_000 },
    { beleg_id: 'b-og', lage: '1. Obergeschoss', vorauszahlung_cent: 357_000 },
    { beleg_id: 'b-dg', lage: '0. Dachgeschoss', vorauszahlung_cent: 276_000 },
  ].map((a) => ({
    beleg_id: a.beleg_id, einheit_id: findeWohnungDerAbrechnung(HAUS, a.lage, null).einheit_id,
    zeitraum_von: ZEITRAUM.von, zeitraum_bis: ZEITRAUM.bis, nutzung_von: null, nutzung_bis: null,
    vorauszahlung_cent: a.vorauszahlung_cent,
  }));
  const stufe = (abTag: string, euro: number) => ({ abTag, betriebskostenCent: euro * 100, heizkostenCent: 0 });

  it('meldet im Erdgeschoss 6.200 € gegen 1.800 € aus dem Vertrag (12 × 150)', () => {
    expect(vorauszahlungsvergleich({ einheit_id: 'eg', beginn: '1998-07-01', ende: null }, [stufe('1998-07-01', 150)], abrechnungen))
      .toEqual({ beleg_id: 'b-eg', von: '2024-08-01', bis: '2025-07-31', abrechnung_cent: 620_000, eingetragen_cent: 180_000 });
  });

  it('meldet im 2. Geschoss 3.570 € gegen 2.120 € und im DG 2.760 € gegen 1.580 €', () => {
    expect(vorauszahlungsvergleich({ einheit_id: 'og', beginn: '2010-06-01', ende: null },
      [stufe('2010-06-01', 160), stufe('2025-07-01', 360)], abrechnungen))
      .toMatchObject({ abrechnung_cent: 357_000, eingetragen_cent: 212_000 });
    expect(vorauszahlungsvergleich({ einheit_id: 'dg', beginn: '2007-05-01', ende: null },
      [stufe('2007-05-01', 120), stufe('2025-07-01', 260)], abrechnungen))
      .toMatchObject({ abrechnung_cent: 276_000, eingetragen_cent: 158_000 });
  });
});

// Seit Migration 0133 faellt auch die gemerkte Antwort „behalten“ weg (ADR 0385).
const VON_HAND = {
  wohnflaeche_herkunft: 'hand', wohnflaeche_aus_beleg_id: null, wohnflaeche_still: null, wohnflaeche_bedenken: null,
  wohnflaeche_behalten_m2: null, wohnflaeche_behalten_abrechnung_m2: null, wohnflaeche_behalten_beleg_id: null,
};

describe('Woher die Flaeche nach dem Objektformular stammt', () => {
  it('bleibt, wenn die Flaeche gleich bleibt, auch eine aus einer Abrechnung', () => {
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: 181 }, { wohnflaeche_m2: 181 })).toEqual({});
  });

  it('wird von Hand, wenn sie sich aendert, und der Verweis faellt weg', () => {
    // Seit Migration 0132 fallen still und Bedenken mit dem Verweis weg (#1150).
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: 180 }, { wohnflaeche_m2: 181 })).toEqual(VON_HAND);
    // Geleert heisst bewusst leer: von Hand, ohne Wert.
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: null }, { wohnflaeche_m2: 181 })).toEqual(VON_HAND);
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: null }, { wohnflaeche_m2: null })).toEqual({});
  });

  it('ist bei einer neuen Einheit von Hand, wenn sie eine Flaeche hat', () => {
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: 52.5 }, undefined)).toEqual(VON_HAND);
    expect(flaechenherkunftBeimAendern({ wohnflaeche_m2: null }, undefined)).toEqual({ ...VON_HAND, wohnflaeche_herkunft: null });
  });
});
