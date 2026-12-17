// Wohin der Rahmen im Mietvertrag zeigt, Issue #1240 (Notizen 6 und 8 vom
// 2026-10-16). Steht derselbe Wert mehrmals im Dokument: die Stelle mit der
// passenden Beschriftung in derselben Zeile, sonst eine Stelle im Vertrag
// selbst, sonst kein Rahmen. Die Sicherheit bleibt beim schwaechsten
// Vorkommen.

import { describe, expect, it } from 'vitest';
import { findeFundstellen, type Block, type Blockseite, type Dokumentseite, type Ortswahl } from '@/lib/beleg/bloecke';
import { BESCHRIFTUNG_IM_VERTRAG } from '@/lib/beleg/vertragsangaben';
import { seitenFremderSchreiben } from '@/lib/beleg/schreiben';
import type { Wort } from '@/lib/beleg/verankerung';

/** Woerter, die den Text luecken- und ueberschneidungsfrei kacheln, wie der Anbieter sie liefert. */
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

function dokument(...seiten: Blockseite[]): Dokumentseite[] {
  return seiten.map((inhalt, i) => ({ nummer: i + 1, beleg_id: 'vertrag', ausrichtung: 1, inhalt }));
}

function wahl(seiten: Dokumentseite[]): Ortswahl & { ohneRahmen: Map<string, number | null> } {
  return {
    beschriftung: BESCHRIFTUNG_IM_VERTRAG,
    fremdeSeiten: seitenFremderSchreiben(seiten.map((s) => ({ nummer: s.nummer, datei: s.beleg_id, text: s.inhalt.markdown ?? '' }))),
    ohneRahmen: new Map(),
  };
}

/* Ein Anschreiben vor dem Vertrag, in derselben Datei. */
const ANSCHREIBEN = [
  'Stuttgart, 03.05.2017',
  'Sehr geehrte Frau Beispiel,',
  'anbei der Vertrag ab dem 01.06.2017 und 500,00 EUR je Monat.',
  'Mit freundlichen Grüßen',
];

describe('Der Rahmen zeigt auf die Stelle neben der Beschriftung', () => {
  // Kaution und Kaltmiete sind beide 500,00 EUR; die Kaution ist schwaecher
  // gelesen. Bis zum 2026-10-26 lag der Rahmen der Kaltmiete deshalb auf der
  // Kaution.
  const vertrag = seite(['§ 4 Miete', 'Kaution 500,00 EUR', 'Kaltmiete 500,00 EUR'], { Kaution: 0.6 });
  const gelesen = { dokumentart: 'mietvertrag', kaltmiete: '500,00', kaltmiete_fundstelle: '500,00 EUR' };

  it('nimmt das Vorkommen mit „Kaltmiete“ in derselben Zeile', () => {
    const seiten = dokument(vertrag);
    const stelle = findeFundstellen('mietvertrag', gelesen, seiten, wahl(seiten)).kaltmiete;
    expect(stelle.text).toBe('Kaltmiete 500,00 EUR');
    // Die Sicherheit bleibt die des schwaechsten Vorkommens.
    expect(stelle.sicherheit).toBe(0.6);
  });

  it('bleibt ohne Ortswahl, wie es war', () => {
    expect(findeFundstellen('mietvertrag', gelesen, dokument(vertrag)).kaltmiete.text).toBe('Kaution 500,00 EUR');
  });
});

describe('Ohne Beschriftung eine Stelle im Vertrag selbst', () => {
  const vertrag = seite(['Mietvertrag', 'a) Grundbetrag', '500,00 EUR']);

  it('nimmt die Seite des Vertrags und nicht das Anschreiben davor', () => {
    const seiten = dokument(seite(ANSCHREIBEN), vertrag);
    const gelesen = { dokumentart: 'mietvertrag', kaltmiete: '500,00', kaltmiete_fundstelle: '500,00 EUR' };
    const stelle = findeFundstellen('mietvertrag', gelesen, seiten, wahl(seiten)).kaltmiete;
    expect(stelle.seite).toBe(2);
    expect(stelle.text).toBe('500,00 EUR');
  });

  it('nimmt beim Mietbeginn die Zeile mit „beginnt“, auch auf der spaeteren Seite', () => {
    const seiten = dokument(seite(ANSCHREIBEN), seite(['§ 2 Mietzeit', 'Das Mietverhältnis beginnt am 01.06.2017.']));
    const gelesen = { dokumentart: 'mietvertrag', mietbeginn: '2017-06-01', mietbeginn_fundstelle: '01.06.2017' };
    const stelle = findeFundstellen('mietvertrag', gelesen, seiten, wahl(seiten)).mietbeginn;
    expect(stelle.seite).toBe(2);
  });
});

describe('Sonst gibt es keinen Rahmen', () => {
  it('zeigt nicht auf ein Anschreiben, behaelt aber dessen Sicherheit', () => {
    const seiten = dokument(seite(ANSCHREIBEN, { '500,00': 0.7 }), seite(['Mietvertrag', '§ 1 Mietsache']));
    const gelesen = { dokumentart: 'mietvertrag', kaltmiete: '500,00', kaltmiete_fundstelle: '500,00 EUR' };
    const ortswahl = wahl(seiten);
    expect(findeFundstellen('mietvertrag', gelesen, seiten, ortswahl).kaltmiete).toBeUndefined();
    expect(ortswahl.ohneRahmen.get('kaltmiete')).toBe(0.7);
  });
});

describe('Welche Seiten zu einem anderen Schreiben gehoeren', () => {
  const als = (texte: string[][], dateien?: string[]) => texte.map((t, i) => ({
    nummer: i + 1, datei: dateien?.[i] ?? 'a', text: t.join('\n'),
  }));

  it('das Anschreiben auf der ersten Seite einer Datei', () => {
    expect([...seitenFremderSchreiben(als([ANSCHREIBEN, ['Mietvertrag']]))]).toEqual([1]);
  });

  it('keine, wenn das Dokument selbst nur ein Schreiben ist', () => {
    expect(seitenFremderSchreiben(als([ANSCHREIBEN])).size).toBe(0);
  });

  it('keine bei einem Vertrag ohne Schreiben', () => {
    expect(seitenFremderSchreiben(als([['Mietvertrag'], ['§ 4 Miete']])).size).toBe(0);
  });
});

describe('Ein juengeres Schreiben mit demselben Betrag traegt den Rahmen (ADR 0428)', () => {
  // Der Fall aus der Nachpruefung vom 2026-10-27, ohne Personenbezug: auf der
  // Vertragsseite steht der Betrag in der Spalte ohne Beschriftung, das
  // Schreiben vom August danach nennt ihn mit Beschriftung. Lasse am
  // 2026-10-28: umrandet ist die aktuellste Vorauszahlung.
  const vertrag = seite(['§ 3 Miete', 'e) sonstige Betriebskosten-Vorauszahlungen', '| 410,00 | EURO |', '| 60,00 | EURO |', 'Musterstadt, den 22.5.02']);
  const schreiben = seite([
    'Musterstadt, den 28. August 2002',
    'Sehr geehrte Frau Beispiel,',
    'Ihre monatliche Zahlung beträgt € 470,00 (€ 410,00 Miete und € 60,00 Nebenkostenvorauszahlungen).',
    'Mit freundlichen Grüßen',
  ]);
  const gelesen = { dokumentart: 'mietvertrag', vorauszahlung_betriebskosten: '60,00', vorauszahlung_betriebskosten_fundstelle: '60,00' };

  it('zeigt auf das Schreiben, nicht auf die Spalte ohne Beschriftung', () => {
    const seiten = dokument(vertrag, schreiben);
    const stelle = findeFundstellen('mietvertrag', gelesen, seiten, wahl(seiten)).vorauszahlung_betriebskosten;
    expect(stelle.seite).toBe(2);
  });
});
