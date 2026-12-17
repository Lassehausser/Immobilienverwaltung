// Bindende Faelle fuer die Verteilung nach Schluessel.
// AGENTS.md Regel 5: ein abweichender Wert ist ein Fachlogikfehler, nie eine
// Testanpassung.

import { describe, expect, it } from 'vitest';
import { gewichteNachSchluessel, istUmlagefaehig, verteileNachSchluessel, type EinheitFuerUmlage } from '../umlage';

// Ein Haus mit drei Wohnungen: 80,0 / 75,0 / 75,0 m², MEA 400/300/300.
const HAUS: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 800, miteigentumsanteil: 400 },
  { id: 'og', wohnflaecheZehntel: 750, miteigentumsanteil: 300 },
  { id: 'dg', wohnflaecheZehntel: 750, miteigentumsanteil: 300 },
];

/** Die Zusage aus ADR 0025, hier fuer jeden Schluessel geprueft. */
function summeStimmt(betrag: number, e: { anteile: number[]; rest: number }) {
  expect(e.anteile.reduce((a, b) => a + b, 0) + e.rest).toBe(betrag);
}

describe('nach Wohnflaeche', () => {
  it('100,00 Euro auf 80/75/75', () => {
    const e = verteileNachSchluessel(10_000, 'wohnflaeche', HAUS);
    expect(e.anteile).toEqual([3_478, 3_260, 3_260]);
    expect(e.rest).toBe(2);
    summeStimmt(10_000, e);
  });
  it('die Reihenfolge der Einheiten bleibt erhalten', () => {
    expect(verteileNachSchluessel(10_000, 'wohnflaeche', HAUS).einheitIds).toEqual(['eg', 'og', 'dg']);
  });
});

describe('zu gleichen Teilen je Wohnung', () => {
  it('100,00 Euro auf drei Wohnungen: je 33,33, ein Cent beim Vermieter', () => {
    const e = verteileNachSchluessel(10_000, 'einheiten', HAUS);
    expect(e.anteile).toEqual([3_333, 3_333, 3_333]);
    expect(e.rest).toBe(1);
  });
  it('eine leerstehende Wohnung zaehlt als Wohnung mit', () => {
    // ADR 0026: der Anteil der leeren Wohnung faellt dem Vermieter zu, er
    // wird nicht auf die uebrigen verteilt. Die Verteilung selbst kennt den
    // Leerstand gar nicht, sie teilt durch drei.
    const e = verteileNachSchluessel(9_000, 'einheiten', HAUS);
    expect(e.anteile).toEqual([3_000, 3_000, 3_000]);
  });
});

describe('nach Miteigentumsanteilen', () => {
  it('1.000,00 Euro auf 400/300/300', () => {
    const e = verteileNachSchluessel(100_000, 'miteigentumsanteile', HAUS);
    expect(e.anteile).toEqual([40_000, 30_000, 30_000]);
    expect(e.rest).toBe(0);
  });
});

describe('Direktzuordnung', () => {
  it('trifft genau eine Wohnung, ohne Rest', () => {
    const e = verteileNachSchluessel(6_000, 'direktzuordnung', HAUS, { einheitId: 'eg' });
    expect(e.anteile).toEqual([6_000, 0, 0]);
    expect(e.rest).toBe(0);
  });
  it('ohne Einheit wird abgewiesen', () => {
    expect(() => verteileNachSchluessel(6_000, 'direktzuordnung', HAUS)).toThrow(/Einheit angegeben/);
  });
  it('eine fremde Einheit wird abgewiesen', () => {
    expect(() => verteileNachSchluessel(6_000, 'direktzuordnung', HAUS, { einheitId: 'fremd' }))
      .toThrow(/gehört nicht zu diesem Objekt/);
  });
});

describe('externe Abrechnung', () => {
  it('uebernimmt die Zahlen des Messdienstes, ohne zu rechnen', () => {
    const e = verteileNachSchluessel(200_000, 'externe_abrechnung', HAUS, {
      betraegeJeEinheit: { eg: 110_050, og: 89_950, dg: 0 },
    });
    expect(e.anteile).toEqual([110_050, 89_950, 0]);
    expect(e.rest).toBe(0);
  });
  it('was der Messdienst nicht verteilt hat, bleibt beim Vermieter', () => {
    const e = verteileNachSchluessel(200_000, 'externe_abrechnung', HAUS, {
      betraegeJeEinheit: { eg: 100_000, og: 50_000 },
    });
    expect(e.rest).toBe(50_000);
    summeStimmt(200_000, e);
  });
  it('ein Betrag auf eine fremde Einheit wird abgewiesen', () => {
    expect(() =>
      verteileNachSchluessel(100, 'externe_abrechnung', HAUS, { betraegeJeEinheit: { fremd: 100 } }),
    ).toThrow(/nicht gibt/);
  });
});

describe('nach Verbrauch', () => {
  it('verteilt nach abgelesenen Mengen', () => {
    const e = verteileNachSchluessel(30_000, 'verbrauch', HAUS, {
      verbrauchJeEinheit: { eg: 100, og: 50, dg: 50 },
    });
    expect(e.anteile).toEqual([15_000, 7_500, 7_500]);
  });
  it('eine Wohnung ohne Verbrauch traegt nichts, wenn die Null ausdruecklich dasteht', () => {
    const e = verteileNachSchluessel(30_000, 'verbrauch', HAUS, {
      verbrauchJeEinheit: { eg: 100, og: 100, dg: 0 },
    });
    expect(e.anteile[2]).toBe(0);
  });
  it('ohne Mengen wird abgewiesen', () => {
    expect(() => verteileNachSchluessel(100, 'verbrauch', HAUS)).toThrow(/Mengen/);
  });
});

describe('nach Personen', () => {
  it('verteilt nach Personenmonaten', () => {
    // EG zwei Personen ganzjaehrig, OG eine, DG leer und deshalb mit dem
    // Hausdurchschnitt 1,5 angesetzt (ADR 0026), in Zehnteln gerechnet.
    const e = verteileNachSchluessel(60_000, 'personen', HAUS, {
      personengewichteJeEinheit: { eg: 240, og: 120, dg: 180 },
    });
    expect(e.anteile).toEqual([26_666, 13_333, 20_000]);
    summeStimmt(60_000, e);
  });
  it('ohne Personengewichte wird abgewiesen, mit Verweis auf den Leerstand', () => {
    expect(() => verteileNachSchluessel(100, 'personen', HAUS)).toThrow(/Personengewichte/);
  });
});

describe('nicht umlagefaehig', () => {
  it('geht vollstaendig zulasten des Vermieters', () => {
    const e = verteileNachSchluessel(35_000, 'nicht_umlagefaehig', HAUS);
    expect(e.anteile).toEqual([0, 0, 0]);
    expect(e.rest).toBe(35_000);
  });
  it('wird als nicht umlagefaehig erkannt', () => {
    expect(istUmlagefaehig('nicht_umlagefaehig')).toBe(false);
    expect(istUmlagefaehig('wohnflaeche')).toBe(true);
  });
});

describe('die Zusage gilt fuer jeden Schluessel', () => {
  const faelle = [
    ['wohnflaeche', undefined],
    ['einheiten', undefined],
    ['miteigentumsanteile', undefined],
    ['nicht_umlagefaehig', undefined],
    ['direktzuordnung', { einheitId: 'og' }],
    ['externe_abrechnung', { betraegeJeEinheit: { eg: 1, og: 2 } }],
    ['verbrauch', { verbrauchJeEinheit: { eg: 7, og: 11, dg: 13 } }],
    ['personen', { personengewichteJeEinheit: { eg: 24, og: 12, dg: 18 } }],
  ] as const;
  for (const [schluessel, vorgabe] of faelle) {
    it(`${schluessel}`, () => {
      for (const betrag of [0, 1, 999, 12_345, 1_000_000]) {
        summeStimmt(betrag, verteileNachSchluessel(betrag, schluessel, HAUS, vorgabe));
      }
    });
  }
});

// ADR 0357: eine Direktzuordnung an mehrere Wohnungen, jede mit ihrem Anteil.
// Die Werte stammen aus dem Testfall des Laufs vom 2026-10-12 (Wartung der
// Rauchwarnmelder, 23,74 Euro, 5 Melder) und sind von Lasse am 2026-10-14
// bestaetigt: EG 0,00, 2. Geschoss 14,24, DG 9,49, 1 Cent beim Vermieter.
// Der Cent bleibt beim Vermieter (ADR 0025), nicht beim Dachgeschoss, wie die
// Handrechnung des Testfalls ihn verteilt hatte.
describe('Direktzuordnung mit Anteilen je Wohnung (ADR 0357)', () => {
  // Drei Wohnungen, die Flaechen spielen hier keine Rolle.
  const HAUS_RWM: EinheitFuerUmlage[] = [
    { id: 'eg', wohnflaecheZehntel: 1_810, miteigentumsanteil: 0 },
    { id: 'og2', wohnflaecheZehntel: 1_040, miteigentumsanteil: 0 },
    { id: 'dg', wohnflaecheZehntel: 760, miteigentumsanteil: 0 },
  ];

  it('23,74 Euro im Verhaeltnis 3 : 2, EG 0: 14,24 und 9,49, 1 Cent beim Vermieter', () => {
    const e = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { eg: 0, og2: 3, dg: 2 },
    });
    expect(e.anteile).toEqual([0, 1_424, 949]);
    expect(e.rest).toBe(1);
    expect(e.einheitIds).toEqual(['eg', 'og2', 'dg']);
    summeStimmt(2_374, e);
  });

  it('dieselbe Summe nach den Betraegen der alten Abrechnung, 1.390 : 927: dieselben Betraege', () => {
    const e = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { eg: 0, og2: 1_390, dg: 927 },
    });
    expect(e.anteile).toEqual([0, 1_424, 949]);
    expect(e.rest).toBe(1);
  });

  it('eine Wohnung ohne Angabe traegt nichts, wie mit 0', () => {
    const e = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { og2: 3, dg: 2 },
    });
    expect(e.anteile).toEqual([0, 1_424, 949]);
    expect(e.rest).toBe(1);
  });

  it('eine einzige Wohnung wie bisher: der ganze Betrag, kein Rest', () => {
    const bisher = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, { einheitId: 'og2' });
    expect(bisher.anteile).toEqual([0, 2_374, 0]);
    expect(bisher.rest).toBe(0);
    const mitAnteil = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, { anteileJeEinheit: { og2: 1 } });
    expect(mitAnteil.anteile).toEqual(bisher.anteile);
    expect(mitAnteil.rest).toBe(0);
  });

  it('alle Anteile 0: niemand traegt etwas, der ganze Betrag bleibt beim Vermieter (wie verteile)', () => {
    const e = verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { eg: 0, og2: 0, dg: 0 },
    });
    expect(e.anteile).toEqual([0, 0, 0]);
    expect(e.rest).toBe(2_374);
  });

  it('ein Anteil an einer fremden Wohnung wird abgewiesen', () => {
    expect(() => verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { og2: 3, fremd: 2 },
    })).toThrow(/nicht gibt/);
  });

  it('ein negativer oder gebrochener Anteil wird abgewiesen', () => {
    expect(() => verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { og2: 3, dg: -2 },
    })).toThrow(/negativ/);
    expect(() => verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { og2: 3, dg: 1.5 },
    })).toThrow();
  });

  it('Wohnung und Anteile zugleich werden abgewiesen', () => {
    expect(() => verteileNachSchluessel(2_374, 'direktzuordnung', HAUS_RWM, {
      einheitId: 'og2', anteileJeEinheit: { og2: 3, dg: 2 },
    })).toThrow(/nicht beides/);
  });

  it('die Anteile sind die Bezugsgroesse der Zeile (ADR 0246), ohne Anteile keine', () => {
    expect(gewichteNachSchluessel('direktzuordnung', HAUS_RWM, { anteileJeEinheit: { og2: 3, dg: 2 } }))
      .toEqual([0, 3, 2]);
    expect(gewichteNachSchluessel('direktzuordnung', HAUS_RWM, { einheitId: 'og2' })).toBeNull();
  });

  it('an der Obergrenze des Bestaetigens (1.000.000 je Einheit) rechnet anteil() noch exakt', () => {
    // 9.000.000.000 Cent * 1.000.000 = 9 * 10^15 < 2^53. Gerechnet:
    // 9 * 10^9 * 10^6 / 1.999.999 = 4.500.002.250,001 -> 4.500.002.250
    // 9 * 10^9 * 999.999 / 1.999.999 = 4.499.997.749,998 -> 4.499.997.749; 1 Cent Rest.
    const e = verteileNachSchluessel(9_000_000_000, 'direktzuordnung', HAUS_RWM, {
      anteileJeEinheit: { og2: 1_000_000, dg: 999_999 },
    });
    expect(e.anteile).toEqual([0, 4_500_002_250, 4_499_997_749]);
    expect(e.rest).toBe(1);
  });

  it('die Zusage aus ADR 0025 gilt auch mit Anteilen', () => {
    for (const betrag of [0, 1, 999, 2_374, 12_345, 1_000_000]) {
      summeStimmt(betrag, verteileNachSchluessel(betrag, 'direktzuordnung', HAUS_RWM, {
        anteileJeEinheit: { eg: 0, og2: 1_390, dg: 927 },
      }));
    }
  });
});
