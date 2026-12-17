import { describe, expect, it } from "vitest";
import { umhaengenImMock, type MockBeleg } from "@/app/anbindung/mock";

/* ===========================================================================
   ADR 0352 im Nachbau, direkt geprueft (Pruefung von objekt-zurueck, Runde 2,
   Befund 4): `umhaengenImMock` haengt nur um, wo `darfUmhaengen` in
   lib/server/vorbelegtes-objekt.ts es am Server zuliesse. Je Ausschluss ein
   Fall, dazu der eine, in dem umgehaengt wird.
   =========================================================================== */

const bestand = { objekte: [{ id: "a" }, { id: "b" }] } as Parameters<typeof umhaengenImMock>[0];
const blatt = {
  id: "x",
  objekt_id: "a",
  original_dateiname: "rechnung-anderes-objekt.pdf",
  vom_nutzer_geprueft: false,
  objekt_umgehaengt_von: null,
  automatisch_uebernommen_am: null,
  teil_von: null,
  bestaetigte_art: null,
} as unknown as MockBeleg;

describe("umhaengenImMock", () => {
  it("haengt ein ungeprueftes Blatt mit Objekt an das erste andere Objekt", () => {
    expect(umhaengenImMock(bestand, blatt, null)).toBe("b");
    expect(umhaengenImMock(bestand, blatt, "rechnung")).toBe("b");
  });
  it("nicht ohne das Merkmal im Dateinamen und nicht ohne anderes Objekt", () => {
    expect(umhaengenImMock(bestand, { ...blatt, original_dateiname: "rechnung.pdf" }, null)).toBeNull();
    expect(umhaengenImMock({ objekte: [{ id: "a" }] } as typeof bestand, blatt, null)).toBeNull();
  });
  it("nicht ohne vorbelegtes Objekt", () => {
    expect(umhaengenImMock(bestand, { ...blatt, objekt_id: null }, null)).toBeNull();
  });
  it("nicht, wenn geprueft", () => {
    expect(umhaengenImMock(bestand, { ...blatt, vom_nutzer_geprueft: true }, null)).toBeNull();
  });
  it("nicht, wenn ohne Karte uebernommen", () => {
    expect(umhaengenImMock(bestand, { ...blatt, automatisch_uebernommen_am: "2026-10-14T10:00:00Z" }, null)).toBeNull();
  });
  it("nicht an einem angehaengten Blatt (teil_von)", () => {
    expect(umhaengenImMock(bestand, { ...blatt, teil_von: "kopf" }, null)).toBeNull();
  });
  it("nicht, wenn unlesbar", () => {
    expect(umhaengenImMock(bestand, blatt, "unlesbar")).toBeNull();
  });
  it("nicht bei einer Art, die ihr Haus selbst erkennt", () => {
    expect(umhaengenImMock(bestand, blatt, "mietvertrag")).toBeNull();
    expect(umhaengenImMock(bestand, blatt, "mietanpassung")).toBeNull();
    expect(umhaengenImMock(bestand, blatt, "eigene_abrechnung")).toBeNull();
    /* Die bestaetigte Art geht vor der gelesenen, wie `geltende_art`. */
    expect(umhaengenImMock(bestand, { ...blatt, bestaetigte_art: "mietvertrag" }, "rechnung")).toBeNull();
  });
  it("nicht, wenn schon zurueckgelegt oder schon umgehaengt", () => {
    expect(umhaengenImMock(bestand, { ...blatt, objekt_zurueckgestellt: true }, null)).toBeNull();
    expect(umhaengenImMock(bestand, { ...blatt, objekt_umgehaengt_von: "c" }, null)).toBeNull();
  });
});
