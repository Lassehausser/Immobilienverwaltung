// Tests zum Vorschlag der Heizungsart aus dem Wortlaut eines Messdienstblatts.
//
// Die Funktion entscheidet nichts — sie schlaegt vor, und der Vermieter
// bestaetigt. Geprueft wird deshalb zweierlei, und das Zweite wiegt schwerer:
// dass ein eindeutiger Wortlaut ankommt, und dass ein mehrdeutiger **keinen**
// Vorschlag erzeugt. Ein falscher Vorschlag ist teurer als ein fehlender, weil
// er bestaetigt wird, ohne geprueft zu werden. → ADR 0149

import { describe, expect, it } from 'vitest';
import { heizungsartAusBrennstoff } from '@/lib/heizungsart-vorschlag';

describe('Aus dem Brennstoff wird eine Heizungsart', () => {
  it('erkennt, was auf einem Messdienstblatt steht', () => {
    // Die vier Schreibweisen aus messdienst-schema.json, Feld brennstoff_art.
    const faelle = [
      ['Erdgas', 'zentral_gas'],
      ['Heizöl', 'zentral_oel'],
      ['Fernwärme', 'fernwaerme'],
      ['Pellets', 'pellets'],
    ] as const;
    for (const [wortlaut, erwartet] of faelle) {
      expect(heizungsartAusBrennstoff(wortlaut)?.heizungsart, wortlaut).toBe(erwartet);
    }
  });

  it('liest ueber Schreibweise und Umlaute hinweg', () => {
    // Dieselbe Streuung, die die Texterkennung erzeugt: einmal "Heizöl",
    // einmal "Heizoel", einmal in Grossbuchstaben.
    for (const wortlaut of ['Heizöl', 'heizoel', 'HEIZÖL', 'Heiz-Öl']) {
      expect(heizungsartAusBrennstoff(wortlaut)?.heizungsart, wortlaut).toBe('zentral_oel');
    }
  });

  it('findet das Wort auch in einem laengeren Text', () => {
    expect(heizungsartAusBrennstoff('Flüssiggas')?.heizungsart).toBe('zentral_gas');
    expect(heizungsartAusBrennstoff('Erdgas H, 42.300 kWh')?.heizungsart).toBe('zentral_gas');
  });

  it('gibt den Wortlaut unveraendert als Fundstelle zurueck', () => {
    // Er steht spaeter in der Rueckfrage an den Vermieter. Waere er
    // normalisiert, stuende dort nicht mehr, was auf seinem Blatt steht.
    expect(heizungsartAusBrennstoff('  Erdgas H  ')).toEqual({
      heizungsart: 'zentral_gas',
      fundstelle: 'Erdgas H',
    });
  });

  it('nimmt das genauere Wort, wenn zwei passen', () => {
    /* "Fernwaerme aus Erdgas" traegt beide. Es ist Fernwaerme: womit das
       Heizwerk seinerseits feuert, geht dieses Haus nichts an. Dieselbe
       Laengenregel wie in lib/beleg/zuordnung.ts. */
    expect(heizungsartAusBrennstoff('Fernwärme aus Erdgas')?.heizungsart).toBe('fernwaerme');
  });
});

describe('Ohne eindeutigen Wortlaut kommt kein Vorschlag', () => {
  it('schweigt, wenn nichts dasteht', () => {
    for (const nichts of [null, undefined, '', '   ']) {
      expect(heizungsartAusBrennstoff(nichts), String(nichts)).toBeNull();
    }
  });

  it('schweigt bei einem unbekannten Brennstoff', () => {
    for (const wortlaut of ['Holzhackschnitzel', 'Kohle', 'Biomasse']) {
      expect(heizungsartAusBrennstoff(wortlaut), wortlaut).toBeNull();
    }
  });

  it('schweigt bei "Strom"', () => {
    /* Der Fall, um den es geht: Strom kann eine Waermepumpe meinen oder eine
       Nachtspeicherung, und das sind zwei verschiedene Haeuser. `waermepumpe`
       kommt nur, wenn das Blatt das Wort selbst nennt. */
    expect(heizungsartAusBrennstoff('Strom')).toBeNull();
    expect(heizungsartAusBrennstoff('Wärmepumpe')?.heizungsart).toBe('waermepumpe');
  });

  it('schweigt, wenn zwei gleich genaue Woerter auf Verschiedenes deuten', () => {
    // "Gas" und "Öl" sind beide drei Zeichen lang und meinen Verschiedenes.
    // Nichts ist entschieden, also kommt nichts.
    expect(heizungsartAusBrennstoff('Gas/Öl-Mischanlage')).toBeNull();
  });

  it('schlaegt niemals "keine" vor', () => {
    /* Der wichtigste Fall dieser Datei. "Keine gemeinsame Heizung" ist eine
       Aussage des Vermieters ueber sein Gebaeude und schaltet die
       Heizkostenabrechnung ab. Aus einem Blatt folgt sie nie — schon gar
       nicht aus einem, das keines ist. */
    for (const wortlaut of ['keine', 'ohne', 'entfällt', '-']) {
      expect(heizungsartAusBrennstoff(wortlaut), wortlaut).toBeNull();
    }
  });
});
