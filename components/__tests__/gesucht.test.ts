import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FRAGEBOGEN_JE_STATION, GESUCHT } from "../../app/texte/gesucht";

/* „Gesucht wird: …" darf nur nennen, was der Fragebogen des Lesens wirklich
   abfragt. Sonst waere die Zeile eine erfundene Zwischenmeldung, wie ADR 0163
   sie verworfen hat. → ADR 0212 */

function felder(bogen: string): string[] {
  const roh = JSON.parse(readFileSync(new URL(`../../lib/beleg/${bogen}-schema.json`, import.meta.url), "utf8"));
  const eigenschaften = roh.properties ?? roh.schema?.properties ?? {};
  return Object.keys(eigenschaften);
}

describe("Gesucht wird", () => {
  for (const [station, liste] of Object.entries(GESUCHT)) {
    it(`nennt für ${station} nur Felder aus dem Fragebogen`, () => {
      const vorhanden = felder(FRAGEBOGEN_JE_STATION[station as keyof typeof GESUCHT]);
      expect(vorhanden.length).toBeGreaterThan(0);
      for (const a of liste) expect(vorhanden, a.text).toContain(a.feld);
    });

    it(`hat für ${station} mehr als eine Angabe`, () => {
      expect(liste.length).toBeGreaterThan(1);
    });
  }
});
