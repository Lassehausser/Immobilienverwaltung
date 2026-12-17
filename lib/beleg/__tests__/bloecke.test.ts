// Wo auf dem Bild steht das, was gelesen wurde?
//
// Geprueft wird die Bruecke Feld → Block aus ADR 0092: die Verankerung sagt,
// an welcher Zeichenstelle ein Feld steht, der Block traegt seinen eigenen
// Text und damit ebenfalls eine Zeichenstelle, und wer beide uebereinanderlegt,
// hat den Kasten.
//
// Der Fall, um den es eigentlich geht, steht unter "Das Minimum": ein Betrag,
// der fuer sich klar gelesen wurde, in einer Zeile, deren Beschriftung verlesen
// ist. Korrigiert wird je Block — wer den Betrag abtippt, tippt die Zeile ab —,
// und deshalb muss die schwache Beschriftung durchschlagen. Ein Mittelwert
// deckte sie zu.

import { describe, expect, it } from 'vitest';
import {
  anteilVon, anzeigemasse, blockbereiche, blockZu, findeFundstellen,
  type Block, type Blockseite, type Dokumentseite,
} from '../bloecke.ts';
import type { Wort } from '../verankerung.ts';

const TEXT = [
  'Mietvertrag',
  'Gruenleswiesen 21, 70619 Stuttgart',
  'Kaltmiete 900,00 EUR',
].join('\n');

/**
 * Woerter, die den Text luecken- und ueberschneidungsfrei kacheln.
 *
 * So liefert der Anbieter sie: der fuehrende Leerraum gehoert zum Wort, und
 * `startIndex` ist die Stelle im Seitentext. Ohne diese Eigenschaft waere die
 * ganze Zuordnung nicht zu bauen.
 */
function woerter(text: string, schwach: Record<string, number> = {}): Wort[] {
  const gefunden: Wort[] = [];
  for (const treffer of text.matchAll(/\s*\S+/g)) {
    gefunden.push({
      text: treffer[0],
      confidence: schwach[treffer[0].trim()] ?? 1,
      startIndex: treffer.index,
    });
  }
  return gefunden;
}

function block(inhalt: string, kasten: [number, number, number, number], art = 'text'): Block {
  return {
    content: inhalt,
    type: art,
    topLeftX: kasten[0], topLeftY: kasten[1],
    bottomRightX: kasten[2], bottomRightY: kasten[3],
  };
}

function seite(schwach: Record<string, number> = {}, bloecke?: Block[]): Blockseite {
  return {
    markdown: TEXT,
    confidenceScores: { wordConfidenceScores: woerter(TEXT, schwach) },
    dimensions: { width: 1000, height: 2000, dpi: 200 },
    blocks: bloecke ?? [
      block('Mietvertrag', [100, 100, 400, 160]),
      block('Gruenleswiesen 21, 70619 Stuttgart', [100, 200, 900, 260]),
      block('Kaltmiete 900,00 EUR', [100, 300, 700, 360]),
    ],
  };
}

function dokument(s: Blockseite, ausrichtung: 1 | 3 | 6 | 8 = 1): Dokumentseite[] {
  return [{ nummer: 1, beleg_id: 'blatt-1', ausrichtung, inhalt: s }];
}

/** Ein gelesener Mietvertrag, so flach wie das Schema ihn liefert. */
function gelesen(aenderung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dokumentart: 'mietvertrag',
    anschrift_fundstelle: 'Gruenleswiesen 21, 70619 Stuttgart',
    objekt_strasse: 'Gruenleswiesen',
    objekt_hausnummer: '21',
    objekt_plz: '70619',
    objekt_ort: 'Stuttgart',
    kaltmiete_fundstelle: '900,00',
    kaltmiete: '900,00',
    ...aenderung,
  };
}

describe('Bloecke und ihr Zeichenbereich', () => {
  it('findet jeden Block mit Text und Kasten im Seitentext wieder', () => {
    const bereiche = blockbereiche(seite());
    expect(bereiche).toHaveLength(3);
    expect(bereiche[0].von).toBe(0);
    expect(bereiche[1].von).toBe(TEXT.indexOf('Gruenleswiesen'));
  });

  it('uebergeht einen Block ohne Kasten', () => {
    // Der Anbieter liefert auch Bloecke ohne Koordinaten. Sie koennen nichts
    // umrahmen, und ein Kasten aus Nullen waere eine Behauptung.
    const ohne: Block = { content: 'Mietvertrag', type: 'text' };
    expect(blockbereiche(seite({}, [ohne]))).toHaveLength(0);
  });

  it('uebergeht einen Block, dessen Text nicht im Seitentext steht', () => {
    const fremd = block('Steht hier nirgends', [0, 0, 10, 10]);
    expect(blockbereiche(seite({}, [fremd]))).toHaveLength(0);
  });
});

describe('Welcher Block traegt diese Stelle', () => {
  it('nimmt den Block mit der groessten Ueberdeckung', () => {
    const bereiche = blockbereiche(seite());
    const von = TEXT.indexOf('900,00');
    const treffer = blockZu(bereiche, von, von + 6);
    expect(treffer?.block.content).toBe('Kaltmiete 900,00 EUR');
  });

  it('nimmt bei gleicher Ueberdeckung den engeren Kasten', () => {
    // Eine Tabelle und eine Zelle darin decken beide dieselbe Stelle. Der
    // engere Block sagt mehr: er umrahmt die Zeile und nicht die halbe Seite.
    const bereiche = blockbereiche(seite({}, [
      block(TEXT, [0, 0, 1000, 2000], 'table'),
      block('Kaltmiete 900,00 EUR', [100, 300, 700, 360]),
    ]));
    const von = TEXT.indexOf('900,00');
    expect(blockZu(bereiche, von, von + 6)?.block.type).toBe('text');
  });

  it('gibt null, wo kein Block die Stelle deckt', () => {
    const bereiche = blockbereiche(seite({}, [block('Mietvertrag', [0, 0, 10, 10])]));
    const von = TEXT.indexOf('900,00');
    expect(blockZu(bereiche, von, von + 6)).toBeNull();
  });
});

describe('Das Minimum, nie der Durchschnitt', () => {
  it('zieht ein schwaches Wort der Beschriftung auf den Wert derselben Zeile', () => {
    // Der Betrag selbst ist klar gelesen, seine Beschriftung nicht. Issue #40.
    // Bis zum 2026-10-05 galt der ganze Block; seit ADR 0285 die Zeile, und
    // die Beschriftung steht in derselben Zeile wie der Betrag.
    const stellen = findeFundstellen(
      'mietvertrag', gelesen(), dokument(seite({ Kaltmiete: 0.41 })),
    );
    expect(stellen.kaltmiete.sicherheit).toBeCloseTo(0.41);
    expect(stellen.kaltmiete.text).toBe('Kaltmiete 900,00 EUR');
  });

  it('laesst einen Block klar, dessen Woerter alle klar sind', () => {
    const stellen = findeFundstellen('mietvertrag', gelesen(), dokument(seite()));
    expect(stellen.kaltmiete.sicherheit).toBe(1);
  });

  it('zieht keine Schwelle', () => {
    // Ab welchem Wert ein Block als schwach gilt, steht in der Oberflaeche an
    // genau einer Stelle (ADR 0091). Der Server liefert die Zahl und urteilt
    // nicht — es gibt hier kein `schwach` und kein `markieren`.
    const stellen = findeFundstellen(
      'mietvertrag', gelesen(), dokument(seite({ Kaltmiete: 0.41 })),
    );
    expect(Object.keys(stellen.kaltmiete).sort()).toEqual(
      ['art', 'beleg_id', 'kasten', 'seite', 'sicherheit', 'text', 'woerter'],
    );
  });
});

describe('Der Kasten in Prozent der angezeigten Seite', () => {
  it('rechnet Bildpunkte in Prozent um', () => {
    const stellen = findeFundstellen('mietvertrag', gelesen(), dokument(seite()));
    // Der Kaltmieteblock liegt bei 100..700 von 1000 und 300..360 von 2000.
    expect(stellen.kaltmiete.kasten).toEqual({
      links: 10, oben: 15, breite: 60, hoehe: 3,
    });
  });

  it('richtet einen quer gespeicherten Kasten auf', () => {
    // Der Fall, der bei 113 von 124 Aufnahmen eintritt: das Telefon speichert
    // quer und legt die Drehung als EXIF dazu. Ohne das Aufrichten laege der
    // Rahmen um 90 Grad verdreht ueber dem Bild.
    const aufrecht = findeFundstellen('mietvertrag', gelesen(), dokument(seite(), 1));
    const gedreht = findeFundstellen('mietvertrag', gelesen(), dokument(seite(), 6));
    expect(gedreht.kaltmiete.kasten).not.toEqual(aufrecht.kaltmiete.kasten);
  });

  it('vertauscht die angezeigten Masse bei einer Vierteldrehung', () => {
    expect(anzeigemasse({ width: 4032, height: 3024 }, 6)).toEqual({ breite: 3024, hoehe: 4032 });
    expect(anzeigemasse({ width: 4032, height: 3024 }, 1)).toEqual({ breite: 4032, hoehe: 3024 });
    expect(anzeigemasse({ width: 4032, height: 3024 }, 3)).toEqual({ breite: 4032, hoehe: 3024 });
  });

  it('gibt null, wo die Seitenmasse fehlen', () => {
    // Ohne Masse ist kein Anteil zu bilden, und ein geratener waere falsch.
    expect(anteilVon({ x1: 0, y1: 0, x2: 10, y2: 10 }, {}, 1)).toBeNull();
    expect(anzeigemasse(undefined, 1)).toBeNull();
  });
});

describe('Die Fundstellen eines ganzen Dokuments', () => {
  it('teilt die eine Fundstelle der Anschrift auf ihre vier Felder auf', () => {
    // Das Schema fragt die Anschrift als **einen** Ausschnitt ab, weil sie auf
    // dem Blatt in einer Zeile steht (ADR 0083). Alle vier bekommen denselben
    // Kasten, und das ist hier richtig.
    const stellen = findeFundstellen('mietvertrag', gelesen(), dokument(seite()));
    expect(stellen.objekt_strasse.kasten).toEqual(stellen.objekt_ort.kasten);
    expect(stellen.objekt_plz.text).toBe('Gruenleswiesen 21, 70619 Stuttgart');
  });

  it('nennt Seite und Blatt, auf dem die Stelle steht', () => {
    const zweiseitig: Dokumentseite[] = [
      { nummer: 1, beleg_id: 'blatt-1', ausrichtung: 1, inhalt: { markdown: 'Seite ohne Werte' } },
      { nummer: 2, beleg_id: 'blatt-2', ausrichtung: 1, inhalt: seite() },
    ];
    const stellen = findeFundstellen('mietvertrag', gelesen(), zweiseitig);
    expect(stellen.kaltmiete.seite).toBe(2);
    expect(stellen.kaltmiete.beleg_id).toBe('blatt-2');
  });

  it('laesst ein Feld ohne Rahmen, statt den naechstbesten zu nehmen', () => {
    // Kein Rahmen ist besser als ein falscher: ein Rahmen sagt "hier steht
    // es", und wer ihn irgendwohin setzt, schickt den Vermieter an die
    // falsche Stelle.
    const stellen = findeFundstellen(
      'mietvertrag',
      gelesen({ kaltmiete_fundstelle: 'kommt auf dem Blatt nicht vor', kaltmiete: null }),
      dokument(seite()),
    );
    expect(stellen.kaltmiete).toBeUndefined();
    expect(stellen.objekt_strasse).toBeDefined();
  });

  it('gibt nichts zurueck, wo gar nichts gelesen wurde', () => {
    expect(findeFundstellen('mietvertrag', null, dokument(seite()))).toEqual({});
  });
});

// Issue #360: die Belegseite einer Rechnung zeigt die Stellen ihrer Felder.
// Derselbe Weg wie beim Vertrag, nur nach der Feldtabelle des Fragebogens
// `rechnung`: die Kopffelder beim Namen, die Zeilen als `position.<n>.betrag`.
describe('Die Fundstellen einer Rechnung', () => {
  const RECHNUNG = ['Stadtwerke Nord', 'Rechnung 2025-0417', 'Grundgebuehr Wasser 124,00 EUR', 'Gesamtbetrag 124,00 EUR'].join('\n');
  const rechnungsseite: Blockseite = {
    markdown: RECHNUNG,
    confidenceScores: { wordConfidenceScores: woerter(RECHNUNG) },
    dimensions: { width: 1000, height: 2000, dpi: 200 },
    blocks: [
      block('Stadtwerke Nord', [100, 100, 500, 160]),
      block('Rechnung 2025-0417', [100, 200, 600, 260]),
      block('Grundgebuehr Wasser 124,00 EUR', [100, 400, 900, 460]),
      block('Gesamtbetrag 124,00 EUR', [100, 600, 700, 660]),
    ],
  };

  it('findet Kopffelder und Zeilen unter ihren Schluesseln', () => {
    const stellen = findeFundstellen('rechnung', {
      dokumentart: 'rechnung',
      lieferant: 'Stadtwerke Nord', lieferant_fundstelle: 'Stadtwerke Nord',
      bruttobetrag: '124,00', bruttobetrag_fundstelle: 'Gesamtbetrag 124,00 EUR',
      positionen: [{ betrag: '124,00', fundstelle: 'Grundgebuehr Wasser 124,00 EUR' }],
    }, dokument(rechnungsseite));
    expect(stellen.lieferant.text).toBe('Stadtwerke Nord');
    expect(stellen.bruttobetrag.text).toBe('Gesamtbetrag 124,00 EUR');
    expect(stellen['position.1.betrag'].text).toBe('Grundgebuehr Wasser 124,00 EUR');
    expect(stellen['position.1.betrag'].kasten).toEqual({ links: 10, oben: 20, breite: 80, hoehe: 3 });
  });
});

// --- ADR 0306, Issue #793: der Leistungszeitraum je Position ------------------
//
// Gesucht wird im Ausschnitt der Zeile. Eine Fundstelle gibt es nur, wenn
// beide Daten dort in der Schreibweise des Blattes stehen; die Sicherheit ist
// die der Zeile (ADR 0285). Steht der Zeitraum anderswo, gibt es keine, und
// er bleibt "prüfen" -- ob er dann klar sein kann, ist offen.
describe('Der Leistungszeitraum je Position (ADR 0306)', () => {
  function rechnung(zeilen: string[], schwach: Record<string, number> = {}): Dokumentseite[] {
    const text = zeilen.join('\n');
    return [{
      nummer: 1, beleg_id: 'blatt-1', ausrichtung: 1,
      inhalt: {
        markdown: text,
        confidenceScores: { wordConfidenceScores: woerter(text, schwach) },
        dimensions: { width: 1000, height: 2000, dpi: 200 },
        blocks: zeilen.map((z, i) => block(z, [100, 100 + i * 100, 900, 160 + i * 100])),
      },
    }];
  }
  const ZEILE = 'Grundgebuehr Wasser 01.01.2025 - 31.12.2025 124,00 EUR';
  const position = (teil: Record<string, unknown> = {}) => ({
    betrag: '124,00', fundstelle: ZEILE,
    leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', ...teil,
  });
  const lesung = (...positionen: Record<string, unknown>[]) => ({ dokumentart: 'rechnung', positionen });

  it('steht der Zeitraum in der Zeile, hat er ihre Stelle und ihre Sicherheit', () => {
    const stellen = findeFundstellen('rechnung', lesung(position()), rechnung(['Stadtwerke Nord', ZEILE]));
    expect(stellen['position.1.zeitraum'].text).toBe(ZEILE);
    expect(stellen['position.1.zeitraum'].sicherheit).toBe(1);
    expect(stellen['position.1.zeitraum'].kasten).toEqual(stellen['position.1.betrag'].kasten);
  });

  it('ein schwach gelesenes Datum macht den Zeitraum schwach', () => {
    const stellen = findeFundstellen('rechnung', lesung(position()), rechnung([ZEILE], { '31.12.2025': 0.6 }));
    expect(stellen['position.1.zeitraum'].sicherheit).toBeCloseTo(0.6);
  });

  it('ein einzelner Tag steht einmal da', () => {
    const tag = 'Schornsteinfeger Messung 06.05.2025 85,00';
    const stellen = findeFundstellen('rechnung', lesung(position({
      betrag: '85,00', fundstelle: tag, leistungszeitraum_von: '2025-05-06', leistungszeitraum_bis: '2025-05-06',
    })), rechnung([tag]));
    expect(stellen['position.1.zeitraum'].sicherheit).toBe(1);
  });

  // Bis zum 2026-10-14 hatte ein Zeitraum im Kopf keine Fundstelle, und ob er
  // klar sein kann, war offen (ADR 0306, Folgen 2026-10-07). ADR 0363,
  // Punkt 6, hat es entschieden: er gilt fuer jede Zeile, die keinen eigenen
  // nennt.
  it('steht der Zeitraum einmal im Kopf statt in der Zeile, gilt der Kopf (ADR 0363)', () => {
    const zeile = 'Grundgebuehr Wasser 124,00 EUR';
    const kopf = 'Leistungszeitraum 01.01.2025 - 31.12.2025';
    const stellen = findeFundstellen('rechnung', lesung(position({ fundstelle: zeile })), rechnung([kopf, zeile]));
    expect(stellen['position.1.betrag']).toBeDefined();
    expect(stellen['position.1.zeitraum'].text).toBe(kopf);
    expect(stellen['position.1.zeitraum'].sicherheit).toBe(1);
  });

  it('ein Leistungsdatum im Kopf gilt fuer jede Zeile ohne eigenen Zeitraum (C7, #1038)', () => {
    const kopf = 'Leistung erbracht am 06.09.2025';
    const tag = { leistungszeitraum_von: '2025-09-06', leistungszeitraum_bis: '2025-09-06' };
    const stellen = findeFundstellen('rechnung', lesung(
      position({ betrag: '21,00', fundstelle: 'Wartung Rauchwarnmelder 21,00', ...tag }),
      position({ betrag: '2,74', fundstelle: 'Anfahrt 2,74', ...tag }),
    ), rechnung(['Rechnung Messdienst', kopf, 'Wartung Rauchwarnmelder 21,00', 'Anfahrt 2,74']));
    expect(stellen['position.1.zeitraum'].text).toBe(kopf);
    expect(stellen['position.2.zeitraum'].text).toBe(kopf);
  });

  it('nennt eine Zeile einen eigenen Zeitraum, gilt der Kopf fuer keine', () => {
    const stellen = findeFundstellen('rechnung', lesung(
      position({ betrag: '10,00', fundstelle: 'Einsatz 10,00', leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' }),
      position({ betrag: '20,00', fundstelle: 'Einsatz 20,00', leistungszeitraum_von: '2025-03-01', leistungszeitraum_bis: '2025-03-01' }),
    ), rechnung(['Leistungszeitraum 01.01.2025 - 31.12.2025', 'Einsatz 10,00', 'Einsatz 20,00']));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
    expect(stellen['position.2.zeitraum']).toBeUndefined();
  });

  it('steht der Kopfzeitraum gar nicht auf dem Blatt, keine Fundstelle', () => {
    const zeile = 'Grundgebuehr Wasser 124,00 EUR';
    const stellen = findeFundstellen('rechnung', lesung(position({ fundstelle: zeile })), rechnung(['Stadtwerke', zeile]));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
  });

  it('steht nur ein Ende in der Zeile, keine Fundstelle', () => {
    const zeile = 'Grundgebuehr Wasser ab 01.01.2025 124,00 EUR';
    const stellen = findeFundstellen('rechnung', lesung(position({ fundstelle: zeile })), rechnung([zeile, 'bis 31.12.2025']));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
  });

  it('ein Zeitraum mit nur einem Ende hat keine Fundstelle', () => {
    const stellen = findeFundstellen('rechnung', lesung(position({ leistungszeitraum_bis: null })), rechnung([ZEILE]));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
  });

  it('ein verkuerztes Datum ohne Jahr ist keine Stuetze', () => {
    const kurz = 'Grundgebuehr Wasser 01.01.-31.12.2025 124,00 EUR';
    const stellen = findeFundstellen('rechnung', lesung(position({ fundstelle: kurz })), rechnung([kurz]));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
  });

  describe('eine Jahresangabe (ADR 0363, Punkt 5; B4, #1038)', () => {
    const jahr = (fundstelle: string) => position({ betrag: '975,81', fundstelle });
    const ZEILE_JAHR = 'Grundsteuer Für Jahr 2025 975,81';

    it('stuetzt den Zeitraum vom 01.01. bis 31.12., mit der Sicherheit der Zahl', () => {
      const stellen = findeFundstellen('rechnung', lesung(jahr(ZEILE_JAHR)), rechnung([ZEILE_JAHR], { 'Grundsteuer': 0.5 }));
      expect(stellen['position.1.zeitraum'].text).toBe(ZEILE_JAHR);
      // Die Zeile ist schwach (0,5 an der Bezeichnung), das Jahr nicht.
      expect(stellen['position.1.zeitraum'].sicherheit).toBe(1);
    });

    it('nimmt dieselbe Zahl an anderer Stelle der Seite, wenn sie dort sicherer steht', () => {
      const unsicher = findeFundstellen('rechnung', lesung(jahr(ZEILE_JAHR)), rechnung([ZEILE_JAHR], { '2025': 0.8947 }));
      expect(unsicher['position.1.zeitraum'].sicherheit).toBeCloseTo(0.8947);
      // Der Titel des Bescheids traegt dieselbe Zahl; im Test sind alle
      // Woerter "2025" gleich schwach, also hier ein eigener Wortlaut.
      const seiten = rechnung(['Jahresbescheid 2025', ZEILE_JAHR]);
      const wortliste = seiten[0].inhalt.confidenceScores!.wordConfidenceScores!;
      const imTitel = wortliste.findIndex((w) => w.text.trim() === '2025');
      wortliste.forEach((w, i) => { if (w.text.trim() === '2025' && i !== imTitel) w.confidence = 0.8947; });
      const mitTitel = findeFundstellen('rechnung', lesung(jahr(ZEILE_JAHR)), seiten);
      expect(mitTitel['position.1.zeitraum'].sicherheit).toBe(1);
    });

    it('findet die Zeile ueber ihren Betrag, wenn das Jahr in einer Tabellenzelle steht (Lauf vom 2026-10-12)', () => {
      // Wie der Bescheid der Stadt: "Für Jahr" im Tabellenkopf, "2025" in der
      // Zeile, die zweite Zeile ohne eigenes Jahr (Zelle ueber zwei Zeilen).
      const zeilen = [
        'Jahresbescheid 2025',
        '|  Für Jahr | Art | Summe je Behälterart | Summe  |',
        '| --- | --- | --- | --- |',
        '|  2025 | Biomüll | 100,80 EUR | 712,80 EUR  |',
        '|   | Restmüll | 612,00 EUR |   |',
      ];
      const seiten = rechnung(zeilen);
      const wortliste = seiten[0].inhalt.confidenceScores!.wordConfidenceScores!;
      const imTitel = wortliste.findIndex((w) => w.text.trim() === '2025');
      wortliste.forEach((w, i) => { if (w.text.trim() === '2025' && i !== imTitel) w.confidence = 0.8947; });
      const stellen = findeFundstellen('rechnung', lesung(
        position({ betrag: '100,80', fundstelle: 'Abfallgebühren | Für Jahr 2025 | Biomüll 100,80 EUR' }),
        position({ betrag: '612,00', fundstelle: 'Abfallgebühren | Für Jahr 2025 | Restmüll 612,00 EUR' }),
      ), seiten);
      // Das Jahr der Zeile ist schwach, im Titel steht es sicher.
      expect(stellen['position.1.zeitraum'].sicherheit).toBe(1);
      expect(stellen['position.2.zeitraum'].sicherheit).toBe(1);
      // Ohne den Titel gilt die Sicherheit der Zelle.
      const ohneTitel = rechnung(zeilen.slice(1));
      ohneTitel[0].inhalt.confidenceScores!.wordConfidenceScores!.forEach((w) => { if (w.text.trim() === '2025') w.confidence = 0.8947; });
      const schwach = findeFundstellen('rechnung', lesung(
        position({ betrag: '612,00', fundstelle: 'Abfallgebühren | Für Jahr 2025 | Restmüll 612,00 EUR' }),
      ), ohneTitel);
      expect(schwach['position.1.zeitraum'].sicherheit).toBeCloseTo(0.8947);
    });

    it('gilt nicht, wenn der Zeitraum nicht das ganze Jahr ist oder das Jahr nicht dasteht', () => {
      const halb = findeFundstellen('rechnung', lesung(position({
        betrag: '975,81', fundstelle: ZEILE_JAHR, leistungszeitraum_bis: '2025-06-30',
      })), rechnung([ZEILE_JAHR]));
      expect(halb['position.1.zeitraum']).toBeUndefined();
      const anderes = findeFundstellen('rechnung', lesung(jahr('Grundsteuer Für Jahr 2024 975,81')),
        rechnung(['Grundsteuer Für Jahr 2024 975,81']));
      expect(anderes['position.1.zeitraum']).toBeUndefined();
    });
  });

  it('ohne gelesenen Zeitraum gibt es nichts zu suchen', () => {
    const stellen = findeFundstellen('rechnung',
      lesung(position({ leistungszeitraum_von: null, leistungszeitraum_bis: null })), rechnung([ZEILE]));
    expect(stellen['position.1.zeitraum']).toBeUndefined();
    expect(stellen['position.1.betrag']).toBeDefined();
  });
});


// --- ADR 0219: der Rahmen zeigt auf die Zeile des Werts -----------------------
//
// Nachgebaut ist Seite 1 des Vertrags vom 2026-09-29 (Issue #471): der
// Vordruck des Verlags fuer Hausbesitzer, oben der Vermieter in einer Zeile,
// darunter zweimal "(Vor- und Zuname)", darunter seine Anschrift. Der
// Ausschnitt des Modells reichte vom Wort "Zwischen" bis zur Anschrift, und
// die Anschrift deckte mehr Zeichen des Ausschnitts als der Name (dort 37
// gegen 31). Namen und Anschriften sind erfunden, die Laengen verhalten sich
// gleich: der Name ist kuerzer als die Anschrift.
describe('Der Rahmen liegt auf dem Block, der den Wert traegt', () => {
  const zeilen = [
    'Zwischen',
    'Anna und Otto Meier GbR',
    '(Vor- und Zuname)',
    '(Vor- und Zuname)',
    'Amselweg 3a, 12345 Musterstadt-Nord',
    '(Straße Nr., PLZ, Ort)',
    'als Vermieter/in',
    'und',
    'Erika Beispiel, geb. am 01.01.1990',
    '(Vor- und Zuname)',
    'Gruenleswiesen 21, 70619 Musterstadt',
    '(Straße Nr., PLZ, Ort)',
  ];
  const text = zeilen.join('\n\n');
  const seiteEins: Blockseite = {
    markdown: text,
    confidenceScores: { wordConfidenceScores: woerter(text) },
    dimensions: { width: 1000, height: 2000, dpi: 200 },
    blocks: zeilen.map((z, i) => block(z, [100, 100 + i * 40, 700, 130 + i * 40])),
  };
  const vermieter = {
    dokumentart: 'mietvertrag',
    vermieter: 'Anna und Otto Meier GbR',
    vermieter_fundstelle: 'Zwischen\n\nAnna und Otto Meier GbR\n\n(Vor- und Zuname)\n\n(Vor- und Zuname)\n\nAmselweg 3a, 12345 Musterstadt-Nord',
    mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel, geb. am 01.01.1990\n\n(Vor- und Zuname)' }],
  };

  it('zeigt beim Vermieter auf den Namen und nicht auf die Anschrift darunter', () => {
    const stellen = findeFundstellen('mietvertrag', vermieter, dokument(seiteEins));
    expect(stellen.vermieter.text).toBe('Anna und Otto Meier GbR');
  });

  it('nimmt ohne Wert wie bisher die groesste Ueberdeckung', () => {
    // Die Gegenprobe: ohne den Wert im Ausschnitt entscheidet die Laenge, und
    // dann gewinnt die Anschrift. Genau das war der Fehler.
    const bereiche = blockbereiche(seiteEins);
    const von = text.indexOf('Zwischen');
    const bis = text.indexOf('Musterstadt-Nord') + 'Musterstadt-Nord'.length;
    expect(blockZu(bereiche, von, bis)?.block.content).toBe('Amselweg 3a, 12345 Musterstadt-Nord');
    const name = { von: text.indexOf('Anna'), bis: text.indexOf('GbR') + 3 };
    expect(blockZu(bereiche, von, bis, name)?.block.content).toBe('Anna und Otto Meier GbR');
  });

  it('zeigt beim Mieter auf seinen Namen', () => {
    const stellen = findeFundstellen('mietvertrag', vermieter, dokument(seiteEins));
    expect(stellen['mieter.1'].text).toBe('Erika Beispiel, geb. am 01.01.1990');
  });

  it('gibt wiederholten Bloecken je ihr eigenes Vorkommen', () => {
    // Bis zum 2026-09-29 lagen alle drei Bloecke "(Vor- und Zuname)" auf
    // demselben Vorkommen im Text.
    const gleiche = blockbereiche(seiteEins).filter((b) => b.block.content === '(Vor- und Zuname)');
    expect(gleiche).toHaveLength(3);
    expect(new Set(gleiche.map((b) => b.von)).size).toBe(3);
    // Und jeder liegt dort, wo er in der Reihenfolge der Bloecke steht.
    const nachKasten = [...gleiche].sort((a, b) => (a.block.topLeftY as number) - (b.block.topLeftY as number));
    expect(nachKasten.map((b) => b.von)).toEqual([...gleiche].map((b) => b.von).sort((a, b) => a - b));
  });

  it('gibt einer Postleitzahl ohne Stuetze im Ausschnitt keinen Rahmen', () => {
    // Die Strasse bekommt ihren Rahmen, die erfundene Postleitzahl keinen:
    // es gibt keine Stelle, an der sie steht.
    const stellen = findeFundstellen('mietvertrag', {
      ...gelesen(),
      objekt_plz: '99999',
    }, dokument(seite()));
    expect(stellen.objekt_strasse).toBeDefined();
    expect(stellen.objekt_plz).toBeUndefined();
  });

  it('legt im Briefkopf den Rahmen der Postleitzahl auf die Zeile unter der Strasse', () => {
    // Die Durchsicht vom 2026-09-29: bei einer Mietanpassung nennt das Modell
    // oft nur die Strassenzeile. Die Postleitzahl darunter bekommt ihren
    // eigenen Rahmen; beim Mietvertrag bleibt es streng.
    const z = ['Frau Erika Beispiel', 'Gruenleswiesen 21', '54321 Musterstadt-Nord'];
    const t = z.join('\n');
    const s: Blockseite = {
      markdown: t,
      confidenceScores: { wordConfidenceScores: woerter(t) },
      dimensions: { width: 1000, height: 2000, dpi: 200 },
      blocks: z.map((zeile, i) => block(zeile, [100, 100 + i * 40, 600, 130 + i * 40])),
    };
    const anschrift = {
      objekt_strasse: 'Gruenleswiesen', objekt_hausnummer: '21', objekt_plz: '54321', objekt_ort: 'Musterstadt-Nord',
      anschrift_fundstelle: 'Gruenleswiesen 21',
    };
    const brief = findeFundstellen('mietanpassung', anschrift, dokument(s));
    expect(brief.objekt_plz.text).toBe('54321 Musterstadt-Nord');
    expect(brief.objekt_strasse.text).toBe('Gruenleswiesen 21');
    expect(findeFundstellen('mietvertrag', anschrift, dokument(s)).objekt_plz).toBeUndefined();
  });

  it('sucht ein Datum im Ausschnitt in der Schreibweise des Blattes', () => {
    // Beschriftung und Datum standen am 2026-09-29 in zwei Bloecken, und der
    // Rahmen lag auf der Beschriftung, weil sie laenger ist.
    const z = ['1. Das Mietverhältnis beginnt am', '15.05.2023'];
    const t = z.join('\n');
    const s: Blockseite = {
      markdown: t,
      confidenceScores: { wordConfidenceScores: woerter(t) },
      dimensions: { width: 1000, height: 2000, dpi: 200 },
      blocks: [block(z[0], [100, 100, 600, 130]), block(z[1], [620, 100, 760, 130])],
    };
    const stellen = findeFundstellen('mietvertrag', {
      mietbeginn: '2023-05-15', mietbeginn_fundstelle: 'Das Mietverhältnis beginnt am 15.05.2023',
    }, dokument(s));
    expect(stellen.mietbeginn.text).toBe('15.05.2023');
  });
});

describe('Je Zeile, nicht je Block (ADR 0285)', () => {
  /* Eine Tabelle ist ein Block mit vielen Zeilen. Im Testlauf vom 2026-10-04
     lag ein einziges Wort der Kostentabelle bei 0,62, und bis dahin galt damit
     jeder Betrag der Tabelle als nicht klar gelesen (Issue #656). */
  const TABELLE = ['Kostenaufstellung', 'Grundsteuer 230,78', 'Hauswart 500,77'].join('\n');
  function tabelle(schwach: Record<string, number>): Dokumentseite[] {
    return [{
      nummer: 1, beleg_id: 'blatt-1', ausrichtung: 1,
      inhalt: {
        markdown: TABELLE,
        confidenceScores: { wordConfidenceScores: woerter(TABELLE, schwach) },
        dimensions: { width: 1000, height: 2000, dpi: 200 },
        blocks: [block('Grundsteuer 230,78\nHauswart 500,77', [100, 300, 900, 400], 'table')],
      },
    }];
  }
  const lesung = {
    dokumentart: 'eigene_abrechnung',
    kostenarten: [
      { kostenart_text: 'Grundsteuer', fundstelle: 'Grundsteuer 230,78' },
      { kostenart_text: 'Hauswart', fundstelle: 'Hauswart 500,77' },
    ],
  };

  it('ein schwaches Wort in Zeile 2 laesst Zeile 1 klar', () => {
    const stellen = findeFundstellen('eigene_abrechnung', lesung, tabelle({ Hauswart: 0.62 }));
    expect(stellen['kostenart.1'].sicherheit).toBe(1);
    expect(stellen['kostenart.2'].sicherheit).toBeCloseTo(0.62);
    // Der Kasten bleibt der des Blocks.
    expect(stellen['kostenart.1'].kasten).toEqual(stellen['kostenart.2'].kasten);
  });

  it('nimmt die ganze Zeile, auch wenn der Ausschnitt nur den Betrag nennt', () => {
    const nurBetrag = { ...lesung, kostenarten: [{ kostenart_text: 'Grundsteuer', fundstelle: '230,78' }] };
    const stellen = findeFundstellen('eigene_abrechnung', nurBetrag, tabelle({ Grundsteuer: 0.5 }));
    expect(stellen['kostenart.1'].sicherheit).toBeCloseTo(0.5);
  });
});

describe('Je Zeile nur mit Beschriftung in der Zeile (ADR 0285, Punkt 1a)', () => {
  /* Der Fall aus dem echten Mietvertrag des Testlaufs vom 2026-10-04,
     nachgebaut ohne seine Angaben: die Beschriftungen stehen als Liste in
     einem Block, die Betraege darunter als eigene Spalte, je einer je Zeile.
     Die Zeile "940,00 €" traegt keine Beschriftung; wessen Wert sie ist, sagt
     sie nicht. Dann zaehlt der Block, wie vor ADR 0285. */
  const VERTRAG = [
    'Die Miete beträgt monatlich für',
    'a) Wohnung',
    'b) Heizkosten-Vorauszahlung',
    'zusammen',
    '780,00 €',
    '160,00 €',
    '940,00 €',
    'Kaution 2.340,00 €',
  ].join('\n');
  function vertrag(schwach: Record<string, number>): Dokumentseite[] {
    return [{
      nummer: 1, beleg_id: 'blatt-1', ausrichtung: 1,
      inhalt: {
        markdown: VERTRAG,
        confidenceScores: { wordConfidenceScores: woerter(VERTRAG, schwach) },
        dimensions: { width: 1000, height: 2000, dpi: 200 },
        blocks: [
          block('Die Miete beträgt monatlich für\na) Wohnung\nb) Heizkosten-Vorauszahlung\nzusammen', [100, 100, 600, 300]),
          block('780,00 €\n160,00 €\n940,00 €', [700, 100, 900, 300]),
          block('Kaution 2.340,00 €', [100, 400, 900, 450]),
        ],
      },
    }];
  }
  const lesung = {
    dokumentart: 'mietvertrag',
    vorauszahlung_heizkosten: '940,00',
    vorauszahlung_heizkosten_fundstelle: 'b) Heizkosten-Vorauszahlung 940,00 €',
    kaution: '2.340,00',
    kaution_fundstelle: 'Kaution 2.340,00 €',
  };

  it('eine Betragsspalte ohne Beschriftung bleibt so schwach wie ihr Block', () => {
    // Ein schwaches Wort in der Spalte, in einer anderen Zeile als der Wert.
    const stellen = findeFundstellen('mietvertrag', lesung, vertrag({ '780,00': 0.63 }));
    expect(stellen.vorauszahlung_heizkosten.sicherheit).toBeCloseTo(0.63);
  });

  it('eine Zeile mit Beschriftung wird je Zeile gemessen und klar', () => {
    const stellen = findeFundstellen('mietvertrag', lesung, vertrag({ '780,00': 0.63 }));
    expect(stellen.kaution.sicherheit).toBe(1);
    // Und ein schwaches Wort der Beschriftung zieht den Wert mit.
    expect(findeFundstellen('mietvertrag', lesung, vertrag({ Kaution: 0.5 })).kaution.sicherheit).toBeCloseTo(0.5);
  });

  it('eine Waehrung allein ist keine Beschriftung', () => {
    const mitEur = VERTRAG.replace('940,00 €', '940,00 EUR');
    const seiten = vertrag({ '780,00': 0.63 });
    seiten[0].inhalt = {
      ...seiten[0].inhalt,
      markdown: mitEur,
      confidenceScores: { wordConfidenceScores: woerter(mitEur, { '780,00': 0.63 }) },
      blocks: [seiten[0].inhalt.blocks![0], block('780,00 €\n160,00 €\n940,00 EUR', [700, 100, 900, 300]), seiten[0].inhalt.blocks![2]],
    };
    expect(findeFundstellen('mietvertrag', lesung, seiten).vorauszahlung_heizkosten.sicherheit).toBeCloseTo(0.63);
  });
});

// --- ADR 0363, Punkt 3 und 4: das Rechnungsdatum ------------------------------

describe('Das Rechnungsdatum in der Schreibweise des Blattes (ADR 0363)', () => {
  function blatt(zeilen: string[], schwach: Record<string, number> = {}): Dokumentseite[] {
    const text = zeilen.join('\n');
    return [{
      nummer: 1, beleg_id: 'blatt-1', ausrichtung: 1,
      inhalt: {
        markdown: text,
        confidenceScores: { wordConfidenceScores: woerter(text, schwach) },
        dimensions: { width: 1000, height: 2000, dpi: 200 },
        blocks: zeilen.map((z, i) => block(z, [100, 100 + i * 100, 900, 160 + i * 100])),
      },
    }];
  }
  const datum = (rechnungsdatum: string, fundstelle: string | null) => ({
    dokumentart: 'rechnung', rechnungsdatum, rechnungsdatum_fundstelle: fundstelle, positionen: [],
  });

  it('findet das Datum, wenn die Fundstelle des Modells so nicht dasteht (B3, #1038)', () => {
    // Das Modell setzt Spaltenkopf und Zelle zusammen; auf dem Blatt stehen
    // sie getrennt.
    const stellen = findeFundstellen('rechnung', datum('2025-10-19', 'Re.-Datum 19.10.25'),
      blatt(['Re.-Nr. | Re.-Datum', '4711 | 19.10.25']));
    expect(stellen.rechnungsdatum.text).toBe('4711 | 19.10.25');
    expect(stellen.rechnungsdatum.sicherheit).toBe(1);
  });

  it('findet ein ausgeschriebenes Datum', () => {
    const stellen = findeFundstellen('rechnung', datum('2026-07-31', 'Ihre Jahresrechnung vom 31.07.2026'),
      blatt(['Jahresrechnung', 'Musterstadt, 31. Juli 2026']));
    expect(stellen.rechnungsdatum.text).toBe('Musterstadt, 31. Juli 2026');
  });

  it('nennt die Stelle ohne Tag mit Sicherheit 0, der Rahmen bleibt (B5, #1038)', () => {
    const stellen = findeFundstellen('rechnung', datum('2025-12-01', 'Musterort, im Dezember 2025'),
      blatt(['Versicherung', 'Musterort, im Dezember 2025']));
    expect(stellen.rechnungsdatum.text).toBe('Musterort, im Dezember 2025');
    expect(stellen.rechnungsdatum.kasten).toBeDefined();
    expect(stellen.rechnungsdatum.sicherheit).toBe(0);
  });

  it('steht das ganze Datum doch an anderer Stelle, gilt diese', () => {
    const stellen = findeFundstellen('rechnung', datum('2025-12-01', 'Musterort, im Dezember 2025'),
      blatt(['Rechnungsdatum 01.12.2025', 'Musterort, im Dezember 2025']));
    expect(stellen.rechnungsdatum.text).toBe('Rechnungsdatum 01.12.2025');
    expect(stellen.rechnungsdatum.sicherheit).toBe(1);
  });

  it('steht das Datum nirgends, keine Fundstelle; den Wert JJJJ-MM-TT sucht niemand', () => {
    const stellen = findeFundstellen('rechnung', datum('2025-09-06', 'Rechnungsdatum 06.09.2025'),
      blatt(['Rechnung', 'Angelegt 2025-09-06']));
    // "2025-09-06" steht zwar als Text da, ist aber eine Datumsangabe der
    // Seite und damit eine gueltige Schreibweise.
    expect(stellen.rechnungsdatum?.text).toBe('Angelegt 2025-09-06');
    const nirgends = findeFundstellen('rechnung', datum('2025-09-06', 'Rechnungsdatum 06.09.2025'), blatt(['Rechnung']));
    expect(nirgends.rechnungsdatum).toBeUndefined();
  });
});
