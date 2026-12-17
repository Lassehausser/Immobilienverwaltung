// Bindende Faelle fuer die Verteilung von Geldbetraegen.
//
// AGENTS.md Regel 5: weicht ein erwarteter Wert ab, ist das ein
// Fachlogikfehler oder eine neue Entscheidung, nie eine Testanpassung.
//
// Die Regel selbst steht in ADR 0025: abschneiden, Rest traegt der Vermieter.

import { describe, expect, it } from 'vitest';
import { anteil, dmZuEuroCent, summe, verteile, verteileOhneRest } from '../geld';

describe('verteile: die Zusage', () => {
  // Die eine Eigenschaft, auf der alles andere aufbaut.
  const faelle: Array<[number, number[]]> = [
    [10_000, [1, 1, 1]],
    [10_000, [800, 750, 750]],
    [4_437_479, [207, 793]],
    [1, [1, 1, 1, 1, 1]],
    [0, [1, 2, 3]],
    [-10_000, [1, 1, 1]],
    [999_999_999, [3, 5, 7, 11]],
  ];
  for (const [gesamt, gewichte] of faelle) {
    it(`${gesamt} auf [${gewichte}]: Summe der Anteile plus Rest ergibt den Gesamtbetrag`, () => {
      const { anteile, rest } = verteile(gesamt, gewichte);
      expect(anteile.reduce((a, b) => a + b, 0) + rest).toBe(gesamt);
    });
  }
});

describe('verteile: kein Mieter traegt mehr als seinen rechnerischen Anteil', () => {
  // Der Kern von ADR 0025. Gilt in beide Richtungen: bei Kosten zahlt niemand
  // zu viel, bei einer Gutschrift bekommt niemand zu wenig.
  const faelle: Array<[number, number[]]> = [
    [10_000, [1, 1, 1]],
    [10_000, [800, 750, 750]],
    [-10_000, [1, 1, 1]],
    [12_345, [1, 2, 3, 4]],
  ];
  for (const [gesamt, gewichte] of faelle) {
    it(`${gesamt} auf [${gewichte}]`, () => {
      const summe = gewichte.reduce((a, b) => a + b, 0);
      const { anteile } = verteile(gesamt, gewichte);
      anteile.forEach((a, i) => {
        // Der rechnerische Anteil, hier bewusst als Bruch verglichen statt als
        // Fliesskommazahl: a <= gesamt * g / summe
        expect(a * summe).toBeLessThanOrEqual(gesamt * gewichte[i]);
      });
    });
  }
});

describe('verteile: der Rest bleibt beim Vermieter', () => {
  it('100,00 Euro zu gleichen Teilen auf drei Wohnungen: je 33,33, ein Cent bleibt', () => {
    expect(verteile(10_000, [1, 1, 1])).toEqual({ anteile: [3_333, 3_333, 3_333], rest: 1 });
  });

  it('100,00 Euro nach Flaeche 80/75/75: zwei Cent bleiben', () => {
    const { anteile, rest } = verteile(10_000, [800, 750, 750]);
    expect(anteile).toEqual([3_478, 3_260, 3_260]);
    expect(rest).toBe(2);
  });

  it('geht die Verteilung auf, bleibt nichts', () => {
    expect(verteile(9_000, [1, 1, 1])).toEqual({ anteile: [3_000, 3_000, 3_000], rest: 0 });
  });

  it('der Rest ist nie groesser als die Zahl der Einheiten minus eins', () => {
    for (let gesamt = 0; gesamt < 200; gesamt++) {
      for (const n of [2, 3, 4, 7]) {
        const { rest } = verteile(gesamt, new Array(n).fill(1));
        expect(rest).toBeGreaterThanOrEqual(0);
        expect(rest).toBeLessThan(n);
      }
    }
  });
});

describe('verteile: Grenzfaelle', () => {
  it('ohne Einheiten bleibt alles beim Vermieter', () => {
    expect(verteile(10_000, [])).toEqual({ anteile: [], rest: 10_000 });
  });

  it('stehen alle Wohnungen leer, traegt der Vermieter alles', () => {
    // ADR 0026: dann gibt es keine Mieter. Darf nicht durch Null teilen.
    expect(verteile(10_000, [0, 0, 0])).toEqual({ anteile: [0, 0, 0], rest: 10_000 });
  });

  it('eine Einheit mit Gewicht null bekommt nichts', () => {
    const { anteile, rest } = verteile(10_000, [1, 0, 1]);
    expect(anteile[1]).toBe(0);
    expect(anteile.reduce((a, b) => a + b, 0) + rest).toBe(10_000);
  });

  it('bei einer einzigen Einheit bleibt kein Rest', () => {
    expect(verteile(12_345, [7])).toEqual({ anteile: [12_345], rest: 0 });
  });

  it('eine Gutschrift geht zugunsten des Mieters', () => {
    // -100,00 auf drei: abgerundet ist -33,34, also mehr Guthaben je Mieter.
    const { anteile, rest } = verteile(-10_000, [1, 1, 1]);
    expect(anteile).toEqual([-3_334, -3_334, -3_334]);
    expect(rest).toBe(2);
  });
});

describe('verteile: fehlerhafte Eingaben werden abgewiesen', () => {
  it('ein negatives Gewicht', () => {
    expect(() => verteile(100, [1, -1])).toThrow(/negativ/);
  });
  it('ein gebrochenes Gewicht', () => {
    expect(() => verteile(100, [1, 1.5])).toThrow(/ganze Zahl/);
  });
  it('ein gebrochener Gesamtbetrag', () => {
    expect(() => verteile(100.5, [1, 1])).toThrow(/ganze Zahl/);
  });
});

describe('anteil', () => {
  it('207 von 1000 aus 437.479 Cent', () => {
    // Der Miteigentumsanteil aus dem Referenzfall in docs/schema-README.md.
    expect(anteil(437_479, 207, 1_000)).toBe(90_558);
  });
  it('schneidet ab statt zu runden', () => {
    expect(anteil(100, 2, 3)).toBe(66); // 66,67 waere aufgerundet
  });
  it('bei einer Gutschrift zugunsten des Mieters', () => {
    expect(anteil(-100, 2, 3)).toBe(-67); // -66,67 abgerundet
  });
  it('weist einen Nenner von null ab', () => {
    expect(() => anteil(100, 1, 0)).toThrow(/null/);
  });
});

// Issue #315. Die Erwartungen sind nicht mit dmZuEuroCent gerechnet, sondern
// von Hand mit Dezimalarithmetik: Betrag / 1,95583, auf den Cent, halb auf.
describe('dmZuEuroCent: der amtliche Kurs', () => {
  it.each([
    [352_000, 179_975], // 3.520,00 DM, die Kaution aus dem Issue: 1.799,747... EUR
    [100, 51],          // 1,00 DM: 0,5113 EUR
    [100_000, 51_129],  // 1.000,00 DM: 511,2919 EUR
    [1, 1],             // 0,01 DM: 0,0051 EUR, aufgerundet
    [2, 1],             // 0,02 DM: 0,0102 EUR, abgerundet
    [195_583, 100_000], // der Kurs selbst ergibt genau 1.000,00 EUR
    [0, 0],
  ])('%i Pfennig sind %i Cent', (pfennig, cent) => {
    expect(dmZuEuroCent(pfennig)).toBe(cent);
  });

  it('rechnet eine Rueckzahlung spiegelbildlich', () => {
    expect(dmZuEuroCent(-352_000)).toBe(-179_975);
  });

  it('nimmt nur ganze Pfennig', () => {
    expect(() => dmZuEuroCent(1.5)).toThrow();
  });
});

// ADR 0358, Punkt 6: Netto-Zeilen tragen zusammen den Rechnungsbetrag. Kein
// Rest; der fehlende Cent geht an den groessten abgeschnittenen Bruchteil.
// Nicht die Umlage auf Mieter (ADR 0025, `verteile` oben).
describe('verteileOhneRest: die Zeilen ergeben den Rechnungsbetrag', () => {
  it('14.025 Cent im Verhaeltnis 8.492 : 3.294 sind 10.105 und 3.920 (Testlauf 2026-10-12)', () => {
    // Genau: 10.104,62... und 3.920,37... -- abgeschnitten 10.104 und 3.920,
    // es fehlt ein Cent, und der groessere Bruchteil ist der erste.
    expect(verteileOhneRest(14_025, [8_492, 3_294])).toEqual([10_105, 3_920]);
  });

  it('nicht an die groessere oder die letzte Zeile, sondern an den groessten Bruchteil', () => {
    // 100 auf 1 : 1 : 1 sind je 33,33...; der erste bekommt den Cent.
    expect(verteileOhneRest(100, [1, 1, 1])).toEqual([34, 33, 33]);
    // 10 auf 7 : 3 : 3 (Summe 13): 5,38 / 2,30 / 2,30 -- der Cent geht an den
    // ersten, obwohl er schon der groesste ist; 11 auf dieselben: 5,92 / 2,53 /
    // 2,53, zwei Cent fehlen, je einer an den ersten und den zweiten.
    expect(verteileOhneRest(10, [7, 3, 3])).toEqual([6, 2, 2]);
    expect(verteileOhneRest(11, [7, 3, 3])).toEqual([6, 3, 2]);
    // 5 auf 1 : 3 (Summe 4): 1,25 und 3,75 -- der Cent geht an die zweite.
    expect(verteileOhneRest(5, [1, 3])).toEqual([1, 4]);
  });

  it('bei Gleichstand die fruehere in der Liste', () => {
    expect(verteileOhneRest(1, [1, 1])).toEqual([1, 0]);
    expect(verteileOhneRest(2, [1, 1, 1, 1])).toEqual([1, 1, 0, 0]);
    expect(verteileOhneRest(1, [0, 1, 1])).toEqual([0, 1, 0]);
  });

  it('ein Gewicht: der ganze Betrag', () => {
    expect(verteileOhneRest(14_025, [8_492])).toEqual([14_025]);
  });

  it('ein Gewicht von null bekommt nie einen Cent', () => {
    expect(verteileOhneRest(100, [1, 0, 1, 0, 1])).toEqual([34, 0, 33, 0, 33]);
  });

  it('geht es glatt auf, bleibt jeder Anteil, wie verteile ihn gibt', () => {
    expect(verteileOhneRest(300, [1, 1, 1])).toEqual([100, 100, 100]);
    expect(verteileOhneRest(0, [5, 7])).toEqual([0, 0]);
  });

  it('alle Gewichte null oder keine: es gibt kein Verhaeltnis, und sie wirft', () => {
    expect(() => verteileOhneRest(100, [0, 0])).toThrow(/Verhältnis/);
    expect(() => verteileOhneRest(100, [])).toThrow(/Verhältnis/);
  });

  it('nimmt nur ganze Cent und Gewichte ab null', () => {
    expect(() => verteileOhneRest(1.5, [1])).toThrow();
    expect(() => verteileOhneRest(100, [1, -1])).toThrow(/negativ/);
  });

  // Die Zusage: Summe gleich Betrag, und kein Anteil mehr als einen Cent neben
  // seinem genauen Wert (genau heisst: gesamt * g / summe, hier ganzzahlig
  // verglichen: |anteil * summe - gesamt * g| < summe).
  const faelle: Array<[number, number[]]> = [
    [14_025, [8_492, 3_294]],
    [10_000, [1, 1, 1]],
    [10_000, [800, 750, 750]],
    [4_437_479, [207, 793]],
    [1, [1, 1, 1, 1, 1]],
    [7, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    [-10_000, [1, 1, 1]],
    [-14_025, [8_492, 3_294]],
    [999_999_999, [3, 5, 7, 11]],
    [86_420, [9_520, 9_520, 9_520, 9_520, 9_520, 9_520, 9_520, 9_520, 9_520]],
  ];
  for (const [gesamt, gewichte] of faelle) {
    it(`${gesamt} auf [${gewichte}]: Summe gleich Betrag, je Anteil hoechstens ein Cent daneben`, () => {
      const anteile = verteileOhneRest(gesamt, gewichte);
      const summe = gewichte.reduce((a, b) => a + b, 0);
      expect(anteile.reduce((a, b) => a + b, 0)).toBe(gesamt);
      anteile.forEach((a, i) => expect(Math.abs(a * summe - gesamt * gewichte[i])).toBeLessThan(summe));
    });
  }
});

describe('summe: ganze Cent (ADR 0454)', () => {
  it('addiert ganze Cent', () => {
    expect(summe([412300, 268040, 95020])).toBe(775360);
    expect(summe([])).toBe(0);
    expect(summe([-500, 500])).toBe(0);
  });
  it('lehnt Bruchteile ab', () => {
    expect(() => summe([1.5])).toThrow();
  });
});
