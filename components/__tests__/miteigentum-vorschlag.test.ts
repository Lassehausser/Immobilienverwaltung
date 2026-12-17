import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abrechnungseingabe } from "../abrechnungspruefung";
import { ausObjekt } from "../objektformular";
import type { Abrechnungsvorschlag, Objekt } from "@/app/anbindung";

/* ===========================================================================
   Issue #735 (ADR 0300): die Miteigentumsanteile aus der alten Abrechnung.
   Die Karte schickt sie mit, das Objektformular bietet sie am leeren Feld an.
   =========================================================================== */

describe("Karte der alten Abrechnung", () => {
  const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
  it("schickt beide Anteile mit", () => {
    expect(karte).toContain("miteigentumsanteile_gesamt_zehntausendstel: v.miteigentumsanteile_gesamt_zehntausendstel ?? null,");
    expect(karte).toContain("miteigentumsanteil_einheit_zehntausendstel: v.miteigentumsanteil_einheit_zehntausendstel ?? null,");
  });
  it("in der Nutzlast, wie gelesen", () => {
    const v = {
      gesamtflaeche_hundertstel: null, personen_gesamt_hundertstel: null, einheiten_gesamt: null, bezugsgroesse_einheit_hundertstel: null,
      miteigentumsanteile_gesamt_zehntausendstel: 10000000, miteigentumsanteil_einheit_zehntausendstel: 2075000,
      vorauszahlung_cent: null, saldo_cent: null, erstellt_am: null, positionen: [],
    } as unknown as Abrechnungsvorschlag;
    const e = abrechnungseingabe(v, { objektId: "o1", einheitId: "", von: "2024-01-01", bis: "2024-12-31", formular: [], angesehen: true });
    expect(e.miteigentumsanteile_gesamt_zehntausendstel).toBe(10000000);
    expect(e.miteigentumsanteil_einheit_zehntausendstel).toBe(2075000);
  });
});

describe("Objektformular", () => {
  it("traegt den Vorschlag in die Form, ohne ihn einzutragen", () => {
    const o = {
      id: "o1", bezeichnung: "M 1", strasse: "M", hausnummer: "1", plz: "1", ort: "K", heizungsart: null, warmwasser_verbunden: false,
      verbrauchsanteil_heizung: 0.7, verbrauchsanteil_warmwasser: 0.7, ist_wohngebaeude: true, baujahr: null, ist_weg: true,
      miteigentumsanteile_gesamt: null, abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_tag: 1, wirtschaftsjahr_beginn_monat: 1,
      miteigentumsanteile_gesamt_vorschlag: { anteil: 1000, beleg_id: "a1", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31" },
      einheiten: [{ id: "e1", bezeichnung: "DG", etage: null, wohnflaeche_m2: 70, zimmer: null, nutzungsart: "wohnen", miteigentumsanteil: null,
        wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
        miteigentumsanteil_vorschlag: { anteil: 207.5, beleg_id: "a1", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31" } }],
    } as unknown as Objekt;
    const f = ausObjekt(o);
    expect(f.objekt.miteigentumsanteile_gesamt).toBe("");
    expect(f.objekt.miteigentumsanteile_gesamt_vorschlag?.anteil).toBe(1000);
    expect(f.einheiten[0].miteigentumsanteil_vorschlag?.anteil).toBe(207.5);
  });
});
