import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #652, ADR 0278: fehlen laut den Seitenzahlen Seiten, haengt der
   Server einen leichten Befund mit `feld: "seiten"` an die Lesung. Die
   Pruefseite der eigenen Abrechnung zeigt ihn mit den freien Befunden; die
   der Vertraege liess ihn bis zum 2026-10-07 weg.
   =========================================================================== */

const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Fehlende Seiten auf der Pruefseite der Vertraege", () => {
  it("nimmt den Befund in die Hinweise ohne eigene Zeile auf", () => {
    expect(q).toContain('|| b.feld === "dokument" || b.feld === "seiten")');
  });
  it("nennt ihn als Seiten, der Satz des Servers hinter dem Info-Knopf", () => {
    expect(q).toContain(': b.feld === "seiten" ? "Seiten"');
    expect(q).toContain("<Infohinweis beschriftung={`Warum ${wo} prüfen?`} text={b.text} />");
  });
});
