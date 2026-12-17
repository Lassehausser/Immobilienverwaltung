// Der Ausschnitt, der in wenigen Zeichen vom Seitentext abweicht. ADR 0460,
// Issue #1531.
//
// Gemessen am 2026-11-03 ueber die archivierten Testlaeufe: wo ein Ausschnitt
// nicht woertlich zu finden war, hatte die Texterkennung Formelschreibweise
// eingestreut ("\(\bullet\)", "^{1}") oder das Modell ein, zwei Zeichen anders
// abgeschrieben. Nachgebaut ohne Personenbezug.

import { describe, expect, it } from 'vitest';
import { verankere, verankereGelesenes, verankereUnscharf, type Wort } from '../verankerung.ts';
import { findeFundstellen, type Block, type Dokumentseite } from '../bloecke.ts';

function woerter(text: string): Wort[] {
  return [...text.matchAll(/\s*\S+/g)].map((t) => ({ text: t[0], confidence: 0.98, startIndex: t.index }));
}

const OHNE = { wert: null, betrag: null };

describe('Formelschreibweise der Texterkennung', () => {
  it('uebergeht Formelklammern und Befehle', () => {
    const seite = 'als Vermieter,\n\\(\\bullet\\) vertreten durch Ernst Beispiel, Generalbevollmächtigter';
    expect(verankere(seite, woerter(seite), 'als Vermieter, vertreten durch Ernst Beispiel').gefunden).toBe(true);
  });

  it('laesst eine hochgestellte Fussnote samt Ziffer weg', () => {
    const seite = 'Grundpreis 01.10.2025 - 31.12.2025 92 Tage 98,04 € pro Jahr/365^{1} 24,71 €';
    expect(verankere(seite, [], 'pro Jahr/365 24,71 €').gefunden).toBe(true);
    expect(verankere(seite, [], 'pro Jahr/3651 24,71 €').gefunden).toBe(false);
  });

  it('behaelt den Inhalt einer Formel ohne geschweifte Klammern', () => {
    const seite = 'Die Heizkosten werden zu \\(70\\%\\) nach Verbrauch verteilt.';
    expect(verankere(seite, [], 'zu 70% nach Verbrauch').gefunden).toBe(true);
  });
});

describe('verankereUnscharf', () => {
  const SEITE = [
    'Zwischen Liselotte Beispiel, Musterstraße 5, 70567 Stuttgart als Vermieter,',
    'vertreten durch Ernst Beispiel, Generalbevollmichtigter',
    '4. die Kosten a) des Betriebs der zentralen Heizungsanlage',
    'Ihre Miete erhöht sich von derzeit 970 € auf künftig 1.160 €',
    'Wir bitten Sie unserem Mieterhöhungsverlangen zuzustimmen.',
  ].join('\n\n');
  const W = woerter(SEITE);

  it('findet einen langen Ausschnitt mit einem abweichenden Zeichen', () => {
    const v = verankereUnscharf(SEITE, W, 'vertreten durch Ernst Beispiel, Generalbevollmächtigter', OHNE);
    expect(v.gefunden).toBe(true);
    expect(v.weg).toBe('unscharf');
    expect(SEITE.slice(v.von as number, v.bis as number)).toBe('vertreten durch Ernst Beispiel, Generalbevollmichtigter');
    expect(v.minimum).toBe(0.98);
  });

  it('findet "die Kosten des Betriebs" ohne das "a)" des Blattes', () => {
    expect(verankereUnscharf(SEITE, W, 'die Kosten des Betriebs der zentralen Heizungsanlage', OHNE).gefunden).toBe(true);
  });

  it('nicht bei einem kurzen Ausschnitt, auch mit nur einer Abweichung', () => {
    // 28 Zeichen: einer duerfte abweichen, waere der Ausschnitt lang genug.
    expect(verankereUnscharf(SEITE, W, 'Ernst Beispiell, Generalbevo', OHNE).gefunden).toBe(false);
  });

  it('nicht, wenn eine Ziffer anders ist, auch wenn sonst alles stimmt', () => {
    expect(verankereUnscharf(SEITE, W, '5. die Kosten a) des Betriebs der zentralen Heizungsanlage', OHNE).gefunden).toBe(false);
    expect(verankereUnscharf(SEITE, W, '5.2 die Kosten des Betriebs der zentralen Heizungsanlage', OHNE).gefunden).toBe(false);
  });

  it('nicht bei mehr als sechs von hundert abweichenden Zeichen', () => {
    expect(verankereUnscharf(SEITE, W, 'vertreten durch Ernestine Beispielhaft, Generalbevollmächtigte', OHNE).gefunden).toBe(false);
  });

  it('ein Betrag muss als Zahl an der Stelle stehen', () => {
    const ausschnitt = 'Ihre Miete erhöht sich von derzeit 970 € auf kuenftig 1.160 €';
    expect(verankereUnscharf(SEITE, W, ausschnitt, { wert: '1.160,00', betrag: '1.160,00' }).gefunden).toBe(true);
    // Gerechnet, neu minus alt: so steht er nirgends.
    expect(verankereUnscharf(SEITE, W, ausschnitt, { wert: '190,00', betrag: '190,00' }).gefunden).toBe(false);
  });

  it('ein Datum muss in einer Schreibweise des Blattes an der Stelle stehen', () => {
    const ausschnitt = 'Wir bitten Sie, unserem Mieterhöhungsverlangen zuzustimmen.';
    expect(verankereUnscharf(SEITE, W, ausschnitt, OHNE).gefunden).toBe(true);
    expect(verankereUnscharf(SEITE, W, ausschnitt, { wert: '2015-05-23', betrag: null }).gefunden).toBe(false);
  });

  it('steht der Wert woertlich im Ausschnitt, muss er es auch an der Stelle', () => {
    const ausschnitt = 'Zwischen Liselotte Beispiell, Musterstraße 5, 70567 Stuttgart';
    expect(verankereUnscharf(SEITE, W, ausschnitt, OHNE).gefunden).toBe(true);
    expect(verankereUnscharf(SEITE, W, ausschnitt, { wert: 'Liselotte Beispiell', betrag: null }).gefunden).toBe(false);
  });
});

describe('Die genaue Stelle geht der ungefaehren vor, ueber alle Seiten', () => {
  const ungefaehr = 'Vermieter: Liselotte Beispiel, Musterstrase 5, 70567 Stuttgart';
  const genau = 'Vermieter: Liselotte Beispiel, Musterstraße 5, 70567 Stuttgart';
  const block = (inhalt: string): Block => ({ content: inhalt, type: 'text', topLeftX: 100, topLeftY: 100, bottomRightX: 700, bottomRightY: 130 });
  const seite = (nummer: number, text: string): Dokumentseite => ({
    nummer, beleg_id: `blatt${nummer}`, ausrichtung: 1,
    inhalt: { markdown: text, confidenceScores: { wordConfidenceScores: woerter(text) }, dimensions: { width: 1000, height: 2000, dpi: 200 }, blocks: [block(text)] },
  });
  // Der Wert steht so auf keiner Seite; sonst faende ihn schon der Rueckfall auf den Wert.
  const GELESEN = { dokumentart: 'mietvertrag', vermieter: 'L. Beispiel', vermieter_fundstelle: genau };

  it('der Rahmen liegt auf Seite 2, wo der Ausschnitt woertlich steht', () => {
    const stellen = findeFundstellen('mietvertrag', GELESEN, [seite(1, ungefaehr), seite(2, genau)]);
    expect(stellen.vermieter?.seite).toBe(2);
  });

  it('die Verankerung ebenso', () => {
    const v = verankereGelesenes('mietvertrag', GELESEN, [seite(1, ungefaehr).inhalt, seite(2, genau).inhalt]);
    expect(v.vermieter.weg).toBe('ausschnitt');
  });

  it('steht er nirgends woertlich, nimmt der Rahmen die ungefaehre Stelle', () => {
    const stellen = findeFundstellen('mietvertrag', GELESEN, [seite(1, ungefaehr)]);
    expect(stellen.vermieter?.seite).toBe(1);
    expect(verankereGelesenes('mietvertrag', GELESEN, [seite(1, ungefaehr).inhalt]).vermieter.weg).toBe('unscharf');
  });
});
