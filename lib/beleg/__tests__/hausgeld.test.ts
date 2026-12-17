// Die Nachrechnung der Hausgeldabrechnung, ADR 0242, Issue #505.
//
// Die Zeilen sind die einer echten Einzelabrechnung 2024 eines
// WEG-Verwalters (Eigentumswohnung, 207 von 1.000 Anteilen), wie sie auf dem
// Blatt stehen: Mengen mit vier Nachkommastellen, Betraege deutsch.

import { describe, expect, it } from 'vitest';
import { gesamtStattAnteilMaengel, mengeAusText, pruefeAnteil } from '../hausgeld.ts';
import { pruefe, type RohBeleg } from '../pruefung.ts';

const zeile = (bezeichnung: string, gesamtmenge: string | null, eigene_menge: string | null, gesamtbetrag: string | null, betrag: string) =>
  ({ bezeichnung, gesamtmenge, eigene_menge, gesamtbetrag, betrag });

const BLATT = [
  zeile('Hausmeisterkosten', '1.000,0000', '207,0000', '2.419,20', '500,77'),
  zeile('Winterdienst', '1.000,0000', '207,0000', '811,42', '167,96'),
  zeile('Heizung', null, null, '10.930,94', '2.803,63'),
  zeile('Rauchmelder Miete', '9,0000', '3,0000', '49,80', '16,60'),
  zeile('Verw.Vergüt.', '6,0000', '1,0000', '3.570,00', '595,00'),
  zeile('Versicherung Haftpflicht', '1.000,0000', '207,0000', '20,56', '4,26'),
];

describe('Eine Menge vom Blatt', () => {
  it.each([
    ['1.000,0000', { wert: 10_000_000, stellen: 4 }],
    ['207,0000', { wert: 2_070_000, stellen: 4 }],
    ['586', { wert: 586, stellen: 0 }],
    ['23,55 m²', { wert: 2_355, stellen: 2 }],
    ['23.55', { wert: 2_355, stellen: 2 }],
    ['', null],
    [null, null],
  ])('"%s"', (text, erwartet) => {
    expect(mengeAusText(text)).toEqual(erwartet);
  });
});

describe('Die Nachrechnung je Zeile', () => {
  it('geht an jeder Zeile des echten Blattes auf, die Mengen traegt', () => {
    expect(BLATT.map((z) => pruefeAnteil(z).art)).toEqual([
      'stimmt', 'stimmt', 'nicht_pruefbar', 'stimmt', 'stimmt', 'stimmt',
    ]);
  });

  it('erkennt den Gesamtbetrag in der Spalte Ihr Anteil', () => {
    expect(pruefeAnteil(zeile('Hausmeisterkosten', '1.000,0000', '207,0000', '2.419,20', '2.419,20')))
      .toEqual({ art: 'gesamt_statt_anteil', gesamtCent: 241_920, erwartetCent: 50_077 });
  });

  it('meldet einen Anteil, der nicht passt', () => {
    expect(pruefeAnteil(zeile('Winterdienst', '1.000,0000', '207,0000', '811,42', '176,96')))
      .toEqual({ art: 'weicht_ab', anteilCent: 17_696, erwartetCent: 16_796 });
  });

  it('nimmt die Gesamtmenge der Zeile und nicht 1.000, auch bei einem Teilbereich', () => {
    // "1000/1000" als Schluessel, gerechnet mit 586 (ADR 0230).
    expect(pruefeAnteil(zeile('Aufzug', '586,0000', '207,0000', '1.000,00', '353,24')).art).toBe('stimmt');
  });

  it('laesst einen Cent Rundung des Verwalters durch, zwei nicht', () => {
    expect(pruefeAnteil(zeile('X', '3', '1', '1,00', '0,34')).art).toBe('stimmt');
    expect(pruefeAnteil(zeile('X', '3', '1', '1,00', '0,35')).art).toBe('weicht_ab');
  });

  it('gilt bei gleicher Menge den Gesamtbetrag als Anteil', () => {
    expect(pruefeAnteil(zeile('Alleineigentum', '1.000', '1.000', '500,00', '500,00')).art).toBe('stimmt');
  });
});

describe('Die Absage beim Bestaetigen (ADR 0242, Punkt 6)', () => {
  it('nennt die Kostenzeile mit dem Betrag des ganzen Hauses und beide Zahlen', () => {
    expect(gesamtStattAnteilMaengel(BLATT, [50_077, 241_920, 280_363])).toEqual([
      'Zeile 2: 2.419,20 € ist bei „Hausmeisterkosten“ der Betrag des ganzen Objekts. '
        + 'Ihr Anteil laut Abrechnung ist 500,77 €.',
    ]);
  });

  it('sagt nichts, wenn alle Betraege Anteile sind', () => {
    expect(gesamtStattAnteilMaengel(BLATT, [50_077, 16_796, 280_363, 59_500])).toEqual([]);
  });
});

describe('Die Gegenrechnung einer gelesenen Hausgeldabrechnung', () => {
  const roh = (positionen: RohBeleg['positionen'], dokumentart = 'hausgeldabrechnung'): RohBeleg => ({
    dokumentart,
    lieferant: 'Jung Immobilien oHG',
    rechnungsnummer: null,
    rechnungsdatum: '2025-11-18',
    bruttobetrag: null,
    nettobetrag: null,
    ust_satz: null,
    positionen,
    anmerkung: null,
  });
  const p = (b: string, gesamtbetrag: string, betrag: string) => ({
    bezeichnung: b, betrag, gesamtbetrag, gesamtmenge: '1.000,0000', eigene_menge: '207,0000',
    leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31', fundstelle: null,
  });

  it('setzt einen schweren Befund an die Zeile mit dem Hausbetrag', () => {
    const geprueft = pruefe(roh([p('Hausmeisterkosten', '2.419,20', '2.419,20'), p('Winterdienst', '811,42', '167,96')]));
    const befund = geprueft.befunde.find((b) => b.art === 'hausgeld_gesamt_statt_anteil');
    expect(befund).toMatchObject({ feld: 'position.1.betrag', gewicht: 'schwer' });
    expect(befund!.text).toContain('Ihr Anteil laut Dokument ist 500,77 Euro');
    expect(geprueft.befunde.some((b) => b.feld === 'position.2.betrag')).toBe(false);
  });

  it('prueft bei einer gewoehnlichen Rechnung nicht nach, auch wenn die Felder gefuellt sind', () => {
    const geprueft = pruefe(roh([p('Hausmeisterkosten', '2.419,20', '2.419,20')], 'rechnung'));
    expect(geprueft.befunde.some((b) => b.art?.startsWith('hausgeld_'))).toBe(false);
  });
});
