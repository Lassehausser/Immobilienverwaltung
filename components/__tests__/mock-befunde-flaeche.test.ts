import { afterEach, describe, expect, it, vi } from "vitest";
import { mockClient } from "@/app/anbindung/mock";
import { SITZUNG, bestandAus, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Nachpruefung #1044 und #1029: Der Nachbau schickt zu den Hindernissen der
   Abrechnung die Befunde wie der Server, damit die Pruefseite die Wege zeigt -
   die Frage zum Abrechnungsprinzip und die Wohnflaeche mit den Vorschlaegen
   aus den eigenen Abrechnungen (`flaechenvorschlaege`, ADR 0356).
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const einheit = (id: string, wohnflaeche_m2: number | null) => ({
  id, objekt_id: "haus", bezeichnung: id, etage: null, wohnflaeche_m2, miteigentumsanteil: null, zimmer: 3,
  nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
});
const rechnung = mockBeleg({
  id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01",
  positionen: [{
    id: "p1", beleg_id: "r1", kostenart_code: "grundsteuer", betrag_cent: 10000,
    leistungszeitraum_von: "2025-08-01", leistungszeitraum_bis: "2026-07-31",
    umlageschluessel: "wohnflaeche", einheit_id: null, betraege_je_einheit: {}, klaerung_antwort: "",
  }],
});
const eigene = (gesamt: number) => ({
  ea: {
    eigene_abrechnung_id: "ea", beleg_id: "ea", objekt_id: "haus", einheit_id: "eg",
    zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31", nutzung_von: null, nutzung_bis: null,
    gesamtflaeche_hundertstel: gesamt, bezugsgroesse_einheit_hundertstel: 7600,
    positionen: [{ kostenart_text: "Grundsteuer", schluessel_text: "nach Wohnfläche", schluessel: "wohnflaeche", grundanteil_hundertstel: null, gesamt_cent: 124000, betrag_einheit_cent: 25833 }],
  },
});
const vorbereiten = (bestand: Record<string, unknown>) => {
  const { speicher, fenster } = mockFenster({ sitzung: SITZUNG, ...bestand });
  vi.stubGlobal("window", fenster);
  return speicher;
};

describe("Befunde zu den Hindernissen im Nachbau", () => {
  it("#1044: ohne Prinzip die Frage, mit Befund zu jedem Hindernis", async () => {
    vorbereiten({ objekte: [mockObjekt({ abrechnungsprinzip: null })], belege: [rechnung] });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.befunde.map((h) => h.art)).toContain("abrechnungsprinzip_offen");
    expect(p.befunde.length).toBe(p.hindernisse.length);
  });

  it("#1029: fehlt die Wohnflaeche, steht der Vorschlag aus der eigenen Abrechnung am Hindernis", async () => {
    vorbereiten({ objekte: [mockObjekt({ einheiten: [einheit("eg", null), einheit("dg", 300)] })], belege: [rechnung], eigene_abrechnungen: eigene(43500) });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    const h = p.befunde.find((x) => x.art === "keine_wohnflaeche");
    expect(h).toMatchObject({ einheiten: ["eg"], vorschlaege: [{ einheit_id: "eg", hundertstel: 7600, still: false, bedenken: ["summe_weicht_ab"] }] });
    expect(p.befunde.length).toBe(p.hindernisse.length);
  });

  it("#1029: „Übernehmen“ traegt die Flaeche mit Herkunft ein", async () => {
    const speicher = vorbereiten({ objekte: [mockObjekt({ einheiten: [einheit("eg", null), einheit("dg", 300)] })], belege: [rechnung], eigene_abrechnungen: eigene(43500) });
    const u = await mockClient().wohnflaecheUebernehmen("eg", "ea");
    expect(u).toEqual({ einheit_id: "eg", wohnflaeche_m2: 76, wohnflaeche_herkunft: "abrechnung", beleg_id: "ea" });
    const objekte = (bestandAus(speicher) as unknown as { objekte: { einheiten: { id: string; wohnflaeche_m2: number | null }[] }[] }).objekte;
    expect(objekte[0].einheiten.find((e) => e.id === "eg")?.wohnflaeche_m2).toBe(76);
  });

  it("#1029: passt die Summe zur Gesamtflaeche, traegt das Nachziehen still ein", async () => {
    vorbereiten({ objekte: [mockObjekt({ einheiten: [einheit("eg", null), einheit("dg", 359)] })], belege: [rechnung], eigene_abrechnungen: eigene(43500) });
    const n = await mockClient().wohnflaechenNachziehen("haus");
    expect(n.eingetragen.map((v) => v.einheit_id)).toEqual(["eg"]);
    expect(n.vorschlaege).toEqual([]);
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.befunde.some((x) => x.art === "keine_wohnflaeche")).toBe(false);
  });

  it("Pruefrunde 1: eine Garage ohne Flaeche haelt nicht an, wie am Server (ohneGaragen)", async () => {
    const garage = { ...einheit("ga", null), nutzungsart: "garage" };
    vorbereiten({ objekte: [mockObjekt({ einheiten: [einheit("eg", 76), einheit("dg", 359), garage] })], belege: [rechnung] });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.befunde.some((x) => x.art === "keine_wohnflaeche")).toBe(false);
  });
});
