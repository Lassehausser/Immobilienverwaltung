// Die Drehung eines Blattes nach seinem Inhalt, aus den Kaesten der Lesung.
// ADR 0490; Issue #1648, Teil C. Die Seiten hier sind ausgedacht; die echten
// sechs vom 2026-11-10 prueft die Nachpruefung an den gesicherten Lesungen.

import { describe, expect, it } from 'vitest';
import {
  alsDrehungen, ausrichtungFuerGrad, dreheKasten, drehungAusKaesten, istGrad, mitDrehung,
  type Kastenseite, type Lesekasten,
} from '../ausrichtung.ts';

/** Eine Zeile als Kasten, mit genug Zeichen. */
const zeile = (x1: number, y1: number, x2: number, y2: number, text = 'Rechnungsnummer 24-00042'): Lesekasten => ({
  type: 'text', content: text, topLeftX: x1, topLeftY: y1, bottomRightX: x2, bottomRightY: y2,
});

/**
 * Ein Blatt, quer fotografiert, der Kopf rechts: zehn Zeilen, je 50 breit und
 * 900 hoch, von rechts nach links gelesen, oben buendig. So sahen die sechs
 * Blaetter vom 2026-11-10 aus.
 */
function querKopfRechts(): Kastenseite {
  return {
    dimensions: { width: 4032, height: 3024 },
    blocks: Array.from({ length: 10 }, (_, i) => zeile(3400 - i * 60, 480, 3450 - i * 60, 1380)),
  };
}

describe('Die Drehung aus den Kaesten (ADR 0490)', () => {
  it('dreht ein quer fotografiertes Blatt mit dem Kopf rechts um 270 Grad', () => {
    expect(drehungAusKaesten(querKopfRechts())).toBe(270);
  });

  it('dreht es um 90 Grad, wenn der Kopf links steht', () => {
    const seite = querKopfRechts();
    seite.blocks = [...(seite.blocks ?? [])].reverse();
    expect(drehungAusKaesten(seite)).toBe(90);
  });

  it('dreht ein hochkant fotografiertes Blatt nicht, auch wenn sein Text quer laeuft', () => {
    // Eine quer gedruckte Tabelle auf einem aufrechten Blatt (am 2026-11-10
    // eine Hausgeldabrechnung): das Blatt steht.
    const seite: Kastenseite = {
      dimensions: { width: 3024, height: 4032 },
      blocks: Array.from({ length: 10 }, (_, i) => zeile(2600 - i * 60, 300, 2650 - i * 60, 1500)),
    };
    expect(drehungAusKaesten(seite)).toBe(0);
  });

  it('dreht ein quer liegendes Blatt mit waagerechten Zeilen nicht', () => {
    const seite: Kastenseite = {
      dimensions: { width: 4032, height: 3024 },
      blocks: Array.from({ length: 10 }, (_, i) => zeile(400, 300 + i * 60, 2400, 350 + i * 60)),
    };
    expect(drehungAusKaesten(seite)).toBe(0);
  });

  it('dreht nicht bei zu wenigen Zeilen, bei kurzen Woertern, ohne Masse und ohne klare Richtung', () => {
    const wenige = querKopfRechts();
    wenige.blocks = wenige.blocks?.slice(0, 4);
    expect(drehungAusKaesten(wenige)).toBe(0);

    const kurz = querKopfRechts();
    kurz.blocks = kurz.blocks?.map((b) => ({ ...b, content: 'Seite' }));
    expect(drehungAusKaesten(kurz)).toBe(0);

    expect(drehungAusKaesten({ blocks: querKopfRechts().blocks })).toBe(0);

    const hinUndHer = querKopfRechts();
    const b = hinUndHer.blocks ?? [];
    hinUndHer.blocks = [b[0], b[5], b[1], b[6], b[2], b[7], b[3], b[8], b[4], b[9]];
    expect(drehungAusKaesten(hinUndHer)).toBe(0);
  });

  it('zaehlt mehrzeilige Kaesten nicht mit: ein schmaler Absatz steht auch aufrecht hoch', () => {
    const seite = querKopfRechts();
    // Fuenf breite Zeilen und sechs schmale hohe Absaetze: die Absaetze zaehlen nicht.
    seite.blocks = [
      ...Array.from({ length: 5 }, (_, i) => zeile(400, 300 + i * 60, 2400, 350 + i * 60)),
      ...Array.from({ length: 6 }, (_, i) => zeile(3000 - i * 60, 300, 3050 - i * 60, 1500, 'Zeile eins\nZeile zwei')),
    ];
    expect(drehungAusKaesten(seite)).toBe(0);
  });

  it('dreht nichts zweimal: ein JPEG mit EXIF 6 wird nach EXIF angezeigt und steht dann aufrecht', () => {
    // Gespeichert quer, 4032 x 3024; angezeigt 90 Grad gedreht, hochkant. Die
    // Zeilen sind im gespeicherten Bild senkrecht, im angezeigten waagerecht.
    const seite: Kastenseite = {
      dimensions: { width: 4032, height: 3024 },
      blocks: Array.from({ length: 10 }, (_, i) => zeile(400 + i * 60, 300, 450 + i * 60, 2400)),
    };
    expect(drehungAusKaesten(seite, 1)).toBe(90);
    expect(drehungAusKaesten(seite, 6)).toBe(0);
  });

  it('legt die Rahmen mit der Drehung auf die aufgerichtete Seite', () => {
    // Die erste Zeile rechts oben im Foto steht nach 270 Grad links oben.
    const k = dreheKasten({ x1: 3400, y1: 480, x2: 3450, y2: 1380 }, 4032, 3024, mitDrehung(1, 270));
    expect(k).toEqual({ x1: 480, y1: 582, x2: 1380, y2: 632 });
    expect(k.x2 - k.x1).toBeGreaterThan(k.y2 - k.y1);
  });
});

describe('Drehung und Ausrichtung zusammen', () => {
  it('zaehlt die eigene Drehung und die nach dem Inhalt zusammen', () => {
    expect(mitDrehung(1, 0)).toBe(1);
    expect(mitDrehung(1, 270)).toBe(8);
    expect(mitDrehung(1, 90)).toBe(6);
    expect(mitDrehung(6, 270)).toBe(1);
    expect(mitDrehung(6, 90)).toBe(3);
    expect(mitDrehung(8, 180)).toBe(6);
    expect([0, 90, 180, 270, 360, -90].map(ausrichtungFuerGrad)).toEqual([1, 6, 3, 8, 1, 8]);
  });

  it('nimmt aus der Datenbank nur rechte Winkel', () => {
    expect(alsDrehungen([0, 270, 45, null])).toEqual([0, 270, 0, 0]);
    expect(alsDrehungen(null)).toEqual([]);
    expect([0, 90, 180, 270, 45, '90'].map(istGrad)).toEqual([true, true, true, true, false, false]);
  });
});
