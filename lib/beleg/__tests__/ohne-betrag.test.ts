import { describe, expect, it } from 'vitest';
import { ohneBetragTrotzGeld } from '../ohne-betrag.ts';

/* ADR 0497: eine Rechnung ohne jeden Betrag, obwohl ihr Text Geld nennt, wird
   noch einmal gelesen. Hier nur die Frage, ob; den Aufruf prueft
   tests/nochmal-ohne-betrag.test.ts. */

const LEER = {
  dokumentart: 'rechnung', bruttobetrag: null, nettobetrag: null, zahlbetrag: null,
  positionen: [{ bezeichnung: 'e-Check', betrag: null }], zwischensummen: [{ bezeichnung: 'Gesamtsumme', betrag: null }],
};
const TEXT = '| Gesamtsumme | 414,12 |';

describe('ohneBetragTrotzGeld', () => {
  it('bejaht eine Rechnung ohne Betrag, deren Text einen Geldbetrag nennt', () => {
    expect(ohneBetragTrotzGeld('rechnung', LEER, TEXT)).toBe(true);
  });

  it('verneint, sobald irgendein Betrag gelesen ist', () => {
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, bruttobetrag: '414,12' }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, nettobetrag: '348,00' }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, zahlbetrag: '414,12' }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, positionen: [{ betrag: '348,00' }] }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, zwischensummen: [{ betrag: '66,12' }] }, TEXT)).toBe(false);
  });

  it('verneint ein Folgeblatt ohne Geld im Text', () => {
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'Seite 2 von 3, Lieferzeitraum 29.07.2026, Menge 6,0 ST')).toBe(false);
  });

  it('verneint Prozentsaetze, Mengen und Nullbetraege ohne Geld', () => {
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'MwSt 19,00 %')).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'Menge 6,00 Std')).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'Rabatt 0,00 EUR')).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'Netto 19,00 % MwSt')).toBe(false);
  });

  it('nimmt Betraege ohne Tausenderpunkt und mit Euro-Zeichen', () => {
    expect(ohneBetragTrotzGeld('rechnung', LEER, 'Gesamtbetrag 1234,56')).toBe(true);
    expect(ohneBetragTrotzGeld('rechnung', LEER, '| e-Check | 348,00 € |')).toBe(true);
  });

  it('verneint Arten ohne Betrag und andere Fragebogen', () => {
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, dokumentart: 'informationsblatt' }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, dokumentart: 'leistungsnachweis' }, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('mietvertrag', LEER, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('messdienstabrechnung', LEER, TEXT)).toBe(false);
  });

  it('nimmt die anderen Arten, die einen Betrag tragen', () => {
    for (const art of ['abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag', 'mahnung']) {
      expect(ohneBetragTrotzGeld('rechnung', { ...LEER, dokumentart: art }, TEXT)).toBe(true);
    }
  });

  it('liest Tausenderpunkte und leere Zeichenketten', () => {
    expect(ohneBetragTrotzGeld('rechnung', { ...LEER, bruttobetrag: '  ' }, 'Summe 1.234,56 EUR')).toBe(true);
  });

  it('verneint, was keine Lesung ist', () => {
    expect(ohneBetragTrotzGeld('rechnung', null, TEXT)).toBe(false);
    expect(ohneBetragTrotzGeld('rechnung', 'text', TEXT)).toBe(false);
  });
});
