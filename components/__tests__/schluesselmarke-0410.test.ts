import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ART_DES_SCHLUESSELS, schluesselauswahl } from "../schluesselmarke";

/* ===========================================================================
   ADR 0410, #1199: Verteilerschluessel mit Zeichen je Art, die Auswahl nach
   Art gruppiert, der Schluessel vom Vorjahr zuerst. Seit ADR 0462 ohne
   eigene Farbe je Art.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Die fünf Arten", () => {
  it("ordnet jeden der acht Schlüssel genau einer Art zu", () => {
    expect(ART_DES_SCHLUESSELS).toEqual({
      wohnflaeche: "groesse", miteigentumsanteile: "groesse",
      personen: "personen",
      verbrauch: "verbrauch", externe_abrechnung: "verbrauch",
      einheiten: "wohnung", direktzuordnung: "wohnung",
      nicht_umlagefaehig: "vermieter",
    });
  });

  it("trägt keine eigene Farbe, Fläche oder Rand (ADR 0462)", () => {
    expect(lies("../../app/globals.css")).not.toContain("--schluessel-");
    const marke = lies("../schluesselmarke.tsx");
    expect(marke).not.toContain("color-mix");
    expect(marke).not.toContain("rounded-full");
    expect(marke).toContain('<span className="text-text/55"><Zeichen');
  });
});

describe("Die Auswahl", () => {
  it("gruppiert nach Art, in fester Reihenfolge", () => {
    const gruppen = [...new Set(schluesselauswahl().map((m) => m.gruppe).filter(Boolean))];
    expect(gruppen).toEqual(["Nach Größe", "Nach Personen", "Nach Verbrauch", "Je Einheit", "Trägt der Vermieter"]);
  });

  it("stellt den Schlüssel vom Vorjahr zuerst, mit dem Jahr", () => {
    const a = schluesselauswahl({ vorjahr: { schluessel: "personen", jahr: 2025 } });
    expect(a[0].wert).toBe("");
    expect(a[1]).toEqual({ wert: "personen", text: "Personen", gruppe: "Wie 2025" });
  });

  it("lässt weg, was an einer Stelle nicht wählbar ist", () => {
    expect(schluesselauswahl({ ohne: ["direktzuordnung"] }).some((m) => m.wert === "direktzuordnung")).toBe(false);
  });

  it("zeigt im geschlossenen Feld die Marke statt des Textes", () => {
    for (const datei of ["../rechnungsmaske.tsx", "../positionstabelle.tsx", "../abrechnungspruefung.tsx", "../umlagepraxis.tsx", "../blatteckdaten.tsx"]) {
      expect(lies(datei), datei).toContain("anzeige={markeFuer(");
    }
  });
});
