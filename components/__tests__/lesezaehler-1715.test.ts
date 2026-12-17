import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SATZ_ZUSAMMENFUEGEN } from "../warteseite";

/* ===========================================================================
   #1715, ADR 0503: Unter „Objekt anlegen“ stand beim Lesen „Gesucht wird“,
   und die Zeile blieb nach acht Sekunden fuenf Minuten lang stehen. Jetzt
   steht dort „N von M gelesen“ mit laufendem Balken, die Zahlen vom Server,
   und nach dem letzten Blatt der Satz zum Zusammenfuegen.
   =========================================================================== */

const seite = readFileSync(new URL("../objekt-aus-unterlagen.tsx", import.meta.url), "utf8");
const warteseite = readFileSync(new URL("../warteseite.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

describe("Objekt anlegen: Zaehler beim Lesen (ADR 0503)", () => {
  it("zeigt kein „Gesucht wird“ mehr", () => {
    expect(seite).not.toContain("GesuchtWird");
    expect(seite).not.toContain("gesucht-wird");
  });
  it("nimmt beide Zahlen aus dem Lesestand der Station stammdaten", () => {
    expect(seite).toContain('x.stufe === "stammdaten"');
    expect(seite).toContain("gelesen: s.gelesen");
    expect(seite).toContain("insgesamt: s.insgesamt");
    expect(seite).toMatch(/von \{anzahl\(zahlen\.insgesamt\)\}<\/span> gelesen/);
  });
  it("zeigt einen Balken mit dem laufenden Streifen", () => {
    expect(seite).toContain('role="progressbar"');
    expect(seite).toContain("leiste-abtaster");
    expect(seite).toContain("calc(${zahlen.gelesen} / ${zahlen.insgesamt} * 100%)");
  });
  it("sagt beim Zusammenfuegen, was passiert, mit demselben Satz wie die Warteseite", () => {
    expect(SATZ_ZUSAMMENFUEGEN).toBe("Seiten, die zusammengehören, werden zusammengefügt.");
    expect(seite).toContain('s.zustand === "zusammenfuegen" ? SATZ_ZUSAMMENFUEGEN');
    expect(warteseite).toContain('s.zustand === "zusammenfuegen" ? SATZ_ZUSAMMENFUEGEN');
  });
  it("haelt den Streifen ohne Bewegung an", () => {
    expect(css).toMatch(/html\[data-bewegung="aus"\] \.leiste-abtaster/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.leiste-abtaster/);
  });
});
