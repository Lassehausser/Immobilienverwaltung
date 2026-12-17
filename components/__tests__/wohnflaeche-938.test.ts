import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { flaecheText, flaechenabweichungSatz } from "@/app/texte/wohnflaeche";
import { mitSatz } from "@/app/texte/vertragsbefunde";
import type { Befund } from "@/app/anbindung";

/* ===========================================================================
   Issue #938, ADR 0342: die Flaeche aus der eigenen Abrechnung, wenn sie von
   der an der Wohnung abweicht, und der Befund „mehrere Flaechen“ im Vertrag.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const ABWEICHUNG = { abrechnung_hundertstel: 7400, beleg_id: "a1", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31" };

describe("Flaeche aus der eigenen Abrechnung", () => {
  it("Hundertstel als Text, ohne zu teilen", () => {
    expect(flaecheText(7400)).toBe("74,00");
    expect(flaecheText(7250)).toBe("72,50");
    expect(flaecheText(5)).toBe("0,05");
  });
  it("der Satz nennt Zeitraum und Flaeche", () => {
    expect(flaechenabweichungSatz(ABWEICHUNG)).toBe("Ihre Abrechnung 01.01.2024 – 31.12.2024 nennt 74,00 m².");
  });
  /* Bis #1163 ein offener Punkt auf der Objektseite; seit ADR 0385 eine
     Frage in Schritt 1 der Abrechnung (flaechenabweichung-1163.test.ts). */
  it("steht nicht mehr als offener Punkt auf der Objektseite", () => {
    const q = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(q).not.toContain("flaechenabweichungPunkt");
    expect(q).not.toContain("schluessel: `flaeche-${e.id}`");
  });
  it("im Formular zum Uebernehmen, nur solange eine andere Zahl im Feld steht", () => {
    const q = lies("../objektformular.tsx");
    expect(q).toContain("wohnflaeche_abweichung: e.wohnflaeche_abweichung ?? null,");
    expect(q).toContain("if (hundertstelAus(eingetragen.replace(/\\./g, \"\")) === abweichung.abrechnung_hundertstel) return null;");
    expect(q).toContain("{text} m² übernehmen");
  });
});

describe("Mehrere Flaechen im Vertrag", () => {
  it("der Satz der Oberflaeche, ohne „Bitte“, mit den Flaechen des Kerns", () => {
    const b = {
      feld: "wohnflaeche_m2", gewicht: "leicht", art: "vertrag_wohnflaeche_mehrere",
      text: "Im Vertrag stehen mehrere Flächen (72,50 m², 80,00 m²), und keine ist als Wohnfläche bezeichnet. Bitte auf dem Dokument nachsehen, welche gilt.",
    } as unknown as Befund;
    expect(mitSatz(b).text).toBe("Im Vertrag stehen mehrere Flächen (72,50 m², 80,00 m²), keine ist als Wohnfläche bezeichnet. Prüfen Sie auf dem Dokument, welche gilt.");
  });
});
