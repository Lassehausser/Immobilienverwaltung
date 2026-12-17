import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Rueckmeldungen von Nico am 2026-10-07:
   - "1 Punkt" an einem Objekt auf der Startseite sah komisch aus. Seitdem
     nur das Dreieck; die Zahl steht fuer Vorlesehilfen und im Tooltip.
   - Im Feld "Wohnfläche" einer neuen Einheit schnitt "z. B. 72,50" ab.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Startseite: offene Punkte am Objekt", () => {
  const s = lies("../start-uebersicht.tsx");
  it("sichtbar nur das Dreieck, die Zahl nur fuer Vorlesehilfen", () => {
    expect(s).toContain('<span className="sr-only">{anzahl(punkte)} {punkte === 1 ? "Punkt" : "Punkte"} offen</span>');
    expect(s).not.toContain('{anzahl(punkte)} {punkte === 1 ? "Punkt" : "Punkte"}\n');
  });
});

describe("Einheit: Wohnfläche nicht abgeschnitten", () => {
  it("die Spalte ist 200 px breit", () => {
    expect(lies("../objektformular.tsx")).toContain('tablet:grid-cols-[1fr_200px]');
  });
});
