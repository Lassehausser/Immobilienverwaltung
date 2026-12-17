// Die Zeitraeume je Mieter im Leistungszeitraum einer Rechnung (#1178,
// Punkt 5; ADR 0291). Bis zum 2026-10-16 schnitt die Rechnungsmaske sie selbst
// zu; jetzt rechnet lib/mieterzeitraeume.ts mit der Abgrenzung aus
// lib/abrechnung/zeit.ts, und der Server liefert sie (tests/belegentwurf.test.ts).

import { describe, expect, it } from 'vitest';
import { zeitraumImRahmen } from '../lib/abrechnung/zeit.ts';
import { zeitraeumeJeMieter, zeitraeumeJeMieterImObjekt } from '../lib/mieterzeitraeume.ts';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

describe('zeitraumImRahmen', () => {
  it('beschneidet auf den Rahmen und laesst, was darin liegt', () => {
    expect(zeitraumImRahmen({ von: '2019-04-01', bis: '2025-06-30' }, JAHR)).toEqual({ von: '2025-01-01', bis: '2025-06-30' });
    expect(zeitraumImRahmen({ von: '2025-03-01', bis: '2025-03-31' }, JAHR)).toEqual({ von: '2025-03-01', bis: '2025-03-31' });
    expect(zeitraumImRahmen({ von: '2025-07-01', bis: '9999-12-31' }, JAHR)).toEqual({ von: '2025-07-01', bis: '2025-12-31' });
  });

  it('beruehrt sich an einem gemeinsamen Tag und sonst nicht', () => {
    expect(zeitraumImRahmen({ von: '2024-01-01', bis: '2025-01-01' }, JAHR)).toEqual({ von: '2025-01-01', bis: '2025-01-01' });
    expect(zeitraumImRahmen({ von: '2024-01-01', bis: '2024-12-31' }, JAHR)).toBeNull();
  });

  it('wirft bei einem Tag, den es nicht gibt, und bei einem verkehrten Zeitraum', () => {
    expect(() => zeitraumImRahmen({ von: '2025-02-30', bis: '2025-03-01' }, JAHR)).toThrow();
    expect(() => zeitraumImRahmen({ von: '2025-03-01', bis: '2025-02-01' }, JAHR)).toThrow(/endet vor seinem Beginn/);
  });
});

describe('zeitraeumeJeMieter', () => {
  const mvs = [
    { id: 'neu', beginn: '2025-07-01', ende: null },
    { id: 'alt', beginn: '2019-04-01', ende: '2025-06-30' },
    { id: 'vorher', beginn: '2010-01-01', ende: '2019-03-31' },
  ];

  it('nimmt die Mietverhaeltnisse im Zeitraum, beschnitten und nach Beginn', () => {
    expect(zeitraeumeJeMieter(mvs, JAHR)).toEqual([
      { mietverhaeltnis_id: 'alt', von: '2025-01-01', bis: '2025-06-30' },
      { mietverhaeltnis_id: 'neu', von: '2025-07-01', bis: '2025-12-31' },
    ]);
  });

  it('nimmt ohne Ende den Beginn als Stichtag, wie bisher die Maske', () => {
    expect(zeitraeumeJeMieter(mvs, { von: '2025-07-01', bis: null })).toEqual([
      { mietverhaeltnis_id: 'neu', von: '2025-07-01', bis: '2025-07-01' },
    ]);
  });

  it('ist leer ohne Beginn, mit einem halb getippten Tag oder einem verkehrten Zeitraum', () => {
    expect(zeitraeumeJeMieter(mvs, { von: null, bis: '2025-12-31' })).toEqual([]);
    expect(zeitraeumeJeMieter(mvs, { von: '2025-0', bis: '2025-12-31' })).toEqual([]);
    expect(zeitraeumeJeMieter(mvs, { von: '2025-12-31', bis: '2025-01-01' })).toEqual([]);
    expect(zeitraeumeJeMieter(mvs, { von: '2025-02-30', bis: '2025-12-31' })).toEqual([]);
  });

  it('laesst ein Mietverhaeltnis mit unmoeglichem Tag aus, statt abzubrechen', () => {
    expect(zeitraeumeJeMieter([...mvs, { id: 'kaputt', beginn: '2025-02-30', ende: null }], JAHR).map((z) => z.mietverhaeltnis_id))
      .toEqual(['alt', 'neu']);
  });
});

describe('zeitraeumeJeMieterImObjekt', () => {
  it('nennt jede Einheit mit Mietverhaeltnis im Zeitraum, nach Kennung', () => {
    expect(zeitraeumeJeMieterImObjekt([
      { id: 'eg', mietverhaeltnisse: [{ id: 'a', beginn: '2020-01-01', ende: null }] },
      { id: 'og', mietverhaeltnisse: [{ id: 'b', beginn: '2010-01-01', ende: '2020-12-31' }] },
      { id: 'dg', mietverhaeltnisse: [] },
    ], JAHR)).toEqual({ eg: [{ mietverhaeltnis_id: 'a', von: '2025-01-01', bis: '2025-12-31' }] });
  });
});
