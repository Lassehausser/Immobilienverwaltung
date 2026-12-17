// Referenzfall 1: drei Wohnungen, Wirtschaftsjahr ab 1. August.
//
// Golden Test nach AGENTS.md Regel 5. Die Eingaben stammen aus den Rechnungen
// eines real verwalteten Objekts, die Erwartungswerte sind von Hand aus den
// Regeln hergeleitet und gegen eine unabhaengig erstellte Abrechnung desselben
// Zeitraums gehalten. Weicht ein Wert ab, ist das ein Fachlogikfehler oder eine
// neue Entscheidung, nie eine Testanpassung.
//
// Herleitung, Herkunft und die drei bekannten Abweichungen gegenueber der
// Gegenprobe stehen in docs/fachwissen/referenzfaelle.md. Kein Personenbezug
// nach ADR 0018: die Einheiten sind durchnummeriert.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const ZEITRAUM = { von: '2024-08-01', bis: '2025-07-31' };

/** 76,00 / 104,00 / 181,00 m², zusammen 361,00 m². Kein WEG, also kein MEA. */
const EINHEITEN: EinheitFuerUmlage[] = [
  { id: 'e1', wohnflaecheZehntel: 760, miteigentumsanteil: 0 },
  { id: 'e2', wohnflaecheZehntel: 1040, miteigentumsanteil: 0 },
  { id: 'e3', wohnflaecheZehntel: 1810, miteigentumsanteil: 0 },
];

// Alle drei durchgehend vermietet, kein Leerstand, kein Wechsel. Einheit 3
// wechselt die Personenzahl: 3 Personen an 212 Tagen (01.08.2024 bis
// 28.02.2025), danach 2 an 153 Tagen. Zeitgewichtet 2,5808 Personen; die
// Gegenprobe weist 2,58 aus.
const MIETVERHAELTNISSE: Mietverhaeltnis[] = [
  {
    id: 'mv1', einheitId: 'e1', bezeichnung: 'Einheit 1',
    von: ZEITRAUM.von, bis: ZEITRAUM.bis,
    belegungen: [{ von: ZEITRAUM.von, bis: ZEITRAUM.bis, personenHundertstel: 100 }],
    vorauszahlungen: [{ abTag: ZEITRAUM.von, betriebskostenCent: 23_000, heizkostenCent: 0 }],
  },
  {
    id: 'mv2', einheitId: 'e2', bezeichnung: 'Einheit 2',
    von: ZEITRAUM.von, bis: ZEITRAUM.bis,
    belegungen: [{ von: ZEITRAUM.von, bis: ZEITRAUM.bis, personenHundertstel: 200 }],
    vorauszahlungen: [{ abTag: ZEITRAUM.von, betriebskostenCent: 29_750, heizkostenCent: 0 }],
  },
  {
    id: 'mv3', einheitId: 'e3', bezeichnung: 'Einheit 3',
    von: ZEITRAUM.von, bis: ZEITRAUM.bis,
    belegungen: [
      { von: '2024-08-01', bis: '2025-02-28', personenHundertstel: 300 },
      { von: '2025-03-01', bis: '2025-07-31', personenHundertstel: 200 },
    ],
    // Die echte Jahressumme lautet 620.000 Cent, die monatliche Staffel ist
    // unbekannt. 51.667 mal zwoelf sind vier Cent mehr. Das Ergebnis dieser
    // Einheit wird deshalb unten bewusst nicht geprueft.
    vorauszahlungen: [{ abTag: ZEITRAUM.von, betriebskostenCent: 51_667, heizkostenCent: 0 }],
  },
];

const KOSTENZEILEN: Kostenzeile[] = [
  {
    id: 'z1', bezeichnung: 'Heizung, Warm- und Kaltwasser', betragCent: 726_435,
    schluessel: 'externe_abrechnung',
    vorgabe: { betraegeJeEinheit: { e1: 182_711, e2: 221_754, e3: 321_970 } },
  },
  { id: 'z2', bezeichnung: 'Allgemeinstrom', betragCent: 73_859, schluessel: 'personen' },
  { id: 'z3', bezeichnung: 'Feuerversicherung', betragCent: 125_207, schluessel: 'wohnflaeche' },
  { id: 'z4', bezeichnung: 'Schornsteinfeger, Gebäudeanteil', betragCent: 27_088, schluessel: 'wohnflaeche' },
  {
    id: 'z5', bezeichnung: 'Schornsteinfeger, Kamin der Einheit 3', betragCent: 1_680,
    schluessel: 'direktzuordnung', vorgabe: { einheitId: 'e3' },
  },
  { id: 'z6', bezeichnung: 'Gebäudeversicherung', betragCent: 38_203, schluessel: 'wohnflaeche' },
  { id: 'z7', bezeichnung: 'Wartung der Heizungsanlage', betragCent: 34_520, schluessel: 'wohnflaeche' },
  { id: 'z8', bezeichnung: 'Grundsteuer', betragCent: 146_188, schluessel: 'wohnflaeche' },
  { id: 'z9', bezeichnung: 'Niederschlagswasser', betragCent: 15_762, schluessel: 'wohnflaeche' },
  { id: 'z10', bezeichnung: 'Müllbeseitigung', betragCent: 67_140, schluessel: 'personen' },
  { id: 'z11', bezeichnung: 'Gebäudereinigung', betragCent: 110_240, schluessel: 'einheiten' },
];

// Jeder Anteil ist abgeschnitten auf ganze Cent, der Rest bleibt beim
// Vermieter (ADR 0025). Nenner der drei Schluessel:
//
//   Wohnflaeche  760 + 1.040 + 1.810                     =   3.610 Zehntel m²
//   Nutzeinheit  1 + 1 + 1                               =       3
//   Personen     100*365 + 200*365 + (300*212 + 200*153) = 203.700 Hundertstel-Personentage
//
// Je Zeile einmal vorgerechnet, die uebrigen beiden Einheiten gehen genauso:
//
//   z2  Allgemeinstrom Einheit 3   73.859 * 94.200 / 203.700 = 34.155,70 -> 34.155
//   z3  Feuerversicherung E1      125.207 *    760 /   3.610 = 26.359,33 -> 26.359
//   z4  Schornsteinfeger E2        27.088 *  1.040 /   3.610 =  7.803,17 ->  7.803
//   z6  Gebaeudeversicherung E3    38.203 *  1.810 /   3.610 = 19.154,10 -> 19.154
//   z7  Wartung Heizung E1         34.520 *    760 /   3.610 =  7.267,04 ->  7.267
//   z8  Grundsteuer E2            146.188 *  1.040 /   3.610 = 42.115,03 -> 42.115
//   z9  Niederschlagswasser E3     15.762 *  1.810 /   3.610 =  7.902,49 ->  7.902
//   z10 Muellbeseitigung E1        67.140 * 36.500 / 203.700 = 12.030,49 -> 12.030
//   z11 Gebaeudereinigung je       110.240 *     1 /       3 = 36.746,67 -> 36.746
//
// z1 ist vom Messdienst bereits verteilt und wird uebernommen, z5 geht
// vollstaendig an die Einheit mit dem Kamin.
const ERWARTET: Record<string, [number, number, number]> = {
  z1: [182_711, 221_754, 321_970],
  z2: [13_234, 26_468, 34_155],
  z3: [26_359, 36_070, 62_776],
  z4: [5_702, 7_803, 13_581],
  z5: [0, 0, 1_680],
  z6: [8_042, 11_005, 19_154],
  z7: [7_267, 9_944, 17_307],
  z8: [30_776, 42_115, 73_296],
  z9: [3_318, 4_540, 7_902],
  z10: [12_030, 24_060, 31_048],
  z11: [36_746, 36_746, 36_746],
};

/** Summe der Spalten aus ERWARTET. */
const SUMME: [number, number, number] = [326_185, 420_505, 619_615];

function rechne() {
  return rechneAbrechnung(ZEITRAUM, EINHEITEN, MIETVERHAELTNISSE, KOSTENZEILEN);
}

describe('Referenzfall 1: drei Wohnungen, Wirtschaftsjahr ab 1. August', () => {
  it('verteilt jede der elf Kostenzeilen wie von Hand gerechnet', () => {
    const a = rechne();
    ['mv1', 'mv2', 'mv3'].forEach((mvId, spalte) => {
      const m = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === mvId);
      expect(m, `Mietverhaeltnis ${mvId} fehlt im Ergebnis`).toBeDefined();
      for (const zeile of m!.zeilen) {
        const erwartet = ERWARTET[zeile.kostenzeileId];
        expect(erwartet, `unerwartete Kostenzeile ${zeile.kostenzeileId}`).toBeDefined();
        expect(
          zeile.anteilCent,
          `${zeile.kostenzeileId} auf ${mvId}`,
        ).toBe(erwartet[spalte]);
      }
      expect(m!.zeilen).toHaveLength(KOSTENZEILEN.length);
    });
  });

  it('traegt bei durchgehender Mietzeit den vollen Wohnungsanteil', () => {
    // Kein Wechsel und kein Leerstand: was auf die Wohnung faellt, faellt
    // vollstaendig auf dieses eine Mietverhaeltnis.
    const a = rechne();
    for (const m of a.jeMietverhaeltnis) {
      expect(m.tage).toBe(365);
      for (const zeile of m.zeilen) {
        expect(zeile.anteilCent, `${zeile.kostenzeileId} auf ${m.mietverhaeltnisId}`)
          .toBe(zeile.anteilWohnungCent);
      }
    }
  });

  it('summiert je Mietverhaeltnis auf die nachgerechneten Betraege', () => {
    const a = rechne();
    ['mv1', 'mv2', 'mv3'].forEach((mvId, spalte) => {
      const m = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === mvId)!;
      expect(m.summeCent, mvId).toBe(SUMME[spalte]);
    });
  });

  it('laesst nur die Rundungsdifferenz beim Vermieter', () => {
    // 13.663,22 minus 3.261,85 minus 4.205,05 minus 6.196,15 = 0,17.
    // Keine Zeile ist nicht umlagefaehig, es gibt keinen Leerstand: die 17
    // Cent sind ausschliesslich Rundung nach ADR 0025.
    const a = rechne();
    expect(a.gesamtCent).toBe(1_366_322);
    expect(a.vermieterCent).toBe(17);
    expect(a.nichtUmlagefaehigCent).toBe(0);
  });

  it('geht auf: Summe der Mieteranteile plus Vermieteranteil ist der Gesamtbetrag', () => {
    const a = rechne();
    const beiDenMietern = a.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
    expect(beiDenMietern + a.vermieterCent).toBe(a.gesamtCent);
  });

  it('zieht die Vorauszahlung ab, wo die monatliche Staffel bekannt ist', () => {
    // Einheit 1: 230,00 mal zwoelf = 2.760,00, deckungsgleich mit der
    //   Gegenprobe. 3.261,85 minus 2.760,00 = 501,85 Nachzahlung.
    // Einheit 2: 297,50 mal zwoelf = 3.570,00, ebenfalls deckungsgleich.
    //   4.205,05 minus 3.570,00 = 635,05 Nachzahlung.
    // Einheit 3 fehlt hier: die Jahressumme ist bekannt (6.200,00), die
    //   monatliche Staffel nicht. Siehe docs/fachwissen/referenzfaelle.md.
    const a = rechne();
    const mv1 = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'mv1')!;
    const mv2 = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'mv2')!;

    expect(mv1.vorauszahlungCent).toBe(276_000);
    expect(mv1.ergebnisCent).toBe(50_185);

    expect(mv2.vorauszahlungCent).toBe(357_000);
    expect(mv2.ergebnisCent).toBe(63_505);
  });
});
