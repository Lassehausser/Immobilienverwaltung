import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #685, ADR 0324: Eine Messdienstabrechnung ohne Objekt am Beleg. Ist
   das Objekt gewaehlt oder erkannt, holt die Maske die Vorbelegung fuer genau
   dieses Objekt, mit den Betraegen je Einheit. Was keiner Einheit sicher
   gehoert, und die Saetze zur Zuordnung stehen an der Position.
   =========================================================================== */

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Die Vorbelegung fuer das gewaehlte Objekt", () => {
  it("liest den Entwurf mit dem Objekt", () => {
    expect(q).toContain("api().belegEntwurfLesen(beleg.id, objektId)");
  });
  it("nur an einer ungeprueften Rechnung ohne Objekt am Beleg, aus der Lesung", () => {
    expect(q).toMatch(/beleg\.objekt_id \|\| beleg\.vom_nutzer_geprueft\) return/);
    expect(q).toContain('herkunft !== "lesung"');
  });
  it("die Wahl des Objekts haelt nicht, jede andere Aenderung schon", () => {
    expect(q).toContain('[...angefasst].some((k) => k !== "objekt")');
  });
  it("je Objekt nur einmal", () => {
    expect(q).toContain("vorbelegtFuer.current === objektId");
  });
});

describe("Was keiner Einheit sicher gehoert", () => {
  it("steht an der Position, mit Bezeichnung und Betrag, dazu die Hinweise", () => {
    /* Seit #927 je Zeile eine Auswahl, ohne „Bitte“. */
    expect(q).toContain("Keiner Einheit sicher zugeordnet. Wählen Sie je Zeile die Einheit.");
    expect(q).toContain("offen: (zeile?.offen ?? [])");
    expect(q).toContain("hinweise: zeile?.hinweise ?? []");
  });
});
