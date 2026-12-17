// #1721: was aus „Rechnungen prüfen“ nur angesehen wird, oeffnet in einem
// neuen Tab, und „Zurück zur Prüfung“ schliesst ihn (ADR 0504, Punkt 4).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(__dirname, pfad), "utf8");

describe("Zurück zur Prüfung aus einem neuen Tab", () => {
  const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
  const knopf = lies("../rueckknopf.tsx");

  it("die Verweise zum Ansehen tragen tab=neu und das Rueckziel mit Abfrage", () => {
    expect(seite).toContain("`/belege/${encodeURIComponent(b.id)}?tab=neu`} rueckziel={hierMitAbfrage} neuerTab");
    expect(seite).toContain("`/belege/${encodeURIComponent(e.id)}?tab=neu`} rueckziel={hierMitAbfrage} neuerTab");
  });

  it("der Rueckknopf heisst dann „Zurück zur Prüfung“ und schliesst den Tab, sonst fuehrt er zum Ziel", () => {
    expect(knopf).toContain('useSearchParams().get("tab") === "neu"');
    expect(knopf).toContain("Zurück zur Prüfung");
    expect(knopf).toContain("window.close();");
    expect(knopf).toContain("if (!window.closed) window.location.assign(ziel);");
  });
});
