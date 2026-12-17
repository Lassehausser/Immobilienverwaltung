// Heizkosten zaehlen einmal. ADR 0259, Issue #587.
//
// Die Regel ist rein und steht in lib/heizkostenvorrang.ts; hier wird sie
// ohne Datenbank durchgespielt. Ob der Server die genannten Zeilen wirklich
// auslaesst, pruefen die Faelle in tests/abrechnung-server.test.ts gegen eine
// Datenbank.
//
// Die Zahlen sind die des Laufs vom 2026-10-02, ohne Namen: das Sammelkonto
// Heizkosten der Hausgeldabrechnung mit 753,50 Euro, der Messdienst mit
// 403,68 Euro Heizung und 349,82 Euro Warmwasser.

import { describe, expect, it } from 'vitest';
import { HEIZKOSTENARTEN, teilweiseGedeckt, vomMessdienstGedeckt, type Vorrangzeile } from '@/lib/heizkostenvorrang';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

function zeile(teile: Partial<Vorrangzeile> & Pick<Vorrangzeile, 'id' | 'belegId'>): Vorrangzeile {
  return { belegart: 'hausgeldabrechnung', kostenartCode: 'heizung', ...JAHR, ...teile };
}

const hausgeld: Vorrangzeile[] = [
  zeile({ id: 'hg-heiz', belegId: 'hausgeld' }),
  zeile({ id: 'hg-muell', belegId: 'hausgeld', kostenartCode: 'muellbeseitigung' }),
  zeile({ id: 'hg-ruecklage', belegId: 'hausgeld', kostenartCode: 'instandhaltungsruecklage' }),
];
const messdienst: Vorrangzeile[] = [
  zeile({ id: 'md-heiz', belegId: 'messdienst', belegart: 'messdienstabrechnung' }),
  zeile({ id: 'md-ww', belegId: 'messdienst', belegart: 'messdienstabrechnung', kostenartCode: 'warmwasser' }),
];

describe('Liegt eine Messdienstabrechnung vor', () => {
  it('faellt die Heizzeile der Hausgeldabrechnung heraus, und nur sie', () => {
    expect(vomMessdienstGedeckt([...hausgeld, ...messdienst])).toEqual([
      { positionId: 'hg-heiz', belegId: 'hausgeld', messdienstBelege: ['messdienst'] },
    ]);
  });

  it('gilt unabhaengig davon, was zuerst hochgeladen wurde', () => {
    expect(vomMessdienstGedeckt([...messdienst, ...hausgeld]))
      .toEqual(vomMessdienstGedeckt([...hausgeld, ...messdienst]));
  });

  it('deckt eine verbundene Heizzeile nur mit Heizung und Warmwasser zusammen', () => {
    const verbunden = zeile({ id: 'hg-verbunden', belegId: 'hausgeld', kostenartCode: 'heizung_warmwasser_verbunden' });
    expect(vomMessdienstGedeckt([verbunden, ...messdienst]).map((g) => g.positionId)).toEqual(['hg-verbunden']);
    expect(vomMessdienstGedeckt([verbunden, messdienst[1]])).toEqual([]);
  });

  it('deckt mit einer verbundenen Anlage im Messdienst Heizung und Warmwasser', () => {
    const verbunden = zeile({ id: 'md-vb', belegId: 'messdienst', belegart: 'messdienstabrechnung', kostenartCode: 'heizung_warmwasser_verbunden' });
    const hgWarm = zeile({ id: 'hg-ww', belegId: 'hausgeld', kostenartCode: 'warmwasser' });
    expect(vomMessdienstGedeckt([hausgeld[0], hgWarm, verbunden]).map((g) => g.positionId)).toEqual(['hg-heiz', 'hg-ww']);
  });

  it('deckt mit zwei aneinander anschliessenden Zeitraeumen', () => {
    const erste = zeile({ id: 'md-1', belegId: 'md-a', belegart: 'messdienstabrechnung', von: '2025-01-01', bis: '2025-06-30' });
    const zweite = zeile({ id: 'md-2', belegId: 'md-b', belegart: 'messdienstabrechnung', von: '2025-07-01', bis: '2025-12-31' });
    expect(vomMessdienstGedeckt([hausgeld[0], zweite, erste])).toEqual([
      { positionId: 'hg-heiz', belegId: 'hausgeld', messdienstBelege: ['md-a', 'md-b'] },
    ]);
  });

  it('nennt jede Messdienstabrechnung einmal, sortiert', () => {
    const zweiter = zeile({ id: 'md2', belegId: 'a-messdienst', belegart: 'messdienstabrechnung' });
    expect(vomMessdienstGedeckt([hausgeld[0], ...messdienst, zweiter])[0].messdienstBelege)
      .toEqual(['a-messdienst', 'messdienst']);
  });
});

describe('Liegt keine vor', () => {
  it('bleibt jede Zeile', () => {
    expect(vomMessdienstGedeckt(hausgeld)).toEqual([]);
  });

  it('auch nicht eine aus einem anderen Zeitraum', () => {
    const vorjahr = messdienst.map((m) => ({ ...m, von: '2024-01-01', bis: '2024-12-31' }));
    expect(vomMessdienstGedeckt([...hausgeld, ...vorjahr])).toEqual([]);
  });

  it('auch nicht eine Messdienstabrechnung, die nur Kaltwasser traegt', () => {
    const kalt = zeile({ id: 'md-kalt', belegId: 'messdienst', belegart: 'messdienstabrechnung', kostenartCode: 'wasserversorgung' });
    expect(vomMessdienstGedeckt([...hausgeld, kalt])).toEqual([]);
  });

  it('auch nicht eine Heizrechnung, die keine Messdienstabrechnung ist', () => {
    const rechnung = zeile({ id: 're-heiz', belegId: 'gas', belegart: 'rechnung' });
    expect(vomMessdienstGedeckt([...hausgeld, rechnung])).toEqual([]);
  });

  it('auch nicht eine, die den Zeitraum nur beruehrt (Durchsicht M1)', () => {
    const einTag = messdienst.map((m) => ({ ...m, von: '2024-01-02', bis: '2025-01-01' }));
    expect(vomMessdienstGedeckt([...hausgeld, ...einTag])).toEqual([]);
    const heizperiode = messdienst.map((m) => ({ ...m, von: '2025-05-01', bis: '2026-04-30' }));
    expect(vomMessdienstGedeckt([...hausgeld, ...heizperiode])).toEqual([]);
  });

  it('auch nicht eine mit Luecke zwischen zwei Zeitraeumen', () => {
    const erste = zeile({ id: 'md-1', belegId: 'md-a', belegart: 'messdienstabrechnung', von: '2025-01-01', bis: '2025-06-29' });
    const zweite = zeile({ id: 'md-2', belegId: 'md-b', belegart: 'messdienstabrechnung', von: '2025-07-01', bis: '2025-12-31' });
    expect(vomMessdienstGedeckt([hausgeld[0], erste, zweite])).toEqual([]);
  });

  it('Warmwasser deckt keine Heizung (Durchsicht M1)', () => {
    expect(vomMessdienstGedeckt([hausgeld[0], messdienst[1]])).toEqual([]);
  });
});

describe('Was nicht ausgelassen wird', () => {
  it('die Heizzeilen des Messdienstes selbst', () => {
    const ids = vomMessdienstGedeckt([...hausgeld, ...messdienst]).map((g) => g.positionId);
    expect(ids).not.toContain('md-heiz');
    expect(ids).not.toContain('md-ww');
  });

  it('eine Heizrechnung, die keine Hausgeldabrechnung ist, neben dem Messdienst', () => {
    const rechnung = zeile({ id: 're-heiz', belegId: 'gas', belegart: 'rechnung' });
    expect(vomMessdienstGedeckt([rechnung, ...messdienst])).toEqual([]);
  });

  it('die Messgeraetemiete im Hausgeld: nur drei Kostenarten gelten als Heizkosten', () => {
    expect([...HEIZKOSTENARTEN].sort()).toEqual(['heizung', 'heizung_warmwasser_verbunden', 'warmwasser']);
    const miete = zeile({ id: 'hg-miete', belegId: 'hausgeld', kostenartCode: 'messgeraetemiete_heizung' });
    expect(vomMessdienstGedeckt([miete, ...messdienst])).toEqual([]);
  });
});

describe('Der Testfall der Abrechnung 2025', () => {
  /* Die umlagefaehigen Zeilen beider Hausgeldabrechnungen, der Messdienst,
     die Grundsteuer und das Wasser, in Cent. Mit dem Sammelkonto waeren es
     2.336,31 Euro, ohne es 1.582,81 Euro. Die Summe bildet hier der Test, nicht
     die Regel: sie nennt nur, was herausfaellt. */
  const betrag: Record<string, number> = {
    'hg-heiz': 75_350, 'hg-1': 4_626, 'hg-2': 34_038, 'hg-3': 12_742, 'hg-4': 7_468, 'hg-5': 1_493, 'hg-6': 966,
    'ga-1': 2_328, 'ga-2': 280, 'ga-3': 833,
    'md-heiz': 40_368, 'md-ww': 34_982, 'gst': 11_851, 'wasser': 6_306,
  };
  const zeilen: Vorrangzeile[] = [
    zeile({ id: 'hg-heiz', belegId: 'hausgeld' }),
    ...['hg-1', 'hg-2', 'hg-3', 'hg-4', 'hg-5', 'hg-6'].map((id) => zeile({ id, belegId: 'hausgeld', kostenartCode: 'gartenpflege' })),
    ...['ga-1', 'ga-2', 'ga-3'].map((id) => zeile({ id, belegId: 'garage', kostenartCode: 'allgemeinstrom' })),
    ...messdienst,
    zeile({ id: 'gst', belegId: 'grundsteuer', belegart: 'gebuehrenbescheid', kostenartCode: 'grundsteuer' }),
    zeile({ id: 'wasser', belegId: 'wasser', belegart: 'rechnung', kostenartCode: 'wasserversorgung', von: '2025-07-07', bis: '2026-06-30' }),
  ];

  it('zaehlt die Heizkosten genau einmal: 1.582,81 Euro statt 2.336,31 Euro', () => {
    const raus = new Set(vomMessdienstGedeckt(zeilen).map((g) => g.positionId));
    const summe = (ids: string[]) => ids.reduce((n, id) => n + betrag[id], 0);
    const alle = zeilen.map((z) => z.id);
    expect(summe(alle)).toBe(233_631);
    expect(summe(alle.filter((id) => !raus.has(id)))).toBe(158_281);
    expect([...raus]).toEqual(['hg-heiz']);
  });
});

/* Durchsicht, Befund N2: deckt der Messdienst den Zeitraum nur teilweise,
   bleibt die Heizzeile stehen, und der gedeckte Teil kann doppelt zaehlen.
   Das wird gesagt, nicht gesperrt. */
describe('Nur teilweise gedeckt', () => {
  const heizperiode = zeile({ id: 'md-hp', belegId: 'messdienst', belegart: 'messdienstabrechnung', von: '2025-05-01', bis: '2026-04-30' });

  it('nennt die Heizzeile, die eine Heizperiode nur zur Haelfte deckt', () => {
    expect(teilweiseGedeckt([...hausgeld, heizperiode])).toEqual([
      { positionId: 'hg-heiz', belegId: 'hausgeld', messdienstZeilen: ['md-hp'], messdienstBelege: ['messdienst'] },
    ]);
  });

  it('nennt sie auch bei einem Tag Luecke zwischen zwei Blaettern', () => {
    const erste = zeile({ id: 'md-1', belegId: 'md-a', belegart: 'messdienstabrechnung', von: '2025-01-01', bis: '2025-06-29' });
    const zweite = zeile({ id: 'md-2', belegId: 'md-b', belegart: 'messdienstabrechnung', von: '2025-07-01', bis: '2025-12-31' });
    expect(teilweiseGedeckt([hausgeld[0], erste, zweite]).map((t) => t.messdienstZeilen)).toEqual([['md-1', 'md-2']]);
  });

  it('schweigt, wenn ganz gedeckt ist: dann ist die Zeile ausgelassen', () => {
    expect(teilweiseGedeckt([...hausgeld, ...messdienst])).toEqual([]);
  });

  it('schweigt ohne Messdienst derselben Art im Zeitraum', () => {
    expect(teilweiseGedeckt(hausgeld)).toEqual([]);
    expect(teilweiseGedeckt([hausgeld[0], messdienst[1]])).toEqual([]);
    const vorjahr = { ...heizperiode, von: '2024-01-01', bis: '2024-12-31' };
    expect(teilweiseGedeckt([...hausgeld, vorjahr])).toEqual([]);
  });
});
