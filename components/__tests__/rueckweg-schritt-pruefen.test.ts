import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1041, Nachpruefung vom 2026-10-22: im Schritt „Prüfen“ der Abrechnung
   fuehrten „Abrechnung übernehmen“ und „Rechnung öffnen“ ohne Rueckweg
   hinaus. Die Zielseite (Rahmen mit Rueckknopf) bietet ihn, sobald der
   Verweis das Rueckziel traegt (ADR 0373).
   =========================================================================== */

const seite = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx", import.meta.url), "utf8");

describe("Schritt Prüfen: jeder Verweis hinaus traegt das Rueckziel", () => {
  it("kein Textverweis ohne rueckziel", () => {
    const verweise = seite.match(/<Textverweis\b[^>]*>/g) ?? [];
    expect(verweise.length).toBeGreaterThan(0);
    expect(verweise.filter((v) => !/\brueckziel=/.test(v))).toEqual([]);
  });
  it("„Abrechnung übernehmen“ fuehrt mit Rueckweg in die Einrichtung", () => {
    expect(seite).toContain('<Textverweis rueckziel="hier" href="/einrichtung/upload/abrechnung/pruefen"');
  });
});
