// Die Kopfzeilen der eigenen Abrechnung, die nie klar wurden. ADR 0456,
// Issue #1531.
//
// Gemessen am 2026-11-03 ueber die archivierten Testlaeufe: Erstellt am,
// Einheiten im Objekt, Flaeche der Einheit und Personen im Objekt standen auf
// dem Pruefbildschirm ohne Stelle auf dem Blatt und damit immer auf
// "prüfen". Nachgebaut ohne Personenbezug.

import { describe, expect, it } from 'vitest';
import { feldsuchen, type Wort } from '../verankerung.ts';
import { findeFundstellen, type Block, type Dokumentseite } from '../bloecke.ts';
import { BESCHRIFTUNG_JE_BOGEN } from '../beschriftung.ts';

function woerter(text: string): Wort[] {
  return [...text.matchAll(/\s*\S+/g)].map((t) => ({ text: t[0], confidence: 0.98, startIndex: t.index }));
}

function block(inhalt: string, i: number): Block {
  return { content: inhalt, type: 'text', topLeftX: 100, topLeftY: 100 + i * 40, bottomRightX: 700, bottomRightY: 130 + i * 40 };
}

function blatt(zeilen: string[]): Dokumentseite[] {
  const text = zeilen.join('\n\n');
  return [{
    nummer: 1, beleg_id: 'blatt', ausrichtung: 1,
    inhalt: {
      markdown: text, confidenceScores: { wordConfidenceScores: woerter(text) },
      dimensions: { width: 1000, height: 2000, dpi: 200 }, blocks: zeilen.map(block),
    },
  }];
}

const ZEILEN = [
  'Hausverwaltung Beispiel GbR',
  'Fällig am 30.06.2025',
  'Stuttgart, den 30.06.2025',
  'Betriebskostenabrechnung 01.01.2024 – 31.12.2024',
  'Ihre Wohnfläche 72,50 m2',
  'Anzahl Wohnungen: 6',
  'Personen im Haus: 9,25',
  'Ihre Miteigentumsanteile 207,00',
];
const BLATT = blatt(ZEILEN);
const ORTSWAHL = { beschriftung: BESCHRIFTUNG_JE_BOGEN.eigene_abrechnung, fremdeSeiten: new Set<number>() };

const GELESEN = {
  dokumentart: 'eigene_abrechnung',
  erstellt_am: '2025-06-30',
  erstellt_am_fundstelle: 'Stuttgart, den 30.06.2025',
  bezugsgroesse_einheit: '72,50',
  bezugsgroesse_einheit_fundstelle: 'Ihre Wohnfläche 72,50 m2',
  einheiten_gesamt: '6',
  einheiten_gesamt_fundstelle: 'Anzahl Wohnungen: 6',
  gesamt_personen: '9,25',
  gesamt_personen_fundstelle: 'Personen im Haus: 9,25',
  miteigentumsanteile_gesamt: null,
  miteigentumsanteil_einheit: '207,00',
  miteigentumsanteile_fundstelle: 'Ihre Miteigentumsanteile 207,00',
};

describe('Jede Kopfzeile der eigenen Abrechnung hat eine Stelle', () => {
  it('unter dem Schluessel, den der Pruefbildschirm nachschlaegt', () => {
    const stellen = findeFundstellen('eigene_abrechnung', GELESEN, BLATT, ORTSWAHL);
    expect(stellen.erstellt_am?.text).toBe('Stuttgart, den 30.06.2025');
    expect(stellen.bezugsgroesse_einheit?.text).toBe('Ihre Wohnfläche 72,50 m2');
    expect(stellen.einheiten_gesamt?.text).toBe('Anzahl Wohnungen: 6');
    expect(stellen.personen_gesamt?.text).toBe('Personen im Haus: 9,25');
    expect(stellen.miteigentumsanteil_einheit?.text).toBe('Ihre Miteigentumsanteile 207,00');
  });

  it('eine Zahl, die nicht im Ausschnitt steht, hat keinen Rahmen', () => {
    const verlesen = { ...GELESEN, einheiten_gesamt: '8', gesamt_personen: '9,5', bezugsgroesse_einheit: '72,05' };
    const stellen = findeFundstellen('eigene_abrechnung', verlesen, BLATT, ORTSWAHL);
    expect(stellen.einheiten_gesamt).toBeUndefined();
    expect(stellen.personen_gesamt).toBeUndefined();
    expect(stellen.bezugsgroesse_einheit).toBeUndefined();
  });

  it('ohne Ausschnitt sucht sich eine kurze Zahl nicht auf der Seite', () => {
    const alt = { ...GELESEN, einheiten_gesamt_fundstelle: null, gesamt_personen_fundstelle: null };
    const stellen = findeFundstellen('eigene_abrechnung', alt, BLATT, ORTSWAHL);
    expect(stellen.einheiten_gesamt).toBeUndefined();
    expect(stellen.personen_gesamt).toBeUndefined();
  });

  it('die Anteile des Hauses haben keinen Rahmen am Ausschnitt der Einheit', () => {
    const beide = { ...GELESEN, miteigentumsanteile_gesamt: '1.000,00' };
    const stellen = findeFundstellen('eigene_abrechnung', beide, BLATT, ORTSWAHL);
    expect(stellen.miteigentumsanteile_gesamt).toBeUndefined();
    expect(stellen.miteigentumsanteil_einheit?.text).toBe('Ihre Miteigentumsanteile 207,00');
  });

  it('teilen sie sich eine Zeile, bekommen beide denselben Rahmen', () => {
    const zeile = 'Miteigentumsanteile 207,00 von 1.000,00';
    const beide = {
      ...GELESEN, miteigentumsanteile_gesamt: '1.000,00', miteigentumsanteile_fundstelle: zeile,
    };
    const stellen = findeFundstellen('eigene_abrechnung', beide, blatt([...ZEILEN, zeile]), ORTSWAHL);
    expect(stellen.miteigentumsanteile_gesamt?.text).toBe(zeile);
    expect(stellen.miteigentumsanteil_einheit?.text).toBe(zeile);
  });

  it('das Datum einer aelteren Lesung sucht sich in der Schreibweise des Blattes, neben seiner Beschriftung', () => {
    const alt: Record<string, unknown> = { ...GELESEN };
    delete alt.erstellt_am_fundstelle;
    const stellen = findeFundstellen('eigene_abrechnung', alt, BLATT, ORTSWAHL);
    expect(stellen.erstellt_am?.text).toBe('Stuttgart, den 30.06.2025');
  });

  it('eine aeltere Lesung ohne die neuen Fundstellen sucht keine der Zahlen', () => {
    const alt = {
      dokumentart: 'eigene_abrechnung', einheiten_gesamt: '6', gesamt_personen: '9,25', bezugsgroesse_einheit: null,
    };
    const stellen = findeFundstellen('eigene_abrechnung', alt, BLATT, ORTSWAHL);
    expect(stellen.einheiten_gesamt).toBeUndefined();
    expect(stellen.personen_gesamt).toBeUndefined();
    expect(feldsuchen('eigene_abrechnung', alt).map((f) => f.schluessel)).toContain('einheiten_gesamt');
  });
});
