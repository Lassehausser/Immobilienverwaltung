import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #390, erster Schritt: beide Pruefbildschirme sagen dem Server, dass
   ein Mensch die Werte gesehen hat (ADR 0206). Ohne die Angabe wird eine
   Uebernahme abgewiesen, sobald `ANGESEHEN_PFLICHT` scharf ist.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("angesehen: true an beiden Uebernahmen", () => {
  it("der Mietvertrag", () => {
    const quelle = lies("../../components/pruefbildschirm.tsx");
    const eingabe = quelle.slice(quelle.indexOf("function eingabe(): Uebernahmeeingabe"));
    expect(eingabe.slice(0, eingabe.indexOf("objekt_id:"))).toContain("angesehen: true,");
  });
  it("die eigene Abrechnung", () => {
    const quelle = lies("../../components/abrechnungspruefung.tsx");
    const eingabe = quelle.slice(quelle.indexOf("function eingabe(v: Abrechnungsvorschlag)"));
    expect(eingabe.slice(0, eingabe.indexOf("objekt_id:"))).toContain("angesehen: true,");
  });
});
