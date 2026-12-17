import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { alsPositionEingang } from "@/app/anbindung/http";
import { messdienstnummernText } from "@/components/objektformular";

/* ===========================================================================
   Issue #927, Punkt 2 (ADR 0340): die Nummer des Messdienstes an der Wohnung.
   Der Server macht sie beim Bestaetigen aus der Bezeichnung jeder Zeile; die
   Oberflaeche muss die Bezeichnung mitschicken und zeigt die Nummern an der
   Wohnung.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Die Bezeichnung geht mit", () => {
  it("je Einheit und je Nutzungszeitraum, nur bei der externen Abrechnung", () => {
    const e = alsPositionEingang({
      kostenart_code: "heizkosten", betrag_cent: 30000, leistungszeitraum_von: "2025-01-01", leistungszeitraum_bis: "2025-12-31",
      umlageschluessel: "externe_abrechnung", einheit_id: null, klaerung_antwort: "",
      betraege_je_einheit: { e1: 10000, e2: 5000 },
      betraege_je_zeitraum: [{ einheit_id: "e3", betrag_cent: 15000, nutzung_von: "2025-01-01", nutzung_bis: "2025-06-30", bezeichnung: "Nutzer 04" }],
      bezeichnungen: { e1: "5-DG rechts" },
    });
    expect(e.betraege_je_einheit).toEqual([
      { einheit_id: "e1", betrag_cent: 10000, bezeichnung: "5-DG rechts" },
      { einheit_id: "e2", betrag_cent: 5000 },
      { einheit_id: "e3", betrag_cent: 15000, nutzung_von: "2025-01-01", nutzung_bis: "2025-06-30", bezeichnung: "Nutzer 04" },
    ]);
  });
  it("die Maske uebernimmt sie aus der Vorbelegung und schickt sie in Eingabe und Entwurf", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain(".filter((x) => !x.nutzung_von && x.bezeichnung)");
    expect(q).toContain("bezeichnungen: bezeichnungenGesendet(p)");
    expect(q).toContain("...(p.bezeichnungen?.[einheit_id] ? { bezeichnung: p.bezeichnungen[einheit_id] } : {}),");
  });
  it("eine offene Zeile wird per Auswahl einer Einheit zugeordnet, mit ihrer Bezeichnung, ohne zu addieren", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain("bezeichnungen: { ...(p.bezeichnungen ?? {}), [id]: o.bezeichnung },");
    expect(q).toContain(".filter(({ e }) => (p.betraege_je_einheit[e.id] ?? \"\").trim() === \"\" && !p.je_mieter?.[e.id])");
    expect(q).toContain("Keiner Einheit sicher zugeordnet. Wählen Sie je Zeile die Einheit.");
    expect(q).not.toContain("Bitte tragen Sie diese Beträge oben");
  });
});

describe("Die Nummern an der Wohnung", () => {
  it("je Firma, getrennt von der Wohnungsnummer des Vermieters", () => {
    expect(messdienstnummernText([
      { firma: "Techem", nummer: "5", stand_bis: "2025-12-31", beleg_id: "b1" },
      { firma: "ista", nummer: "04", stand_bis: null, beleg_id: null },
    ])).toBe("Beim Messdienst: Techem Nr. 5, ista Nr. 04");
    expect(lies("../objektformular.tsx")).toContain("messdienstnummern: e.messdienstnummern ?? [],");
  });
});
