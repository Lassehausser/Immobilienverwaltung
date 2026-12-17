// Die Signale je Grenze und ihre Gewichte. ADR 0278, Festlegung von Lasse vom
// 2026-10-05. Erfundene Blaetter, keine Namen aus Unterlagen.

import { describe, expect, it } from 'vitest';
import {
  dateinummer, gedruckteSeiten, grenzsignale, seitennummer, summe, GEWICHTE, GEWICHTE_FASSUNG,
  type Signalblatt,
} from '@/lib/beleg/grenzsignale';

const blatt = (id: string, text: string, teil: Partial<Signalblatt> = {}): Signalblatt => ({
  id, text, datei: null, aufgenommen_am: null, erstellt_am: null, mieter: [], ...teil,
});
const namen = (a: Signalblatt, b: Signalblatt) => grenzsignale(a, b).map((s) => s.name);

describe('Die Gewichtstabelle', () => {
  it('steht an einer Stelle, mit Fassung, wie Lasse sie bestaetigt hat', () => {
    expect(GEWICHTE_FASSUNG).toBe('2026-10-05');
    expect(GEWICHTE).toEqual({
      seitenangabe_passt: 5, seite_eins: -5, anderes_von: -4, gleiche_kennung: 4,
      gliederung_laeuft: 3, satzabbruch: 3, anrede_oben: -3, briefschluss: 2,
      seitennummer_laeuft: 2, anderes_briefdatum: -2, gleiche_fusszeile: 1, dieselben_mieter: 1,
      dateinummer_laeuft: 1, luecke_dateinummer: -1, aufnahmepause: -1,
      aufnahme_kurz_nacheinander: 0, pdf_kurz_nacheinander: 0,
    });
  });
});

describe('Die Signale an einer Grenze', () => {
  it('"Seite n von y" passt zur vorigen: +5', () => {
    const s = grenzsignale(blatt('a', 'Text\n\nSeite 2 von 5'), blatt('b', 'Text\n\nSeite 3 von 5'));
    expect(s).toContainEqual({ name: 'seitenangabe_passt', richtung: 'zusammen', gewicht: 5, wert: 'Seite 2 -> 3 von 5' });
  });

  it('"Seite 1 von ..." beginnt neu: -5, auch wenn die Dateinummer weiterlaeuft (Widerspruch 2)', () => {
    const s = grenzsignale(
      blatt('a', 'Text\n\nSeite 3 von 3', { datei: 'IMG_0100.HEIC' }),
      blatt('b', 'Text\n\nSeite 1 von 4', { datei: 'IMG_0101.HEIC' }),
    );
    expect(s.map((x) => x.name)).toEqual(['seite_eins', 'dateinummer_laeuft']);
    expect(summe(s)).toBe(-4);
  });

  it('anderes "von y": -4', () => {
    expect(namen(blatt('a', 'Seite 2 von 5'), blatt('b', 'Seite 3 von 7'))).toContain('anderes_von');
  });

  it('Luecke in der Dateinummer gegen passende Seitenangabe: Summe +4 (Widerspruch 3)', () => {
    const s = grenzsignale(
      blatt('a', 'Seite 1 von 2', { datei: 'IMG_0100.HEIC' }),
      blatt('b', 'Seite 2 von 2', { datei: 'IMG_0105.HEIC' }),
    );
    expect(summe(s)).toBe(4);
  });

  it('gleiche Rechnungsnummer +4, Paragraphenfolge +3, Satzabbruch +3', () => {
    expect(namen(blatt('a', 'Rechnungsnummer: R-2025-17\n\nPosten'), blatt('b', 'Rechnungsnummer: R-2025-17\n\nSumme')))
      .toContain('gleiche_kennung');
    expect(namen(blatt('a', '# § 3 Miete\n\nText.'), blatt('b', '# § 4 Kaution\n\nText.'))).toContain('gliederung_laeuft');
    expect(namen(blatt('a', 'Der Mieter verpflichtet sich, die'), blatt('b', 'gemieteten Räume pfleglich zu behandeln.')))
      .toContain('satzabbruch');
  });

  it('Anrede oben -3, Briefschluss mit Anfang davor +2', () => {
    expect(namen(blatt('a', 'Seite eines Vertrags.'), blatt('b', 'Sehr geehrte Frau Beispiel,\n\nwir schreiben Ihnen.')))
      .toContain('anrede_oben');
    expect(namen(blatt('a', 'Sehr geehrter Herr Beispiel,\n\nwir bitten Sie.'), blatt('b', 'Dafür danken wir.\n\nMit freundlichen Grüßen\n\nBeispiel GbR')))
      .toContain('briefschluss');
  });

  it('Seitennummer ohne "von" laeuft weiter +2; anderes Briefdatum -2', () => {
    expect(namen(blatt('a', '# § 2\n\nText.\n\n2'), blatt('b', '# § 3\n\nText.\n\n3'))).toContain('seitennummer_laeuft');
    expect(namen(blatt('a', 'Beispiel GbR\n\n24.04.2025\n\nBetreff'), blatt('b', 'Beispiel GbR\n\n30.05.2007\n\nBetreff')))
      .toContain('anderes_briefdatum');
  });

  it('gleiche Fusszeile +1, dieselben Mieter +1', () => {
    const fuss = 'Mietvertrag des Verlags für Beispielvordrucke, Nachdruck verboten';
    expect(namen(blatt('a', `Text.\n\n${fuss}`), blatt('b', `Mehr Text.\n\n${fuss}`))).toContain('gleiche_fusszeile');
    expect(namen(blatt('a', 'x', { mieter: ['Max Beispiel'] }), blatt('b', 'y', { mieter: ['max  beispiel'] })))
      .toContain('dieselben_mieter');
  });

  it('Dateinummer +1 / Luecke -1, Aufnahmepause -1, kurze Abstaende und zwei PDF nur mitgeschrieben', () => {
    const s = grenzsignale(
      blatt('a', 'Erstes Blatt.', { datei: 'IMG_0100.HEIC', aufgenommen_am: '2026-09-18T10:00:00Z' }),
      blatt('b', 'Zweites Blatt.', { datei: 'IMG_0103.HEIC', aufgenommen_am: '2026-09-18T10:02:00Z' }),
    );
    expect(s.map((x) => [x.name, x.gewicht])).toEqual([['luecke_dateinummer', -1], ['aufnahmepause', -1]]);
    const kurz = grenzsignale(
      blatt('a', 'Erstes Blatt.', { aufgenommen_am: '2026-09-18T10:00:00Z' }),
      blatt('b', 'Zweites Blatt.', { aufgenommen_am: '2026-09-18T10:00:04Z' }),
    );
    expect(kurz).toEqual([{ name: 'aufnahme_kurz_nacheinander', richtung: 'neutral', gewicht: 0, wert: '4 s' }]);
    const pdf = grenzsignale(
      blatt('a', 'Erstes Blatt.', { datei: 'scan 19-45.pdf', erstellt_am: '2026-10-04T18:43:57Z' }),
      blatt('b', 'Zweites Blatt.', { datei: 'scan 19-46.pdf', erstellt_am: '2026-10-04T18:44:17Z' }),
    );
    expect(pdf.map((x) => x.name)).toContain('pdf_kurz_nacheinander');
  });

  it('liest die Dateinummer nur am Ende des Namens', () => {
    expect(dateinummer('IMG_9420.HEIC')).toEqual({ vorsatz: 'img_', nummer: 9420 });
    expect(dateinummer('Mietvertrag OG.pdf')).toBeNull();
  });
});

describe('Seitennummern ohne "von" (Durchsicht vom 2026-10-05)', () => {
  it('nimmt keine Menge, keinen Betrag und keine Paragraphennummer als Seitennummer', () => {
    // Darf nicht (Durchsicht, 9): Einzelzahl am Rand erzeugt kein "Seiten fehlen".
    expect(seitennummer('Pos 1\n\nMenge\n1')).toBeNull();
    expect(seitennummer('Position\n5')).toBeNull();
    expect(seitennummer('Kaution\n\n3')).toBeNull();
    expect(seitennummer('Summe\n\n12')).toBeNull();
    expect(seitennummer('§ 5 Mietzeit\n\n5')).toBeNull();
  });

  it('nimmt "Fortsetzung Seite 9" als Seite 8 und die Seitenangabe vor der Nummer', () => {
    expect(seitennummer('# § 20 Kaution\n\nText.\n\n8\n\nFortsetzung Seite 9')).toBe(8);
    expect(gedruckteSeiten('Text\n\nSeite 4 von 11')).toEqual([4]);
  });
});
