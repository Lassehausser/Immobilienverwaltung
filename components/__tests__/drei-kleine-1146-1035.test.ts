import { describe, expect, it } from "vitest";
import { sachenname } from "../pruefbildschirm";
import { rechnungsstand } from "../dokumentstand";
import type { Beleg } from "@/app/anbindung";

/* #1146, Nebenbefund der Nachpruefung am 2026-10-30: kommt die Nummer der
   Sache getrennt (`nummer: "4"`, #927, #1150), stand nur „Garage“ da. */
describe("Name einer mitvermieteten Sache mit Nummer (#1146)", () => {
  it("haengt die getrennte Nummer an", () => {
    expect(sachenname({ art_code: "garage", bezeichnung: null, nummer: "4" })).toBe("Garage, Nr. 4");
    expect(sachenname({ art_code: "stellplatz", bezeichnung: "hinten", nummer: "12" })).toBe("Stellplatz, hinten, Nr. 12");
  });

  it("nennt sie nicht zweimal und bleibt ohne Nummer wie bisher", () => {
    expect(sachenname({ art_code: "garage", bezeichnung: "Nr. 4", nummer: "4" })).toBe("Garage, Nr. 4");
    expect(sachenname({ art_code: "garage", bezeichnung: "Nr. 40", nummer: "4" })).toBe("Garage, Nr. 40, Nr. 4");
    expect(sachenname({ art_code: "keller", bezeichnung: null })).toBe("Keller");
    expect(sachenname({ art_code: "keller", bezeichnung: null, nummer: " " })).toBe("Keller");
  });
});

/* #1035: eine Rechnung, die der Server gerade liest, stand als „nicht
   lesbar“ oder „zu erfassen“ da; ein anderes Dokument schon als
   „wird gelesen“ (`dokumentstand`). */
describe("Stand einer Rechnung, die gerade gelesen wird (#1035)", () => {
  const rechnung = (teil: Partial<Beleg>) => ({
    lieferant: "", objekt_id: null, vom_nutzer_geprueft: false, uebernahme: null, lesefehler: null,
    bruttobetrag_cent: null, rechnungsdatum: null, positionen: [], kostenbeleg: true, ...teil,
  }) as unknown as Beleg;

  it("zeigt „wird gelesen“ statt „nicht lesbar“", () => {
    expect(rechnungsstand(rechnung({ lesefehler: "x" as never, liest_gerade: true }))).toEqual({ art: "neutral", text: "wird gelesen" });
    expect(rechnungsstand(rechnung({ lesefehler: "x" as never, liest_gerade: false })).text).toBe("nicht lesbar");
  });

  it("zeigt „wird gelesen“ statt „zu erfassen“, ohne die Angabe wie bisher", () => {
    expect(rechnungsstand(rechnung({ liest_gerade: true })).text).toBe("wird gelesen");
    expect(rechnungsstand(rechnung({})).text).toBe("zu erfassen");
  });
});
