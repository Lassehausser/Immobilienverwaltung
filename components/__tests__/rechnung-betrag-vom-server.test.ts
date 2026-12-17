import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import type { Belegeingabe } from "@/app/anbindung/typen";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Nachpruefung, Regel 3 („Die Oberflaeche rechnet nie“): Die Uebersicht einer
   gespeicherten Rechnung zeigt an einer Messdienstzeile `betrag_cent` vom
   Server und zaehlt die Betraege je Einheit nicht mehr selbst zusammen. Der
   Server haelt beim Bestaetigen fest, dass beides gleich ist
   (`je_einheit_ungleich_position`); der Nachbau jetzt auch. Die Summe beim
   Bearbeiten bleibt vorerst, als Frage an den Projektinhaber.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Betrag einer Messdienstzeile", () => {
  it("die Uebersicht nimmt den Betrag vom Server", () => {
    expect(q).toContain("const betragVon = (p: (typeof b.positionen)[number]) => betragEur(p.betrag_cent);");
    expect(q).toContain("wert: betragEur(p.betrag_cent),");
    /* Keine Stelle summiert mehr selbst (Nico, 2026-10-15). */
    expect(q).not.toContain("summeExtern");
  });

  it("beim Bearbeiten keine selbst gerechnete Summe mehr", () => {
    expect(q).not.toContain("summePositionen");
    expect(q).not.toContain("Die Positionen ergeben {betragEur(");
    /* Nach dem Speichern die Luecke aus der Antwort des Servers. */
    expect(q).toContain("setLuecke(gespeichert.zeilenluecke ?? null);");
  });

  it("der Nachbau weist ab, wenn die Betraege je Einheit den Betrag nicht ergeben", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg()] });
    vi.stubGlobal("window", fenster);
    const eingabe: Belegeingabe = {
      objekt_id: "haus", lieferant: "Messdienst", rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16",
      zahlungsdatum: "2026-04-20", bruttobetrag_cent: 30000, notiz: null, vom_nutzer_geprueft: true,
      positionen: [{
        kostenart_code: "heizung", betrag_cent: 30000, leistungszeitraum_von: "2025-01-01",
        leistungszeitraum_bis: "2025-12-31", umlageschluessel: "externe_abrechnung", einheit_id: null,
        klaerung_antwort: "", betraege_je_einheit: { eg: 10000, dg: 15000 },
      }],
    };
    const f = await mockClient().belegSpeichern("r1", eingabe).catch((e: unknown) => e);
    expect(maengelMitFeld(f).map((m) => m.feld)).toContain("position.1.betraege_je_einheit");
  });

  const kopf = (positionen: Belegeingabe["positionen"], brutto: number): Belegeingabe => ({
    objekt_id: "haus", lieferant: "Schornsteinfeger", rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16",
    zahlungsdatum: "2026-04-20", bruttobetrag_cent: brutto, notiz: null, vom_nutzer_geprueft: true, positionen,
  });
  const zeile = (betrag_cent: number, kostenart_code = "schornsteinfeger"): Belegeingabe["positionen"][number] => ({
    kostenart_code, betrag_cent, leistungszeitraum_von: "2026-04-16", leistungszeitraum_bis: "2026-04-16",
    umlageschluessel: "wohnflaeche", einheit_id: null, klaerung_antwort: "", betraege_je_einheit: {},
  });

  it("ergeben die Zeilen mehr als die Rechnung, weist der Nachbau am Rechnungsbetrag ab, mit dem Satz des Servers", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg()] });
    vi.stubGlobal("window", fenster);
    const f = await mockClient().belegSpeichern("r1", kopf([zeile(2000), zeile(1500, "muellbeseitigung")], 3000)).catch((e: unknown) => e);
    const m = maengelMitFeld(f).find((x) => x.feld === "bruttobetrag_cent");
    expect(m?.satz).toBe("Die Positionen ergeben zusammen 35,00 € und damit mehr als der Rechnungsbetrag von 30,00 €.");
  });

  it("ergeben sie weniger, traegt die Antwort die Luecke mit der Summe", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg()] });
    vi.stubGlobal("window", fenster);
    const g = await mockClient().belegSpeichern("r1", kopf([zeile(1000), zeile(1500, "muellbeseitigung")], 3000));
    expect(g.zeilenluecke).toEqual({ summeCent: 2500, betragCent: 3000, luecke: 500 });
  });

  it("Pruefrunde 1: eine Messdienstzeile ohne Betraege je Einheit weist ab, auch bei Summe 0", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg()] });
    vi.stubGlobal("window", fenster);
    const ohne = { ...zeile(3000, "heizung"), umlageschluessel: "externe_abrechnung" as const, betraege_je_einheit: {} };
    const f = await mockClient().belegSpeichern("r1", kopf([ohne], 3000)).catch((e: unknown) => e);
    expect(maengelMitFeld(f).map((m) => m.feld)).toContain("position.1.betraege_je_einheit");
    const null0 = { ...zeile(3000, "heizung"), umlageschluessel: "externe_abrechnung" as const, betraege_je_einheit: { eg: 0, dg: 0 } };
    const g = await mockClient().belegSpeichern("r1", kopf([null0], 3000)).catch((e: unknown) => e);
    expect(maengelMitFeld(g).map((m) => m.feld)).toContain("position.1.betraege_je_einheit");
  });
});
