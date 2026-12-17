import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { vorauszahlungHerkunftText, vorauszahlungMitHerkunft } from "@/app/texte/vorauszahlungsherkunft";
import { flaechenherkunftInfo } from "../objekt-ansicht";

/* ===========================================================================
   #1150, erster Teil (#919 und die uebernommene Flaeche):
   - „laut Vertrag“ nur, wo die Vorauszahlung aus dem Vertrag stammt;
   - der Haken an einer Flaeche aus der eigenen Abrechnung sagt, ob sie klar
     gelesen oder vom Vermieter uebernommen ist.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const aus = { beleg_id: "b1", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31" };

describe("Herkunft der Vorauszahlung", () => {
  it("je Herkunft ein Wort, ohne Herkunft keines", () => {
    expect(vorauszahlungHerkunftText("vertrag")).toBe("laut Vertrag");
    expect(vorauszahlungHerkunftText("abrechnung")).toBe("aus Ihrer Abrechnung");
    expect(vorauszahlungHerkunftText("eingabe")).toBe("von Ihnen eingetragen");
    expect(vorauszahlungHerkunftText("gemischt")).toBe("aus mehreren Angaben");
    expect(vorauszahlungHerkunftText(null)).toBe("");
    expect(vorauszahlungHerkunftText(undefined)).toBe("");
  });
  it("in Einzahl und Mehrzahl, ohne Herkunft nur das Wort", () => {
    expect(vorauszahlungMitHerkunft("abrechnung")).toBe("Vorauszahlung aus Ihrer Abrechnung");
    expect(vorauszahlungMitHerkunft("vertrag", true)).toBe("Vorauszahlungen laut Vertrag");
    expect(vorauszahlungMitHerkunft(null)).toBe("Vorauszahlung");
  });
  it("Schritt Kosten und das Hindernis schreiben nicht mehr fest „laut Vertrag“", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx")).not.toContain("Vorauszahlung laut Vertrag {betragEur");
    expect(lies("../hinderniswege.tsx")).not.toContain("Vorauszahlungen laut Vertrag:");
  });
});

describe("Die uebernommene Flaeche", () => {
  it("klar gelesen oder von Ihnen uebernommen; aeltere ohne Angabe wie bisher", () => {
    expect(flaechenherkunftInfo({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus, wohnflaeche_uebernahme: { still: true, bedenken: [] } }))
      .toBe("Wohnfläche aus Ihrer Abrechnung 01.01.2024 – 31.12.2024, klar gelesen.");
    expect(flaechenherkunftInfo({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus, wohnflaeche_uebernahme: { still: false, bedenken: [] } }))
      .toBe("Wohnfläche aus Ihrer Abrechnung 01.01.2024 – 31.12.2024, von Ihnen übernommen.");
    expect(flaechenherkunftInfo({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus }))
      .toBe("Wohnfläche aus Ihrer Abrechnung 01.01.2024 – 31.12.2024.");
    expect(flaechenherkunftInfo({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: null })).toBeNull();
  });
  it("der Haken heisst „bestätigt“ nur bei einer uebernommenen", () => {
    expect(lies("../objekt-ansicht.tsx")).toContain("<Klarhaken bestaetigt={e.wohnflaeche_uebernahme?.still === false} />");
  });
});
