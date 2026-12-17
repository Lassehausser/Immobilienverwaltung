import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #624, ADR 0273: Abschluss und Startseite zeigen, was der Abrechnung
   je Objekt fehlt, aus `offenePunkteLesen` statt selbst gerechnet, und die
   Einrichtung schliesst auch mit offenen Punkten ab.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const abschluss = lies("../../app/einrichtung/abschluss/page.tsx");
const start = lies("../../app/(anwendung)/start/page.tsx");
const http = lies("../../app/anbindung/http.ts");

describe("offene Punkte vom Server", () => {
  it("die Anbindung ruft den Zugang des Servers", () => {
    expect(http).toContain("pfad(ZUGANG.offenePunkteLesen)");
  });
  it("der Abschluss haelt bei offenen Punkten nicht mehr an", () => {
    expect(abschluss).not.toContain("if (offen.length > 0) {\n      setKartenAb(0);\n      return;");
  });
  /* Seit Issue #916 (Lasse, 2026-10-09, Frage G): der Abschluss zeigt die
     offenen Punkte nicht mehr. Was der Abrechnung fehlt, fragt sie selbst,
     und kein Mietverhaeltnis, keine Vorauszahlung und keine Personenzahl
     stehen auf der Startseite. */
  it("der Abschluss zeigt die Punkte des Servers nicht mehr", () => {
    expect(abschluss).not.toContain("<Hinderniswege");
    expect(abschluss).not.toContain("api().offenePunkteLesen()");
    expect(abschluss).not.toContain("Angaben fehlen für die Abrechnung`");
  });
  it("die Startseite rechnet Mietverhaeltnis und Stammdaten nicht mehr selbst", () => {
    expect(start).not.toContain("mv.vorauszahlungen.length === 0");
    expect(start).not.toContain("mv.personenzahlen.length === 0");
    expect(start).toContain("api().offenePunkteLesen().catch(() => null)");
  });
});
