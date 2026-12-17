import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nico, 2026-10-28: „Unterlagen lesen lassen“ stand schon nach der ersten
   fertigen Datei da. Gelesen wurden zwei, vierzehn kamen danach. Der Knopf
   kommt erst, wenn keine Datei mehr hochgeht. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const ablage = lies("../upload.tsx");
const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");

describe("Lesen erst nach allen Uploads", () => {
  it("die Ablagefläche meldet, wie viele Dateien noch laufen", () => {
    expect(ablage).toContain("onInArbeit?: (anzahl: number) => void;");
    expect(ablage).toMatch(/onInArbeit\?\.\(inArbeit\.length\);[\s\S]*?\}, \[inArbeit\.length\]\);/);
  });
  it("die Objektseite zeigt den Knopf erst bei null laufenden", () => {
    expect(seite).toContain("onInArbeit={setLaufend}");
    const warten = seite.indexOf("{laufend > 0 ? (");
    const knopf = seite.indexOf("Unterlagen lesen lassen");
    expect(warten).toBeGreaterThan(-1);
    expect(warten).toBeLessThan(knopf);
    expect(seite).toMatch(/<Knopf art="primaer" disabled[^>]*>[\s\S]*?"Noch 1 Datei wird hochgeladen" : `Noch \$\{anzahl\(laufend\)\} Dateien werden hochgeladen`/);
  });
});
