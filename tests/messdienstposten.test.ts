// Eine Rechnung, die schon in der Heizkostenabrechnung steht, zaehlt einmal.
// ADR 0372, Issues #1066 und #1099.
//
// Die Regel ist rein und steht in lib/messdienstposten.ts; hier wird sie ohne
// Datenbank geprueft. Ob sie angeschlossen ist, misst
// tests/abrechnung-im-messdienst.test.ts.
//
// Der Fall ist der des Testlaufs vom 2026-10-12: die Messdienstabrechnung
// 01.08.2025–31.07.2026 fuehrt unter den Heiznebenkosten „Kaminfeger
// Abgaswegeprüfung … 16.04.26 140,25 €“, und dieselbe Rechnung des
// Schornsteinfegers liegt mit zwei Kostenzeilen (101,05 € und 39,20 €) als
// eigene Rechnung im Haus.

import { describe, expect, it } from 'vitest';
import {
  bleibtDraussen, imMessdienstEnthalten, postenDerMessdienstabrechnung, type Messdienstposten, type Vergleichszeile,
} from '@/lib/messdienstposten';

/** Die Seite 3 der Messdienstabrechnung aus dem Lauf, wie das Lesen sie ablegt. */
const GELESEN = {
  gesamtkosten: [
    { kostenart_text: 'Heizkosten', betrag: '7.291,95', fundstelle: null },
  ],
  gesamtkosten_posten: [
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte + Schorns', betrag: '140,25', fundstelle: null },
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Wartung Wartung Heizungsanlage', betrag: '345,20', fundstelle: null },
    { gruppe: 'Heiznebenkosten', bezeichnung: 'Abrechnungsservice', betrag: '573,49', fundstelle: null },
    { gruppe: 'Ausgaben zur gesonderten Verteilung', bezeichnung: 'Frischwasser', betrag: '788,04', fundstelle: null },
    { gruppe: 'Ausgaben zur gesonderten Verteilung', bezeichnung: 'Schmutzwasser', betrag: '398,04', fundstelle: null },
    // Kennt die Wortliste nicht: vergleicht mit nichts.
    { gruppe: 'Ausgaben zur gesonderten Verteilung', bezeichnung: 'Legionellenprüfung', betrag: '353,61', fundstelle: null },
  ],
};

function zeile(id: string, code: string, betrag: number, teile: Partial<Vergleichszeile> = {}): Vergleichszeile {
  return {
    id, belegId: 'kf', belegart: 'rechnung', kostenartCode: code, betragCent: betrag, dochUmlegenAm: null, nichtUmlegenAm: null,
    ...teile,
  };
}

function posten(code: string, cent: number, belegId = 'md', bezeichnung = code): Messdienstposten {
  return { belegId, bezeichnung, cent, kostenartCode: code };
}

describe('Die Posten einer Messdienstabrechnung', () => {
  it('liest Gesamtkosten und Unterposten mit Kostenart nach der Wortliste, in der Reihenfolge des Blattes', () => {
    expect(postenDerMessdienstabrechnung('md', GELESEN).map((p) => [p.kostenartCode, p.cent])).toEqual([
      ['heizung', 729_195],
      ['schornsteinfeger', 14_025],
      ['heizung_wartung', 34_520],
      ['abrechnungsdienst', 57_349],
      ['wasserversorgung', 78_804],
      ['entwaesserung', 39_804],
    ]);
  });

  it('laesst einen Posten ohne erkannte Kostenart aus (ADR 0372, Punkt 2)', () => {
    expect(postenDerMessdienstabrechnung('md', GELESEN).map((p) => p.bezeichnung)).not.toContain('Legionellenprüfung');
  });

  it('laesst einen Posten ohne lesbaren Betrag aus, und einen ueber null Euro', () => {
    const g = { gesamtkosten_posten: [
      { bezeichnung: 'Kaminfeger', betrag: null },
      { bezeichnung: 'Kaminfeger', betrag: 'unleserlich' },
      { bezeichnung: 'Kaminfeger', betrag: '0,00' },
    ] };
    expect(postenDerMessdienstabrechnung('md', g)).toEqual([]);
  });

  it('zaehlt denselben Posten einmal, auch wenn er unter Gesamtkosten und Unterposten steht', () => {
    const g = {
      gesamtkosten: [{ kostenart_text: 'Kaminfeger', betrag: '140,25' }],
      gesamtkosten_posten: [{ bezeichnung: 'Kaminfeger', betrag: '140,25' }],
    };
    expect(postenDerMessdienstabrechnung('md', g)).toHaveLength(1);
  });

  it('kommt mit einer Lesung von vor den Unterposten aus, und mit keiner', () => {
    expect(postenDerMessdienstabrechnung('md', { gesamtkosten: [{ kostenart_text: 'Heizung', betrag: '7.264,35' }] }))
      .toEqual([{ belegId: 'md', bezeichnung: 'Heizung', cent: 726_435, kostenartCode: 'heizung' }]);
    expect(postenDerMessdienstabrechnung('md', null)).toEqual([]);
    expect(postenDerMessdienstabrechnung('md', { gesamtkosten: 'kaputt' })).toEqual([]);
  });
});

describe('Welche Kostenzeilen schon im Messdienst stehen (ADR 0372, Punkt 3)', () => {
  const md = postenDerMessdienstabrechnung('md', GELESEN);

  it('der Fall aus dem Lauf: zwei Kostenzeilen, deren Summe dem Posten gleicht', () => {
    const zeilen = [zeile('kf-1', 'schornsteinfeger', 10_105), zeile('kf-2', 'schornsteinfeger', 3_920)];
    expect(imMessdienstEnthalten(zeilen, md)).toEqual([
      {
        positionId: 'kf-1', belegId: 'kf', messdienstBelegId: 'md',
        posten: { bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte + Schorns', cent: 14_025 },
        ueberSumme: true, dochUmlegenAm: null, zweifel: null,
      },
      {
        positionId: 'kf-2', belegId: 'kf', messdienstBelegId: 'md',
        posten: { bezeichnung: 'Kaminfeger Abgaswegeprüfung und Grundwerte + Schorns', cent: 14_025 },
        ueberSumme: true, dochUmlegenAm: null, zweifel: null,
      },
    ]);
  });

  it('eine Kostenzeile, die dem Posten allein gleicht', () => {
    const r = imMessdienstEnthalten([zeile('w', 'heizung_wartung', 34_520)], md);
    expect(r.map((m) => [m.positionId, m.ueberSumme])).toEqual([['w', false]]);
  });

  it('die Summe nimmt alle Kostenzeilen dieser Kostenart, auch aus verschiedenen Rechnungen', () => {
    const zeilen = [
      zeile('a', 'schornsteinfeger', 10_105, { belegId: 'kf-herbst' }),
      zeile('b', 'schornsteinfeger', 3_920, { belegId: 'kf-fruehjahr' }),
    ];
    expect(imMessdienstEnthalten(zeilen, md).map((m) => m.belegId)).toEqual(['kf-herbst', 'kf-fruehjahr']);
  });

  it('erkennt nichts, wenn die Summe nicht auf den Cent gleicht', () => {
    const zeilen = [zeile('a', 'schornsteinfeger', 10_105), zeile('b', 'schornsteinfeger', 3_919)];
    expect(imMessdienstEnthalten(zeilen, md)).toEqual([]);
  });

  it('erkennt nichts an einer anderen Kostenart mit demselben Betrag', () => {
    expect(imMessdienstEnthalten([zeile('a', 'gartenpflege', 14_025)], md)).toEqual([]);
  });

  it('erkennt nichts an einem Teil des Postens (ADR 0372, Offene Punkte)', () => {
    expect(imMessdienstEnthalten([zeile('a', 'schornsteinfeger', 10_105)], md)).toEqual([]);
  });

  it('vergleicht keine Kostenzeile einer Messdienstabrechnung', () => {
    const eigene = zeile('md-heiz', 'heizung', 729_195, { belegId: 'md', belegart: 'messdienstabrechnung' });
    expect(imMessdienstEnthalten([eigene], md)).toEqual([]);
  });

  it('vergleicht eine Zeile einer Hausgeldabrechnung wie jede andere', () => {
    const hg = zeile('hg', 'schornsteinfeger', 14_025, { belegId: 'hg', belegart: 'hausgeldabrechnung' });
    expect(imMessdienstEnthalten([hg], md).map((m) => m.positionId)).toEqual(['hg']);
  });

  it('ohne Posten bleibt jede Zeile, wie sie ist', () => {
    expect(imMessdienstEnthalten([zeile('a', 'schornsteinfeger', 14_025)], [])).toEqual([]);
  });

  /* Ein Posten deckt seinen Betrag hoechstens einmal (ADR 0376): was ein
     frueherer Posten deckt, steht fuer die spaeteren nicht mehr zur Wahl,
     auch nicht in deren Summe. */
  it('je Posten in der Reihenfolge, und eine gedeckte Zeile zaehlt fuer spaetere nicht mehr', () => {
    const zwei = [posten('schornsteinfeger', 10_105, 'md-1'), posten('schornsteinfeger', 3_920, 'md-2')];
    const zeilen = [zeile('a', 'schornsteinfeger', 10_105), zeile('b', 'schornsteinfeger', 3_920)];
    expect(imMessdienstEnthalten(zeilen, zwei).map((m) => [m.positionId, m.messdienstBelegId, m.ueberSumme])).toEqual([
      ['a', 'md-1', false],
      ['b', 'md-2', false],
    ]);
    // Deckt der erste Posten schon a, ergibt b allein nicht mehr die Summe des zweiten.
    const summe = [posten('schornsteinfeger', 10_105, 'md-1'), posten('schornsteinfeger', 14_025, 'md-2')];
    expect(imMessdienstEnthalten(zeilen, summe).map((m) => m.positionId)).toEqual(['a']);
  });

  it('eine Zeile ohne Kostenart vergleicht mit nichts', () => {
    expect(imMessdienstEnthalten([zeile('a', '', 14_025)], [posten('', 14_025)])).toEqual([]);
  });
});

/* Der Zweifelsfall, ADR 0376 (Lasse, 2026-10-15): kommt fuer einen Posten
   mehr als eine Zeile in Frage, wird keine still ausgelassen. */
describe('Mehr als ein Kandidat fuer denselben Posten (ADR 0376)', () => {
  const md = postenDerMessdienstabrechnung('md', GELESEN);
  const zwei = (teileA: Partial<Vergleichszeile> = {}, teileB: Partial<Vergleichszeile> = {}) => [
    zeile('a', 'schornsteinfeger', 14_025, { belegId: 'x', ...teileA }),
    zeile('b', 'schornsteinfeger', 14_025, { belegId: 'y', ...teileB }),
  ];

  it('zwei Zeilen ueber denselben Betrag: beide tragen den Zweifel mit der anderen, keine bleibt draussen', () => {
    const r = imMessdienstEnthalten(zwei(), md);
    expect(r.map((m) => [m.positionId, m.zweifel])).toEqual([
      ['a', { andere: ['b'], nichtUmlegenAm: null }],
      ['b', { andere: ['a'], nichtUmlegenAm: null }],
    ]);
    expect(r.filter(bleibtDraussen)).toEqual([]);
  });

  it('die gewaehlte bleibt draussen, die andere gilt als nicht enthalten', () => {
    const r = imMessdienstEnthalten(zwei({}, { nichtUmlegenAm: '2026-10-15T09:00:00Z' }), md);
    expect(r.map((m) => [m.positionId, m.zweifel])).toEqual([
      ['b', { andere: ['a'], nichtUmlegenAm: '2026-10-15T09:00:00Z' }],
    ]);
    expect(r.filter(bleibtDraussen).map((m) => m.positionId)).toEqual(['b']);
  });

  it('eine einzelne Zeile und daneben die Summe sind zwei Kandidaten', () => {
    // a allein ergibt den Posten, und a, b und die Gutschrift c zusammen auch.
    const zeilen = [
      zeile('a', 'schornsteinfeger', 14_025),
      zeile('b', 'schornsteinfeger', 5_000),
      zeile('c', 'schornsteinfeger', -5_000),
    ];
    const r = imMessdienstEnthalten(zeilen, md);
    expect(r.map((m) => [m.positionId, m.ueberSumme, m.zweifel?.andere])).toEqual([
      ['a', false, ['b', 'c']],
      ['b', true, ['a', 'c']],
      ['c', true, ['a', 'b']],
    ]);
    expect(r.filter(bleibtDraussen)).toEqual([]);
  });

  it('zwei gleiche Posten und zwei gleiche Zeilen: nach der Wahl deckt der zweite Posten die andere', () => {
    const zweiPosten = [posten('schornsteinfeger', 14_025, 'md-1'), posten('schornsteinfeger', 14_025, 'md-2')];
    expect(imMessdienstEnthalten(zwei(), zweiPosten).filter(bleibtDraussen)).toEqual([]);
    const r = imMessdienstEnthalten(zwei({ nichtUmlegenAm: '2026-10-15T09:00:00Z' }), zweiPosten);
    expect(r.map((m) => [m.positionId, m.messdienstBelegId, m.zweifel === null])).toEqual([
      ['a', 'md-1', false],
      ['b', 'md-2', true],
    ]);
    expect(r.filter(bleibtDraussen).map((m) => m.positionId)).toEqual(['a', 'b']);
  });

  it('eine Wahl an einer Zeile, die eindeutig erkannt ist, aendert nichts', () => {
    const r = imMessdienstEnthalten([zeile('a', 'schornsteinfeger', 14_025, { nichtUmlegenAm: '2026-10-15T09:00:00Z' })], md);
    expect(r.map((m) => [m.positionId, m.zweifel])).toEqual([['a', null]]);
    expect(r.filter(bleibtDraussen).map((m) => m.positionId)).toEqual(['a']);
  });
});

describe('Die Antwort „doch umlegen“ (ADR 0372, Punkt 7)', () => {
  const md = postenDerMessdienstabrechnung('md', GELESEN);

  it('aendert nicht, was erkannt wird, und traegt den Zeitpunkt mit', () => {
    const zeilen = [
      zeile('kf-1', 'schornsteinfeger', 10_105, { dochUmlegenAm: '2026-10-15T09:00:00Z' }),
      zeile('kf-2', 'schornsteinfeger', 3_920),
    ];
    const r = imMessdienstEnthalten(zeilen, md);
    expect(r.map((m) => [m.positionId, m.dochUmlegenAm])).toEqual([
      ['kf-1', '2026-10-15T09:00:00Z'],
      ['kf-2', null],
    ]);
    expect(r.filter(bleibtDraussen).map((m) => m.positionId)).toEqual(['kf-2']);
  });
});
