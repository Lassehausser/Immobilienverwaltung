import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #716 und #794 (Server #816, ADR 0294): eine Rechnung ohne Objekt
   zeigt, welche Objekte zur Anschrift passen, statt immer "passte zu keinem
   Objekt" zu sagen.
   =========================================================================== */

const m = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Objektwahl an der Rechnung", () => {
  it("merkt sich die Erkennung beim Lesen des Entwurfs, nicht beim Speichern", () => {
    expect(m).toContain("setErkennung(stand.objekt_erkennung);");
  });
  it("ein sicherer Treffer ist vorgewaehlt", () => {
    expect(m).toContain('if (stand.objekt_erkennung?.antwort === "sicher" && stand.objekt_erkennung.kandidat) {');
  });
  it("die passenden Objekte stehen oben in der Auswahl", () => {
    expect(m).toContain("...objektwahl.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))");
  });
  it("passt zu keinem nur, wenn es so ist; nichts erkannt heisst nicht passt zu keinem", () => {
    expect(m).not.toContain("Die Anschrift auf der Rechnung passte zu keinem Objekt.");
    expect(m).toContain('"Aus der Rechnung ließ sich keine Anschrift erkennen.');
    expect(m).toContain('"Die Anschrift auf der Rechnung passt zu keinem Ihrer Objekte.');
  });
  it("ein naheliegender Kandidat mit einem Klick", () => {
    expect(m).toContain('erkennung?.antwort === "nicht_sicher" && erkennung.kandidat && objektId === ""');
  });
});
