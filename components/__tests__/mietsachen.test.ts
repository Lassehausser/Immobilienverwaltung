import { describe, expect, it } from "vitest";
import { alsEingabe, ausBestand } from "../mietverhaeltnisse-erfassung";
import { mietsachenAuswahl } from "@/app/texte/mietsachen";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Mitvermietetes in der Mietermaske, Issue #287 und ADR 0181.

   Hin und zurueck: was der Server als `mietsachen` schickt, steht in der
   Maske, und was die Maske abschickt, ist wieder dieselbe Liste. Der Weg ist
   heikel, weil `ersetzeMietverhaeltnisse` beim Speichern neu anlegt - was
   hier verloren geht, ist danach weg.
   =========================================================================== */

type Mv = Objekt["einheiten"][number]["mietverhaeltnisse"][number];

function objektMit(mv: Partial<Mv>): Objekt {
  return {
    id: "o", bezeichnung: "Musterstraße 12a", strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe",
    heizungsart: null, warmwasser_verbunden: false, verbrauchsanteil_heizung: 0.7, verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true, baujahr: null, ist_weg: false, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [{
      id: "e", objekt_id: "o", bezeichnung: "EG", etage: null, wohnflaeche_m2: 60, miteigentumsanteil: null,
      zimmer: 2, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
      mietverhaeltnisse: [{
        id: "mv", einheit_id: "e", beleg_id: null, bezeichnung: "",
        hauptmieter: { vorname: "Maria", nachname: "Schulz" },
        beginn: "2020-01-01", ende: null, kaltmiete_cent: 70_000, kaution_cent: 0,
        kaltmieten: [
          { id: "k1", mietverhaeltnis_id: "mv", gueltig_ab: "2020-01-01", gueltig_bis: "2022-12-31", betrag_cent: 70_000, sonstige_miete_cent: 0, erfasst_am: "2026-09-01" },
          { id: "k2", mietverhaeltnis_id: "mv", gueltig_ab: "2023-01-01", gueltig_bis: null, betrag_cent: 75_000, sonstige_miete_cent: 0, erfasst_am: "2026-09-01" },
        ],
        vorauszahlungen: [], personenzahlen: [],
        ...mv,
      } as Mv],
    }],
  } as Objekt;
}

describe("Die Liste des Mitvermieteten", () => {
  it("kommt vom Server in die Maske und unveraendert zurueck", () => {
    const o = objektMit({
      mietsachen: [
        /* Seit #927 (#1150) steht „Nr. 4“ als Nummer, nicht in der Bezeichnung. */
        { art_code: "garage", bezeichnung: "Hof", nummer: "4", betraege: [
          { gueltig_ab: "2020-01-01", betrag_cent: 5_000 },
          { gueltig_ab: "2023-01-01", betrag_cent: 6_000 },
        ] },
        { art_code: "keller", bezeichnung: null, betraege: [] },
      ],
    });
    const form = ausBestand(o).e[0];
    expect(form.mietsachen).toHaveLength(2);
    expect(form.mietsachen[0].betraege).toEqual({ k1: "50,00", k2: "60,00" });

    const zurueck = alsEingabe(form);
    expect(zurueck.mietsachen).toEqual([
      /* Die Nummer geht immer mit, leer als null: fehlte sie, behielte der
         Server die alte, und eine geleerte bliebe stehen. */
      { art_code: "garage", bezeichnung: "Hof", nummer: "4", betraege: [
        { gueltig_ab: "2020-01-01", betrag_cent: 5_000 },
        { gueltig_ab: "2023-01-01", betrag_cent: 6_000 },
      ] },
      { art_code: "keller", bezeichnung: null, nummer: null, betraege: [] },
    ]);
    // Die alten Felder bleiben leer: die Liste hat am Server Vorrang.
    expect(zurueck.sonstige_miete_bezeichnung).toBeNull();
    expect((zurueck.kaltmieten ?? []).every((s) => s.sonstige_miete_cent === 0)).toBe(true);
  });

  it("schickt eine leere Liste, wenn nichts mitvermietet ist", () => {
    const form = ausBestand(objektMit({ mietsachen: [] })).e[0];
    expect(alsEingabe(form).mietsachen).toEqual([]);
  });

  it("macht aus der alten sonstigen Miete eine Zeile, wenn die Liste fehlt", () => {
    const o = objektMit({ sonstige_miete_bezeichnung: "Garage" });
    o.einheiten[0].mietverhaeltnisse[0].kaltmieten![1].sonstige_miete_cent = 4_000;
    const form = ausBestand(o).e[0];
    expect(form.mietsachen).toHaveLength(1);
    expect(alsEingabe(form).mietsachen).toEqual([
      { art_code: "sonstiges", bezeichnung: "Garage", nummer: null, betraege: [{ gueltig_ab: "2023-01-01", betrag_cent: 4_000 }] },
    ]);
  });

  /* ADR 0181: eine neue Stufe erbt jeden Betrag, den sie nicht selbst nennt.
     Der Server tut das nur, wenn die Liste fehlt - also tut es die Maske. */
  it("gibt einer spaeteren Stufe ohne eigenen Betrag den Betrag davor", () => {
    const o = objektMit({
      mietsachen: [{ art_code: "garage", bezeichnung: null, betraege: [{ gueltig_ab: "2020-01-01", betrag_cent: 5_000 }] }],
    });
    const form = ausBestand(o).e[0];
    expect(form.mietsachen[0].betraege).toEqual({ k1: "50,00" });
    expect(alsEingabe(form).mietsachen![0].betraege).toEqual([
      { gueltig_ab: "2020-01-01", betrag_cent: 5_000 },
      { gueltig_ab: "2023-01-01", betrag_cent: 5_000 },
    ]);
  });

  it("beendet einen Betrag mit einer eingetragenen Null", () => {
    const o = objektMit({
      mietsachen: [{ art_code: "garage", bezeichnung: null, betraege: [
        { gueltig_ab: "2020-01-01", betrag_cent: 5_000 },
        { gueltig_ab: "2023-01-01", betrag_cent: 0 },
      ] }],
    });
    expect(alsEingabe(ausBestand(o).e[0]).mietsachen![0].betraege[1]).toEqual({ gueltig_ab: "2023-01-01", betrag_cent: 0 });
  });

  it("laesst eine Zeile ohne Art beim Absenden weg", () => {
    const form = ausBestand(objektMit({ mietsachen: [] })).e[0];
    form.mietsachen.push({ schluessel: "neu", art_code: "", bezeichnung: "", nummer: "", betraege: {} });
    expect(alsEingabe(form).mietsachen).toEqual([]);
  });
});

describe("Die Auswahl der Arten", () => {
  it("beginnt leer und fuehrt alle vierzehn Arten in Gruppen", () => {
    const auswahl = mietsachenAuswahl();
    expect(auswahl[0]).toEqual({ wert: "", text: "Art wählen" });
    expect(auswahl).toHaveLength(15);
    expect(auswahl[1]).toEqual({ wert: "garage", text: "Garage", gruppe: "Fahrzeug" });
    expect(auswahl[auswahl.length - 1].wert).toBe("sonstiges");
  });
});

describe("Die Nummer aus dem Vertrag (#927, #1150)", () => {
  it("die Pruefseite reicht sie aus dem Vorschlag durch", async () => {
    const { sachenAusVorschlag } = await import("../pruefbildschirm");
    const s = sachenAusVorschlag({ mietsachen: [
      { art_code: "garage", bezeichnung: null, nummer: "4", betrag_cent: 5_000, sicherheit: 0.99, verankert: true, fundstelle: null },
      { art_code: "keller", bezeichnung: null, betrag_cent: null, sicherheit: null, verankert: false, fundstelle: null },
    ] });
    expect(s?.[0]?.nummer).toBe("4");
    expect(s?.[1] && "nummer" in s[1]).toBe(false);
  });
});
