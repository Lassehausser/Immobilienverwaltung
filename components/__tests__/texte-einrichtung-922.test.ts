import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #922 (Lasses Lauf vom 2026-10-08), Wortlaut von Nico am 2026-10-09:
   keine Zuordnungsliste unter den Abrechnungen (ADR 0332), Mieterhoehungen
   im Hilfetext der Vertraege. Der Gruss behaelt den Vornamen (Nico,
   2026-10-09: „Vorname bleibt“, Sollwert A12).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Notiz 36: keine Zuordnungsliste", () => {
  it("unter der Ablagefläche der Abrechnungen steht keine Zeile je Blatt", () => {
    const q = lies("../../app/einrichtung/upload/abrechnung/page.tsx");
    expect(q).not.toContain("<Zuordnungen");
    expect(q).not.toContain("Objekt wird im nächsten Schritt gewählt\"");
  });
});

describe("Notiz 2: Mieterhöhungen beim Hochladen der Verträge", () => {
  it("der Hilfetext nennt sie", () => {
    expect(lies("../../app/einrichtung/upload/mietvertraege/page.tsx"))
      .toContain('hilfe="Mehrere Dateien auf einmal sind möglich, auch Mieterhöhungen. Zum Lesen gehen die Unterlagen an den Dienst Mistral AI."');
  });
});
