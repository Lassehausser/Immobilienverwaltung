import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #794 (ADR 0294, Server #729): weichen an einer Rechnung ohne Objekt
   Postleitzahl oder Ort vom Objekt ab, laesst sich die Anschrift am Objekt
   berichtigen, wie bei der Abrechnung seit #746.
   =========================================================================== */

const b = readFileSync(new URL("../anschrift-berichtigen.tsx", import.meta.url), "utf8");
const m = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Am Objekt berichtigen an der Rechnung", () => {
  it("nur ueber den schmalen Weg, nie ueber das ganze Objekt", () => {
    expect(b).toContain("api().objektAnschriftBerichtigen(kandidat!, belegId)");
    expect(b).not.toContain("api().objektSpeichern(");
  });
  it("der Server entscheidet, ob es angeboten wird", () => {
    expect(b).toContain("if (!erkennung.berichtigen || !kandidat) return null;");
  });
  it("nur Postleitzahl und Ort, nie Strasse oder Hausnummer", () => {
    expect(b).toContain('a.feld === "plz" || a.feld === "ort"');
  });
  it("erst beide Werte zeigen, dann auf Zuruf absenden", () => {
    expect(b).toContain("„{a.bestand}“ wird „{a.gelesen}“");
    expect(b).toContain('"Ja, am Objekt ändern"');
  });
  it("als Zeile, nicht als Kasten (ADR 0307, Stufe 2)", () => {
    expect(b).not.toContain("<Hinweis");
  });
  it("steht an der Rechnung ohne Objekt und laedt danach die Objekte neu", () => {
    expect(m).toContain("<AnschriftBerichtigen");
    expect(m).toContain("ohneObjekt && beleg && erkennung?.berichtigen && erkennung.kandidat");
    expect(m).toContain("setObjekte(await api().objekteLaden());");
  });
});
