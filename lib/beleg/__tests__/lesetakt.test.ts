// Die reine Planung des Lesens: Fenster, Plaetze, Drossel. ADR 0489; #1647.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_ANTWORTFORM, ART_ANWEISUNG, ART_HOECHSTENS_ZEICHEN } from '../art.ts';
import { restzeit } from '../restzeit.ts';
import {
  GRENZEN_DES_ANBIETERS, GRENZEN_DES_SERVERS, HALBIEREN_HOECHSTENS_ALLE_MS, WACHSEN_FRUEHESTENS_NACH_MS,
  grenzeDesKontos, nachAbsage, nachErfolg, naechsterPlatz, tokenschaetzung, wannFrei,
  type Belegt, type Wunsch,
} from '../lesetakt.ts';

describe('Die Grenzen an einer Stelle', () => {
  it('sind die des Anbieters vom 2026-11-10', () => {
    expect(GRENZEN_DES_ANBIETERS).toEqual({
      ocr_seiten_je_minute: 1250,
      text_tokens_je_minute: 500_000,
      text_anfragen_je_sekunde: 16.67,
      datei_hoechstens_bytes: 100_000_000,
    });
  });

  it('haelt die Uploadgrenze unter der Dateigrenze des Anbieters, auch als Text verschickt', () => {
    const quelle = readFileSync('lib/server/belege.ts', 'utf8');
    const upload = Number(/const HOECHSTGROESSE = ([\d_]+);/.exec(quelle)?.[1].replaceAll('_', ''));
    expect(upload).toBeGreaterThan(0);
    // Base64 macht aus drei Bytes vier Zeichen.
    expect(Math.ceil(upload / 3) * 4).toBeLessThan(GRENZEN_DES_ANBIETERS.datei_hoechstens_bytes);
  });

  it('nennt die eigenen Grenzen des Servers', () => {
    expect(GRENZEN_DES_SERVERS).toEqual({ blaetter_zugleich: 32, bytes_zugleich: 48 * 1024 * 1024 });
  });
});

describe('Das Fenster (wannFrei)', () => {
  const MINUTE = 60_000;

  it('laesst gehen, was passt, und ein leeres Fenster nimmt auch zu viel', () => {
    expect(wannFrei([], 2000, 1250, MINUTE, 1000)).toBe(1000);
    expect(wannFrei([{ am: 0, menge: 1000 }], 250, 1250, MINUTE, 1000)).toBe(1000);
  });

  it('wartet, bis genug Altes herausgefallen ist', () => {
    const fenster = [{ am: 0, menge: 1000 }, { am: 10_000, menge: 200 }];
    // 1200 belegt, 100 mehr passt nicht; nach dem ersten Eintrag bleiben 200.
    expect(wannFrei(fenster, 100, 1250, MINUTE, 20_000)).toBe(MINUTE);
    // 1100 mehr passt erst, wenn beide heraus sind.
    expect(wannFrei(fenster, 1100, 1250, MINUTE, 20_000)).toBe(10_000 + MINUTE);
  });

  it('zaehlt nur die Spanne', () => {
    expect(wannFrei([{ am: 0, menge: 1250 }], 1, 1250, MINUTE, MINUTE)).toBe(MINUTE);
    expect(wannFrei([{ am: 0, menge: 15 }], 1, 16.67, 1000, 500)).toBe(500);
    expect(wannFrei(Array.from({ length: 16 }, (_, i) => ({ am: i * 10, menge: 1 })), 1, 16.67, 1000, 500)).toBe(1000);
  });
});

describe('Die Plaetze (naechsterPlatz)', () => {
  const kap = { blaetter: 4, bytes: 100 };
  const w = (nr: number, konto: string, bytes = 10): Wunsch => ({ nr, konto, bytes });
  const belegt = (eintraege: [string, number, number][]) => new Map<string, Belegt>(eintraege.map(([k, b, y]) => [k, { blaetter: b, bytes: y }]));

  it('gibt einem Konto alles, solange kein anderes wartet', () => {
    expect(naechsterPlatz([w(5, 'a')], belegt([['a', 3, 30]]), kap)).toEqual(w(5, 'a'));
    expect(naechsterPlatz([w(5, 'a')], belegt([['a', 4, 40]]), kap)).toBeNull();
  });

  it('gibt keinem Konto mehr als die Haelfte, solange ein anderes wartet', () => {
    // a haelt zwei von vier, b wartet: a bekommt keinen dritten, b den naechsten.
    expect(naechsterPlatz([w(1, 'a'), w(2, 'b')], belegt([['a', 2, 20]]), kap)).toEqual(w(2, 'b'));
    // a haelt schon drei (bevor b kam): es behaelt sie, bekommt aber keinen mehr.
    expect(naechsterPlatz([w(1, 'a'), w(2, 'b')], belegt([['a', 3, 30]]), kap)).toEqual(w(2, 'b'));
    expect(naechsterPlatz([w(1, 'a'), w(2, 'b')], belegt([['a', 3, 30], ['b', 1, 10]]), kap)).toBeNull();
    // Beide bei der Haelfte: niemand mehr, bis einer frei wird.
    expect(naechsterPlatz([w(1, 'a'), w(2, 'b')], belegt([['a', 2, 20], ['b', 2, 20]]), kap)).toBeNull();
    expect(grenzeDesKontos({ blaetter: 32, bytes: 64 }, true)).toEqual({ blaetter: 16, bytes: 32 });
    expect(grenzeDesKontos({ blaetter: 1, bytes: 64 }, true).blaetter).toBe(1);
  });

  it('nimmt das Konto mit den wenigsten, bei gleich vielen den aeltesten Wunsch', () => {
    expect(naechsterPlatz([w(1, 'a'), w(2, 'b'), w(3, 'c')], belegt([['a', 1, 10]]), kap)).toEqual(w(2, 'b'));
    expect(naechsterPlatz([w(4, 'a'), w(2, 'b')], belegt([]), kap)).toEqual(w(2, 'b'));
  });

  it('haelt die Bytes, laesst aber eine grosse Datei allein gehen und von kleinen nicht ueberholen', () => {
    expect(naechsterPlatz([w(1, 'a', 70)], belegt([['a', 1, 40]]), kap)).toBeNull();
    // Niemand liest: auch eine Datei ueber der Grenze geht.
    expect(naechsterPlatz([w(1, 'a', 500)], belegt([]), kap)).toEqual(w(1, 'a', 500));
    // b wartet mit einer grossen Datei vor a: a ueberholt nicht.
    expect(naechsterPlatz([w(1, 'b', 90), w(2, 'a', 5)], belegt([['a', 1, 40]]), kap)).toBeNull();
  });
});

describe('Die Drossel nach einer Absage', () => {
  it('halbiert, nicht zweimal fuer dieselbe Ursache, und waechst danach wieder', () => {
    let d = { blaetter: 32, gedrosselt_am: null as number | null };
    d = nachAbsage(d, 1000);
    expect(d).toEqual({ blaetter: 16, gedrosselt_am: 1000 });
    expect(nachAbsage(d, 1000 + HALBIEREN_HOECHSTENS_ALLE_MS - 1)).toBe(d);
    d = nachAbsage(nachAbsage(nachAbsage(nachAbsage(nachAbsage(d, 20_000), 40_000), 60_000), 80_000), 100_000);
    expect(d.blaetter).toBe(1);
    expect(nachErfolg(d, 32, 100_000 + WACHSEN_FRUEHESTENS_NACH_MS - 1)).toBe(d);
    expect(nachErfolg(d, 32, 100_000 + WACHSEN_FRUEHESTENS_NACH_MS).blaetter).toBe(2);
    expect(nachErfolg({ blaetter: 32, gedrosselt_am: null }, 32, 0).blaetter).toBe(32);
  });
});

describe('Die Schaetzung der Tokens', () => {
  it('liegt bei der laengsten Frage nach der Art ueber dem groessten gemessenen Aufruf', () => {
    // Der groesste Aufruf der Art in den gesicherten Lesungen vom 2026-11-10:
    // 21.604 Tokens hinein, 284 heraus.
    const laengste = ART_ANWEISUNG.length + ART_HOECHSTENS_ZEICHEN + JSON.stringify(ART_ANTWORTFORM.schema).length;
    expect(tokenschaetzung(laengste)).toBeGreaterThan(21_604 + 284);
    expect(tokenschaetzung(0)).toBe(1500);
  });
});

describe('Die Restzeit eines kleinen Stapels (ADR 0489, Punkt 8)', () => {
  it('nennt eine Zahl, sobald die Haelfte des Laufs fertig ist, auch wenn mehr zugleich gelesen werden', () => {
    const jetzt = Date.parse('2026-11-11T12:00:00Z');
    const vor = (s: number) => new Date(jetzt - s * 1000).toISOString();
    // Zehn Blaetter, fuenf fertig, 32 zugleich moeglich.
    const blaetter = Array.from({ length: 10 }, (_, i) => ({ hochgeladen: vor(200), erledigt: i < 5 ? vor(100 - i * 20) : null }));
    const eingabe = { zustand: 'lesen' as const, blaetter, abgeschickt: vor(150), noch_nachzulesen: 0, jetzt, gleichzeitig: 32 };
    expect(restzeit(eingabe)).not.toBeNull();
    // Vier fertig sind weniger als die Haelfte: noch keine Zahl.
    expect(restzeit({ ...eingabe, blaetter: blaetter.map((b, i) => (i === 4 ? { ...b, erledigt: null } : b)) })).toBeNull();
  });
});
