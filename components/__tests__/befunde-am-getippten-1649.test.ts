import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { befundeAmGetippten, type Getipptes } from "../befunde-am-getippten";

/* #1649 Punkt 1, Testfall der Eigentumswohnung (Lasse, 2026-11-10): gelesen
   500 € Kaltmiete statt 900 €, Vorauszahlung 190 €, Garage 75 €,
   Gesamtmiete 1165 €, Kaution 1950 €. „900 € statt gelesener 500 €
   eingetippt → Hinweise zu Gesamtmiete und Kaution verschwinden“. */
const befunde = [
  { feld: "gesamtmiete", art: "vertrag_gesamtmiete" },
  { feld: "kaution", art: "vertrag_kaution_hoch" },
  { feld: "mieter_iban", art: "vertrag_iban_pruefziffer" },
];
const pruefwerte = { gesamtmiete: { fundstelle: null, cent: 116500, betraege_zur_wahl: [] }, mehrwertsteuer: false, weitere_sachen: [] };
const getippt = (x: Partial<Getipptes> = {}): Getipptes => ({
  kaltmieteCent: 90000, vorauszahlungBetriebskostenCent: 19000, vorauszahlungHeizkostenCent: null,
  gemeinsam: false, sachenCent: [7500], kautionCent: 195000,
  geaendert: { betraege: true, kaltmiete: true, kaution: false },
  ...x,
});
const arten = (b: { art: string }[]) => b.map((x) => x.art);

describe("Hinweise zu Gesamtmiete und Kaution am eingetippten Wert", () => {
  it("900 € statt 500 €: beide Hinweise gehen weg, die anderen bleiben", () => {
    expect(arten(befundeAmGetippten(befunde, pruefwerte, getippt()))).toEqual(["vertrag_iban_pruefziffer"]);
  });

  it("solange nichts geändert ist, gilt, was der Server sagt", () => {
    const unveraendert = getippt({ geaendert: { betraege: false, kaltmiete: false, kaution: false } });
    expect(befundeAmGetippten(befunde, pruefwerte, unveraendert)).toEqual(befunde);
  });

  it("geht die Summe nicht auf, bleibt der Hinweis zur Gesamtmiete", () => {
    /* 800 € eingetippt: 800 + 190 + 75 = 1065, nicht 1165. Die Kaution
       (1950 € bei 800 €) liegt unter drei Kaltmieten und geht weg. */
    expect(arten(befundeAmGetippten(befunde, pruefwerte, getippt({ kaltmieteCent: 80000 }))))
      .toEqual(["vertrag_gesamtmiete", "vertrag_iban_pruefziffer"]);
  });

  it("liegt die Kaution weiter über drei Kaltmieten, bleibt ihr Hinweis", () => {
    expect(arten(befundeAmGetippten(befunde, pruefwerte, getippt({ kaltmieteCent: 60000 }))))
      .toEqual(["vertrag_gesamtmiete", "vertrag_kaution_hoch", "vertrag_iban_pruefziffer"]);
  });

  it("ohne Gesamtmiete gibt es keine Probe, und nichts geht weg", () => {
    const ohne = { ...pruefwerte, gesamtmiete: { fundstelle: null, cent: null, betraege_zur_wahl: [] } };
    expect(arten(befundeAmGetippten(befunde, ohne, getippt({ kautionCent: 999_999_00 }))))
      .toContain("vertrag_gesamtmiete");
    /* Ein Nachbau ohne die neuen Felder: dasselbe. */
    expect(arten(befundeAmGetippten(befunde, { gesamtmiete: { fundstelle: null } }, getippt()))).toContain("vertrag_gesamtmiete");
    expect(arten(befundeAmGetippten(befunde, undefined, getippt()))).toContain("vertrag_gesamtmiete");
  });

  it("mit dem Haken „in einem Betrag“ zählt der gemeinsame Betrag, nie beide", () => {
    const zusammen = getippt({ vorauszahlungBetriebskostenCent: 19000, vorauszahlungHeizkostenCent: 19000, gemeinsam: true });
    expect(arten(befundeAmGetippten(befunde, pruefwerte, zusammen))).not.toContain("vertrag_gesamtmiete");
    expect(arten(befundeAmGetippten(befunde, pruefwerte, { ...zusammen, gemeinsam: false }))).toContain("vertrag_gesamtmiete");
  });

  it("eine geänderte Kaution allein nimmt nur ihren eigenen Hinweis", () => {
    const nurKaution = getippt({ kaltmieteCent: 50000, kautionCent: 150000, geaendert: { betraege: false, kaltmiete: false, kaution: true } });
    expect(arten(befundeAmGetippten(befunde, pruefwerte, nurKaution))).toEqual(["vertrag_gesamtmiete", "vertrag_iban_pruefziffer"]);
  });

  it("der Prüfbildschirm nimmt die Befunde von dort", () => {
    const seite = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
    expect(seite).toContain("const befundeDer = (g: Gelesen) => befundeJetzt().filter(");
    expect(seite).toContain("const befundeOhneZeile = befundeJetzt().filter((b) =>");
    expect(seite).toContain("return befundeAmGetippten(vorschlag.befunde, vorschlag.pruefwerte, {");
  });
});
