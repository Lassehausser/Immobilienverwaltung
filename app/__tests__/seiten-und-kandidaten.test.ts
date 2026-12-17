import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seitensatz } from "../texte/seiteninhalt";
import type { Seiteninhalt } from "../anbindung";

/* ===========================================================================
   Issue #314: sagen, welche Seiten vorliegen. Issue #86: die Objekte nennen,
   auf die die Anschrift passt.
   =========================================================================== */

const seite = (teil: Partial<Seiteninhalt>): Seiteninhalt =>
  ({ seite: 1, mit_text: true, paragraphen: [], ueberschriften: [], vertragskopf: false, ...teil });

describe("Was vorliegt, wenn der Vertragsanfang fehlt", () => {
  it("die Paragraphen von bis, ueber alle Seiten mit Text", () => {
    expect(seitensatz([seite({ paragraphen: [21, 20] }), seite({ seite: 2, paragraphen: [23, 22] })], false))
      .toBe("Wir sehen nur Seiten mit § 20 bis § 23, der Vertragsanfang fehlt.");
  });
  it("ohne Paragraphen die Ueberschriften", () => {
    expect(seitensatz([seite({ ueberschriften: ["Hausordnung"] })], false))
      .toBe("Wir sehen nur Seiten mit „Hausordnung“, der Vertragsanfang fehlt.");
  });
  it("kein Satz, wenn der Anfang da ist oder keine Seite Text traegt", () => {
    expect(seitensatz([seite({ paragraphen: [1], vertragskopf: true })], true)).toBeNull();
    expect(seitensatz([seite({ mit_text: false })], null)).toBeNull();
    expect(seitensatz(undefined, undefined)).toBeNull();
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../../components/pruefbildschirm.tsx", import.meta.url), "utf8");
  it("die Kandidaten kommen vom Server, wenn er sie nennt", () => {
    expect(pruef).toContain("const passende = vorschlag.passende_objekte ?? [];");
  });
  it("der Befund steht an der Zuordnung und nicht noch einmal unten", () => {
    // Seit dem 2026-10-02 gibt es unten keine Sammelliste mehr; und keine
    // Zeile fuehrt das Feld `objekt`, an dem der Befund haengt - er steht
    // nur an der Zuordnung.
    expect(pruef).not.toContain("<Befundliste");
    expect(pruef).not.toMatch(/befundfelder: \[[^\]]*"objekt"[,\]]/);
  });
});
