// Eine Kostenzeile, die ein Mietverhaeltnis nicht traegt, weil sein Vertrag
// sie nicht vereinbart und der Vermieter „nicht umlegen“ gesagt hat
// (ADR 0433): sein Anteil geht zum Vermieter, die anderen zahlen nicht mehr.
//
// Golden Tests nach AGENTS.md Regel 5. Jeder erwartete Wert ist von Hand
// gerechnet und im Kommentar hergeleitet.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

// 70 m² und 30 m²: 70 % und 30 % nach Wohnflaeche.
const EINHEITEN: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 700, miteigentumsanteil: 1 },
  { id: 'og', wohnflaecheZehntel: 300, miteigentumsanteil: 1 },
];

function mv(id: string, einheitId: string, nichtUmgelegt?: string[]): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: id, von: JAHR.von, bis: JAHR.bis,
    belegungen: [{ von: JAHR.von, bis: JAHR.bis, personenHundertstel: 100 }],
    vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 5_000, heizkostenCent: 0 }],
    ...(nichtUmgelegt ? { nichtUmgelegt } : {}),
  };
}

const ZEILEN: Kostenzeile[] = [
  { id: 'hauswart', bezeichnung: 'Hauswart', betragCent: 100_000, schluessel: 'wohnflaeche' },
  { id: 'muell', bezeichnung: 'Müllabfuhr', betragCent: 50_000, schluessel: 'wohnflaeche' },
];

describe('Nicht umgelegt (ADR 0433)', () => {
  it('ohne Angabe traegt jeder seinen Anteil', () => {
    // Hauswart 1.000,00 €: EG 700,00 €, OG 300,00 €.
    // Muell 500,00 €: EG 350,00 €, OG 150,00 €.
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg'), mv('b', 'og')], ZEILEN);
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([105_000, 45_000]);
    expect(a.vermieterCent).toBe(0);
  });

  it('der Anteil des einen geht zum Vermieter, der andere zahlt nicht mehr', () => {
    // OG traegt den Hauswart nicht: seine 300,00 € traegt der Vermieter.
    // EG bleibt bei 700,00 € + 350,00 € = 1.050,00 €.
    // OG zahlt nur den Muell, 150,00 €.
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg'), mv('b', 'og', ['hauswart'])], ZEILEN);
    const [eg, og] = a.jeMietverhaeltnis;
    expect(eg.summeCent).toBe(105_000);
    expect(og.summeCent).toBe(15_000);
    expect(a.vermieterCent).toBe(30_000);
    // Die Zeile steht beim OG mit 0,00 € und dem, was er getragen haette.
    const zeile = og.zeilen.find((z) => z.kostenzeileId === 'hauswart')!;
    expect(zeile.anteilCent).toBe(0);
    expect(zeile.nichtUmgelegtCent).toBe(30_000);
    expect(eg.zeilen.find((z) => z.kostenzeileId === 'hauswart')!.nichtUmgelegtCent).toBeUndefined();
    // Ergebnis: 150,00 € minus 12 * 50,00 € Vorauszahlung = -450,00 €.
    expect(og.ergebnisCent).toBe(-45_000);
  });

  it('die Summe geht weiter auf: Mieter plus Vermieter ist das Ganze', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', ['muell']), mv('b', 'og', ['hauswart', 'muell'])], ZEILEN);
    const mieter = a.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
    // EG traegt nur den Hauswart 700,00 €, OG nichts; Vermieter
    // 300,00 € + 350,00 € + 150,00 € = 800,00 €. 700 + 800 = 1.500.
    expect(mieter).toBe(70_000);
    expect(a.vermieterCent).toBe(80_000);
    expect(mieter + a.vermieterCent).toBe(a.gesamtCent);
  });

  it('weist eine Kennung ab, die keine Kostenzeile ist', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', ['gibt-es-nicht'])], ZEILEN))
      .toThrow(/nennt die Kostenzeile gibt-es-nicht/);
  });
});
