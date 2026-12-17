// Das Abrechnungsjahr aus den eigenen Abrechnungen (ADR 0335, Issue #919).
//
// Die Faelle aus dem Lauf vom 2026-10-08 (Testfall Ablauf 21): Haus A rechnet
// vom 01.03. bis 28.02. ab, Haus D vom 01.08. bis 31.07., Haus B und Haus C
// nach Kalenderjahr. Am Abschluss stand bei allen vier „Kalenderjahr“.

import { describe, expect, it } from 'vitest';
import { abrechnungsjahrAus, vollesJahr } from '@/lib/abrechnungsjahr';

describe('vollesJahr', () => {
  it('erkennt zwoelf Monate, auch ueber einen Schalttag', () => {
    expect(vollesJahr({ von: '2025-01-01', bis: '2025-12-31' })).toBe(true);
    expect(vollesJahr({ von: '2024-03-01', bis: '2025-02-28' })).toBe(true);
    expect(vollesJahr({ von: '2023-03-01', bis: '2024-02-29' })).toBe(true);
    expect(vollesJahr({ von: '2024-08-01', bis: '2025-07-31' })).toBe(true);
  });

  it('ein Tag zu viel oder zu wenig ist kein volles Jahr', () => {
    expect(vollesJahr({ von: '2023-03-01', bis: '2024-02-28' })).toBe(false);
    expect(vollesJahr({ von: '2025-01-01', bis: '2026-01-01' })).toBe(false);
    expect(vollesJahr({ von: '2025-06-15', bis: '2025-12-31' })).toBe(false);
  });

  it('ein unbrauchbares Datum ist kein volles Jahr', () => {
    expect(vollesJahr({ von: '2025-02-30', bis: '2026-03-01' })).toBe(false);
    expect(vollesJahr({ von: '', bis: '2025-12-31' })).toBe(false);
  });
});

describe('abrechnungsjahrAus', () => {
  it('Haus A: 14 Abrechnungen vom 01.03. bis 28.02. ergeben den 01.03.', () => {
    const zeitraeume = [
      ...Array.from({ length: 5 }, () => ({ von: '2024-03-01', bis: '2025-02-28' })),
      ...Array.from({ length: 9 }, () => ({ von: '2025-03-01', bis: '2026-02-28' })),
    ];
    expect(abrechnungsjahrAus(zeitraeume)).toEqual({
      art: 'beginn', monat: 3, tag: 1, aus: { von: '2025-03-01', bis: '2026-02-28' },
    });
  });

  it('Haus D: 01.08. bis 31.07. ergibt den 01.08.', () => {
    const befund = abrechnungsjahrAus([{ von: '2024-08-01', bis: '2025-07-31' }]);
    expect(befund).toMatchObject({ art: 'beginn', monat: 8, tag: 1 });
  });

  it('Haus B und Haus C: das Kalenderjahr bleibt der 01.01.', () => {
    const befund = abrechnungsjahrAus([
      { von: '2024-01-01', bis: '2024-12-31' },
      { von: '2025-01-01', bis: '2025-12-31' },
    ]);
    expect(befund).toMatchObject({ art: 'beginn', monat: 1, tag: 1 });
  });

  it('der Nutzungszeitraum eines Mieters spielt keine Rolle, nur der Abrechnungszeitraum', () => {
    // Zwei Abrechnungen desselben Jahres bei einem Mieterwechsel tragen beide
    // den ganzen Abrechnungszeitraum.
    const befund = abrechnungsjahrAus([
      { von: '2025-03-01', bis: '2026-02-28' },
      { von: '2025-03-01', bis: '2026-02-28' },
    ]);
    expect(befund).toMatchObject({ art: 'beginn', monat: 3, tag: 1 });
  });

  it('ein Wechsel ohne Ueberschneidung: die juengste gilt', () => {
    const befund = abrechnungsjahrAus([
      { von: '2022-01-01', bis: '2022-12-31' },
      { von: '2023-07-01', bis: '2024-06-30' },
    ]);
    expect(befund).toEqual({
      art: 'beginn', monat: 7, tag: 1, aus: { von: '2023-07-01', bis: '2024-06-30' },
    });
  });

  it('zwei volle, die sich mit verschiedenem Beginn ueberschneiden, sind ein Widerspruch', () => {
    const befund = abrechnungsjahrAus([
      { von: '2025-01-01', bis: '2025-12-31' },
      { von: '2025-03-01', bis: '2026-02-28' },
    ]);
    expect(befund).toEqual({
      art: 'widerspruch',
      zeitraeume: [{ von: '2025-03-01', bis: '2026-02-28' }, { von: '2025-01-01', bis: '2025-12-31' }],
    });
  });

  it('ein Rumpfjahr zaehlt nicht, wenn es eine volle gibt', () => {
    const befund = abrechnungsjahrAus([
      { von: '2024-06-15', bis: '2025-02-28' },
      { von: '2025-03-01', bis: '2026-02-28' },
    ]);
    expect(befund).toMatchObject({ art: 'beginn', monat: 3, tag: 1 });
  });

  it('nur ein Rumpfjahr: der Tag nach seinem Ende ist der Beginn', () => {
    const befund = abrechnungsjahrAus([{ von: '2025-06-15', bis: '2026-02-28' }]);
    expect(befund).toEqual({
      art: 'beginn', monat: 3, tag: 1, aus: { von: '2025-06-15', bis: '2026-02-28' },
    });
  });

  it('ein Rumpfjahr bis zum 28.02. eines Schaltjahres ergibt den 01.03., nie den 29.02.', () => {
    const befund = abrechnungsjahrAus([{ von: '2023-10-01', bis: '2024-02-28' }]);
    expect(befund).toMatchObject({ art: 'beginn', monat: 3, tag: 1 });
  });

  it('ohne brauchbaren Zeitraum: keiner', () => {
    expect(abrechnungsjahrAus([])).toEqual({ art: 'keiner' });
    expect(abrechnungsjahrAus([{ von: '2025-12-31', bis: '2025-01-01' }])).toEqual({ art: 'keiner' });
    expect(abrechnungsjahrAus([{ von: 'gestern', bis: '2025-01-01' }])).toEqual({ art: 'keiner' });
  });
});
