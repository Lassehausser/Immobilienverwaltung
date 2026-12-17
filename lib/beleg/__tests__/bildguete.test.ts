// Tests zur Bildguete.
//
// Der Anlass steht im Kopf von bildguete.ts: die haeufigste Ursache fuer
// schlechtes Lesen ist die Aufnahme und nicht das Modell.
//
// Erzeugt werden die Bilder hier, nicht geladen: ein Decoder waere eine
// Abhaengigkeit, und die Funktionen arbeiten ohnehin auf Bildpunkten.

import { describe, expect, it } from 'vitest';
import { beurteile, SCHWELLEN, type Bild } from '@/lib/beleg/bildguete';

/** Ein Blatt mit Text: heller Grund, dunkle Zeilen. */
function blatt(
  { breite = 1600, hoehe = 2200, grund = 235, tinte = 30, zeilenhoehe = 22, unschaerfe = 0, spiegel = 0 } = {},
): Bild {
  const daten = new Uint8ClampedArray(breite * hoehe * 4);
  for (let y = 0; y < hoehe; y += 1) {
    for (let x = 0; x < breite; x += 1) {
      // Zeilen: jede zweite Bandbreite traegt Tinte, mit Luecken wie Woerter.
      const inZeile = Math.floor(y / zeilenhoehe) % 2 === 0 && x % 17 < 9 && x > 80 && x < breite - 80;
      const i = (y * breite + x) * 4;
      daten[i] = daten[i + 1] = daten[i + 2] = inZeile ? tinte : grund;
      daten[i + 3] = 255;
    }
  }
  // Echt weichzeichnen und nicht nur den Kontrast senken: der Laplace sieht
  // eine flaue, aber scharfe Kante weiterhin. Ein gleitendes Mittel ueber
  // `unschaerfe` Bildpunkte in beide Richtungen bildet nach, was eine
  // verwackelte Aufnahme tut.
  if (unschaerfe > 0) {
    const r = Math.max(1, Math.round(unschaerfe));
    for (const senkrecht of [false, true]) {
      const kopie = Uint8ClampedArray.from(daten);
      const laenge = senkrecht ? hoehe : breite;
      for (let y = 0; y < hoehe; y += 1) {
        for (let x = 0; x < breite; x += 1) {
          let summe = 0;
          let anzahl = 0;
          for (let d = -r; d <= r; d += 1) {
            const q = (senkrecht ? y : x) + d;
            if (q < 0 || q >= laenge) continue;
            const j = ((senkrecht ? q * breite + x : y * breite + q)) * 4;
            summe += kopie[j];
            anzahl += 1;
          }
          const i = (y * breite + x) * 4;
          daten[i] = daten[i + 1] = daten[i + 2] = summe / anzahl;
        }
      }
    }
  }
  if (spiegel > 0) {
    const bis = Math.floor(hoehe * spiegel);
    for (let y = 0; y < bis; y += 1) {
      for (let x = 0; x < breite; x += 1) {
        const i = (y * breite + x) * 4;
        daten[i] = daten[i + 1] = daten[i + 2] = 255;
      }
    }
  }
  return { breite, hoehe, daten };
}

describe('Eine brauchbare Aufnahme', () => {
  const g = beurteile(blatt());

  it('geht durch', () => {
    expect(g.taugt).toBe(true);
    expect(g.befunde).toEqual([]);
  });

  it('misst Schaerfe, Helligkeit und Kontrast', () => {
    expect(g.schaerfe).toBeGreaterThan(SCHWELLEN.schaerfe);
    expect(g.helligkeit).toBeGreaterThan(SCHWELLEN.helligkeitUnten);
    expect(g.kontrast).toBeGreaterThan(SCHWELLEN.kontrast);
  });
});

describe('Die unscharfe Aufnahme', () => {
  it('faellt auf und sagt, was zu tun ist', () => {
    const g = beurteile(blatt({ unschaerfe: 12 }));
    expect(g.taugt).toBe(false);
    const b = g.befunde.find((x) => x.merkmal === 'schaerfe');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.text).toContain('stillhalten');
  });

  it('wird schrittweise schlechter bewertet, je weicher sie ist', () => {
    const scharf = beurteile(blatt()).schaerfe;
    const mittel = beurteile(blatt({ unschaerfe: 3 })).schaerfe;
    const weich = beurteile(blatt({ unschaerfe: 12 })).schaerfe;
    expect(scharf).toBeGreaterThan(mittel);
    expect(mittel).toBeGreaterThan(weich);
  });
});

describe('Licht', () => {
  it('meldet ein zu dunkles Blatt als schweren Befund', () => {
    const g = beurteile(blatt({ grund: 40, tinte: 5 }));
    expect(g.befunde.some((b) => b.merkmal === 'helligkeit' && b.gewicht === 'schwer')).toBe(true);
    expect(g.taugt).toBe(false);
  });

  it('meldet ein sehr helles Blatt nur als leichten Befund', () => {
    const g = beurteile(blatt({ grund: 253, tinte: 200 }));
    const b = g.befunde.find((x) => x.merkmal === 'helligkeit');
    expect(b?.gewicht).toBe('leicht');
  });

  it('meldet eine spiegelnde Stelle', () => {
    const g = beurteile(blatt({ spiegel: 0.2 }));
    expect(g.befunde.some((b) => b.merkmal === 'ueberstrahlung')).toBe(true);
    expect(g.ueberstrahlt).toBeGreaterThan(SCHWELLEN.ueberstrahlt);
  });

  it('meldet ein flaues Blatt', () => {
    const g = beurteile(blatt({ grund: 150, tinte: 140 }));
    expect(g.befunde.some((b) => b.merkmal === 'kontrast')).toBe(true);
  });
});

describe('Aufloesung', () => {
  it('meldet eine zu kleine Aufnahme', () => {
    const g = beurteile(blatt({ breite: 640, hoehe: 480, zeilenhoehe: 8 }));
    expect(g.befunde.some((b) => b.merkmal === 'aufloesung' && b.gewicht === 'schwer')).toBe(true);
  });

  it('empfiehlt bei einer sehr grossen Aufnahme das Verkleinern, statt sie abzulehnen', () => {
    // Mehr Aufloesung ist nicht besser. Oberhalb des Noetigen steigt nichts
    // mehr und es kostet nur Uebertragung.
    const g = beurteile(blatt({ breite: 3024, hoehe: 4032 }));
    expect(g.empfohleneKante).toBe(SCHWELLEN.laengsteKante);
    expect(g.befunde.some((b) => b.merkmal === 'aufloesung')).toBe(false);
  });

  it('empfiehlt nichts, wenn die Aufnahme schon klein genug ist', () => {
    expect(beurteile(blatt()).empfohleneKante).toBeNull();
  });
});

describe('Die Schaerfe wird auf eine Arbeitsgroesse normiert', () => {
  // Ohne Normierung waere die Varianz von der Aufloesung abhaengig und zwei
  // Aufnahmen verschiedener Groesse nicht vergleichbar.
  it('gibt fuer dasselbe Blatt in zwei Groessen aehnliche Werte', () => {
    const klein = beurteile(blatt({ breite: 1200, hoehe: 1650, zeilenhoehe: 17 })).schaerfe;
    const gross = beurteile(blatt({ breite: 2400, hoehe: 3300, zeilenhoehe: 34 })).schaerfe;
    expect(Math.abs(klein - gross) / Math.max(klein, gross)).toBeLessThan(0.6);
  });
});

describe('Randfaelle', () => {
  it('kommt mit einem winzigen Bild zurecht, ohne zu werfen', () => {
    const g = beurteile({ breite: 2, hoehe: 2, daten: new Uint8ClampedArray(16) });
    expect(g.schaerfe).toBe(0);
    expect(g.taugt).toBe(false);
  });

  it('nimmt eigene Schwellen an', () => {
    const streng = beurteile(blatt(), { ...SCHWELLEN, schaerfe: 1e9 });
    expect(streng.taugt).toBe(false);
  });
});
