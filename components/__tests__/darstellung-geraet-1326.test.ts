import { describe, expect, it } from "vitest";
import { DARSTELLUNG_SKRIPT, DARSTELLUNG_VORGABE } from "../darstellung-skript";

/* #1326, ADR 0448: ohne Wahl folgt die Darstellung dem Geraet; eine
   gespeicherte Wahl bleibt und geht der Vorgabe vor. */

describe("Darstellung nach dem Geraet", () => {
  it("ist ohne Wahl das Geraet", () => {
    expect(DARSTELLUNG_VORGABE).toBe("geraet");
    expect(DARSTELLUNG_SKRIPT).toContain('var vorgabe = "geraet";');
  });

  it("nimmt eine gespeicherte Wahl vor der Vorgabe", () => {
    expect(DARSTELLUNG_SKRIPT).toContain('wahl = localStorage.getItem("hausverwaltung.darstellung") || vorgabe;');
  });

  it("faerbt dunkel nach dem Geraet und hoert auf seinen Wechsel", () => {
    expect(DARSTELLUNG_SKRIPT).toContain('var dunkel = wahl === "dunkel" || (wahl === "geraet" && medien.matches);');
    expect(DARSTELLUNG_SKRIPT).toContain('medien.addEventListener("change"');
  });
});
