import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1642, Anzeige (Entwurf mit Nico am 2026-11-12): die Messdienst-
   Rechnung kommt als drei Positionen, je eine Summe vom Blatt (ADR 0484,
   Punkt 5). Ihr Betrag misst an `zwischensumme.<n>`, nicht an der ersten
   Zeile des Abschnitts, und beim Ueberfahren leuchtet die Summenzeile auf.
   =========================================================================== */

import { rechnungsrahmen, rechnungsstelle } from "@/app/texte/rechnungsstellen";

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Summenposition der Messdienst-Rechnung", () => {
  it("die Position traegt die Nummer der Zwischensumme", () => {
    expect(maske).toContain("summe?: number;");
    expect(maske).toContain("...(zeile?.summe ? { summe: zeile.summe, fundstelle: zeile.fundstelle_schluessel ?? `zwischensumme.${zeile.summe}` } : {})");
  });
  it("der Betrag misst an der Summe vom Blatt, vor der ersten Zeile", () => {
    const summe = maske.indexOf('if (teil[2] === "betrag" && p?.summe) return zustandAus(wert, fundstellen[`zwischensumme.${p.summe}`] ?? null);');
    const zeile = maske.indexOf('const nr = teil[2] === "betrag" && p?.nachlass?.aus_zeile');
    expect(summe).toBeGreaterThan(-1);
    expect(summe).toBeLessThan(zeile);
  });
  it("die Summe bekommt einen Rahmen, den die Position beim Ueberfahren findet", () => {
    expect(rechnungsstelle("zwischensumme.2")).toBe("Summe");
    const f = { seite: 1, kasten: [0.1, 0.5, 0.8, 0.53] } as unknown as Parameters<typeof rechnungsrahmen>[0][string];
    expect(rechnungsrahmen({ "zwischensumme.2": f }).map((r) => r.schluessel)).toEqual(["zwischensumme.2"]);
  });
  it("ohne Position, die darauf zeigt, steht kein Summenrahmen", () => {
    expect(maske).toContain("!/^(gesamtkosten|zwischensumme)\\./.test(r.schluessel) || positionen.some((p) => p.fundstelle === r.schluessel)");
  });
});
