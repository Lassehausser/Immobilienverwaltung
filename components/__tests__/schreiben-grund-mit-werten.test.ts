import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SCHREIBENMERKMAL_TEXT } from "@/app/texte/schreibenmerkmal";

/* ===========================================================================
   Issue #741, Serverhaelfte #855: passt ein Mieterhoehungsschreiben zu keinem
   Mietverhaeltnis, nennt die Seite den Grund mit beiden Werten, hebt das
   naechstliegende hervor (nie vorausgewaehlt) und sagt vor dem Archivieren,
   warum es nicht geht.
   =========================================================================== */

const a = readFileSync(new URL("../anpassungspruefung.tsx", import.meta.url), "utf8");

describe("Mieterhoehungsschreiben ohne Mietverhaeltnis", () => {
  it("je Merkmal beide Werte; der Satz des Servers nur ohne sie (seit 2026-10-21)", () => {
    expect(a).toContain("{ohne ? ohne.mietverhaeltnis.satz : ");
    expect(a).toContain("{SCHREIBENMERKMAL_TEXT[a.feld]}: {a.gelesen");
  });
  it("das naechstliegende hervorgehoben, nicht vorausgewaehlt", () => {
    expect(a).toContain('m.mietverhaeltnis_id === naechstes ? "Liegt am nächsten. " : ""');
    expect(a).not.toContain("setGewaehlt(naechstes");
  });
  it("vor dem Archivieren der Grund, wenn kein Objekt feststeht", () => {
    expect(a).toContain("ohne?.objekt_id === null && ohne.objekt_satz");
  });
  it("die Woerter fuer die vier Merkmale sind keine Platzhalter mehr", () => {
    expect(SCHREIBENMERKMAL_TEXT).toEqual({ empfaenger: "Name", anschrift: "Anschrift", datum: "Datum des Schreibens", ende: "Mietende" });
  });
});
