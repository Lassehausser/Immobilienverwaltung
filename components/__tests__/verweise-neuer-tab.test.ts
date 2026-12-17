import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* ===========================================================================
   Ein Verweis zum Ansehen aus der Rechnung oeffnet einen neuen Tab (#1605,
   Notizen 3, 4 und 11). Die Rechnung steht auch als Karte in der
   Sammelpruefung; ein Wechsel im selben Tab verlor dort die Stelle in der
   Reihe. „Abbrechen“, „Zurück“ und „Berichtigen“ fuehren mit Absicht weg
   und stehen deshalb nicht hier.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const knopf = readFileSync(new URL("../knopf.tsx", import.meta.url), "utf8");

const ANSEHEN = ["In der Abrechnung des Vorjahres nachsehen", "In der Abrechnung nachsehen", "Den anderen ansehen"];

describe("Ansehen aus der Rechnung im neuen Tab (#1605)", () => {
  for (const text of ANSEHEN) {
    it(text, () => {
      const stelle = maske.indexOf(text);
      expect(stelle, text).toBeGreaterThan(0);
      const verweis = maske.slice(maske.lastIndexOf("<", maske.lastIndexOf("href=", stelle)), stelle);
      expect(verweis).toMatch(/^<(Textverweis|Verweisknopf)\b/);
      expect(verweis).toMatch(/\bneuerTab\b/);
    });
  }

  it("der Verweisknopf kann einen neuen Tab oeffnen", () => {
    const fn = knopf.slice(knopf.indexOf("export function Verweisknopf("), knopf.indexOf("export function", knopf.indexOf("export function Verweisknopf(") + 1));
    expect(fn).toContain("neuerTab = false");
    expect(fn).toContain('neuerTab ? { target: "_blank", rel: "noopener noreferrer" }');
  });
});
