// Ein zweites Schreiben in derselben Datei (ADR 0219, aus Issue #460).
//
// Die beiden Faelle vom 2026-09-29, nachgebaut mit erfundenen Namen und
// Anschriften: ein Vertrag, dessen Datei als letzte Seite einen eigenen Brief
// traegt, und eine Datei mit zwei Briefen verschiedener Jahre. Aufbau,
// Reihenfolge und Daten sind die gemessenen.

import { describe, expect, it } from 'vitest';
import { hinweisAufZweitesSchreiben, zweitesSchreiben, type Textseite } from '@/lib/beleg/schreiben';

const vertragsseite = (n: number, von: number) => [
  `# § ${n} Mietsache`,
  'Vermietet werden im 1. Geschoss mitte des Hauses Gruenleswiesen 21 in 70619 Musterstadt.',
  `Seite ${n} von ${von}`,
].join('\n\n');

const briefNachUmzug = [
  'Anna Meier',
  'Amselweg 3',
  '12345 Musterstadt',
  '',
  'Frau Erika Beispiel',
  'Gruenleswiesen 21',
  '70619 Musterstadt',
  '',
  '26.11.2025',
  '',
  '# **Einheit 1. OG | Erhöhung Ihrer Kaution**',
  '',
  'Sehr geehrte Frau Beispiel,',
  '',
  'im Zuge Ihres Umzuges in die Einheit im 1. OG zum 21.11.2025 ist eine neue Kaution von 2.670 € zu erbringen.',
  '',
  'Freundliche Grüße',
  'Anna Meier',
].join('\n');

function seiten(texte: string[], datei = 'datei-1'): Textseite[] {
  return texte.map((text, i) => ({ nummer: i + 1, datei, text }));
}

describe('Ein zweites Schreiben in derselben Datei', () => {
  it('findet den Brief hinter der letzten Vertragsseite', () => {
    const doc = seiten([vertragsseite(1, 3), vertragsseite(2, 3), vertragsseite(3, 3), briefNachUmzug]);
    expect(zweitesSchreiben(doc)).toEqual({ seite: 4, datum: '26.11.2025' });
  });

  it('findet das zweite von zwei Briefen, auch mit Ort vor dem Datum', () => {
    const erster = [
      'Anna Meier ♦ Amselweg 3 ♦ 12345 Musterstadt',
      'Frau Erika Beispiel',
      '28.10.2025',
      'Bestätigung der Miethöhe',
      'Sehr geehrte Frau Beispiel,',
      'wir bestätigen Ihnen die monatliche Miete: Kaltmiete 340,00 €, Vorauszahlung 95,00 €.',
      'Freundliche Grüße',
      'Anna Meier',
    ].join('\n\n');
    const zweiter = [
      'Anna Meier',
      'Amselweg 3, 12345 Musterstadt',
      'Erika Beispiel',
      'Gruenleswiesen 21',
      'Musterstadt, 26.03.2019',
      '**Mieterhöhung**',
      'Guten Tag Familie Beispiel,',
      'die Miete ab **01. Juli 2019** beträgt **€ 340,00** zusätzlich Betriebskosten.',
      'Mit freundlichem Gruß',
    ].join('\n\n');
    expect(zweitesSchreiben(seiten([erster, zweiter]))).toEqual({ seite: 2, datum: '26.03.2019' });
  });

  it('sagt nichts zu einem Brief, der auf der zweiten Seite weitergeht', () => {
    const eins = ['Anna Meier', '12.05.2025', 'Sehr geehrte Frau Beispiel,', 'wie besprochen'].join('\n\n');
    const zwei = ['und zum Schluss noch dies.', 'Mit freundlichen Grüßen', 'Anna Meier'].join('\n\n');
    expect(zweitesSchreiben(seiten([eins, zwei]))).toBeNull();
  });

  it('verlangt, dass das erste Schreiben zu Ende ist', () => {
    // Seite 1 von 8 ist keine letzte Seite. Steht auf Seite 2 eine Anrede mit
    // Datum, ist das kein Beweis fuer ein zweites Schreiben.
    const zwei = ['Stand 01.01.2020', 'Sehr geehrte Mieterin, sehr geehrter Mieter,', 'die Hausordnung gilt.'].join('\n\n');
    expect(zweitesSchreiben(seiten([vertragsseite(1, 8), zwei]))).toBeNull();
  });

  it('verlangt ein Datum vor der Anrede', () => {
    const ohneDatum = ['Anna Meier', 'Sehr geehrte Frau Beispiel,', 'kurz zur Kaution.'].join('\n\n');
    expect(zweitesSchreiben(seiten([vertragsseite(1, 1), ohneDatum]))).toBeNull();
  });

  it('bleibt innerhalb einer Datei: der Uebergang zwischen zwei Dateien ist eine andere Frage', () => {
    const doc: Textseite[] = [
      { nummer: 1, datei: 'datei-1', text: vertragsseite(1, 1) },
      { nummer: 2, datei: 'datei-2', text: briefNachUmzug },
    ];
    expect(zweitesSchreiben(doc)).toBeNull();
  });

  // Die Durchsicht vom 2026-09-29: eine Anlage des Vertrags und eine Antwort
  // auf das Schreiben davor sahen aus wie ein neuer Brief.
  it.each([
    ['die Hausordnung', '# Anlage 1: Hausordnung\n\nStand: 01.01.2012\n\nLiebe Mieterinnen und Mieter,\n\nein gutes Miteinander ...'],
    ['die Hausordnung ohne das Wort Anlage', '# Hausordnung\n\nStand: 01.01.2012\n\nLiebe Mieterinnen und Mieter,\n\nbitte beachten Sie ...'],
    ['das Uebergabeprotokoll', '# Wohnungsübergabeprotokoll\n\nÜbergabe am 30.09.2025\n\nLiebe Frau Beispiel,\n\nfolgende Zählerstände ...'],
  ])('nicht bei einer Anlage des Vertrags: %s', (_, anlage) => {
    const doc = seiten([vertragsseite(5, 6), vertragsseite(6, 6), anlage]);
    expect(zweitesSchreiben(doc)).toBeNull();
  });

  it('nicht bei einer Zustimmung, die auf das Schreiben davor antwortet', () => {
    const verlangen = [
      'Anna Meier',
      'Amselweg 3, 12345 Musterstadt',
      'Musterstadt, 15.03.2019',
      '**Mieterhöhungsverlangen**',
      'Sehr geehrte Frau Beispiel,',
      'die Miete soll ab dem 01.06.2019 monatlich 340,00 € betragen.',
      'Mit freundlichen Grüßen',
      'Anna Meier',
    ].join('\n\n');
    const zustimmung = [
      'Erika Beispiel',
      'Gruenleswiesen 21',
      'An Anna Meier',
      '**Zustimmung zu Ihrem Mieterhöhungsverlangen vom 15.03.2019**',
      'Sehr geehrte Frau Meier,',
      'hiermit stimme ich der Erhöhung zu.',
    ].join('\n\n');
    expect(zweitesSchreiben(seiten([verlangen, zustimmung]))).toBeNull();
  });

  it('wohl aber bei einem neuen Schreiben, das ein anderes Datum traegt, auch wenn es von Zustimmung spricht', () => {
    // Die Gegenprobe: die Zustimmung schliesst nur aus, wenn sie ein Datum
    // der Seite davor nennt.
    const bestaetigung = [
      'Anna Meier',
      '28.10.2025',
      'Sehr geehrte Frau Beispiel,',
      'danke für Ihre Zustimmung. Die Miete beträgt 340,00 €.',
      'Freundliche Grüße',
    ].join('\n\n');
    const neues = [
      'Anna Meier',
      '26.03.2019',
      '**Zustimmung erbeten: Mieterhöhung**',
      'Sehr geehrte Frau Beispiel,',
      'die Miete ab 01.07.2019 beträgt 340,00 €.',
    ].join('\n\n');
    expect(zweitesSchreiben(seiten([bestaetigung, neues]))).toEqual({ seite: 2, datum: '26.03.2019' });
  });

  it('prueft die erste Seite nie und kommt mit einer leeren Liste zurecht', () => {
    expect(zweitesSchreiben(seiten([briefNachUmzug]))).toBeNull();
    expect(zweitesSchreiben([])).toBeNull();
  });
});

describe('Der Hinweis dazu', () => {
  it('nennt die Seite und das Datum, fuer den Vertrag', () => {
    const b = hinweisAufZweitesSchreiben({ seite: 9, datum: '26.11.2025' }, 'mietvertrag');
    expect(b.text).toContain('Ab Seite 9 steht vermutlich ein eigenes Schreiben vom 26.11.2025.');
    expect(b.gewicht).toBe('leicht');
    expect(b.art).toBe('vertrag_zweites_schreiben');
    expect(b.herkunft).toBe('nur_auffaellig');
    expect(b.text).not.toMatch(/\bBlatt\b|\bWohnung\b/);
  });

  it('sagt bei der Mietanpassung, dass die Betraege aus beiden stammen koennen', () => {
    const b = hinweisAufZweitesSchreiben({ seite: 2, datum: null }, 'mietanpassung');
    expect(b.art).toBe('anpassung_zweites_schreiben');
    expect(b.text).toContain('Ab Seite 2 steht vermutlich ein eigenes Schreiben.');
    expect(b.text).toContain('aus beiden Schreiben');
  });
});
