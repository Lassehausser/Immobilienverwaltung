import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import type { Belegeingabe } from "@/app/anbindung";
import { SITZUNG, mockFenster, mockObjekt, bestandAus } from "./mock-bestand";

/* ===========================================================================
   #1153 (ADR 0383): eine Rechnung ohne Datei. Der Weg ueber den Server steht
   seit dem 2026-10-16 in http.ts; hier die Anzeige und der Nachbau. Sie hat
   kein Blatt und wird nie gelesen.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

afterEach(() => vi.unstubAllGlobals());

const eingabe = (geprueft: boolean): Belegeingabe => ({
  objekt_id: "haus", lieferant: "Schornsteinfeger", rechnungsnummer: "R-7", rechnungsdatum: "2026-04-16",
  zahlungsdatum: "2026-04-20", bezahlt_im_jahr: null, bruttobetrag_cent: 2374, nettobetrag_cent: null, notiz: null,
  vom_nutzer_geprueft: geprueft,
  positionen: [{
    kostenart_code: "schornsteinfeger", betrag_cent: 2374, leistungszeitraum_von: "2026-04-16", leistungszeitraum_bis: "2026-04-16",
    umlageschluessel: "wohnflaeche", einheit_id: null, klaerung_antwort: "", betraege_je_einheit: {}, betraege_je_zeitraum: [],
  }],
} as unknown as Belegeingabe);

describe("Der Nachbau legt sie an wie der Server", () => {
  it("erst mit der Uebernahme, unter der Kennung der Maske, mit ohne_datei", async () => {
    const { speicher, fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [] });
    vi.stubGlobal("window", fenster);
    await expect(mockClient().belegSpeichern(null, eingabe(false), { neueKennung: "k1" })).rejects.toMatchObject({ code: "rumpf_ungueltig" });
    await expect(mockClient().belegSpeichern(null, eingabe(true))).rejects.toMatchObject({ code: "rumpf_ungueltig" });
    const r = await mockClient().belegSpeichern(null, eingabe(true), { neueKennung: "k1" });
    expect(r.beleg).toMatchObject({ id: "k1", ohne_datei: true, original_dateiname: null, vom_nutzer_geprueft: true, dokumentart: "rechnung", kostenbeleg: true });
    /* Ein zweites Speichern bucht nicht doppelt. */
    const zweit = await mockClient().belegSpeichern(null, eingabe(true), { neueKennung: "k1" });
    expect(zweit.beleg.id).toBe("k1");
    expect(bestandAus(speicher).belege.filter((b) => b.id === "k1")).toHaveLength(1);
  });
});

describe("Die Anzeige", () => {
  it("die Dokumentseite holt kein Blatt und sagt „Ohne Datei“", () => {
    const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(seite).toContain("useBlatt(id, beleg !== null && beleg.ohne_datei !== true)");
    expect(seite).toContain("Ohne Datei. Diese Rechnung ist von Hand eingegeben.");
  });
  it("nach dem Zuruecknehmen steht sie im Schritt der Rechnungen", async () => {
    const { station } = await import("../upload");
    expect(station({ erklaerte_art: null, dokumentart: "rechnung", kostenbeleg: true, ohne_datei: true } as unknown as Parameters<typeof station>[0])).toBe("rechnung");
    expect(station({ erklaerte_art: null, dokumentart: "rechnung", kostenbeleg: true } as unknown as Parameters<typeof station>[0])).toBeNull();
  });
  it("die Maske zeigt ohne Datei kein Blatt, wie bisher", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("const mitDatei = Boolean(beleg?.original_dateiname);");
  });
});
