// Abgezogen wird die geleistete Vorauszahlung, wenn sie angegeben ist.
// ADR 0303, Issue #719.
//
// Golden Tests nach AGENTS.md Regel 5. Jeder erwartete Wert ist von Hand
// gerechnet und im Kommentar hergeleitet.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
const EINHEITEN: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 700, miteigentumsanteil: 1 },
  { id: 'og', wohnflaecheZehntel: 700, miteigentumsanteil: 1 },
];
// 4.200,00 EUR auf zwei Wohnungen zu gleichen Teilen: je 2.100,00 EUR.
const KOSTEN: Kostenzeile[] = [{ id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 420_000, schluessel: 'einheiten' }];

function mv(id: string, einheitId: string, geleistet?: number): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: id, von: JAHR.von, bis: JAHR.bis,
    belegungen: [{ von: JAHR.von, bis: JAHR.bis, personenHundertstel: 100 }],
    // Vereinbart: 12 x 200,00 EUR = 2.400,00 EUR.
    vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 20_000, heizkostenCent: 0 }],
    ...(geleistet !== undefined ? { vorauszahlungGeleistetCent: geleistet } : {}),
  };
}

describe('Die geleistete Vorauszahlung (ADR 0303)', () => {
  it('ohne Angabe wie bisher: das Beispiel aus ADR 0284 ergibt 300,00 EUR Guthaben', () => {
    // 2.100,00 - 2.400,00 = -300,00 EUR
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg'), mv('b', 'og')], KOSTEN);
    expect(a.jeMietverhaeltnis[0]).toMatchObject({ summeCent: 210_000, vorauszahlungCent: 240_000, ergebnisCent: -30_000 });
    expect(a.jeMietverhaeltnis[0].vorauszahlungGeleistetCent).toBeUndefined();
  });

  it('gezahlt 2.000,00 EUR ergibt 100,00 EUR Nachzahlung', () => {
    // 2.100,00 - 2.000,00 = 100,00 EUR; vereinbart bleibt 2.400,00 EUR stehen.
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', 200_000), mv('b', 'og')], KOSTEN);
    expect(a.jeMietverhaeltnis[0]).toMatchObject({
      vorauszahlungBetriebskostenCent: 240_000, vorauszahlungGeleistetCent: 200_000,
      vorauszahlungCent: 200_000, ergebnisCent: 10_000,
    });
    // Die andere Wohnung bleibt unberuehrt.
    expect(a.jeMietverhaeltnis[1].ergebnisCent).toBe(-30_000);
    // Die Verteilung der Kosten aendert sich nicht.
    expect(a.vermieterCent).toBe(0);
  });

  it('nichts gezahlt ist null und keine fehlende Angabe', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', 0), mv('b', 'og')], KOSTEN);
    expect(a.jeMietverhaeltnis[0]).toMatchObject({ vorauszahlungCent: 0, ergebnisCent: 210_000 });
  });

  it('weist einen Betrag ab, der kein ganzer Cent von null an ist', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', -1), mv('b', 'og')], KOSTEN)).toThrow(/kein Betrag ab 0,00 €/);
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'eg', 1.5), mv('b', 'og')], KOSTEN)).toThrow(/kein Betrag ab 0,00 €/);
  });
});
