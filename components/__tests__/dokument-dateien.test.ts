import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { aufteilungAus, werdenFrei } from "../dokument-dateien";

/* ===========================================================================
   Issue #472, Teil 2: die Dateien eines Dokuments entfernen oder abspalten
   (ADR 0218), und Karten ohne Mietvertrag, die sich aufklappen lassen.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Was an den Server geht", () => {
  it("nichts, solange alles behalten wird", () => {
    expect(aufteilungAus({})).toBeNull();
    expect(aufteilungAus({ a: "behalten", b: "behalten" })).toBeNull();
  });
  it("nur die genannten Dateien, getrennt nach entfernen und abspalten", () => {
    expect(aufteilungAus({ a: "behalten", b: "abspalten", c: "entfernen" })).toEqual({ abspalten: ["b"], entfernen: ["c"] });
  });
});

describe("Was ohne eigene Wahl frei wird", () => {
  it("nichts, solange die erste Datei bleibt", () => {
    expect(werdenFrei("a", { b: "entfernen" })).toEqual([]);
  });
  it("die behaltenen, wenn die erste Datei geht", () => {
    expect(werdenFrei("a", { a: "entfernen", b: "behalten", c: "abspalten" })).toEqual(["b"]);
  });
});

describe("An der Quelle", () => {
  const baustein = lies("../dokument-dateien.tsx");
  const pruef = lies("../pruefbildschirm.tsx");
  it("liest sofort, was neu zu lesen ist, auch nach einem Abbruch mittendrin", () => {
    expect(baustein).toContain("await neuLesen(a.neu_zu_lesen);");
    expect(baustein).toContain("await neuLesen(erledigt.neu_zu_lesen ?? []);");
  });
  it("das Fenster liegt ueber der Seite und nicht nur ueber der Karte", () => {
    expect(baustein).toContain("createPortal(");
  });
  it("Entfernen und Aufteilen stehen oben auf der Karte, nicht mehr am Fuss", () => {
    expect(pruef).toContain("<DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} leise />");
    expect(pruef).not.toContain("<BlattEntfernen");
  });
  it("eine Karte ohne Mietvertrag laesst sich aufklappen", () => {
    expect(pruef).toContain('{blattAuf ? "Dokument zuklappen" : "Dokument ansehen"}');
    expect(pruef).toContain("useBlatt(beleg.id, vorschlag !== null || blattAuf || wirdGelesen)");
  });
});
