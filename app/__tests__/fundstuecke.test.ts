import { describe, expect, it } from "vitest";
import { fundstuecke } from "../texte/fundstuecke";

/* Der Wartebildschirm zeigt waehrend des Lesens, was gefunden wurde. Diese
   Tests halten die eine Eigenschaft fest, auf der das steht: **es wird nichts
   erfunden.** Ein Feld, das nicht gelesen wurde, erzeugt keine Zeile — auch
   dann nicht, wenn die Zeile gut aussaehe. */
describe("Fundstücke aus einem gelesenen Blatt", () => {
  it("nennt bei einer Rechnung Lieferant, Datum und Betrag", () => {
    const f = fundstuecke({
      form: "rechnung",
      lieferant: "Stadtwerke Karlsruhe",
      rechnungsdatum: "2026-03-04",
      bruttobetragCent: 124000,
      empfaenger: null,
      positionen: [{}, {}, {}],
    });
    expect(f).toEqual([
      { feld: "Lieferant", wert: "Stadtwerke Karlsruhe" },
      { feld: "Rechnungsdatum", wert: "04.03.2026" },
      { feld: "Betrag", wert: "1.240,00 EUR" },
      { feld: "Positionen", wert: "3 Positionen" },
    ]);
  });

  it("nennt bei einem Mietvertrag Beginn, Fläche, Kaltmiete und Kaution", () => {
    const f = fundstuecke({
      form: "mietvertrag",
      mietbeginn: "2024-11-01",
      mieter: 1,
      wohnflaecheHundertstel: 7250,
      kaltmieteCent: 90000,
      kautionCent: 270000,
    });
    expect(f).toEqual([
      { feld: "Mietbeginn", wert: "01.11.2024" },
      { feld: "Mieter", wert: "1 Mieter" },
      { feld: "Wohnfläche", wert: "72,50 m²" },
      { feld: "Kaltmiete", wert: "900,00 EUR" },
      { feld: "Kaution", wert: "2.700,00 EUR" },
    ]);
  });

  it("fasst beim Paket den Zeitraum zu einer Zeile zusammen", () => {
    const f = fundstuecke({
      form: "messdienstabrechnung",
      lieferant: "Techem",
      liegenschaft: null,
      von: "2025-01-01",
      bis: "2025-12-31",
      einheiten: 1,
      kostenarten: 2,
    });
    expect(f).toEqual([
      { feld: "Lieferant", wert: "Techem" },
      { feld: "Zeitraum", wert: "01.01.2025 bis 31.12.2025" },
      { feld: "Einheiten", wert: "1 Einheit" },
      { feld: "Kostenarten", wert: "2 Kostenarten" },
    ]);
  });

  it("lässt weg, was nicht gelesen wurde, statt es zu behaupten", () => {
    expect(
      fundstuecke({
        form: "rechnung",
        lieferant: null,
        rechnungsdatum: null,
        bruttobetragCent: null,
        empfaenger: "   ",
        positionen: [],
      }),
    ).toEqual([]);
  });

  it("zählt eine Anzahl von null nicht als Fund", () => {
    const f = fundstuecke({ form: "mietvertrag", mieter: 0, mietbeginn: null });
    expect(f).toEqual([]);
  });

  it("bleibt bei einer unbekannten oder fehlenden Form stumm", () => {
    expect(fundstuecke({ form: "etwas_neues", lieferant: "Da" })).toEqual([]);
    expect(fundstuecke({ lieferant: "Da" })).toEqual([]);
    expect(fundstuecke(null)).toEqual([]);
    expect(fundstuecke("Text")).toEqual([]);
  });

  it("nimmt ein Datum nur an, wenn es eines ist", () => {
    const f = fundstuecke({ form: "rechnung", rechnungsdatum: "im März", lieferant: "Da" });
    expect(f).toEqual([{ feld: "Lieferant", wert: "Da" }]);
  });
});
