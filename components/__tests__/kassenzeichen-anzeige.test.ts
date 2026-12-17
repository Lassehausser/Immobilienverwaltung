import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { KASSENZEICHEN_INFO, kassenzeichenHilfe } from "@/app/texte/doppelverdacht";

/* ===========================================================================
   Issue #795, ADR 0314: Das Kassenzeichen eines Gebuehrenbescheids steht nur
   zum Ansehen da. Es zaehlt nicht als Rechnungsnummer und laesst sich nicht
   berichtigen.
   =========================================================================== */

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Das Kassenzeichen", () => {
  it("steht in der Maske unter der Rechnungsnummer, mit dem Wert", () => {
    /* Seit ADR 0409 geht bei einer Aufstellung ohne Nummer der Satz dazu vor. */
    expect(q).toContain("beleg?.kassenzeichen ? kassenzeichenHilfe(beleg.kassenzeichen) : undefined}");
    expect(kassenzeichenHilfe("5.1234.1")).toBe("Kassenzeichen laut Bescheid: 5.1234.1. Es zählt nicht als Rechnungsnummer.");
  });
  it("steht in der Uebersicht als eigene Zeile ohne Stift", () => {
    expect(q).toContain('...(b.kassenzeichen ? [{ k: "kassenzeichen", beschriftung: "Kassenzeichen", wert: b.kassenzeichen }] : [])');
    expect(q).toContain("<Lesezeile beschriftung={z.beschriftung} wert={z.wert} info={KASSENZEICHEN_INFO} />");
  });
  it("hoechstens zwei Saetze (ADR 0307)", () => {
    expect(KASSENZEICHEN_INFO.split(". ").length).toBeLessThanOrEqual(2);
  });
});
