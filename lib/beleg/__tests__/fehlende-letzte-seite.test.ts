// Wann eine fehlende letzte Seite eines Bescheids nicht anhaelt. ADR 0513,
// Issue #1746. Die Seitentexte sind erfunden; sie tragen nur, was die Regel
// liest. Dass die Regel angeschlossen ist, zeigt tests/rechnung-ohne-karte.test.ts.

import { describe, expect, it } from 'vitest';
import {
  entbehrlicheSeiten, fehlenNurDieLetzten, istBescheid, kommtOhneLetzteSeiteInFrage, summeGehtAuf,
  verweistAufWeitereBetraege,
} from '../fehlende-letzte-seite.ts';
import { fehlendeSeiten } from '../zusammenfuegen.ts';
import { satzZu } from '../../meldungen.ts';

const ERSTE = 'Stadt Musterhausen\nGrundsteuerjahresbescheid 2026\nSeite 1 von 2\n'
  + 'Grundsteuer B 01.01.-31.12.26 312,40\nFestgesetzt durch diesen Bescheid: 312,40\n'
  + '- Rechtsbehelfsbelehrung, Bankverbindung, Erläuterungen siehe Rückseite -\nTelefonnummern: siehe Rückseite';

const KLAR = { art: 'gebuehrenbescheid', betragKlar: true, betragCent: 31_240, zeilenbetraege: [31_240] };

describe('Die vier Bedingungen zusammen (ADR 0513)', () => {
  it('ein Bescheid „Seite 1 von 2“, Summe geht auf: Seite 2 ist nicht noetig', () => {
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE] })).toEqual([2]);
  });

  it('mehrere letzte Seiten, auch aus einer Datei mit zwei Seiten', () => {
    const zwei = 'Seite 1 von 4\nGrundsteuer 100,00\f Seite 2 von 4\nAbfall 50,00';
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [zwei], betragCent: 15_000, zeilenbetraege: [10_000, 5_000] })).toEqual([3, 4]);
  });

  it('eine Rechnung nie (Bedingung 1)', () => {
    expect(entbehrlicheSeiten({ ...KLAR, art: 'rechnung', seiten: [ERSTE] })).toBeNull();
    expect(entbehrlicheSeiten({ ...KLAR, art: null, seiten: [ERSTE] })).toBeNull();
  });

  it('nicht, wenn der Betrag nicht klar ist oder die Zeilen ihn nicht ergeben (Bedingung 2)', () => {
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE], betragKlar: false })).toBeNull();
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE], zeilenbetraege: [31_239] })).toBeNull();
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE], zeilenbetraege: [] })).toBeNull();
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE], betragCent: null })).toBeNull();
  });

  it('nicht, wenn eine Seite aus der Mitte oder vom Anfang fehlt (Bedingung 3)', () => {
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE.replace('Seite 1 von 2', 'Seite 2 von 8')] })).toBeNull();
    expect(entbehrlicheSeiten({ ...KLAR, seiten: ['Seite 1 von 3\nGrundsteuer 312,40', 'Seite 3 von 3\nHinweise'] })).toBeNull();
  });

  it('nicht, wenn eine Seite auf weitere Betraege zeigt (Bedingung 4)', () => {
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [`${ERSTE}\nÜbertrag 312,40`] })).toBeNull();
  });

  it('nichts, wenn nichts fehlt', () => {
    expect(entbehrlicheSeiten({ ...KLAR, seiten: [ERSTE, 'Seite 2 von 2\nHinweise'] })).toBeNull();
  });
});

describe('Bedingung 1: nur Bescheide', () => {
  it.each([
    ['gebuehrenbescheid', true], ['rechnung', false], ['abschlagsrechnung', false], ['versicherungsbeitrag', false],
    [null, false], [undefined, false],
  ] as const)('%s', (art, erwartet) => {
    expect(istBescheid(art)).toBe(erwartet);
  });
});

describe('Bedingung 2: die Summenprobe', () => {
  it('auf den Cent, ohne Toleranz', () => {
    expect(summeGehtAuf([47_990, 11_172, 5_160, 53_880], 118_202)).toBe(true);
    expect(summeGehtAuf([47_990, 11_172, 5_160, 53_880], 118_203)).toBe(false);
  });

  it('eine Zeile ohne Betrag laesst keine Probe zu', () => {
    expect(summeGehtAuf([31_240, null], 31_240)).toBe(false);
  });
});

describe('Bedingung 3: nur die letzten Seiten', () => {
  const letzte = (seiten: string[]) => fehlenNurDieLetzten(seiten, fehlendeSeiten(seiten));

  it('„1 von 3“ allein: 2 und 3', () => {
    expect(letzte(['Seite 1 von 3'])).toEqual([2, 3]);
  });

  it('„1 und 2 von 3“: 3', () => {
    expect(letzte(['Seite 1 von 3', 'Seite 2 von 3'])).toEqual([3]);
  });

  it('nicht, wenn vorne etwas fehlt', () => {
    expect(letzte(['Seite 2 von 3'])).toBeNull();
    expect(letzte(['Seite 3 von 3'])).toBeNull();
  });

  it('nicht, wenn in der Mitte etwas fehlt', () => {
    expect(letzte(['Seite 1 von 4', 'Seite 3 von 4'])).toBeNull();
  });

  it('nicht ohne Seitenzahlen auf jeder Seite (`zu_wenige`)', () => {
    expect(letzte(['Seite 1 von 3', 'ohne Zahl'])).toBeNull();
  });

  it('nicht bei einer Luecke zwischen fortlaufenden Nummern', () => {
    expect(letzte(['Seite 1', 'Seite 3'])).toBeNull();
  });

  it('nichts, wenn keine Luecke da ist', () => {
    expect(fehlenNurDieLetzten(['Seite 1 von 1'], null)).toBeNull();
  });
});

describe('Bedingung 4: kein Verweis auf weitere Betraege', () => {
  it.each([
    'Übertrag 312,40',
    'Uebertrag: 312,40',
    '- Fortsetzung siehe Seite 2 -',
    'Fortsetzung auf Seite 2',
    'Zwischensumme 312,40',
    'bitte wenden',
    'b.w.',
    'weitere Gebühren auf der Rückseite',
    'Gesamtbetrag siehe Rückseite',
    'Berechnung der Abgaben siehe Seite 2',
    'Summe auf der nächsten Seite',
  ])('„%s“ zeigt auf weitere Betraege', (satz) => {
    expect(verweistAufWeitereBetraege([`Seite 1 von 2\n${satz}`])).toBe(true);
  });

  it.each([
    '- Rechtsbehelfsbelehrung, Bankverbindung, Erläuterungen siehe Rückseite -',
    'Telefonnummern: siehe Rückseite',
    'Gegen diesen Bescheid kann Widerspruch erhoben werden.',
    'Festgesetzt durch diesen Bescheid: 312,40',
  ])('„%s“ nicht', (satz) => {
    expect(verweistAufWeitereBetraege([`Seite 1 von 2\n${satz}`])).toBe(false);
  });

  it('die Vorpruefung ohne Betraege haelt an einem Verweis', () => {
    expect(kommtOhneLetzteSeiteInFrage({ art: 'gebuehrenbescheid', seiten: [`${ERSTE}\nÜbertrag 312,40`] })).toBeNull();
    expect(kommtOhneLetzteSeiteInFrage({ art: 'gebuehrenbescheid', seiten: [ERSTE] })).toEqual([2]);
  });
});

describe('Der leise Satz (Kennung seite_entbehrlich)', () => {
  it.each([
    [[2], 'Seite 2 fehlt, für die Abrechnung ist sie nicht nötig.'],
    [[2, 3], 'Die Seiten 2 und 3 fehlen, für die Abrechnung sind sie nicht nötig.'],
    [[2, 3, 4, 5, 6, 7, 8], 'Die Seiten 2 bis 8 fehlen, für die Abrechnung sind sie nicht nötig.'],
  ])('%j', (seiten, satz) => {
    expect(satzZu('seite_entbehrlich', { blattseiten: seiten })).toBe(satz);
  });
});
