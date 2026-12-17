// Die Fundstelle der IBAN, wenn das Modell nur die Beschriftung nennt.
// Issue #920, ADR 0392.
//
// Am 2026-10-08 nannte die Lesung eines Vertrags als Fundstelle der IBAN die
// Beschriftung „Bankverbindung: IBAN“, die Nummer stand eine Zeile darunter.
// Die IBAN traegt die Stuetze `kompakt`: sie muss im Ausschnitt stehen, und so
// galt sie als nicht gefunden und bekam keinen Rahmen. Nachgebaut ohne
// Personenbezug; die IBAN ist die bekannte Beispielnummer.

import { describe, expect, it } from 'vitest';
import { verankereGelesenes, verankereSelbst, type Wort } from '../verankerung.ts';
import { findeFundstellen, type Block, type Dokumentseite } from '../bloecke.ts';

const IBAN = 'DE89370400440532013000';

const ZEILEN = [
  '§ 4 Miete',
  'Die Miete ist monatlich im Voraus zu zahlen.',
  'Bankverbindung: IBAN',
  'DE89 3704 0044 0532 0130 00',
  'Kontoinhaber: Erika Beispiel',
];
const TEXT = ZEILEN.join('\n\n');

function woerter(text: string): Wort[] {
  return [...text.matchAll(/\s*\S+/g)].map((t) => ({ text: t[0], confidence: 0.98, startIndex: t.index }));
}

function block(inhalt: string, i: number): Block {
  return { content: inhalt, type: 'text', topLeftX: 100, topLeftY: 100 + i * 40, bottomRightX: 700, bottomRightY: 130 + i * 40 };
}

const SEITE = { markdown: TEXT, confidenceScores: { wordConfidenceScores: woerter(TEXT) } };
const DOKUMENT: Dokumentseite[] = [{
  nummer: 1, beleg_id: 'vertrag', ausrichtung: 1,
  inhalt: { ...SEITE, dimensions: { width: 1000, height: 2000, dpi: 200 }, blocks: ZEILEN.map(block) },
}];

const GELESEN = { dokumentart: 'mietvertrag', mieter_iban: IBAN, mieter_iban_fundstelle: 'Bankverbindung: IBAN' };

describe('Die IBAN sucht sich selbst, wenn der Ausschnitt sie nicht traegt', () => {
  it('findet die Nummer mit Leerzeichen auf dem Blatt', () => {
    const v = verankereSelbst(TEXT, woerter(TEXT), IBAN);
    expect(v.gefunden).toBe(true);
    expect(TEXT.slice(v.von as number, v.bis as number)).toBe('DE89 3704 0044 0532 0130 00');
  });

  it('verankert die IBAN, obwohl die Fundstelle nur die Beschriftung ist', () => {
    const v = verankereGelesenes('mietvertrag', GELESEN, [SEITE]);
    expect(v.mieter_iban.gefunden).toBe(true);
    expect(TEXT.slice(v.mieter_iban.von as number, v.mieter_iban.bis as number)).toBe('DE89 3704 0044 0532 0130 00');
  });

  it('gibt der IBAN einen Rahmen, auf der Nummer und nicht auf der Beschriftung', () => {
    const stellen = findeFundstellen('mietvertrag', GELESEN, DOKUMENT);
    expect(stellen.mieter_iban?.text).toBe('DE89 3704 0044 0532 0130 00');
  });

  it('findet keine IBAN, die nicht auf dem Blatt steht', () => {
    const fremd = { ...GELESEN, mieter_iban: 'DE02120300000000202051' };
    expect(verankereGelesenes('mietvertrag', fremd, [SEITE]).mieter_iban.gefunden).toBe(false);
    expect(findeFundstellen('mietvertrag', fremd, DOKUMENT).mieter_iban).toBeUndefined();
  });

  it('nimmt sie nie aus einer laengeren Zeichenkette', () => {
    const laenger = 'Referenz XDE89370400440532013000Y';
    expect(verankereSelbst(laenger, woerter(laenger), IBAN).gefunden).toBe(false);
  });

  it('sucht keinen kurzen Wert so: eine Postleitzahl steht auf jeder Seite irgendwo', () => {
    expect(verankereSelbst('70619 Stuttgart', [], '70619').gesucht).toBe(false);
  });
});
