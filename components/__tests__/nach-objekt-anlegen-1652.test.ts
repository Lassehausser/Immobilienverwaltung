import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1652 (Notizen 14 und 15), Entwurf mit Nico am 2026-11-12: nach
   „Objekt anlegen“ ein ruhiger Kasten statt dreier Listen. Je Objekt eine
   Zeile mit „N zu prüfen“ aus `je_objekt` des Servers, ein Knopf: die
   eigene Abrechnung zuerst, sonst die Rechnungen.
   =========================================================================== */

const seite = readFileSync(new URL("../objekt-aus-unterlagen.tsx", import.meta.url), "utf8");
const http = readFileSync(new URL("../../app/anbindung/http.ts", import.meta.url), "utf8");
const texte = readFileSync(new URL("../../app/texte/objekt-anlegen.ts", import.meta.url), "utf8");

describe("Nach dem Anlegen", () => {
  it("die Anbindung reicht die neuen Felder durch", () => {
    expect(http).toContain("je_objekt: a.je_objekt ?? []");
    expect(http).toContain("weitere_zugeordnet: a.weitere_zugeordnet ?? []");
    expect(http).toContain("ohne_objekt: a.ohne_objekt ?? []");
  });
  it("die Zahl je Objekt kommt vom Server", () => {
    expect(seite).toContain("setJeObjekt(r.je_objekt)");
    expect(seite).toMatch(/zu_pruefen \?\? 0/);
    expect(seite).toContain("zu prüfen</span>");
  });
  it("die langen Listen stehen nach dem Anlegen nicht mehr da", () => {
    expect(seite).toContain("andere.length > 0 && imKasten.length === 0");
    expect(seite).toContain("zugeordneteRechnungen.length > 0 && imKasten.length === 0");
    expect(texte).not.toContain("NACH_DEM_ANLEGEN");
  });
  it("ein Knopf: die Abrechnung zuerst, mit Rueckweg", () => {
    expect(texte).toContain('ABRECHNUNG_PRUEFEN = "Abrechnung prüfen"');
    expect(seite).toMatch(/href=\{`\/dokumente\/\$\{encodeURIComponent\(ersteAbrechnung\)\}`\} rueckziel="hier" art="primaer"/);
    /* Ohne Kasten (nach dem Neuladen, ohne Zahlen) bleibt der Knopf der Rechnungen. */
    expect(seite).toContain("offeneRechnungen.length > 0 && !abrechnungKarte && (ersteAbrechnung === null || imKasten.length === 0)");
  });
  it("nach dem Neuladen steht der Kasten aus je_objekt, und nur die juengste Antwort zaehlt", () => {
    expect(seite).toMatch(/const imKasten = haeuser\.length > 0\s*\? haeuser\s*: \(jeObjekt \?\? \[\]\)/);
    expect(seite).toContain("lauf === zuordnungLauf.current");
    expect(seite).not.toMatch(/art=\{haeuser\.length > 0 \? "sekundaer" : "primaer"\}/);
  });
});
