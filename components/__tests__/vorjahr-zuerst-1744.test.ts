/* In „Objekt anlegen“ erst die Abrechnung des Vorjahres, dann „Rechnungen
   prüfen“ (#1744, ADR 0525; Entwurf mit Nico am 2026-11-18). Solange die
   Karte zur Abrechnung steht, fehlt der Knopf in die Sammelpruefung. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const seite = readFileSync("components/objekt-aus-unterlagen.tsx", "utf8");

describe("Abrechnung des Vorjahres vor den Rechnungen (#1744)", () => {
  it("eine Bedingung fuer die Karte", () => {
    expect(seite).toContain("const abrechnungKarte = haeuser.length > 0 && alleEntschieden && !abrechnungWeg && ersteAbrechnung === null;");
    expect(seite).toContain("{abrechnungKarte ? (");
  });

  it("der Knopf „Rechnungen prüfen“ wartet, solange die Karte steht", () => {
    /* Seit #1783 fuehrt der Knopf zum neuen Objekt statt `alle=1`. */
    const knopf = seite.indexOf("href={`/belege/pruefen?von=objekt-neu${rechnungenPruefenFilter}`}");
    const bedingung = seite.lastIndexOf("{alleEntschieden && offeneRechnungen.length > 0", knopf);
    expect(knopf).toBeGreaterThan(0);
    expect(seite.slice(bedingung, knopf)).toContain("&& !abrechnungKarte &&");
  });

  it("die Zahl kommt vom Server, nicht aus einer eigenen Rechnung", () => {
    expect(seite).toContain("if (lauf === zuordnungLauf.current && r?.entschieden && r.je_objekt) setJeObjekt(r.je_objekt);");
  });
});
