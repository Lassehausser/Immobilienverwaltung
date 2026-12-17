import { afterEach, describe, expect, it, vi } from "vitest";
import { mockClient } from "@/app/anbindung/mock";
import { ApiFehler, type Belegeingabe } from "@/app/anbindung/typen";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Nachpruefung, Gruppe Rechnung (#858, #864, #928, #987, #1034): der Nachbau
   kennt die Hinweise `vorauszahlung_angenommen` und `rechnung_in_anderem_jahr`,
   den Vorschlag „nicht umlegen“ an einer Zeile Abrechnungsdienst und das
   Speichern der Anteile je Einheit - jeweils mit den reinen Regeln aus lib/,
   wie der Server. Haus mit Wirtschaftsjahr ab 01.08.
   =========================================================================== */

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const position = (teil: Record<string, unknown> = {}) => ({
  id: "p1", beleg_id: "r1", kostenart_code: "grundsteuer", betrag_cent: 10000,
  leistungszeitraum_von: "2025-08-01", leistungszeitraum_bis: "2026-07-31",
  umlageschluessel: "wohnflaeche", einheit_id: null, betraege_je_einheit: {}, klaerung_antwort: "", ...teil,
});

const mitVorauszahlung = () => mockObjekt({
  einheiten: [{
    id: "eg", objekt_id: "haus", bezeichnung: "eg", etage: null, wohnflaeche_m2: 70, miteigentumsanteil: null, zimmer: 3,
    nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
    mietverhaeltnisse: [{
      id: "mv1", einheit_id: "eg", bezeichnung: "A B", hauptmieter: { vorname: "A", nachname: "B" }, beginn: "2020-01-01", ende: null,
      kaltmiete_cent: 50000, kaltmieten: [], kaution_cent: 0, personenzahlen: [],
      vorauszahlungen: [{ id: "v1", mietverhaeltnis_id: "mv1", gueltig_ab: "2020-01-01", gueltig_bis: null, betriebskosten_cent: 15000, heizkosten_cent: 5000 }],
    }],
  }],
});

const vorbereiten = (bestand: Record<string, unknown>) => {
  const { speicher, fenster } = mockFenster({ sitzung: SITZUNG, ...bestand });
  vi.stubGlobal("window", fenster);
  return speicher;
};

describe("Hinweise der Abrechnung im Nachbau", () => {
  it("rechnung_in_anderem_jahr: Rechnungsdatum davor, Leistung in diesem Zeitraum", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [
        mockBeleg({ id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-07-10", positionen: [position()] }),
        mockBeleg({ id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01", positionen: [position({ id: "p2", beleg_id: "r2" })] }),
      ],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    const h = (p.hinweise_abrechnung ?? []).filter((x) => x.art === "rechnung_in_anderem_jahr");
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ beleg_id: "r1", rechnungsdatum: "2025-07-10", faellt_in: { von: "2024-08-01", bis: "2025-07-31" } });
  });

  it("mit einem Monat der Zahlung kein Hinweis", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [
        mockBeleg({ id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-07-10", bezahlt_im_monat: "2025-08", positionen: [position()] }),
        mockBeleg({ id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01", positionen: [position({ id: "p2", beleg_id: "r2" })] }),
      ],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect((p.hinweise_abrechnung ?? []).some((x) => x.art === "rechnung_in_anderem_jahr")).toBe(false);
  });

  it("vorauszahlung_angenommen, solange der Zeitraum laeuft, und nicht danach", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-15T12:00:00"));
    vorbereiten({
      objekte: [mitVorauszahlung()],
      belege: [mockBeleg({ id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2026-09-01", zahlungsdatum: "2026-09-01", positionen: [position({ id: "p2", beleg_id: "r2", leistungszeitraum_von: "2026-08-01", leistungszeitraum_bis: "2027-07-31" })] })],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2026");
    const h = (p.hinweise_abrechnung ?? []).find((x) => x.art === "vorauszahlung_angenommen");
    expect(h).toMatchObject({ beleg_id: null, mietverhaeltnisse: ["mv1"] });
  });
});

describe("Pruefrunde 1: nur gezaehlte Rechnungen, ungepruefte als Hinweis", () => {
  const zweite = () => mockBeleg({ id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01", positionen: [position({ id: "p2", beleg_id: "r2" })] });

  it("rechnung_in_anderem_jahr nicht fuer eine ungepruefte Rechnung", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [mockBeleg({ id: "r1", vom_nutzer_geprueft: false, rechnungsdatum: "2025-07-10", positionen: [position()] }), zweite()],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect((p.hinweise_abrechnung ?? []).some((x) => x.art === "rechnung_in_anderem_jahr")).toBe(false);
  });

  it("aber fuer eine ohne Karte uebernommene", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [mockBeleg({ id: "r1", vom_nutzer_geprueft: false, automatisch_uebernommen_am: "2026-10-01T10:00:00Z", rechnungsdatum: "2025-07-10", positionen: [position()] }), zweite()],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect((p.hinweise_abrechnung ?? []).filter((x) => x.art === "rechnung_in_anderem_jahr").map((x) => x.beleg_id)).toEqual(["r1"]);
  });

  it("eine ungepruefte Rechnung im Zeitraum haelt nicht an, sie steht in belege_ungeprueft", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [mockBeleg({ id: "r3", lieferant: "Stadtwerke", vom_nutzer_geprueft: false, rechnungsdatum: "2025-10-01", zahlungsdatum: "2025-10-05", bruttobetrag_cent: 5000 }), zweite()],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.befunde.some((x) => x.art === "beleg_ungeprueft")).toBe(false);
    expect(p.hindernisse.some((h) => h.includes("noch nicht als geprüft"))).toBe(false);
    const h = (p.hinweise_abrechnung ?? []).find((x) => x.art === "belege_ungeprueft");
    expect(h).toMatchObject({
      beleg_id: null,
      belege: [{ beleg_id: "r3", lieferant: "Stadtwerke", rechnungsdatum: "2025-10-01", betrag_cent: 5000 }],
      meldung: "Stadtwerke vom 01.10.2025 gehört vermutlich in diesen Zeitraum und ist noch nicht geprüft. Sie ist in dieser Abrechnung nicht enthalten.",
    });
  });
});

describe("Pruefrunde 2: ungepruefte Rechnungen wie am Server", () => {
  const gepruefte = () => mockBeleg({
    id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01",
    positionen: [position({ id: "p2", beleg_id: "r2", kostenart_code: "muellbeseitigung" })],
  });
  const ungeprueft = (id: string, rechnungsdatum: string | null) => mockBeleg({ id, lieferant: id, vom_nutzer_geprueft: false, rechnungsdatum, zahlungsdatum: null });
  const zuPruefen = async (prinzip: "leistung" | null) => {
    vorbereiten({
      objekte: [mockObjekt({ abrechnungsprinzip: prinzip })],
      belege: [gepruefte(), ungeprueft("nachfrist", "2026-10-15"), ungeprueft("ohne-datum", null), ungeprueft("zu-spaet", "2026-11-15")],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    const h = (p.hinweise_abrechnung ?? []).find((x) => x.art === "belege_ungeprueft");
    return h && h.art === "belege_ungeprueft" ? h.belege.map((x) => x.beleg_id) : [];
  };

  it("Rechnungsdatum bis drei Monate nach dem Zeitraum und ohne Datum zaehlen als im Zeitraum", async () => {
    expect(await zuPruefen("leistung")).toEqual(["nachfrist", "ohne-datum"]);
  });
  it("auch ohne gewaehltes Prinzip, nach der Regel des Leistungsprinzips", async () => {
    expect(await zuPruefen(null)).toEqual(["nachfrist", "ohne-datum"]);
  });

  it("die Vollstaendigkeit zaehlt eine ungepruefte Grundsteuer nicht als vorhanden", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [
        gepruefte(),
        mockBeleg({ id: "gs", lieferant: "Stadt", vom_nutzer_geprueft: false, rechnungsdatum: "2025-10-01", zahlungsdatum: "2025-10-05", positionen: [position({ id: "pg", beleg_id: "gs" })] }),
      ],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.vollstaendigkeit.fehlend).toContain("grundsteuer");
    expect(p.vollstaendigkeit.fehlend).not.toContain("muellbeseitigung");
  });
});

describe("Pruefrunde 3: Zeitraum wie belegImAbrechnungszeitraum", () => {
  it("ohne Prinzip zaehlt eine gepruefte Grundsteuer nach beiden Regeln als vorhanden", async () => {
    vorbereiten({
      objekte: [mockObjekt({ abrechnungsprinzip: null })],
      belege: [mockBeleg({ id: "gs", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-05", positionen: [position({ id: "pg", beleg_id: "gs" })] })],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.vollstaendigkeit.fehlend).not.toContain("grundsteuer");
  });

  it("eine ungepruefte Messdienstabrechnung zaehlt im Jahr, in dem ihr Zeitraum endet", async () => {
    const kalenderjahr = mockObjekt({ abrechnungsprinzip: "leistung", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 });
    const gepruefte = (id: string, jahr: number) => mockBeleg({
      id, vom_nutzer_geprueft: true, rechnungsdatum: `${jahr}-03-01`,
      positionen: [position({ id: `p-${id}`, beleg_id: id, leistungszeitraum_von: `${jahr}-01-01`, leistungszeitraum_bis: `${jahr}-12-31` })],
    });
    const messdienst = mockBeleg({
      id: "md", dokumentart: "messdienstabrechnung", lieferant: "Messdienst", vom_nutzer_geprueft: false, rechnungsdatum: "2025-09-01",
      positionen: [position({ id: "pm", beleg_id: "md", kostenart_code: "heizung", leistungszeitraum_von: "2024-08-01", leistungszeitraum_bis: "2025-07-31" })],
    });
    vorbereiten({ objekte: [kalenderjahr], belege: [gepruefte("a", 2024), gepruefte("b", 2025), messdienst] });
    const ids = async (id: string) => {
      const p = await mockClient().abrechnungPruefungLaden(id);
      const h = (p.hinweise_abrechnung ?? []).find((x) => x.art === "belege_ungeprueft");
      return h && h.art === "belege_ungeprueft" ? h.belege.map((x) => x.beleg_id) : [];
    };
    expect(await ids("haus:2024")).toEqual([]);
    expect(await ids("haus:2025")).toEqual(["md"]);
  });
});

describe("Pruefrunde 4: ohne Prinzip zaehlt keine Rechnung, Vollstaendigkeit an den Zeilen", () => {
  it("ohne Prinzip nur abrechnungsprinzip_offen, keine Hindernisse aus den Rechnungen", async () => {
    const ohneFlaeche = (id: string) => ({
      id, objekt_id: "haus", bezeichnung: id, etage: null, wohnflaeche_m2: null, miteigentumsanteil: null, zimmer: 3,
      nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
    });
    vorbereiten({
      objekte: [mockObjekt({ abrechnungsprinzip: null, einheiten: [ohneFlaeche("eg"), ohneFlaeche("dg")] })],
      belege: [
        mockBeleg({ id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01", positionen: [position()] }),
        mockBeleg({ id: "r2", vom_nutzer_geprueft: true, rechnungsdatum: "2025-10-01", zahlungsdatum: "2025-10-01", positionen: [position({ id: "p2", beleg_id: "r2", umlageschluessel: null })] }),
      ],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.befunde.map((x) => x.art)).toEqual(["kein_mietverhaeltnis", "abrechnungsprinzip_offen"]);
  });

  it("eine gepruefte Abschlagsrechnung macht die Grundsteuer nicht vorhanden", async () => {
    vorbereiten({
      objekte: [mockObjekt()],
      belege: [mockBeleg({ id: "ab", dokumentart: "abschlagsrechnung", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01", positionen: [position({ beleg_id: "ab" })] })],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.vollstaendigkeit.fehlend).toContain("grundsteuer");
  });

  it("beim Leistungsprinzip zaehlt nur die Zeile, die den Zeitraum beruehrt", async () => {
    vorbereiten({
      objekte: [mockObjekt({ abrechnungsprinzip: "leistung" })],
      belege: [mockBeleg({
        id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01",
        positionen: [
          position({ id: "pm", kostenart_code: "muellbeseitigung", leistungszeitraum_von: "2025-08-01", leistungszeitraum_bis: "2026-07-31" }),
          position({ id: "pg", kostenart_code: "grundsteuer", leistungszeitraum_von: "2023-08-01", leistungszeitraum_bis: "2024-07-31" }),
        ],
      })],
    });
    const p = await mockClient().abrechnungPruefungLaden("haus:2025");
    expect(p.vollstaendigkeit.fehlend).toContain("grundsteuer");
    expect(p.vollstaendigkeit.fehlend).not.toContain("muellbeseitigung");
  });
});

describe("Vorschlag „nicht umlegen“ im Nachbau", () => {
  const hausgeld = mockBeleg({
    id: "hg", original_dateiname: "hausgeld-abrechnungsdienst.pdf", dokumentart: "hausgeldabrechnung", lieferant: "Verwaltung",
    positionen: [position({ beleg_id: "hg", leistungszeitraum_von: "2024-01-01", leistungszeitraum_bis: "2024-12-31" })],
  });
  const messdienst = mockBeleg({
    id: "md", dokumentart: "messdienstabrechnung", lieferant: "Messdienst", vom_nutzer_geprueft: true,
    positionen: [position({ id: "pm", beleg_id: "md", kostenart_code: "heizung", leistungszeitraum_von: "2024-01-01", leistungszeitraum_bis: "2024-12-31" })],
  });

  it("an der Zeile Abrechnungsdienst, wenn der Messdienst dieselben Kosten nennt", async () => {
    vorbereiten({ objekte: [mockObjekt()], belege: [hausgeld, messdienst] });
    const s = await mockClient().belegEntwurfLesen("hg");
    const zeilen = s.vorbelegung?.zeilen ?? [];
    expect(zeilen[0].nicht_umlegen).toBeUndefined();
    expect(zeilen[1].nicht_umlegen).toMatchObject({ messdienst_beleg_id: "md", hausgeld_gesamt_cent: 41230, kennung: "nicht_umlegen_wie_messdienst" });
  });

  it("ohne Messdienstabrechnung im Objekt kein Vorschlag", async () => {
    vorbereiten({ objekte: [mockObjekt()], belege: [hausgeld] });
    const s = await mockClient().belegEntwurfLesen("hg");
    expect(s.vorbelegung?.zeilen.some((z) => z.nicht_umlegen)).toBe(false);
  });
});

describe("Anteile je Einheit im Nachbau", () => {
  const eingabe = (anteile: Record<string, number>): Belegeingabe => ({
    objekt_id: "haus", lieferant: "Schornsteinfeger", rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16",
    zahlungsdatum: "2026-04-20", bruttobetrag_cent: 3000, notiz: null, vom_nutzer_geprueft: true,
    positionen: [{
      kostenart_code: "schornsteinfeger", betrag_cent: 3000, leistungszeitraum_von: "2026-04-16",
      leistungszeitraum_bis: "2026-04-16", umlageschluessel: "direktzuordnung", einheit_id: null,
      klaerung_antwort: "", betraege_je_einheit: {}, anteile_je_einheit: anteile,
    }],
  });

  it("mehrere Anteile bleiben stehen, ohne Einheit", async () => {
    vorbereiten({ objekte: [mockObjekt()], belege: [mockBeleg()] });
    const g = await mockClient().belegSpeichern("r1", eingabe({ eg: 2, dg: 1 }));
    expect(g.beleg.positionen[0].einheit_id).toBeNull();
    expect(g.beleg.positionen[0].anteile_je_einheit).toEqual({ dg: 1, eg: 2 });
  });

  it("ein einziger Anteil ueber 0 ist die Direktzuordnung an diese Einheit", async () => {
    vorbereiten({ objekte: [mockObjekt()], belege: [mockBeleg()] });
    const g = await mockClient().belegSpeichern("r1", eingabe({ eg: 3, dg: 0 }));
    expect(g.beleg.positionen[0].einheit_id).toBe("eg");
    expect(g.beleg.positionen[0].anteile_je_einheit).toEqual({});
  });

  it("nur Nullen weist ab, mit dem Feld der Anteile", async () => {
    vorbereiten({ objekte: [mockObjekt()], belege: [mockBeleg()] });
    const f = await mockClient().belegSpeichern("r1", eingabe({ eg: 0, dg: 0 })).catch((e: unknown) => e);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).code).toBe("angaben_unvollstaendig");
    expect(maengelMitFeld(f).map((m) => m.feld)).toContain("position.1.anteile_je_einheit");
  });
});
