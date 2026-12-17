// Tests zur Ausrichtung.
//
// Der Anlass steht im Kopf von ausrichtung.ts: 124 Belege wurden quer liegend
// gelesen, weil ein iPhone Hochformat quer speichert und die Drehung nur als
// EXIF-Angabe dazulegt.

import { describe, expect, it } from 'vitest';
import {
  liesAusrichtung, drehungInGrad, vertauschtSeiten, dreheKasten,
} from '@/lib/beleg/ausrichtung';

/** Ein JPEG-Geruest mit EXIF-Kopf und gesetzter Ausrichtung. */
function jpegMitAusrichtung(wert: number, klein = true): Uint8Array {
  const kopf = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x2c, ...Buffer.from('Exif'), 0x00, 0x00]);
  const tiff = Buffer.alloc(26);
  if (klein) { tiff.write('II', 0, 'latin1'); tiff.writeUInt16LE(0x2a, 2); tiff.writeUInt32LE(8, 4); }
  else { tiff.write('MM', 0, 'latin1'); tiff.writeUInt16BE(0x2a, 2); tiff.writeUInt32BE(8, 4); }
  const schreib16 = (o: number, v: number) => (klein ? tiff.writeUInt16LE(v, o) : tiff.writeUInt16BE(v, o));
  const schreib32 = (o: number, v: number) => (klein ? tiff.writeUInt32LE(v, o) : tiff.writeUInt32BE(v, o));
  schreib16(8, 1);            // ein Eintrag
  schreib16(10, 0x0112);      // Ausrichtung
  schreib16(12, 3);           // Typ SHORT
  schreib32(14, 1);           // Anzahl
  schreib16(18, wert);        // der Wert
  return Buffer.concat([kopf, tiff]);
}

describe('liesAusrichtung', () => {
  it('liest den Wert 6, den ein iPhone im Hochformat setzt', () => {
    expect(liesAusrichtung(jpegMitAusrichtung(6))).toBe(6);
  });

  it('liest alle acht Werte, in beiden Byte-Reihenfolgen', () => {
    for (const w of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(liesAusrichtung(jpegMitAusrichtung(w, true))).toBe(w);
      expect(liesAusrichtung(jpegMitAusrichtung(w, false))).toBe(w);
    }
  });

  it('nimmt keine Drehung an, wenn nichts dasteht', () => {
    expect(liesAusrichtung(Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0, 0, 0, 0]))).toBe(1);
    expect(liesAusrichtung(Buffer.alloc(0))).toBe(1);
  });

  it('nimmt keine Drehung an bei einem unsinnigen Wert', () => {
    expect(liesAusrichtung(jpegMitAusrichtung(99))).toBe(1);
  });
});

describe('drehungInGrad und vertauschtSeiten', () => {
  it('ordnet die Werte den Drehungen zu', () => {
    expect(drehungInGrad(1)).toBe(0);
    expect(drehungInGrad(3)).toBe(180);
    expect(drehungInGrad(6)).toBe(90);
    expect(drehungInGrad(8)).toBe(270);
  });

  it('sagt, wann Breite und Hoehe tauschen', () => {
    expect(vertauschtSeiten(1)).toBe(false);
    expect(vertauschtSeiten(3)).toBe(false);
    expect(vertauschtSeiten(6)).toBe(true);
    expect(vertauschtSeiten(8)).toBe(true);
  });
});

describe('dreheKasten', () => {
  // Die echten Zahlen aus IMG_9441: ein Titelblock, im gespeicherten Rahmen ein
  // senkrechter Streifen von 142 mal 962, gedreht eine Ueberschrift von 962 mal
  // 142. Genau daran war der Fehler zu erkennen.
  const titel = { x1: 383, y1: 1290, x2: 525, y2: 2252 };

  it('macht aus dem senkrechten Streifen eine Ueberschrift', () => {
    const g = dreheKasten(titel, 4032, 3024, 6);
    expect(g).toEqual({ x1: 3024 - 2252, y1: 383, x2: 3024 - 1290, y2: 525 });
    expect(g.x2 - g.x1).toBe(962); // breit
    expect(g.y2 - g.y1).toBe(142); // niedrig
  });

  it('laesst ein aufrechtes Bild unberuehrt', () => {
    expect(dreheKasten(titel, 4032, 3024, 1)).toEqual(titel);
  });

  it('dreht zweimal um 90 Grad zu einer halben Umdrehung', () => {
    const einmal = dreheKasten(titel, 4032, 3024, 6);
    const zweimal = dreheKasten(einmal, 3024, 4032, 6);
    expect(zweimal).toEqual(dreheKasten(titel, 4032, 3024, 3));
  });

  it('kehrt sich bei 90 und 270 Grad gegenseitig um', () => {
    const rechts = dreheKasten(titel, 4032, 3024, 6);
    const zurueck = dreheKasten(rechts, 3024, 4032, 8);
    expect(zurueck).toEqual(titel);
  });

  it('bleibt bei jeder Drehung innerhalb des Bildes', () => {
    for (const a of [1, 3, 6, 8] as const) {
      const g = dreheKasten(titel, 4032, 3024, a);
      const [b, h] = vertauschtSeiten(a) ? [3024, 4032] : [4032, 3024];
      expect(g.x1).toBeGreaterThanOrEqual(0);
      expect(g.y1).toBeGreaterThanOrEqual(0);
      expect(g.x2).toBeLessThanOrEqual(b);
      expect(g.y2).toBeLessThanOrEqual(h);
      expect(g.x2).toBeGreaterThan(g.x1);
      expect(g.y2).toBeGreaterThan(g.y1);
    }
  });
});
