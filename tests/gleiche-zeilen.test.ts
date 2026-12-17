// Gleiche Zeilen nach der Wahl einer Kostenart, Issue #1192.
//
// Der Fall aus dem Testlauf vom 2026-10-15: neun Einsaetze des
// Hausmeisterdienstes zu je 95,20 €. Sollwerte 1, 2 und 6 aus dem Issue.

import { describe, expect, it } from 'vitest';
import { gleicheZeilen } from '@/lib/rechnen';
import type { PositionEntwurf } from '@/lib/vertrag';

function zeile(aenderung: Partial<PositionEntwurf> = {}): PositionEntwurf {
  return {
    kostenart_code: null,
    betrag_cent: 9_520,
    leistungszeitraum_von: '2025-09-01',
    leistungszeitraum_bis: null,
    umlageschluessel: null,
    einheit_id: null,
    betraege_je_einheit: [],
    klaerung_antwort: null,
    ...aenderung,
  };
}

describe('Gleiche Zeilen (#1192)', () => {
  it('nennt nach der Wahl an einer Zeile die acht anderen ueber 95,20 €', () => {
    const zeilen = Array.from({ length: 9 }, () => zeile());
    zeilen[0] = zeile({ kostenart_code: 'hauswart' });
    expect(gleicheZeilen(zeilen, 0)).toEqual({ aus: [1, 2, 3, 4, 5, 6, 7, 8], betrag_cent: 9_520 });
  });

  it('nimmt nur Zeilen mit demselben Betrag', () => {
    const zeilen = Array.from({ length: 9 }, () => zeile());
    zeilen[3] = zeile({ betrag_cent: 7_140 });
    zeilen[5] = zeile({ betrag_cent: 7_140 });
    zeilen[4] = zeile({ kostenart_code: 'hauswart' });
    expect(gleicheZeilen(zeilen, 4)?.aus).toEqual([0, 1, 2, 6, 7, 8]);
    zeilen[3] = zeile({ betrag_cent: 7_140, kostenart_code: 'hauswart' });
    expect(gleicheZeilen(zeilen, 3)).toEqual({ aus: [5], betrag_cent: 7_140 });
  });

  it('ueberschreibt keine Zeile, die schon eine Kostenart traegt', () => {
    const zeilen = [zeile({ kostenart_code: 'hauswart' }), zeile({ kostenart_code: 'gartenpflege' }), zeile({ kostenart_code: ' ' })];
    expect(gleicheZeilen(zeilen, 0)).toEqual({ aus: [2], betrag_cent: 9_520 });
  });

  it('schlaegt nichts vor ohne Kostenart, ohne Betrag, ohne andere Zeile oder an einer fremden Stelle', () => {
    expect(gleicheZeilen([zeile(), zeile()], 0)).toBeNull();
    expect(gleicheZeilen([zeile({ kostenart_code: 'hauswart', betrag_cent: null }), zeile({ betrag_cent: null })], 0)).toBeNull();
    expect(gleicheZeilen([zeile({ kostenart_code: 'hauswart' }), zeile({ betrag_cent: 100 })], 0)).toBeNull();
    expect(gleicheZeilen([zeile({ kostenart_code: 'hauswart' })], 3)).toBeNull();
  });
});
