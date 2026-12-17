// lib/beleg/wohnungsnummer.ts an den Bezeichnungen aus den Laeufen vom
// 2026-10-08 und 2026-10-09 (ADR 0340, #927, #685).

import { describe, expect, it } from 'vitest';
import { istVordruckerlaeuterung, wohnungsnummerVorDerLage } from '@/lib/beleg/wohnungsnummer';

describe('Die Nummer vor der Lage', () => {
  it('trennt eine Wohnungsnummer mit zwei Stellen ab', () => {
    expect(wohnungsnummerVorDerLage('20 DG rechts')).toEqual({ nummer: '20', lage: 'DG rechts' });
    expect(wohnungsnummerVorDerLage('21 DG Mitte rechts')).toEqual({ nummer: '21', lage: 'DG Mitte rechts' });
  });

  it('trennt eine Nummer mit führender Null ab', () => {
    expect(wohnungsnummerVorDerLage('09 EG rechts')).toEqual({ nummer: '09', lage: 'EG rechts' });
    expect(wohnungsnummerVorDerLage('004 1.OG li')).toEqual({ nummer: '004', lage: '1.OG li' });
  });

  it('nimmt das Wort „Wohnung“ davor weg', () => {
    expect(wohnungsnummerVorDerLage('Wohnung Nr: 09 EG rechts')).toEqual({ nummer: '09', lage: 'EG rechts' });
    expect(wohnungsnummerVorDerLage('Whg. 3 DG')).toEqual({ nummer: '3', lage: 'DG' });
  });

  it('kennt die Form des Messdienstes mit Strich', () => {
    expect(wohnungsnummerVorDerLage('5-DG rechts')).toEqual({ nummer: '5', lage: 'DG rechts' });
  });

  it('hält eine einzelne Ziffer vor dem Geschoss für das Geschoss', () => {
    expect(wohnungsnummerVorDerLage('1 OG links')).toBeNull();
    expect(wohnungsnummerVorDerLage('1. OG links')).toBeNull();
    expect(wohnungsnummerVorDerLage('3. Dachgeschoss, mitte')).toBeNull();
  });

  it('lässt eine Lage ohne Nummer und eine Nummer ohne Lage stehen', () => {
    expect(wohnungsnummerVorDerLage('EG rechts')).toBeNull();
    expect(wohnungsnummerVorDerLage('Wohnung 15')).toBeNull();
    expect(wohnungsnummerVorDerLage('12 Zimmer')).toBeNull();
    expect(wohnungsnummerVorDerLage('3-Zimmer-Wohnung, 2. OG links')).toBeNull();
    expect(wohnungsnummerVorDerLage('4-Zimmer EG')).toBeNull();
    expect(wohnungsnummerVorDerLage(null)).toBeNull();
  });
});

describe('Die Erläuterung eines Vordrucks', () => {
  it('erkennt die Erläuterung aus dem Lauf vom 2026-10-09', () => {
    expect(istVordruckerlaeuterung('nicht spezifiziert (Vorderhaus, Seitenflügel, Queregebäude, Stockwerk, rechts, links, Mitte)')).toBe(true);
    expect(istVordruckerlaeuterung('(Vorderhaus, Seitenflügel, Stockwerk)')).toBe(true);
    expect(istVordruckerlaeuterung('Hinterhaus, Seitenflügel rechts')).toBe(false);
    expect(istVordruckerlaeuterung('Vorderhaus, 3. Stockwerk links')).toBe(false);
  });

  it('hält eine echte Lage nicht dafür', () => {
    expect(istVordruckerlaeuterung('Vorderhaus 2. OG links')).toBe(false);
    expect(istVordruckerlaeuterung('EG rechts')).toBe(false);
    expect(istVordruckerlaeuterung(null)).toBe(false);
  });
});
