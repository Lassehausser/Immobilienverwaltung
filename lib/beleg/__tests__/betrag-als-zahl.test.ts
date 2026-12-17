// Ein Betrag sucht seine Position zuletzt als Zahl (ADR 0434, Issue #1390).
//
// Der Fall vom 2026-10-28: Kaltmiete und Kaution standen im erkannten Text
// als "730.00" und "1.560.00", das Modell lieferte "730,00" und einen
// umformulierten Ausschnitt. Keiner der beiden fand seine Stelle.

import { describe, expect, it } from 'vitest';
import { betragsziffern, verankereBetrag, verankereGelesenes, type Wort } from '@/lib/beleg/verankerung';
import { findeFundstellen } from '@/lib/beleg/bloecke';

function woerter(text: string): Wort[] {
  const liste: Wort[] = [];
  const muster = /\s*\S+/g;
  let treffer: RegExpExecArray | null;
  while ((treffer = muster.exec(text)) !== null) {
    liste.push({ text: treffer[0], confidence: 0.9, startIndex: treffer.index });
  }
  return liste;
}

const seite = (markdown: string) => ({ markdown, confidenceScores: { wordConfidenceScores: woerter(markdown) } });

// Nachgebaut nach dem Datensatz vom 2026-10-28, ohne Namen.
const MIETE = [
  '# § 3 Miete',
  '',
  '# 1. Die Miete beträgt monatlich für',
  '',
  'a) Wohnung',
  'e) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)',
  '',
  'zusammen',
  '',
  '|  730.00  |',
  '| --- |',
  '|  780.00  |',
  '|  830.00 EURO  |',
  '|  120.00 EURO  |',
  '|  950.00 EURO  |',
].join('\n');
const KAUTION = [
  '# § 20 Kaution 1.560.00',
  '',
  '1. Der Mieter verpflichtet sich, eine Kaution in Höhe von EURO an den Vermieter zu bezahlen.',
].join('\n');

describe('Die Ziffern eines gelesenen Betrags', () => {
  it('lesen Punkt und Komma als Dezimalzeichen vor zwei Ziffern', () => {
    expect(betragsziffern('730,00')).toEqual({ euro: '730', cent: '00' });
    expect(betragsziffern('730.00')).toEqual({ euro: '730', cent: '00' });
    expect(betragsziffern('1.560,00')).toEqual({ euro: '1560', cent: '00' });
    expect(betragsziffern('1.560.00')).toEqual({ euro: '1560', cent: '00' });
    expect(betragsziffern('1560.50 €')).toEqual({ euro: '1560', cent: '50' });
    expect(betragsziffern('730,-')).toEqual({ euro: '730', cent: '00' });
    expect(betragsziffern('730')).toEqual({ euro: '730', cent: '00' });
  });

  it('sind keine, wenn der Wert kein Betrag ist', () => {
    expect(betragsziffern('12,5')).toBeNull();
    expect(betragsziffern('drei')).toBeNull();
    expect(betragsziffern('')).toBeNull();
  });
});

describe('Ein Betrag findet sich als Zahl', () => {
  it('mit Punkt, wo Komma gelesen ist, und mit Tausenderpunkt', () => {
    const km = verankereBetrag(MIETE, woerter(MIETE), '730,00');
    expect(km).toMatchObject({ gefunden: true, treffer: 1, weg: 'betrag' });
    expect(MIETE.slice(km.von!, km.bis!)).toBe('730.00');
    const kt = verankereBetrag(KAUTION, woerter(KAUTION), '1.560,00');
    expect(KAUTION.slice(kt.von!, kt.bis!)).toBe('1.560.00');
  });

  it('in den Schreibweisen eines glatten Betrags', () => {
    for (const [text, stelle] of [
      ['Miete 730,- monatlich', '730,-'],
      ['Miete 730,-- monatlich', '730,--'],
      ['Miete 730 € monatlich', '730'],
      ['Miete EUR 730 monatlich', '730'],
      ['Miete 730,00 EUR', '730,00'],
      ["Miete 1'560.00", "1'560.00"],
    ] as const) {
      const v = verankereBetrag(text, woerter(text), '730,00'.replace('730', stelle.startsWith('1') ? '1560' : '730'));
      expect(v.gefunden, text).toBe(true);
      expect(text.slice(v.von!, v.bis!), text).toBe(stelle);
    }
  });

  it('nie mitten in einer anderen Zahl', () => {
    for (const text of ['Summe 1.730,00', 'Summe 7300,00', 'Summe 730,005', 'Nr. 730 7', 'Fläche 730,5 m²', 'am 730.001']) {
      expect(verankereBetrag(text, woerter(text), '730,00').gefunden, text).toBe(false);
    }
  });

  it('ohne Euro-Zeichen nur mit Cent: eine nackte 730 ist keine Miete', () => {
    expect(verankereBetrag('Flurstück 730', woerter('Flurstück 730'), '730,00').gefunden).toBe(false);
  });

  it('sucht nichts, wenn der Wert kein Betrag ist', () => {
    expect(verankereBetrag(MIETE, [], 'siehe Anlage')).toMatchObject({ gesucht: false, gefunden: false });
  });
});

describe('Die Verankerung eines Mietvertrags', () => {
  const gelesen = {
    kaltmiete: '730,00',
    kaltmiete_fundstelle: '730.00 EUR',
    kaution: '1.560,00',
    kaution_fundstelle: 'Der Mieter verpflichtet sich, eine Kaution in Höhe von EURO 1.560.00 an den Vermieter zu bezahlen.',
    vorauszahlung_betriebskosten: '120,00',
    vorauszahlung_betriebskosten_fundstelle: '120.00 EURO',
  };

  it('findet Kaltmiete und Kaution als Zahl und haelt den Weg fest', () => {
    const v = verankereGelesenes('mietvertrag', gelesen, [seite(MIETE), seite(KAUTION)]);
    expect(v.kaltmiete).toMatchObject({ gefunden: true, weg: 'betrag' });
    expect(v.kaution).toMatchObject({ gefunden: true, weg: 'betrag' });
    expect(v.vorauszahlung_betriebskosten).toMatchObject({ gefunden: true, weg: 'ausschnitt' });
  });

  it('nimmt den Ausschnitt auf einer spaeteren Seite vor der Zahl auf einer frueheren', () => {
    const vorn = seite('Übersicht: 730.00 als Beispiel');
    const hinten = seite('Kaltmiete monatlich 730,00 EUR');
    const v = verankereGelesenes('mietvertrag', { kaltmiete: '730,00', kaltmiete_fundstelle: 'Kaltmiete monatlich 730,00 EUR' }, [vorn, hinten]);
    expect(v.kaltmiete).toMatchObject({ gefunden: true, weg: 'ausschnitt' });
  });

  it('bleibt ohne Weg, wo auch die Zahl nicht dasteht', () => {
    const v = verankereGelesenes('mietvertrag', { kaltmiete: '640,00', kaltmiete_fundstelle: 'Kaltmiete 640,00' }, [seite(MIETE)]);
    expect(v.kaltmiete).toMatchObject({ gesucht: true, gefunden: false });
    expect(v.kaltmiete.weg).toBeUndefined();
  });

  it('sucht nur Betragsfelder als Zahl', () => {
    const v = verankereGelesenes('mietvertrag', { zimmer: '730', zimmer_fundstelle: 'drei Zimmer' }, [seite(MIETE)]);
    expect(v.zimmer?.gefunden).toBe(false);
  });
});

describe('Der Rahmen eines Betrags', () => {
  it('kommt auch, wenn nur die Zahl zu finden ist', () => {
    const markdown = KAUTION;
    const blatt = {
      nummer: 8, beleg_id: 'b', ausrichtung: 0 as const,
      inhalt: {
        markdown,
        dimensions: { width: 1000, height: 1000, dpi: 200 },
        confidenceScores: { wordConfidenceScores: woerter(markdown) },
        blocks: [{
          type: 'text', content: '# § 20 Kaution 1.560.00',
          topLeftX: 100, topLeftY: 100, bottomRightX: 900, bottomRightY: 140,
        }],
      },
    };
    const stellen = findeFundstellen('mietvertrag', {
      kaution: '1.560,00',
      kaution_fundstelle: 'Kaution in Höhe von EURO 1.560.00 an den Vermieter',
    }, [blatt] as never);
    expect(stellen.kaution).toMatchObject({ seite: 8 });
  });
});

describe('Ein Betrag in Mark', () => {
  it('findet sich wie einer in Euro', () => {
    expect(betragsziffern('1.130,00 DM')).toEqual({ euro: '1130', cent: '00' });
    const text = 'der Mietzins beträgt monatlich\n| Wohnung | 1.130.00 |\n| DM |';
    expect(verankereBetrag(text, woerter(text), '1.130,00 DM')).toMatchObject({ gefunden: true, weg: 'betrag' });
    expect(verankereBetrag('Miete DM 1130', woerter('Miete DM 1130'), '1.130,00 DM').gefunden).toBe(true);
  });
});
