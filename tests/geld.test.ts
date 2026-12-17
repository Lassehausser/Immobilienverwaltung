// Umwandlung zwischen Eingabe und ganzen Cent.
//
// AGENTS.md Regel 1: Geldbetraege sind Ganzzahlen in Cent. Diese Datei haelt
// fest, was die Umwandlung mit welcher Eingabe macht. Weicht ein erwarteter
// Wert ab, ist das ein Fachlogikfehler oder eine neue Entscheidung, nie eine
// Testanpassung (Regel 5).
//
// Anlass: euroZuCent loeschte frueher jeden Punkt. Aus "89.90" wurden dadurch
// 8.990,00 Euro, still und um den Faktor hundert daneben. Die Zifferntastatur
// vieler Geraete liefert bei einem Betragsfeld einen Punkt, und aus einer PDF
// kopierte Betraege stehen oft so da.

import { describe, expect, it } from 'vitest';
import { centZuEuro, euroZuCent } from '@/lib/modell';
import { betragVomBlattZuCent } from '@/lib/geld-text';

describe('euroZuCent: deutsche Schreibweise mit Komma', () => {
  const faelle: Array<[string, number]> = [
    ['0,00', 0],
    ['1,00', 100],
    ['89,90', 8990],
    ['0,05', 5],
    ['0,5', 50],
    ['1.234,56', 123456],
    ['1.234.567,89', 123456789],
    ['-12,34', -1234],
    ['  42,00  ', 4200],
    ['1 234,56', 123456],
  ];
  for (const [eingabe, cent] of faelle) {
    it(`"${eingabe}" ergibt ${cent} Cent`, () => {
      expect(euroZuCent(eingabe)).toBe(cent);
    });
  }
});

describe('euroZuCent: Punkt als Dezimaltrennzeichen', () => {
  // Der Fehler, der diese Datei ausgeloest hat. Die vier Werte stammen aus
  // dem Befund und sind bindend.
  const faelle: Array<[string, number]> = [
    ['89.90', 8990],
    ['1234.56', 123456],
    ['1.2', 120],
    ['99.99', 9999],
    ['0.01', 1],
  ];
  for (const [eingabe, cent] of faelle) {
    it(`"${eingabe}" ergibt ${cent} Cent, nicht das Hundertfache`, () => {
      expect(euroZuCent(eingabe)).toBe(cent);
    });
  }
});

describe('euroZuCent: Punkt als Tausenderpunkt ohne Komma', () => {
  // Genau drei Ziffern hinter dem Punkt sind eindeutig ein Tausenderpunkt.
  it('"1.234" ergibt 1234 Euro', () => {
    expect(euroZuCent('1.234')).toBe(123400);
  });
  it('"1.234.567" ergibt 1234567 Euro', () => {
    expect(euroZuCent('1.234.567')).toBe(123456700);
  });
});

describe('euroZuCent: abgelehnte Eingaben', () => {
  // Ablehnung ist wichtiger als Rateversuche: eine abgelehnte Eingabe wird
  // von offenePunkte als fehlender Betrag gemeldet und sperrt das Speichern.
  const faelle = ['', '   ', 'abc', '12,345', '1.2345', '1,2,3', '12,,34', '1.234.56', ',', '.', '-', '12-34', '1e5'];
  for (const eingabe of faelle) {
    it(`"${eingabe}" wird abgelehnt`, () => {
      expect(euroZuCent(eingabe)).toBeNull();
    });
  }
});

describe('centZuEuro', () => {
  const faelle: Array<[number, string]> = [
    [0, '0,00'],
    [5, '0,05'],
    [8990, '89,90'],
    [123456, '1.234,56'],
    [-1234, '-12,34'],
    [100000000, '1.000.000,00'],
  ];
  for (const [cent, text] of faelle) {
    it(`${cent} Cent ergibt "${text}"`, () => {
      expect(centZuEuro(cent)).toBe(text);
    });
  }
});

describe('Hin und zurueck', () => {
  it('jeder Centbetrag ueberlebt den Umlauf', () => {
    for (const cent of [0, 1, 99, 100, 8990, 123456, 999999999]) {
      expect(euroZuCent(centZuEuro(cent))).toBe(cent);
    }
  });
});

// Seit dem 2026-10-02: ein Betrag vom Blatt mit Euro-Zeichen. Issue #586.
//
// Die Ablehnung oben bleibt, wie sie ist: euroZuCent liest, was ein Mensch
// tippt. Das Zeichen wird **vor** der Zahl abgestreift, und was danach
// uebrig bleibt, muss dieselbe strenge Probe bestehen.
describe('betragVomBlattZuCent: Euro-Zeichen davor oder dahinter', () => {
  const faelle: Array<[string, number]> = [
    ['118,51 EUR', 11851],
    ['0,00 EUR', 0],
    ['118,51 €', 11851],
    ['€ 340,00', 34000],
    ['EUR 1.234,56', 123456],
    ['970,00 Euro', 97000],
    ['118,51', 11851],
    ['89.90 EUR', 8990],
    ['-12,34 EUR', -1234],
  ];
  for (const [eingabe, cent] of faelle) {
    it(`"${eingabe}" ergibt ${cent} Cent`, () => {
      expect(betragVomBlattZuCent(eingabe)).toBe(cent);
    });
  }

  const abgelehnt: Array<string | null | undefined> = [
    null, undefined, '', 'EUR', '€', '12,345 EUR', '1.234.56 €', '1e5 EUR', '118,51 DM', '118,51 EUR EUR',
    'ca. 118,51 EUR', '118,51 EURO-Cent',
  ];
  for (const eingabe of abgelehnt) {
    it(`${JSON.stringify(eingabe)} wird abgelehnt`, () => {
      expect(betragVomBlattZuCent(eingabe)).toBeNull();
    });
  }

  it('laesst euroZuCent unberuehrt: ein Wort im Eingabefeld bleibt ein Fehler', () => {
    expect(euroZuCent('118,51 EUR')).toBeNull();
    expect(euroZuCent('0,00 EUR')).toBeNull();
  });
});
