import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Der Hinweis zur Erkennung der Anschrift auf der alten Abrechnung geht weg,
   sobald der Vermieter die Zuordnung entschieden hat (2026-10-07) - ausser
   "Am Objekt berichtigen" wird angeboten.
   =========================================================================== */

const seite = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");

describe("Hinweis zur Anschrift nach der Wahl", () => {
  it("entschieden heisst: Objekt selbst gewaehlt oder Einheit gewaehlt", () => {
    /* Seit #740 ist eine sicher erkannte Einheit vorgewaehlt; entschieden
       hat der Vermieter erst, wenn er selbst waehlt (einheitGesetzt). */
    expect(seite).toContain('const zuordnungEntschieden = hausId !== "" && (objektId !== null || (einheitGesetzt ?? "") !== "")');
  });
  it("bleibt stehen, solange am Objekt berichtigt werden kann", () => {
    expect(seite).toContain("&& !(erkennung?.berichtigen && erkennung.kandidat === hausId);");
  });
  it("der Hinweis haengt an der Entscheidung", () => {
    expect(seite).toContain("&& !zuordnungEntschieden");
  });
});
