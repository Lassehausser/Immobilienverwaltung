import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { beurteile } from "@/lib/rechnen";
import { satzZu } from "@/lib/meldungen";
import { einfarbig, HEIC_SATZ, hinweisAus, istFoto, missAufnahme } from "../bildguete-messen";

/* #1648 Teil A, Sollwert: „Ein absichtlich unscharfes und ein zu dunkles
   Beispielbild zeigen beim Hochladen sofort ihren Satz; ein gutes Foto zeigt
   keinen. Die Saetze kommen aus lib/meldungen.ts.“ */

/* Ein Bild in Graustufen, 1600 x 1200 (1,92 Mio. Bildpunkte, ueber der
   Grenze fuer „zu klein“). */
function bild(grau: (x: number, y: number) => number, breite = 1600, hoehe = 1200) {
  const daten = new Uint8ClampedArray(breite * hoehe * 4);
  for (let y = 0; y < hoehe; y += 1) {
    for (let x = 0; x < breite; x += 1) {
      const i = (y * breite + x) * 4;
      const g = grau(x, y);
      daten[i] = g; daten[i + 1] = g; daten[i + 2] = g; daten[i + 3] = 255;
    }
  }
  return { breite, hoehe, daten };
}
/* Schwarze Schrift auf weissem Papier, grob: duenne Striche in Zeilen. */
const schrift = (x: number, y: number) => (y % 24 < 3 && x % 7 < 4 ? 20 : 235);

describe("Bildgüte beim Hochladen", () => {
  it("ein gutes Foto zeigt keinen Satz", () => {
    expect(hinweisAus(beurteile(bild((x, y) => (schrift(x, y) === 20 ? 30 : 200))))).toBeNull();
  });

  it("ein unscharfes Foto zeigt seinen Satz, schwer", () => {
    /* Ein weicher Verlauf ohne Kanten: nichts ist scharf. */
    const h = hinweisAus(beurteile(bild((x) => 70 + Math.round((x / 1600) * 120))));
    expect(h).toEqual({ art: "schwer", text: satzZu("bild_unscharf", {}) });
  });

  it("ein zu dunkles Foto zeigt seinen Satz, schwer", () => {
    const h = hinweisAus(beurteile(bild((x, y) => (schrift(x, y) === 20 ? 2 : 40))));
    expect(h?.art).toBe("schwer");
    expect(h?.text).toBe(satzZu("bild_zu_dunkel", {}));
  });

  it("der schwere Befund geht vor, sonst der erste leichte", () => {
    const leicht = { gewicht: "leicht" as const, text: "leicht" };
    const schwer = { gewicht: "schwer" as const, text: "schwer" };
    expect(hinweisAus({ befunde: [leicht, schwer] as never })).toEqual({ art: "schwer", text: "schwer" });
    expect(hinweisAus({ befunde: [leicht] as never })).toEqual({ art: "leicht", text: "leicht" });
  });

  it("eine einfarbige Zeichenfläche gilt als nicht ausgelesen", () => {
    expect(einfarbig(bild(() => 0).daten)).toBe(true);
    expect(einfarbig(bild(schrift).daten)).toBe(false);
    const quelle = readFileSync(new URL("../bildguete-messen.ts", import.meta.url), "utf8");
    expect(quelle).toContain("if (einfarbig(data)) return null;");
    /* Weiss unter einem durchsichtigen Bild, vor dem Zeichnen. */
    expect(quelle.indexOf('stift.fillRect(0, 0, breite, hoehe);')).toBeLessThan(quelle.indexOf("stift.drawImage(bild, 0, 0, breite, hoehe);"));
  });

  it("gemessen werden Fotos, kein PDF", () => {
    expect(istFoto({ name: "a.jpg", type: "image/jpeg" })).toBe(true);
    expect(istFoto({ name: "IMG_1.HEIC", type: "" })).toBe(true);
    expect(istFoto({ name: "vertrag.pdf", type: "application/pdf" })).toBe(false);
  });

  it("was der Browser nicht öffnen kann, hält nichts auf; HEIC sagt es", async () => {
    /* Hier ohne Browser: `createImageBitmap` fehlt und wirft, wie bei
       einem HEIC in Chrome. */
    expect(await missAufnahme(new File([new Uint8Array(10)], "IMG_1.HEIC", { type: "image/heic" })))
      .toEqual({ art: "nicht_messbar", text: HEIC_SATZ });
    expect(await missAufnahme(new File([new Uint8Array(10)], "a.jpg", { type: "image/jpeg" }))).toBeNull();
    expect(await missAufnahme(new File([new Uint8Array(10)], "v.pdf", { type: "application/pdf" }))).toBeNull();
  });

  it("die Upload-Liste misst neben dem Hochladen und zeigt den Satz an der Zeile", () => {
    const upload = readFileSync(new URL("../upload.tsx", import.meta.url), "utf8");
    /* Vor dem Hochladen gestartet, nicht abgewartet. */
    expect(upload.indexOf("const messung = missAufnahme(datei);"))
      .toBeLessThan(upload.indexOf("const angenommen = await api().belegHochladen(datei, art, objektId"));
    expect(upload).toContain("void messung.then((hinweis) => {");
    /* „Neu aufnehmen“ oeffnet zuerst die Auswahl, dann entfernt es. */
    expect(upload).toMatch(/eingabe\.current\?\.click\(\);\s*void entfernen\(d\.id, hochgeladenerName\(d\)\);[\s\S]{0,120}Neu aufnehmen/);
  });
});
