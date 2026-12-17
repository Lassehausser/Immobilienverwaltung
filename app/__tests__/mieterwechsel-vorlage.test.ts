import { describe, expect, it } from "vitest";
import { neuesMv, vormieter, type MvForm } from "@/components/mietverhaeltnisse-erfassung";

/* ===========================================================================
   Der vorbelegte Mieterwechsel ueberschneidet sich nicht mit dem Vormieter
   und erbt dessen Haushalt nicht.

   Befund aus dem Testlauf vom 2026-10-05: "Weiteres Mietverhaeltnis
   (Wechsel)" setzte den Beginn des Vormieters ein und uebernahm seine
   Personenzahl. Die Ueberschneidung weist die Datenbank ab, die Personenzahl
   ging still in den Personenschluessel des Nachmieters ein (Issue #666).
   =========================================================================== */

function mv(teil: Partial<MvForm>): MvForm {
  return { ...neuesMv(), ...teil };
}

const stufe = (gueltig_ab: string, a: string) => ({ schluessel: gueltig_ab, gueltig_ab, a, b: "" });

describe("neuesMv mit Vormieter", () => {
  const anna = mv({
    beginn: "2020-01-01",
    ende: "2025-06-30",
    vorauszahlungen: [stufe("", "150,00"), stufe("2024-01-01", "170,00"), stufe("2026-01-01", "180,00")],
    personenzahlen: [stufe("", "2")],
  });

  it("beginnt am Tag nach dem Auszug", () => {
    expect(neuesMv(anna).beginn).toBe("2025-07-01");
  });

  it("uebernimmt die Personenzahl nicht", () => {
    expect(neuesMv(anna).personenzahlen).toEqual([expect.objectContaining({ gueltig_ab: "", a: "" })]);
  });

  it("behaelt nur Stichtage der Vorauszahlung nach dem neuen Beginn, ohne Betrag", () => {
    const vz = neuesMv(anna).vorauszahlungen;
    expect(vz.map((s) => s.gueltig_ab)).toEqual(["", "2026-01-01"]);
    expect(vz.every((s) => s.a === "" && s.b === "")).toBe(true);
  });

  it("laesst den Beginn leer, wenn der Vormieter kein Ende hat", () => {
    const n = neuesMv(mv({ beginn: "2020-01-01", ende: "" }));
    expect(n.beginn).toBe("");
    expect(n.vorauszahlungen).toHaveLength(1);
  });

  it("rechnet ueber den Monats- und Jahreswechsel", () => {
    expect(neuesMv(mv({ beginn: "2020-01-01", ende: "2024-12-31" })).beginn).toBe("2025-01-01");
    expect(neuesMv(mv({ beginn: "2020-01-01", ende: "2024-02-28" })).beginn).toBe("2024-02-29");
  });
});

describe("vormieter", () => {
  it("nimmt das Mietverhaeltnis mit dem spaetesten Beginn, nicht das letzte der Liste", () => {
    const neu = mv({ beginn: "2023-05-01", ende: "2025-06-30" });
    const alt = mv({ beginn: "2018-01-01", ende: "2023-04-30" });
    expect(vormieter([neu, alt])).toBe(neu);
    expect(vormieter([alt, neu])).toBe(neu);
  });

  it("gibt bei leerer Liste nichts", () => {
    expect(vormieter([])).toBeUndefined();
  });
});
