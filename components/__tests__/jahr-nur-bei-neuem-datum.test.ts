import { describe, expect, it } from "vitest";
import { jahrFuerEingabe } from "../zahlungsfrage";
import { wasGeaendert, type BestaetigungEingang } from "@/lib/server/bestaetigen";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 2, Befund 1: `bezahlt_im_jahr:
   null` ging mit jedem Zahlungsdatum mit, auch mit einem unveraenderten.
   `wasGeaendert` am Server zaehlt das Jahr dann als geaendert, und eine neue
   Rechnungsnummer allein wurde eine Neuuebernahme statt „nur Kopf“
   (ADR 0359, Punkt 2). Fall: gespeichert mit Datum und Jahr, nur die Nummer
   geaendert.
   =========================================================================== */

const gespeichert: BestaetigungEingang = {
  objekt_id: "haus", lieferant: "Stadtwerke", rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16",
  zahlungsdatum: "2025-09-03", bezahlt_im_jahr: 2025, bruttobetrag_cent: 2374, notiz: null,
  positionen: [{
    kostenart_code: "schornsteinfeger", betrag_cent: 2374, leistungszeitraum_von: "2026-04-16",
    leistungszeitraum_bis: "2026-04-16", umlageschluessel: "wohnflaeche", einheit_id: null, betraege_je_einheit: [],
  }],
};

const ausDerMaske = (zahlungsdatum: string): BestaetigungEingang => {
  const jahr = jahrFuerEingabe({
    bruttoCent: 2374, zahlungsdatum, gespeichertesDatum: "2025-09-03", geprueft: true, objektGleich: true,
    monat: "", jahr: 2025, gespeichertesJahr: 2025,
  });
  return {
    ...gespeichert, rechnungsnummer: "R-2", zahlungsdatum,
    bezahlt_im_monat: null,
    ...(jahr !== undefined ? { bezahlt_im_jahr: jahr } : { bezahlt_im_jahr: undefined }),
  };
};

describe("ein unveraendertes Zahlungsdatum schickt kein Jahr", () => {
  it("jahrFuerEingabe gibt undefined", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "2025-09-03", geprueft: true, objektGleich: true, gespeichertesDatum: "2025-09-03" })).toBeUndefined();
  });

  it("nur die Nummer geaendert: am Server „nur Kopf“", () => {
    expect(wasGeaendert(gespeichert, ausDerMaske("2025-09-03"))).toBe("kopf");
  });

  it("ein neues Datum schickt das Jahr als null, und das ist am Server mehr als Kopf", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "2025-10-01", geprueft: true, objektGleich: true, gespeichertesDatum: "2025-09-03" })).toBeNull();
    expect(wasGeaendert(gespeichert, ausDerMaske("2025-10-01"))).toBe("mehr");
  });
});
