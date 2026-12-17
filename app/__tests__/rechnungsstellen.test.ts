import { describe, expect, it } from "vitest";
import { rechnungsrahmen, rechnungsstelle } from "@/app/texte/rechnungsstellen";
import type { Fundstelle } from "@/app/anbindung";

/* Die Rahmen auf dem Blatt einer Rechnung heissen wie die Felder der Maske
   daneben (Issue #360). */

const stelle = (sicherheit: number | null, seite = 1): Fundstelle => ({
  seite, beleg_id: "b-1", kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 },
  sicherheit, woerter: 3, text: "Gesamtbetrag 124,00 EUR", art: "text",
});

describe("Die Beschriftung einer Stelle", () => {
  it("nennt die Kopffelder wie die Maske", () => {
    expect(rechnungsstelle("lieferant")).toBe("Von wem die Rechnung stammt");
    expect(rechnungsstelle("bruttobetrag")).toBe("Gesamtbetrag");
    expect(rechnungsstelle("rechnungsnummer")).toBe("Rechnungsnummer");
  });

  it("nennt eine Zeile mit ihrer Nummer", () => {
    expect(rechnungsstelle("position.3.betrag")).toBe("Position 3");
  });

  it("gibt einem unbekannten Schluessel keinen Namen", () => {
    expect(rechnungsstelle("steueraufteilung")).toBeNull();
  });
});

describe("Die Rahmen", () => {
  it("baut je bekannter Stelle einen Rahmen mit Seite, Kasten und Zustand", () => {
    const rahmen = rechnungsrahmen({
      bruttobetrag: stelle(0.99),
      "position.1.betrag": stelle(0.4, 2),
      unbekannt: stelle(1),
    });
    expect(rahmen.map((r) => r.schluessel)).toEqual(["bruttobetrag", "position.1.betrag"]);
    expect(rahmen[0]).toMatchObject({ beschriftung: "Gesamtbetrag", seite: 1, zustand: "klar" });
    expect(rahmen[1]).toMatchObject({ beschriftung: "Position 1", seite: 2, zustand: "schwach" });
  });
});

describe("Die Abschnittsueberschrift einer Zeile (#1530)", () => {
  const anders = (oben: number): Fundstelle => ({ ...stelle(0.9), kasten: { links: 10, oben, breite: 30, hoehe: 4 } });

  it("bekommt einen Rahmen mit dem Namen ihrer Position", () => {
    expect(rechnungsstelle("position.2.abschnitt")).toBe("Position 2, Abschnitt");
  });

  it("steht bei zwei Abschnitten je einmal, eine Zeile ohne Abschnitt hat keinen", () => {
    const rahmen = rechnungsrahmen({
      "position.1.betrag": stelle(0.9),
      "position.1.abschnitt": anders(10),
      "position.2.betrag": stelle(0.9),
      "position.2.abschnitt": anders(10),
      "position.3.abschnitt": anders(50),
      "position.4.betrag": stelle(0.9),
    });
    const abschnitte = rahmen.filter((r) => r.schluessel.endsWith(".abschnitt"));
    expect(abschnitte.map((r) => r.beschriftung)).toEqual(["Positionen 1 und 2, Abschnitt", "Position 3, Abschnitt"]);
  });

  it("haelt den Stichtag der Vorauszahlung nicht fuer eine Zeile", () => {
    expect(rechnungsstelle("vorauszahlungsaenderung.gilt_ab")).toBeNull();
  });
});
