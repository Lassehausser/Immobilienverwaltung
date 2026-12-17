// Wohin der Rahmen zeigt, seit dem 2026-10-30 fuer jeden Fragebogen (ADR 0445, Issue
// #1240, Lasse 2026-10-29). Steht derselbe Wert mehrmals im Dokument: das
// erste Vorkommen mit der Beschriftung in der Zeile, sonst das erste. Den
// Mietvertrag pruefen die Faelle in tests/rahmen-im-vertrag.test.ts.

import { describe, expect, it } from 'vitest';
import { findeFundstellen, type Block, type Blockseite, type Dokumentseite } from '@/lib/beleg/bloecke';
import { BESCHRIFTUNG_JE_BOGEN } from '@/lib/beleg/beschriftung';
import type { Lesebogen } from '@/lib/beleg/weiche';
import type { Wort } from '@/lib/beleg/verankerung';

function woerter(text: string, schwach: Record<string, number> = {}): Wort[] {
  return [...text.matchAll(/\s*\S+/g)].map((t) => ({
    text: t[0], confidence: schwach[t[0].trim()] ?? 1, startIndex: t.index,
  }));
}

/** Eine Seite, je Zeile ein Block, untereinander. */
function seite(zeilen: string[], schwach: Record<string, number> = {}): Blockseite {
  const text = zeilen.join('\n');
  const bloecke: Block[] = zeilen.map((z, i) => ({
    content: z, type: 'text', topLeftX: 100, topLeftY: 100 + i * 100, bottomRightX: 900, bottomRightY: 160 + i * 100,
  }));
  return {
    markdown: text,
    confidenceScores: { wordConfidenceScores: woerter(text, schwach) },
    dimensions: { width: 1000, height: 2000, dpi: 200 },
    blocks: bloecke,
  };
}

const dokument = (...seiten: Blockseite[]): Dokumentseite[] =>
  seiten.map((inhalt, i) => ({ nummer: i + 1, beleg_id: 'dokument', ausrichtung: 1, inhalt }));

/** Die Ortswahl, wie lib/server/blatt.ts sie fuer einen Fragebogen ausser dem Mietvertrag setzt. */
const wahl = (bogen: Lesebogen) => ({ beschriftung: BESCHRIFTUNG_JE_BOGEN[bogen], fremdeSeiten: new Set<number>() });

describe('Betriebskostenabrechnung: Abrechnungs- und Nutzungszeitraum mit demselben Wortlaut', () => {
  // Nicos Fall vom 2026-10-27: der Zeitraum steht zweimal da. Der zweite ist
  // schwaecher gelesen; bis hierher lag der Rahmen beider deshalb dort.
  const blatt = seite([
    'Ihr Nutzungszeitraum 01.08.2024 - 31.07.2025',
    'Abrechnungszeitraum 01.08.2024 - 31.07.2025',
  ], { Nutzungszeitraum: 0.7 });
  const gelesen = {
    dokumentart: 'eigene_abrechnung',
    abrechnungszeitraum_von: '2024-08-01', zeitraum_fundstelle: '01.08.2024 - 31.07.2025',
    nutzungszeitraum_von: '2024-08-01', nutzungszeitraum_fundstelle: '01.08.2024 - 31.07.2025',
  };

  it('zeigt den Abrechnungszeitraum an „Abrechnungszeitraum“', () => {
    const stellen = findeFundstellen('eigene_abrechnung', gelesen, dokument(blatt), wahl('eigene_abrechnung'));
    expect(stellen.abrechnungszeitraum?.text).toBe('Abrechnungszeitraum 01.08.2024 - 31.07.2025');
  });

  it('zeigt den Nutzungszeitraum an „Nutzungszeitraum“', () => {
    const stellen = findeFundstellen('eigene_abrechnung', gelesen, dokument(blatt), wahl('eigene_abrechnung'));
    expect(stellen.nutzungszeitraum?.text).toBe('Ihr Nutzungszeitraum 01.08.2024 - 31.07.2025');
  });
});

describe('Rechnung: derselbe Betrag als Netto und als Brutto', () => {
  // Ohne Steuer sind Netto und Brutto gleich. Das schwaechere Vorkommen stand
  // vorn, und der Rahmen des Bruttobetrags lag auf „Netto“.
  const blatt = seite(['Nettobetrag 119,00 EUR', 'Rechnungsbetrag brutto 119,00 EUR'], { Nettobetrag: 0.6 });
  const gelesen = { dokumentart: 'rechnung', bruttobetrag: '119,00', bruttobetrag_fundstelle: '119,00 EUR' };

  it('zeigt den Bruttobetrag an „brutto“', () => {
    const stellen = findeFundstellen('rechnung', gelesen, dokument(blatt), wahl('rechnung'));
    expect(stellen.bruttobetrag?.text).toBe('Rechnungsbetrag brutto 119,00 EUR');
    // Die Sicherheit bleibt die des schwaechsten Vorkommens.
    expect(stellen.bruttobetrag?.sicherheit).toBe(0.6);
  });
});

describe('Ohne Beschriftung das erste Vorkommen, nicht das schwaechste', () => {
  // Der Lieferant hat keine feste Beschriftung. Bis hierher nahm der Rahmen
  // das schwaechste Vorkommen der Seite, hier das am Fuss.
  const gelesen = { dokumentart: 'messdienstabrechnung', lieferant: 'Muster Messdienst GmbH', lieferant_fundstelle: 'Muster Messdienst GmbH' };
  const blatt = () => {
    const s = seite(['Muster Messdienst GmbH', 'Abrechnung der Heizkosten', 'Muster Messdienst GmbH']);
    // Das schwaechere Vorkommen steht hinten: die letzten drei Woerter.
    s.confidenceScores!.wordConfidenceScores!.forEach((w, i, alle) => { if (i >= alle.length - 3) w.confidence = 0.5; });
    return s;
  };

  it('nimmt das erste Vorkommen, oben auf dem Blatt', () => {
    const stellen = findeFundstellen('messdienstabrechnung', gelesen, dokument(blatt()), wahl('messdienstabrechnung'));
    expect(stellen.lieferant?.kasten.oben).toBe(5);
  });

  it('ohne Ortswahl laege er beim schwaechsten, am Fuss', () => {
    expect(findeFundstellen('messdienstabrechnung', gelesen, dokument(blatt())).lieferant?.kasten.oben).toBe(15);
  });
});

describe('Jeder Fragebogen hat einen Eintrag', () => {
  it.each(['rechnung', 'messdienstabrechnung', 'mietvertrag', 'mietanpassung', 'eigene_abrechnung'] as const)('%s', (bogen) => {
    expect(BESCHRIFTUNG_JE_BOGEN[bogen]).toBeDefined();
  });
});
