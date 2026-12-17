// Ein grosser Stapel geht in Stuecken an das Modell. ADR 0478, Issue #1608.
//
// Dem Testlauf vom 2026-11-09 nachgebildet: 126 Blaetter unter „Objekt
// anlegen“, mehr als `HOECHSTENS_BLAETTER`. Kein Modell wird gerufen.

import { describe, expect, it } from 'vitest';
import {
  naechstesStueck, teileAnDerNaht, vorschlagImStueck, HOECHSTENS_BLAETTER, HOECHSTENS_GETRAGEN, NAHT_BLAETTER,
  type Vorschlagsdokument,
} from '@/lib/beleg/zusammenfuegen';

const blaetter = (n: number, ab = 1) => Array.from({ length: n }, (_, i) => `b${i + ab}`);

describe('naechstesStueck', () => {
  it('nimmt hoechstens so viele Blaetter, wie ans Modell gehen', () => {
    const stueck = naechstesStueck([], blaetter(126), () => true);
    expect(stueck).toHaveLength(HOECHSTENS_BLAETTER);
    expect(stueck?.[0]).toBe('b1');
  });

  it('stellt die mitgetragenen Blaetter vorn hin und fuellt bis zur Grenze', () => {
    const stueck = naechstesStueck(['b58', 'b60'], blaetter(66, 61), () => true)!;
    expect(stueck.slice(0, 2)).toEqual(['b58', 'b60']);
    expect(stueck).toHaveLength(HOECHSTENS_BLAETTER);
    expect(stueck[2]).toBe('b61');
  });

  it('wird kleiner, bis die Eingabe unter die Zeichengrenze passt', () => {
    const stueck = naechstesStueck([], blaetter(126), (ids) => ids.length <= 37)!;
    expect(stueck.length).toBeLessThanOrEqual(37);
    expect(stueck.length).toBeGreaterThan(30);
  });

  it('gibt null, wenn nicht einmal ein neues Blatt passt', () => {
    expect(naechstesStueck(['a'], ['b'], () => false)).toBeNull();
  });
});

describe('teileAnDerNaht', () => {
  const stueck = blaetter(60);

  it('traegt ein Dokument an der Naht ganz ins naechste Stueck', () => {
    // Eine dreiseitige Rechnung auf den Blaettern 57, 59 und 60, dazwischen eine Einzelseite.
    const dokumente = [blaetter(56), ['b57', 'b59', 'b60'], ['b58']];
    const { fertig, getragen } = teileAnDerNaht(dokumente, stueck);
    expect(getragen).toEqual(['b57', 'b58', 'b59', 'b60']);
    expect(fertig).toEqual([blaetter(56)]);
  });

  it('laesst ein Dokument vor der Naht fertig', () => {
    const dokumente = [blaetter(60 - NAHT_BLAETTER), blaetter(NAHT_BLAETTER, 61 - NAHT_BLAETTER)];
    const { fertig, getragen } = teileAnDerNaht(dokumente, stueck);
    expect(fertig).toEqual([blaetter(60 - NAHT_BLAETTER)]);
    expect(getragen).toHaveLength(NAHT_BLAETTER);
  });

  it('traegt nie mehr als die Grenze mit, damit der Stapel vorankommt', () => {
    // Ein langer Vertrag reicht bis ans Ende des Stuecks.
    const dokumente = [blaetter(30), blaetter(30, 31)];
    const { fertig, getragen } = teileAnDerNaht(dokumente, stueck);
    expect(getragen).toEqual([]);
    expect(fertig).toHaveLength(2);
    expect(30).toBeGreaterThan(HOECHSTENS_GETRAGEN);
  });

  it('nimmt jedes Blatt genau einmal: fertig oder getragen', () => {
    const dokumente = stueck.map((id) => [id]);
    const { fertig, getragen } = teileAnDerNaht(dokumente, stueck);
    expect([...fertig.flat(), ...getragen].sort()).toEqual([...stueck].sort());
  });
});

describe('vorschlagImStueck', () => {
  it('beschraenkt den Vorschlag der Regeln auf das Stueck', () => {
    const vorschlag: Vorschlagsdokument[] = [
      { blaetter: ['b1', 'b2'], gruende: { b2: 'seitenangabe' } },
      { blaetter: ['b60', 'b61'], gruende: { b61: 'kennung' } },
      { blaetter: ['b62'], gruende: {} },
    ];
    expect(vorschlagImStueck(vorschlag, blaetter(60))).toEqual([
      { blaetter: ['b1', 'b2'], gruende: { b2: 'seitenangabe' } },
      { blaetter: ['b60'], gruende: {} },
    ]);
  });
});
