import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nico, 2026-10-27: nach „Direkt zur Zentrale“ blieb der Bildschirm schwarz.
   Beide Wege in die Zentrale gehen über dieselbe Stelle, und die laedt die
   Zentrale selbst, wenn der Wechsel ausbleibt. */
const quelle = readFileSync(new URL("../willkommen.tsx", import.meta.url), "utf8");

describe("Rückfall in die Zentrale", () => {
  it("kein Weg ruft den Router an der Sicherung vorbei", () => {
    expect(quelle.match(/router\.push\(/g)).toHaveLength(1);
    expect(quelle).toMatch(/function zurZentrale\(\) \{\s*if \(weg\.current\) return;\s*router\.push\("\/start"\);[\s\S]*?rueckfall\.current = window\.setTimeout\(\(\) => window\.location\.assign\("\/start"\), RUECKFALL_MS\);/);
  });
  it("Film und „Direkt zur Zentrale“ gehen beide darüber", () => {
    expect(quelle).toContain("merkeAufblende();\n      zurZentrale();");
    expect(quelle).toContain("window.setTimeout(zurZentrale, 600);");
  });
  it("die Uhr endet mit der Seite", () => {
    expect(quelle).toMatch(/weg\.current = true;\s*if \(rueckfall\.current !== null\) window\.clearTimeout\(rueckfall\.current\);/);
  });
});
