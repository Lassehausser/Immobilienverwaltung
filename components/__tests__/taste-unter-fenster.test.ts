import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { tasteGehoertAnderem } from "../taste-unter-fenster";

/* ===========================================================================
   Escape unter einem Fenster (2026-10-14): das Menue der Hauptnavigation und
   der Kostendurchgang der Pruefung hoerten am `document` bzw. `window` auf
   Escape, auch wenn darueber ein Fenster offen war (etwa die Anmeldung nach
   gefallener Sitzung). Ein Escape schloss dann beide.

   Keine DOM-Umgebung im Projekt (siehe fenster-fokus.test.ts): die
   Bedingung wird direkt geprueft, die Anbindung am Aufbau.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Wem eine Taste gehoert", () => {
  it("ohne Fenster und unbehandelt: dem Hoerer selbst", () => {
    expect(tasteGehoertAnderem({ defaultPrevented: false }, false)).toBe(false);
  });

  it("mit offenem Fenster: dem Fenster", () => {
    expect(tasteGehoertAnderem({ defaultPrevented: false }, true)).toBe(true);
  });

  it("schon behandelt: dem, der sie behandelt hat", () => {
    expect(tasteGehoertAnderem({ defaultPrevented: true }, false)).toBe(true);
    expect(tasteGehoertAnderem({ defaultPrevented: true }, true)).toBe(true);
  });

  it("fragt ohne Angabe den Stapel der Fenster, und dort ist keines offen", () => {
    expect(tasteGehoertAnderem({ defaultPrevented: false })).toBe(false);
  });
});

describe("Die beiden Hoerer fragen, bevor sie handeln", () => {
  it("das Menue der Hauptnavigation, vor dem Schliessen", () => {
    const quelle = lies("../hauptnavigation.tsx");
    const block = quelle.slice(quelle.indexOf('if (e.key !== "Escape") return;'), quelle.indexOf("setOffen(false);\n      menueknopf"));
    expect(block).toContain("tasteGehoertAnderem(e)");
  });

  it("der Kostendurchgang, vor allen seinen Tasten", () => {
    const quelle = lies("../kostenfragen.tsx");
    const block = quelle.slice(quelle.indexOf("const taste = (e: KeyboardEvent)"), quelle.indexOf('if (e.key === "Escape") onSchliessen();'));
    expect(block).toContain("if (tasteGehoertAnderem(e)) return;");
  });
});
