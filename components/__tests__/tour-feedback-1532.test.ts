import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STIMME } from "../tour-stimme";

/* #1532 (Lasse, 2026-11-03): der Film erklaert am Ende das Feedback, und
   die Saetze zur Zentrale folgen ADR 0454. */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const film = lies("../tour-film.tsx");
const block = film.slice(film.indexOf("const SCHRITTE: Schritt[] = ["), film.indexOf("];", film.indexOf("const SCHRITTE: Schritt[] = [")));
const saetze = [...block.matchAll(/satz: "([^"]*)"/g)].map((m) => m[1]);

describe("Feedback im Film (#1532)", () => {
  it("zwei Schritte vor dem Abschied: der Knopf, dann das Zeigen", () => {
    expect(saetze.slice(-3)).toEqual([
      "Fällt Ihnen etwas auf, klicken Sie unten rechts auf „Feedback“.",
      "Mit „Etwas auf der Seite zeigen“ klicken Sie auf die Stelle, die Sie meinen. Der Klick löst dort nichts aus, Sie schreiben nur dazu.",
      "Das war die Tour. Viel Spaß mit Tectum!",
    ]);
    expect(block).toContain('{ szene: "feedback", fokus: "knopf", aufgabe: { art: "feedback" }');
    expect(block).toContain('{ szene: "feedback", fokus: "zeigen", aufgabe: { art: "zeigen" }');
  });

  it("die Maus macht beides vor, und die gewaehlte Stelle loest nichts aus", () => {
    expect(film).toContain('} else if (a.art === "feedback") {');
    expect(film).toContain('} else if (a.art === "zeigen") {');
    /* Die Stelle ist nur waehrend des Zeigens klickbar, und ihr Klick fuehrt
       nur zum Feld. */
    expect(film).toContain('pointerEvents: fb && feedback === "zeigen" ? "auto" : "none"');
    expect(film).toContain("Was ist Ihnen aufgefallen?");
  });

  it("fragt nach der Stelle wie der echte Knopf, und erst „Ja“ oeffnet das Feld", () => {
    expect(film).toContain("Meinen Sie diese Stelle?");
    expect(film).toContain("Andere Stelle");
    expect(film).toContain('setFeedback("bestaetigen");');
    expect(film).toContain('style={auftritt(fb && feedback === "gewaehlt", 250, 8)}');
    expect(film).toContain('spaeter(t + 350 + WEG_ZIEL_MS, () => jaWaehlen());');
  });
});

describe("Saetze zur Zentrale nach ADR 0454 (#1532)", () => {
  it("nennen, was die Zentrale zeigt", () => {
    expect(saetze).toContain("Die drei häufigsten Handgriffe zuerst: eine Rechnung hinzufügen, eine Abrechnung erstellen oder ein Objekt anlegen.");
    expect(saetze).toContain("Rechts stehen Ihre To-dos. Klicken Sie darauf, werden Sie direkt an den richtigen Ort geführt.");
    expect(saetze).toContain("Im Überblick sehen Sie die Kaltmiete im Monat, die vermieteten Einheiten und Ihre Objekte.");
    expect(film).not.toContain("Miete, Cashflow, Vermietung und die nächste Frist");
  });

  it("jeder neue Satz ist fuer die Aufnahme eingetragen", () => {
    for (const datei of ["tour-02.mp3", "tour-03.mp3", "tour-04.mp3", "tour-27.mp3", "tour-28.mp3"]) {
      expect(STIMME.some((e) => e.datei === datei && saetze.includes(e.satz)), datei).toBe(true);
    }
  });

  it("die Schritt-Tour unter Hilfe nennt keinen Block, den es nicht mehr gibt", () => {
    expect(lies("../tour/schritte.ts")).not.toContain("was zuletzt dazukam");
  });
});
