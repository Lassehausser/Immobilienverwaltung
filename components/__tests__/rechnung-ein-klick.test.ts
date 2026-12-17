import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { eingabeAus, sauberGelesen } from "../sauber-gelesen";
import type { Belegentwurf } from "@/lib/vertrag";

/* ===========================================================================
   Issue #793, Teil c: eine sauber gelesene Rechnung mit einem Klick
   bestaetigen. "Sauber" sagt der Server (`vorbelegung.unklar`, #839).
   =========================================================================== */

const entwurf: Belegentwurf = {
  objekt_id: "o1",
  lieferant: " Stadtwerke ",
  rechnungsnummer: "R-1",
  rechnungsdatum: "2025-02-01",
  zahlungsdatum: null,
  bezahlt_im_jahr: 2025,
  bruttobetrag_cent: 12000,
  nettobetrag_cent: null,
  notiz: null,
  positionen: [{
    kostenart_code: "wasserversorgung", betrag_cent: 12000,
    leistungszeitraum_von: "2025-01-01", leistungszeitraum_bis: null,
    umlageschluessel: null, einheit_id: "e1", betraege_je_einheit: [],
  }],
};

describe("sauber gelesen", () => {
  it("nur mit leerer Liste des Servers; null heisst keine Aussage", () => {
    expect(sauberGelesen({ entwurf, zeilen: [], unklar: [] })).toBe(true);
    expect(sauberGelesen({ entwurf, zeilen: [], unklar: ["lieferant"] })).toBe(false);
    expect(sauberGelesen({ entwurf, zeilen: [], unklar: null })).toBe(false);
    expect(sauberGelesen({ entwurf, zeilen: [] })).toBe(false);
    expect(sauberGelesen(null)).toBe(false);
  });
  it("fuellt die Vorbelegung um, ohne zu rechnen, und bestaetigt", () => {
    const e = eingabeAus(entwurf)!;
    expect(e.vom_nutzer_geprueft).toBe(true);
    expect(e.lieferant).toBe("Stadtwerke");
    expect(e.bruttobetrag_cent).toBe(12000);
    expect(e.positionen[0].betrag_cent).toBe(12000);
    expect(e.positionen[0].leistungszeitraum_bis).toBe("2025-01-01");
    expect(e.positionen[0].einheit_id).toBeNull();
  });
  it("fehlt eine Angabe, gibt es keinen Knopf", () => {
    expect(eingabeAus({ ...entwurf, objekt_id: null })).toBeNull();
    expect(eingabeAus({ ...entwurf, positionen: [{ ...entwurf.positionen[0], kostenart_code: null }] })).toBeNull();
    expect(eingabeAus({ ...entwurf, positionen: [] })).toBeNull();
  });
  it("die Sammelpruefung zeigt den Knopf nur an geschlossenen Karten und nie bei derselben Datei", () => {
    const seite = readFileSync(new URL("../../app/(anwendung)/belege/pruefen/page.tsx", import.meta.url), "utf8");
    /* Seit #795 auch nicht bei einem Doppelverdacht. */
    expect(seite).toContain("{!auf && einKlickMoeglich(b, vorbelegungen[b.id]) ? (");
    expect(seite).toContain("st.entwurf === null ? st.vorbelegung ?? null : null"); // seit ADR 0477 geteilt mit der Maske
  });
});
