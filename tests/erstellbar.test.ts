// Ob eine Betriebskostenabrechnung erstellt werden kann (ADR 0406, Punkt 2).
import { describe, expect, it } from 'vitest';
import { artenDerLetztenEigenen, vorjahresartenBelegt } from '@/lib/erstellbar';

describe('Jede Kostenart der letzten Abrechnung belegt', () => {
  it('ja, nein, und ohne letzte Abrechnung offen', () => {
    expect(vorjahresartenBelegt(new Set(['grundsteuer', 'wasser']), new Set(['wasser', 'grundsteuer', 'muell']))).toBe(true);
    expect(vorjahresartenBelegt(new Set(['grundsteuer', 'heizung']), new Set(['grundsteuer']))).toBe(false);
    expect(vorjahresartenBelegt(null, new Set(['grundsteuer']))).toBeNull();
    expect(vorjahresartenBelegt(new Set(), new Set())).toBeNull();
  });
});

describe('Die Kostenarten der letzten eigenen Abrechnung', () => {
  const blatt = (zeitraumBis: string, codes: string[]) => ({ zeitraumBis, zeilen: [{ kostenartCodes: codes }] });
  it('die juengste vor dem Zeitraum, ueber alle Blaetter mit diesem Ende', () => {
    const blaetter = [blatt('2023-12-31', ['alt']), blatt('2024-12-31', ['wasser']), blatt('2024-12-31', ['muell']), blatt('2025-12-31', ['neu'])];
    expect(artenDerLetztenEigenen(blaetter, '2025-01-01')).toEqual(new Set(['wasser', 'muell']));
  });
  it('keine davor, oder ohne Zeitraum: null', () => {
    expect(artenDerLetztenEigenen([blatt('2025-12-31', ['neu'])], '2025-01-01')).toBeNull();
    expect(artenDerLetztenEigenen([{ zeilen: [{ kostenartCodes: ['x'] }] }], '2025-01-01')).toBeNull();
  });
});
