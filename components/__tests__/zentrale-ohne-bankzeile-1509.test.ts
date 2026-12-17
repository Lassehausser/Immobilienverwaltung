import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1509, Notiz 12: „Mietzahlungen – ohne Bankkonto nicht prüfbar“ steht nicht
   auf der Zentrale, solange sich kein Bankkonto verbinden laesst. Seit dem
   2026-11-03 (ADR 0454) gibt es „Auf einen Blick“ nicht mehr; damit sind
   die Zeile und der Mieteingang ganz weg. Kommt die Bankanbindung, wird neu
   entschieden, ob und wo der Mieteingang auf der Zentrale steht. */
const q = readFileSync(new URL("../start-uebersicht.tsx", import.meta.url), "utf8");

describe("Zentrale ohne Bankzeile (#1509)", () => {
  it("keine Zeile ueber Mietzahlungen ohne Bankkonto", () => {
    expect(q).not.toContain('titel="Mietzahlungen"');
    expect(q).not.toContain("ohne Bankkonto nicht prüfbar");
  });
});
