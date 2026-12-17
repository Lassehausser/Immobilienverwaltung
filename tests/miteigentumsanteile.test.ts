// Miteigentumsanteile am Rechenweg des Servers, ohne Datenbank. Issue #482.
//
// Zwei Faelle, die bis zum 2026-09-30 still oder unverstaendlich endeten:
// ein fehlender Anteil wurde zu null, und die anderen Einheiten trugen ihn
// mit; ein Anteil mit Komma hielt die Rechnung mit "Gewicht 1 muss eine ganze
// Zahl sein" an. Der Weg durch die Datenbank steht in abrechnung-server.test.ts
// und laeuft nur in der CI.

import { describe, expect, it } from 'vitest';
import { anteilZehntausendstel, gekuerzt, ohneMiteigentumsanteil } from '@/lib/server/abrechnung';
import { verteileNachSchluessel } from '@/lib/abrechnung/umlage';
import { serverhindernisText } from '@/app/texte/serverhindernisse';

describe('Der fehlende Miteigentumsanteil', () => {
  it('nennt genau die Einheit, bei der er fehlt', () => {
    expect(ohneMiteigentumsanteil([
      { id: 'a', miteigentumsanteil: '400.0000' },
      { id: 'b', miteigentumsanteil: null },
      { id: 'c', miteigentumsanteil: '300.0000' },
    ])).toEqual(['b']);
  });

  it('nennt alle, wenn er bei allen fehlt', () => {
    expect(ohneMiteigentumsanteil([
      { id: 'a', miteigentumsanteil: null },
      { id: 'b', miteigentumsanteil: null },
    ])).toEqual(['a', 'b']);
  });

  it('zaehlt einen Anteil von null als fehlend', () => {
    // Null ist kein Anteil an einer Eigentuemergemeinschaft. Die Einheit
    // truege nichts, und die uebrigen truegen ihren Teil mit.
    expect(ohneMiteigentumsanteil([
      { id: 'a', miteigentumsanteil: '0.0000' },
      { id: 'b', miteigentumsanteil: 0 },
      { id: 'c', miteigentumsanteil: '207.5000' },
    ])).toEqual(['a', 'b']);
  });

  it('laesst einen Anteil mit Komma durch', () => {
    expect(ohneMiteigentumsanteil([{ id: 'a', miteigentumsanteil: '207.5000' }])).toEqual([]);
  });

  it('hat einen Satz ohne Kennung', () => {
    const eins = serverhindernisText({ art: 'keine_miteigentumsanteile', einheiten: ['7f3c9a52-e1'] });
    expect(eins).toBe('Es wird nach Miteigentumsanteilen verteilt, und bei einer Einheit fehlt der Miteigentumsanteil.');
    const zwei = serverhindernisText({ art: 'keine_miteigentumsanteile', einheiten: ['e1', 'e2'] });
    expect(zwei).toContain('bei 2 Einheiten');
    expect(zwei).not.toContain('e1');
  });
});

describe('Der Miteigentumsanteil mit Komma', () => {
  it('wird zu ganzen Zehntausendsteln', () => {
    // numeric kommt als Zeichenkette aus Postgres.
    expect(anteilZehntausendstel('207.5000')).toBe(2_075_000);
    expect(anteilZehntausendstel('0.0001')).toBe(1);
    expect(anteilZehntausendstel('99999999.9999')).toBe(999_999_999_999);
    expect(anteilZehntausendstel(207.5)).toBe(2_075_000);
    expect(anteilZehntausendstel(null)).toBe(0);
  });

  it('verteilt 207,5 zu 792,5 genau', () => {
    // 1.000 Anteile, davon 207,5 und 792,5. Von 1.000,00 Euro traegt die
    // erste Einheit genau 207,50 Euro, die zweite 792,50, und es bleibt kein
    // Rest.
    const einheiten = [
      { id: 'a', wohnflaecheZehntel: 0, miteigentumsanteil: anteilZehntausendstel('207.5000') },
      { id: 'b', wohnflaecheZehntel: 0, miteigentumsanteil: anteilZehntausendstel('792.5000') },
    ];
    const e = verteileNachSchluessel(100_000, 'miteigentumsanteile', einheiten);
    expect(e.anteile).toEqual([20_750, 79_250]);
    expect(e.rest).toBe(0);
  });

  it('aendert kein Ergebnis mit ganzen Anteilen', () => {
    // Dieselben Anteile wie in lib/abrechnung/__tests__/umlage.test.ts, einmal
    // ungeskaliert wie bisher und einmal in Zehntausendsteln. Der Faktor steht
    // in Zaehler und Nenner und faellt heraus.
    const roh = [
      { id: 'eg', wohnflaecheZehntel: 0, miteigentumsanteil: 400 },
      { id: 'og', wohnflaecheZehntel: 0, miteigentumsanteil: 300 },
      { id: 'dg', wohnflaecheZehntel: 0, miteigentumsanteil: 300 },
    ];
    const skaliert = roh.map((e) => ({ ...e, miteigentumsanteil: anteilZehntausendstel(e.miteigentumsanteil) }));
    for (const betrag of [100_000, 99_999, 1, 1_234_567]) {
      expect(verteileNachSchluessel(betrag, 'miteigentumsanteile', skaliert))
        .toEqual(verteileNachSchluessel(betrag, 'miteigentumsanteile', roh));
    }
  });
});

describe('Die Anteile werden gekuerzt', () => {
  const alsEinheiten = (anteile: number[]) =>
    anteile.map((a, i) => ({ id: `e${i}`, wohnflaecheZehntel: 0, miteigentumsanteil: a }));

  it('207,5 zu 792,5 wird 83 zu 317, mit demselben Ergebnis auf den Cent', () => {
    const roh = ['207.5000', '792.5000'].map(anteilZehntausendstel);
    expect(gekuerzt(roh)).toEqual([83, 317]);
    for (const betrag of [100_000, 99_999, 1, 1_234_567]) {
      expect(verteileNachSchluessel(betrag, 'miteigentumsanteile', alsEinheiten(gekuerzt(roh))))
        .toEqual(verteileNachSchluessel(betrag, 'miteigentumsanteile', alsEinheiten(roh)));
    }
  });

  it('eine Kostenzeile von 50.000 Euro nach Millionsteln laeuft durch', () => {
    // 123.456 und 876.544 von 1.000.000 als ganze Zahlen. Ungekuerzt waere
    // 5.000.000 Cent mal 8.765.440.000 groesser als die sichere
    // Ganzzahlgrenze, und geld.ts braeche ab.
    const roh = ['123456.0000', '876544.0000'].map(anteilZehntausendstel);
    expect(() => verteileNachSchluessel(5_000_000, 'miteigentumsanteile', alsEinheiten(roh))).toThrow();
    const e = verteileNachSchluessel(5_000_000, 'miteigentumsanteile', alsEinheiten(gekuerzt(roh)));
    // 50.000 Euro mal 0,123456 sind 6.172,80 Euro, der Rest 43.827,20 Euro.
    expect(e.anteile).toEqual([617_280, 4_382_720]);
    expect(e.rest).toBe(0);
  });

  it('laesst Nullen und lauter Nullen stehen', () => {
    expect(gekuerzt([0, 20_000, 30_000])).toEqual([0, 2, 3]);
    expect(gekuerzt([0, 0])).toEqual([0, 0]);
    expect(gekuerzt([])).toEqual([]);
    expect(gekuerzt([7, 11])).toEqual([7, 11]);
  });
});
