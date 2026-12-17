import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ANGEBOTEN, kostenart } from "@/lib/katalog";

/* ===========================================================================
   Issue #1644, ADR 0486: Versicherungen als „umlegbar“ und „nicht umlegbar“.
   Die Auswahl der Erfassung bietet nur `ANGEBOTEN` an; ein abgelegter alter
   Code (Vorjahr, Praxis) steht weiter mit Namen da.
   =========================================================================== */

const erfassung = readFileSync(new URL("../../app/erfassung.tsx", import.meta.url), "utf8");
const mock = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");
const muster = ["musterbestand.ts", "musterbestand-hart.ts"]
  .map((d) => readFileSync(new URL(`../../app/anbindung/${d}`, import.meta.url), "utf8")).join("\n");

describe("Versicherungen in der Auswahl", () => {
  it("die Erfassung bietet nur den angebotenen Katalog an", () => {
    expect(erfassung).not.toMatch(/\bKATALOG\b/);
    expect(erfassung).toContain("...ANGEBOTEN].map((k) =>");
  });
  it("ein alter Code bleibt mit Namen stehen", () => {
    expect(erfassung).toContain("...(ka && !ANGEBOTEN.includes(ka) ? [ka] : [])");
    expect(ANGEBOTEN.some((k) => k.code === "versicherung_gebaeude")).toBe(false);
    expect(kostenart("versicherung_gebaeude")?.bezeichnung).toBeTruthy();
  });
  it("die beiden Sammelarten stehen zur Wahl, der Nachbau erwartet die umlegbare", () => {
    expect(ANGEBOTEN.map((k) => k.code)).toEqual(expect.arrayContaining(["versicherung_umlegbar", "versicherung_nicht_umlegbar"]));
    expect(mock).toMatch(/const ERWARTET_KATALOG = \[[^\]]*"versicherung_umlegbar"/);
    expect(mock).not.toMatch(/const ERWARTET_KATALOG = \[[^\]]*"versicherung_gebaeude"/);
    /* Sonst fehlt in den Mustern dauerhaft eine Versicherung. */
    expect(muster).not.toMatch(/"versicherung_(gebaeude|feuer|haftpflicht|gesamt)"/);
  });
});
