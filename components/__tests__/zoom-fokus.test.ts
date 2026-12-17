import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { begrenzt, naechsteStufe, versatzNachZoom, ZOOM_MAX, ZOOM_MIN } from "../blattpruefer";

/* ===========================================================================
   Zoom und Fokusansicht beim Pruefen (Issue #425).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Zoom", () => {
  it("geht mit den Knoepfen von Stufe zu Stufe, auch von einem Wert zwischen zwei Stufen", () => {
    expect(naechsteStufe(1, 1)).toBe(1.25);
    expect(naechsteStufe(1.49, 1)).toBe(1.5);
    expect(naechsteStufe(1.49, -1)).toBe(1.25);
    expect(naechsteStufe(2.5, 1)).toBe(ZOOM_MAX);
    expect(naechsteStufe(1, -1)).toBe(ZOOM_MIN);
  });

  it("bleibt zwischen 100 und 250 Prozent, darueber waere das Bild unscharf", () => {
    expect(begrenzt(0.4)).toBe(1);
    expect(begrenzt(9)).toBe(2.5);
    expect(begrenzt(1.7)).toBe(1.7);
  });

  it("haelt den Punkt unter dem Zeiger fest", () => {
    // Zeiger 200 Bildpunkte im Ausschnitt, nichts gescrollt, Zoom verdoppelt:
    // der Punkt lag bei 200 und liegt jetzt bei 400, also 200 weiter scrollen.
    expect(versatzNachZoom(0, 200, 1, 2)).toBe(200);
    // Zurueck auf 100 Prozent faellt der Versatz nie unter null.
    expect(versatzNachZoom(100, 50, 2, 1)).toBe(25);
    expect(versatzNachZoom(0, 300, 2, 1)).toBe(0);
  });
});

describe("An der Quelle", () => {
  const blatt = lies("../blattpruefer.tsx");
  it("faengt den Pinch ab, bevor der Browser die ganze Seite vergroessert", () => {
    expect(blatt).toContain('kasten.addEventListener("wheel", rad, { passive: false });');
    expect(blatt).toContain('kasten.addEventListener("gesturechange", gesteLaeuft);');
  });
  it("die Fokusansicht gilt nur, solange ein Blatt da ist", () => {
    expect(blatt).toContain("const an = fokusLesen() && blaetterDa > 0;");
  });
  it("alle Prueflayouts tragen das Raster, das die Fokusansicht umstellt", () => {
    for (const datei of ["../pruefbildschirm.tsx", "../abrechnungspruefung.tsx", "../anpassungspruefung.tsx", "../feldabgleich.tsx", "../rechnungsmaske.tsx"]) {
      expect(lies(datei), datei).toContain("pruefraster");
    }
    expect(lies("../../app/globals.css")).toContain('html[data-fokus="an"] .pruefraster {');
  });
});
