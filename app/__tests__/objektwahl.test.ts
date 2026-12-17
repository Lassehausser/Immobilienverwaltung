import { describe, expect, it } from "vitest";
import { eigenerName, objektTitel, objektWahltext, objekteAnAnschrift, teiltAnschrift } from "../texte/objektwahl";
import type { Objekt } from "../anbindung";

/* ===========================================================================
   Zwei Objekte an einer Anschrift heissen in der Auswahl verschieden.

   ADR 0177, Issue #286: teilen zwei Objekte Strasse, Hausnummer und
   Postleitzahl und heissen gleich, unterscheidet der Text sie an ihren
   Einheiten. Steht eines allein, bleibt sein Name allein - eine
   Unterscheidung, die nichts unterscheidet, waere Rauschen.
   =========================================================================== */

function objekt(id: string, bezeichnung: string, einheiten: string[], anschrift = { strasse: "Musterstraße", hausnummer: "12a", plz: "76133" }): Objekt {
  return {
    id,
    bezeichnung,
    ...anschrift,
    ort: "Karlsruhe",
    heizungsart: null,
    warmwasser_verbunden: false,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: null,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss",
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: einheiten.map((bez, i) => ({
      id: `${id}-e${i}`, objekt_id: id, bezeichnung: bez, etage: null, wohnflaeche_m2: 60, miteigentumsanteil: null,
      zimmer: 2, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
    })),
  };
}

const vorne = objekt("v", "Musterstraße 12a", ["EG links", "OG links", "Dachgeschoss"]);
const hinten = objekt("h", "Musterstraße 12a", ["Laden EG"]);
const anderswo = objekt("a", "Bahnhofstraße 3", ["Einheit 1"], { strasse: "Bahnhofstraße", hausnummer: "3", plz: "76133" });

describe("Der Text eines Objekts in der Auswahl", () => {
  it("ist allein der Name, wenn das Objekt allein an seiner Anschrift steht", () => {
    expect(objektWahltext(anderswo, [vorne, hinten, anderswo])).toBe("Bahnhofstraße 3");
  });

  it("nennt die Einheiten, wenn zwei gleichnamige Objekte die Anschrift teilen", () => {
    expect(objektWahltext(vorne, [vorne, hinten])).toBe("Musterstraße 12a – 3 Einheiten: EG links, OG links, …");
    expect(objektWahltext(hinten, [vorne, hinten])).toBe("Musterstraße 12a – 1 Einheit: Laden EG");
  });

  /* Seit dem 2026-09-24 steht ein eigener Name VOR der Anschrift und nicht an
     ihrer Stelle - Entscheidung des Projektinhabers zu ADR 0177, Issue #286.
     Bis dahin stand hier "Hinterhaus" allein. */
  it("laesst den Zusatz weg, wenn die Namen schon verschieden sind", () => {
    const benannt = { ...hinten, bezeichnung: "Hinterhaus" };
    expect(objektWahltext(benannt, [vorne, benannt])).toBe("Hinterhaus, Musterstraße 12a");
    expect(objektWahltext(vorne, [vorne, benannt])).toBe("Musterstraße 12a");
  });

  it("stellt einen eigenen Namen vor die Anschrift, auch mit Ort", () => {
    const benannt = { ...anderswo, bezeichnung: "Eckhaus" };
    expect(objektWahltext(benannt, [benannt])).toBe("Eckhaus, Bahnhofstraße 3");
    expect(objektWahltext(benannt, [benannt], true)).toBe("Eckhaus, Bahnhofstraße 3, 76133 Karlsruhe");
  });

  it("unterscheidet zwei gleich benannte Objekte an einer Anschrift weiter an den Einheiten", () => {
    const a = { ...vorne, bezeichnung: "Hinterhaus" };
    const b = { ...hinten, bezeichnung: "hinterhaus" };
    expect(objektWahltext(a, [a, b])).toBe("Hinterhaus, Musterstraße 12a – 3 Einheiten: EG links, OG links, …");
    expect(objektWahltext(b, [a, b])).toBe("hinterhaus, Musterstraße 12a – 1 Einheit: Laden EG");
  });

  it("setzt den Ort vor die Einheiten, wenn er verlangt ist", () => {
    expect(objektWahltext(hinten, [vorne, hinten], true)).toBe("Musterstraße 12a, 76133 Karlsruhe – 1 Einheit: Laden EG");
    expect(objektWahltext(anderswo, [vorne, hinten, anderswo], true)).toBe("Bahnhofstraße 3, 76133 Karlsruhe");
  });

  it("sagt es, wenn das Objekt noch keine Einheit hat", () => {
    const leer = { ...hinten, einheiten: [] };
    expect(objektWahltext(leer, [vorne, leer])).toBe("Musterstraße 12a – noch ohne Einheit");
  });

  it("vergleicht die Anschrift getrimmt und ohne Gross- und Kleinschreibung", () => {
    const anders = objekt("x", "Musterstraße 12a", ["Keller"], { strasse: " musterstraße ", hausnummer: "12A", plz: "76133 " });
    expect(teiltAnschrift(anders, [vorne, anders])).toBe(true);
    expect(objekteAnAnschrift([vorne, hinten, anderswo], { strasse: "MUSTERSTRASSE", hausnummer: "12a", plz: "76133" })).toHaveLength(0);
    expect(objekteAnAnschrift([vorne, hinten, anderswo], { strasse: "Musterstraße", hausnummer: "12a", plz: "76133" })).toHaveLength(2);
  });

  it("findet bei unvollstaendiger Anschrift nichts", () => {
    expect(objekteAnAnschrift([vorne, hinten], { strasse: "Musterstraße", hausnummer: "", plz: "76133" })).toHaveLength(0);
  });
});

describe("Der eigene Name eines Objekts", () => {
  it("ist keiner, solange die Bezeichnung die Anschrift traegt", () => {
    expect(eigenerName(vorne)).toBeNull();
    expect(eigenerName({ ...vorne, bezeichnung: " musterstraße  12A " })).toBeNull();
    expect(eigenerName({ ...vorne, bezeichnung: "" })).toBeNull();
  });

  it("ist die Bezeichnung, sobald sie von der Anschrift abweicht", () => {
    expect(eigenerName({ ...vorne, bezeichnung: "Vorderhaus" })).toBe("Vorderhaus");
  });

  it("macht den Titel aus Name und Anschrift", () => {
    expect(objektTitel(vorne)).toBe("Musterstraße 12a");
    expect(objektTitel({ ...vorne, bezeichnung: "Vorderhaus" })).toBe("Vorderhaus, Musterstraße 12a");
  });

  it("nennt die Anschrift nicht doppelt, wenn sie als ganze Woerter im Namen steht", () => {
    expect(objektTitel({ ...vorne, bezeichnung: "Musterstraße 12a, Hinterhaus" })).toBe("Musterstraße 12a, Hinterhaus");
    expect(objektTitel({ ...vorne, bezeichnung: "Hinterhaus (musterstraße 12A)" })).toBe("Hinterhaus (musterstraße 12A)");
  });

  it("haengt die Anschrift an, wenn sie nur als Zeichenfolge im Namen steckt", () => {
    /* „Musterstraße 12a“ steckt in „Musterstraße 12ab“, ist aber ein anderes Haus (Nico in #1576). */
    expect(objektTitel({ ...vorne, bezeichnung: "Haus Musterstraße 12ab" })).toBe("Haus Musterstraße 12ab, Musterstraße 12a");
    expect(objektTitel({ strasse: "Musterweg", hausnummer: "4", bezeichnung: "Haus Musterweg 40" })).toBe("Haus Musterweg 40, Musterweg 4");
  });
});
