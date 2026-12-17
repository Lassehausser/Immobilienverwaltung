import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  fehlendeEinheitspflicht,
  fehlendeEinrichtungspflicht,
  neueEinheitForm,
  neuesObjektForm,
} from "@/components/objektformular";

/* ===========================================================================
   Was das Anlegen verlangt, und was nicht.

   ADR 0183 und ADR 0184, beide vom 2026-09-23: Wohnflaeche, Personenzahl,
   Heizungsart und Miteigentumsanteile halten das Anlegen nicht mehr auf. Und auf dem Pruefbildschirm kommen Sperre und Sternchen
   aus einer Liste, weil zwei Stellen nachweislich auseinandergelaufen sind
   (Issue #338).
   =========================================================================== */

const PRUEFBILDSCHIRM = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

function vollstaendigesObjekt() {
  return {
    ...neuesObjektForm("o1"),
    strasse: "Ahornweg", hausnummer: "3", plz: "12345", ort: "Musterstadt",
    /* Seit #1044 ohne Vorwahl und beim Anlegen Pflicht. */
    abrechnungsprinzip: "abfluss" as const,
  };
}

describe("Das Objektformular in der Einrichtung", () => {
  it("laesst ein Objekt ohne Heizungsart durch (ADR 0184)", () => {
    const o = { ...vollstaendigesObjekt(), heizungsart: "" as const };
    expect(fehlendeEinrichtungspflicht(o)).toEqual([]);
  });

  it("verlangt weiter die Anschrift", () => {
    const o = { ...vollstaendigesObjekt(), ort: "" };
    expect(fehlendeEinrichtungspflicht(o)).toEqual(["ort"]);
  });

  it("laesst eine Einheit ohne Wohnflaeche durch (ADR 0183)", () => {
    const e = { ...neueEinheitForm("e1"), bezeichnung: "EG links", wohnflaeche: "" };
    expect(fehlendeEinheitspflicht(e)).toEqual([]);
  });

  it("verlangt weiter die Bezeichnung der Einheit", () => {
    const e = { ...neueEinheitForm("e1"), bezeichnung: "  " };
    expect(fehlendeEinheitspflicht(e)).toEqual(["einheit-bezeichnung"]);
  });
});

describe("Der Prüfbildschirm der Vertragsübernahme", () => {
  /* Der Ausschnitt zwischen dem Anfang der Liste und ihrem Ende. */
  const liste = (() => {
    const anfang = PRUEFBILDSCHIRM.indexOf("const pflichtangaben");
    /* Das Ende der Liste, nicht das `[];` im Typ davor. */
    const schluss = PRUEFBILDSCHIRM.indexOf("\n  ];", anfang);
    return anfang >= 0 && schluss > anfang ? PRUEFBILDSCHIRM.slice(anfang, schluss) : "";
  })();
  /* Ein leerer Ausschnitt haette "enthaelt nicht" immer bestanden. */
  const ende = (text: string) => text.includes("const pflichtangaben") && text.length > 100;

  it("fuehrt die Pflichtangaben in einer Liste", () => {
    expect(liste.length).toBeGreaterThan(0);
    expect(PRUEFBILDSCHIRM).toContain("const fehltVorher: string[] = pflichtangaben");
    expect(PRUEFBILDSCHIRM).toContain("const istPflicht = (feld: string) => pflichtfelder.has(feld);");
  });

  it("verlangt weder Wohnflaeche noch Personenzahl", () => {
    expect(ende(liste)).toBe(true);
    expect(liste).not.toContain("wohnflaeche");
    expect(liste).not.toContain("personenzahl");
  });

  it("verlangt Mietbeginn und Namen", () => {
    expect(liste).toContain('felder: ["beginn"]');
    expect(liste).toContain('felder: ["mieter_vorname", "mieter_nachname"]');
  });

  it("setzt das Sternchen nur ueber die Liste", () => {
    /* Ein festes `pflicht` an einem Feld waere die zweite Quelle, die mit
       Issue #338 abgeschafft wurde. */
    expect(PRUEFBILDSCHIRM).not.toMatch(/<Feld[^>]*\spflicht(\s|\/|>)/);
  });

  it("fragt die Miteigentumsanteile nicht mehr ab (Issue #349)", () => {
    expect(PRUEFBILDSCHIRM).not.toContain('beschriftung="Miteigentumsanteile insgesamt"');
    expect(PRUEFBILDSCHIRM).toContain("miteigentumsanteile_gesamt: null");
  });
});

describe("Der Schritt Mieter", () => {
  const MIETER = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");

  it("haelt ohne Personenzahl nicht an (Durchsicht von #362)", () => {
    expect(MIETER).not.toContain("personen-fehlt-");
    expect(MIETER).not.toMatch(/beschriftung="Anzahl Personen"\s+pflicht/);
  });
});
