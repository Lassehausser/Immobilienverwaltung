import { afterEach, describe, expect, it, vi } from "vitest";
import { mockClient } from "@/app/anbindung/mock";
import { ApiFehler, type Belegeingabe } from "@/app/anbindung/typen";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { SITZUNG, bestandAus, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 2, Befund 3: `belegSpeichern` im
   Nachbau nahm die Zahlungsangabe ungeprueft. Jetzt gilt dieselbe Regel wie
   am Server und in `belegZahlungSetzen` (`neueZahlungsangabe` in
   lib/abfluss.ts), samt Ablehnungen, und der zurueckgegebene Beleg traegt
   `zahlungsfrage`. Haus mit Wirtschaftsjahr ab 01.08.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const eingabe = (teil: Partial<Belegeingabe>): Belegeingabe => ({
  objekt_id: "haus", lieferant: "Schornsteinfeger", rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16",
  zahlungsdatum: null, bruttobetrag_cent: 2374, notiz: null, vom_nutzer_geprueft: true,
  positionen: [{
    kostenart_code: "schornsteinfeger", betrag_cent: 2374, leistungszeitraum_von: "2026-04-16",
    leistungszeitraum_bis: "2026-04-16", umlageschluessel: "wohnflaeche", einheit_id: null,
    klaerung_antwort: "", betraege_je_einheit: {},
  }],
  ...teil,
});

const vorbereiten = (beleg: Record<string, unknown> = {}) => {
  const { speicher, fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg(beleg)] });
  vi.stubGlobal("window", fenster);
  return speicher;
};

describe("die Regel samt Ablehnungen", () => {
  it("ein Datum, das nicht im Monat liegt, wird abgelehnt, mit Feld", async () => {
    vorbereiten();
    const f = await mockClient().belegSpeichern("r1", eingabe({ zahlungsdatum: "2025-09-03", bezahlt_im_monat: "2025-08" })).catch((e: unknown) => e);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).code).toBe("angaben_unvollstaendig");
    const m = maengelMitFeld(f);
    expect(m.map((x) => x.satz)).toContain("Das Zahlungsdatum 03.09.2025 liegt nicht im August 2025. Ändern Sie den Monat oder das Datum.");
    expect(m.find((x) => x.satz.startsWith("Das Zahlungsdatum"))?.feld).toBe("zahlungsdatum");
  });

  it("ein altes Jahr, in dem das neue Datum nicht liegt, ist ein Mangel", async () => {
    vorbereiten({ bezahlt_im_jahr: 2024 });
    const f = await mockClient().belegSpeichern("r1", eingabe({ zahlungsdatum: "2025-09-03", bezahlt_im_monat: null })).catch((e: unknown) => e);
    expect(f).toBeInstanceOf(ApiFehler);
    expect(maengelMitFeld(f).some((x) => x.satz.includes("liegt nicht im Abrechnungsjahr 2024"))).toBe(true);
  });

  it("mit bezahlt_im_jahr: null ist dasselbe angenommen, das Jahr leer", async () => {
    const speicher = vorbereiten({ bezahlt_im_jahr: 2024 });
    const g = await mockClient().belegSpeichern("r1", eingabe({ zahlungsdatum: "2025-09-03", bezahlt_im_monat: null, bezahlt_im_jahr: null }));
    expect(g.beleg.zahlungsdatum).toBe("2025-09-03");
    expect(g.beleg.bezahlt_im_jahr).toBeNull();
    expect(bestandAus(speicher).belege[0].bezahlt_im_jahr).toBeNull();
  });

  it("ein neuer Monat ohne Jahr ersetzt ein gespeichertes Jahr", async () => {
    vorbereiten({ bezahlt_im_jahr: 2024 });
    const g = await mockClient().belegSpeichern("r1", eingabe({ bezahlt_im_monat: "2025-08" }));
    expect(g.beleg.bezahlt_im_monat).toBe("2025-08");
    expect(g.beleg.bezahlt_im_jahr).toBeNull();
  });
});

describe("der zurueckgegebene Beleg traegt zahlungsfrage", () => {
  it("mit dem Zeitraum des gewaehlten Monats", async () => {
    vorbereiten();
    const g = await mockClient().belegSpeichern("r1", eingabe({ bezahlt_im_monat: "2025-08" }));
    expect(g.beleg.zahlungsfrage?.monat).toBe("2025-08");
    expect(g.beleg.zahlungsfrage?.eingeordnet_nach).toBe("monat");
    expect(g.beleg.zahlungsfrage?.zeitraum).toEqual({ von: "2025-08-01", bis: "2026-07-31" });
  });
});
