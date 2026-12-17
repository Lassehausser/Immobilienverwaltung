import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Issue #1198: die Pruefmaske einer Rechnung nach Lasses Rueckmeldung vom
   2026-10-16. */
const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Pruefmaske der Rechnung (#1198)", () => {
  it("oben die Aufgabe ohne Zahl, das Verb vorn", () => {
    expect(q).toContain("Prüfen Sie die markierten Angaben.");
    expect(q).not.toContain("`${zuPruefen} gelesene Angaben ansehen`");
  });
  it("das Feld heisst nur „bis“", () => {
    expect(q).toContain('beschriftung="bis"');
    expect(q).not.toContain('beschriftung="bis (leer lassen');
  });
  it("keine Beispieltexte als Platzhalter: sie sahen aus wie gelesene Werte", () => {
    /* Einzige Ausnahme seit ADR 0409: der Strich in der leeren
       Rechnungsnummer einer Aufstellung. Er ist kein Beispielwert. */
    expect(q.match(/placeholder=/g) ?? []).toHaveLength(1);
    expect(q).toContain('placeholder={aufstellung && nummer.trim() === "" ? "—" : undefined}');
  });
  it("„Positionen zusammenfassen“ mit Rueckmeldung danach", () => {
    expect(q).toContain("Positionen zusammenfassen");
    /* Seit ADR 0388 als Mitteilung oben rechts statt als gruene Zeile. */
    expect(q).toContain('mitteilen("Positionen zusammengefasst.");');
    expect(q).not.toContain("Zeilen zusammenfassen\n");
  });
});
