import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { satzZu } from "@/lib/meldungen";
import { kautionUeberGrenze } from "@/lib/rechnen";
import { kautionSatz } from "../mietverhaeltnisse-erfassung";

/* #1178 Punkt 2: die Kautionsgrenze aus dem Kern, der Satz aus dem Katalog. */
const form = (kaution: string, miete: string) => ({
  kaution, beginn: "2025-01-01",
  kaltmieten: [{ schluessel: "s1", gueltig_ab: "2025-01-01", a: miete, b: "" }],
});

describe("Kaution in der Mietverhältnis-Maske", () => {
  const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
  it("rechnet nicht selbst", () => {
    expect(q).not.toMatch(/kaution > (grund)?miete \* 3/);
    expect(q).not.toContain("Bitte prüfen Sie beide Beträge");
    expect(q).not.toContain("höher als drei Kaltmieten`");
  });
  it("dieselbe Regel wie der Kern: genau drei Kaltmieten sind erlaubt", () => {
    expect(kautionSatz(form("2.400,00", "800,00"))).toBeNull();
    expect(kautionUeberGrenze(240_000, 80_000)).toBe(false);
    expect(kautionSatz(form("2.400,01", "800,00"))).toBe(satzZu("kaution_ueber_drei_kaltmieten", { kaution: "2.400,01 EUR", grenze: "2.400,00 EUR" }));
    expect(kautionUeberGrenze(240_001, 80_000)).toBe(true);
    expect(kautionSatz(form("", "800,00"))).toBeNull();
    expect(kautionSatz(form("3.000,00", ""))).toBeNull();
  });
});
