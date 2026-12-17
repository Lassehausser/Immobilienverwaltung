import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { belegOffen, type Beleg } from "@/app/anbindung";

/* ===========================================================================
   ADR 0315, #845: eine klar gelesene Rechnung uebernimmt der Server ohne
   Klick (`uebernahme: 'ungeprueft'`). Sie ist nicht offen, aber auch nicht
   geprueft; im Schritt Pruefen nennt die Warnung je ungepruefter Rechnung
   einen Verweis (Nico, 2026-10-07: nur der Verweis).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const rechnung = {
  objekt_id: "o1", lieferant: "Stadtwerke", rechnungsnummer: null, rechnungsdatum: "2025-03-01",
  zahlungsdatum: null, bruttobetrag_cent: 1000, notiz: null, vom_nutzer_geprueft: false,
  positionen: [{ kostenart_code: "wasserversorgung", betrag_cent: 1000, leistungszeitraum_von: "2025-01-01", leistungszeitraum_bis: "2025-12-31", umlageschluessel: null, einheit_id: null, klaerung_antwort: "", betraege_je_einheit: {} }],
  id: "b1", erstellt_am: "2026-10-07", name: "Stadtwerke",
} as unknown as Beleg;

describe("Rechnung ohne Klick in der Oberflaeche", () => {
  it("ohne Klick uebernommen ist nicht offen, nur gelesen schon", () => {
    expect(belegOffen({ ...rechnung, uebernahme: "ungeprueft" })).toEqual([]);
    expect(belegOffen({ ...rechnung, uebernahme: "nicht_uebernommen" })).toEqual(["Als geprüft speichern"]);
  });
  it("die Dokumentenliste sagt uebernommen, nicht geprueft", () => {
    /* Seit dem 2026-10-14 in components/dokumentstand.ts. */
    expect(lies("../dokumentstand.ts")).toContain('return { art: "neutral", text: "übernommen" };');
  });
  it("die Sammelpruefung nimmt sie aus der Reihe und zeigt sie zugeklappt", () => {
    const s = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    // Seit dem 2026-10-07 ueber belegOffen(), das sie mit allen Angaben leer laesst (oben).
    /* Seit #1036 in components/rechnungsreihe.ts, fuer Sammelpruefung und
       Einzelseite dieselbe Regel. */
    expect(s).toContain("const offenAlle = offeneReihe(belege ?? [], erledigtIds);"); // seit ADR 0477 mit Stand je Rechnung
    expect(lies("../rechnungsreihe.ts")).toContain("b.kostenbeleg && belegOffen(b).length > 0 && !ausser.includes(b.id)");
    expect(s).toContain("Ohne Klick übernommen");
  });
  it("die Warnung im Schritt Pruefen verweist je Rechnung", () => {
    const s = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
    expect(s).toContain('h.art === "belege_ungeprueft" ? (');
    /* Seit dem 2026-11-12 eingeklappt hinter „Anzeigen“ (Nico). */
    expect(s).toContain("{belege.map((b) => (");
  });
});
