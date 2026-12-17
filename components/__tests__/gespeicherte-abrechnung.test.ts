import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mitGespeichertem } from "../abrechnungspruefung";
import type { Abrechnungsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #621: nach dem Uebernehmen zeigt die Pruefung der Abrechnung, was
   gespeichert ist, nicht wieder das Gelesene.
   =========================================================================== */

const gelesen = {
  beleg_id: "a1", objekt_id: null, zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31",
  gesamtflaeche_hundertstel: 43500, personen_gesamt_hundertstel: 600, einheiten_gesamt: 3,
  bezugsgroesse_einheit_hundertstel: 7600, vorauszahlung_cent: 276000, saldo_cent: 18455,
  positionen: [{ kostenart_text: "Hausmeister", kostenart_code: null, kostenart_mehrdeutig: ["hauswart", "gartenpflege"] }],
  befunde: [],
} as unknown as Abrechnungsvorschlag;

const gespeichert = {
  eigene_abrechnung_id: "ea1", objekt_id: "o1", einheit_id: "e1", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31",
  nutzung_von: null, nutzung_bis: null, versandt_am: null, gesamtflaeche_hundertstel: 43500, personen_gesamt_hundertstel: 600,
  einheiten_gesamt: 3, bezugsgroesse_einheit_hundertstel: 8050, vorauszahlung_cent: 276000, saldo_cent: -4210,
  positionen: [{
    id: "p1", kostenart_text: "Hausmeister", kostenart_codes: ["hauswart"], schluessel_text: "nach Wohnfläche", schluessel: "wohnflaeche",
    grundanteil_hundertstel: null, gesamt_cent: 96000, betrag_einheit_cent: 20000, bezugsgroesse_text: "80,50 m²", bezugsgroesse_gesamt_text: "435,00 m²",
  }],
};

describe("Das Gespeicherte ueber dem Gelesenen", () => {
  it("ohne Uebernahme bleibt der Vorschlag, wie er ist", () => {
    expect(mitGespeichertem(gelesen)).toBe(gelesen);
  });
  it("nach der Uebernahme die berichtigten Werte und Zeilen", () => {
    const v = mitGespeichertem({ ...gelesen, gespeichert } as Abrechnungsvorschlag);
    expect(v.bezugsgroesse_einheit_hundertstel).toBe(8050);
    expect(v.saldo_cent).toBe(-4210);
    expect(v.objekt_id).toBe("o1");
    expect(v.positionen[0].kostenart_code).toBe("hauswart");
    expect(v.positionen[0].kostenart_mehrdeutig).toEqual([]);
    expect(v.positionen[0].bezugsgroesse_einheit_text).toBe("80,50 m²");
  });
  it("die Karte nimmt es nur nach der Uebernahme", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain("gelesenerVorschlag && uebernommen ? mitGespeichertem(gelesenerVorschlag) : gelesenerVorschlag");
    expect(karte).toContain('"Übernommene Angaben" : "Gelesene Angaben"');
  });
});
