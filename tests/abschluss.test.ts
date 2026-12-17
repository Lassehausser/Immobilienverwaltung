// Wann eine Abrechnung abgeschlossen ist. ADR 0283, Issue #643.
//
// Die Faelle sind nach dem geordnet, was der Vermieter auf der Startseite
// sieht: eine Abrechnung, die faelschlich offen bleibt, mahnt ihn bis zum
// naechsten Jahr; eine, die faelschlich abgeschlossen ist, verschweigt ihm
// einen Mieter, dessen Abrechnung noch fehlt.

import { describe, expect, it } from 'vitest';
import { abgeschlosseneStaende, istAbgeschlossen, type Fassungsstand } from '@/lib/abschluss';

const f = (mietverhaeltnis_id: string, zustand: Fassungsstand['zustand']): Fassungsstand =>
  ({ mietverhaeltnis_id, zustand });

describe('Abgeschlossen', () => {
  it('wenn jeder Mieter eine freigegebene Fassung hat, auch ohne Versand', () => {
    // Lasse, 2026-10-05: der Versand ist Sache des Vermieters.
    expect(istAbgeschlossen(['a', 'b'], [f('a', 'geprueft'), f('b', 'geprueft')])).toBe(true);
  });

  it('wenn verschickt ist', () => {
    expect(istAbgeschlossen(['a', 'b'], [f('a', 'versendet'), f('b', 'geprueft')])).toBe(true);
  });

  it('nach einer Berichtigung, sobald die neue Fassung freigegeben ist', () => {
    expect(istAbgeschlossen(['a'], [f('a', 'ersetzt'), f('a', 'geprueft')])).toBe(true);
  });
});

describe('Noch offen', () => {
  it('wenn einem Mieter die Fassung fehlt', () => {
    expect(istAbgeschlossen(['a', 'b'], [f('a', 'geprueft')])).toBe(false);
  });

  it('wenn eine Fassung nur erzeugt und nicht freigegeben ist', () => {
    expect(istAbgeschlossen(['a'], [f('a', 'entwurf')])).toBe(false);
  });

  it('waehrend einer Berichtigung: neben der freigegebenen liegt ein Entwurf', () => {
    // ADR 0282: die alte gilt weiter, aber die Abrechnung ist wieder in Arbeit.
    expect(istAbgeschlossen(['a'], [f('a', 'versendet'), f('a', 'entwurf')])).toBe(false);
  });

  it('wenn nur eine abgeloeste Fassung da ist', () => {
    expect(istAbgeschlossen(['a'], [f('a', 'ersetzt')])).toBe(false);
  });

  it('ohne Mietverhaeltnis im Stand', () => {
    // Ein Haus ohne Mieter im Jahr, oder noch kein Rechenstand.
    expect(istAbgeschlossen([], [])).toBe(false);
    expect(istAbgeschlossen([], [f('a', 'geprueft')])).toBe(false);
  });

  it('Fassungen fremder Mietverhaeltnisse zaehlen nicht', () => {
    expect(istAbgeschlossen(['a'], [f('b', 'geprueft')])).toBe(false);
  });
});

/** Die eine Stelle fuer Abrechnungsliste und Startseite (Issue #664). */
describe('abgeschlosseneStaende', () => {
  const positionen = [
    { abrechnung_id: 's-1', mietverhaeltnis_id: 'a' },
    { abrechnung_id: 's-1', mietverhaeltnis_id: 'b' },
    { abrechnung_id: 's-2', mietverhaeltnis_id: 'a' },
  ];

  it('je Stand nur seine Mietverhaeltnisse und seine Fassungen', () => {
    expect(abgeschlosseneStaende(['s-1', 's-2'], positionen, [
      { abrechnung_id: 's-1', mietverhaeltnis_id: 'a', zustand: 'geprueft' },
      { abrechnung_id: 's-1', mietverhaeltnis_id: 'b', zustand: 'versendet' },
      // Eine Fassung von a aus s-1 schliesst s-2 nicht ab.
    ])).toEqual(new Set(['s-1']));
  });

  it('eine Fassung ohne Stand zaehlt fuer keinen', () => {
    expect(abgeschlosseneStaende(['s-2'], positionen, [
      { abrechnung_id: null, mietverhaeltnis_id: 'a', zustand: 'geprueft' },
    ])).toEqual(new Set());
  });

  it('nur die genannten Staende', () => {
    expect(abgeschlosseneStaende([], positionen, [
      { abrechnung_id: 's-2', mietverhaeltnis_id: 'a', zustand: 'geprueft' },
    ])).toEqual(new Set());
  });
});
