import { describe, it, expect } from "vitest";
import { ansehen, grundAn, angesehenMietverhaeltnis, angesehenEinheit } from "../ansehen";
import type { Feldabgleich, Objekt } from "@/app/anbindung";

/* Ein Bestand, an dem nichts auffällt: von Hand eingetragen, mit Fläche,
   Vorauszahlung und einem Beginn in der Vergangenheit. Jeder Test ändert
   genau eine Sache. */
function objekt(teil: Partial<Objekt> = {}): Objekt {
  return {
    id: "o1",
    bezeichnung: "Lindenallee 12",
    strasse: "Lindenallee",
    hausnummer: "12",
    plz: "40474",
    ort: "Düsseldorf",
    heizungsart: "zentral_gas",
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: null,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss",
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: [einheit()],
    ...teil,
  } as Objekt;
}

function einheit(teil: Record<string, unknown> = {}) {
  return {
    id: "e1",
    objekt_id: "o1",
    bezeichnung: "EG links",
    etage: "EG",
    wohnflaeche_m2: 72.5,
    miteigentumsanteil: null,
    zimmer: 3,
    nutzungsart: "wohnen",
    wird_vermietet: true,
    hat_feuerstaette: false,
    mietverhaeltnisse: [mietverhaeltnis()],
    ...teil,
  } as never;
}

function mietverhaeltnis(teil: Record<string, unknown> = {}) {
  return {
    id: "m1",
    einheit_id: "e1",
    beleg_id: null,
    bezeichnung: "",
    hauptmieter: { vorname: "Erika", nachname: "Mustermann", iban: null, email: null, telefon: null },
    mieter: [],
    beginn: "2019-03-01",
    ende: null,
    kaltmiete_cent: 74000,
    kaltmieten: [],
    kaution_cent: 0,
    vorauszahlungen: [{ id: "v1", gueltig_ab: "2019-03-01", betriebskosten_cent: 23000, heizkosten_cent: 0 }],
    personenzahlen: [{ id: "p1", gueltig_ab: "2019-03-01", personen_hundertstel: 200 }],
    ...teil,
  } as never;
}

/* Eine Abgleichzeile. Klar heißt: bestätigt, sicher gelesen, verankert. */
function zeile(feld: string, klar: boolean) {
  return {
    id: `z-${feld}`,
    extraktion_id: null,
    bogen: "mietvertrag",
    feld,
    gelesen: "x",
    vorgeschlagen: "x",
    eingegeben: "x",
    ausgang: "bestaetigt",
    sicherheit: klar ? 0.99 : 0.4,
    verankert: true,
    fundstelle: null,
  };
}

function abgleich(...zeilen: ReturnType<typeof zeile>[]): Map<string, Feldabgleich> {
  return new Map([["b1", { ok: true, beleg_id: "b1", zeilen } as unknown as Feldabgleich]]);
}

const HEUTE = "2026-09-29";
const ausDokument = (teil: Record<string, unknown> = {}) =>
  objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({ beleg_id: "b1", ...teil })] })] });

describe("ansehen", () => {
  it("meldet nichts an einem unauffälligen, eingetippten Bestand", () => {
    expect(ansehen([objekt()], new Map(), HEUTE)).toEqual([]);
  });

  it("meldet eine Vorauszahlung von 0 als auffällig", () => {
    const o = objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({
      vorauszahlungen: [{ id: "v1", gueltig_ab: "2019-03-01", betriebskosten_cent: 0, heizkosten_cent: 0 }],
    })] })] });
    const liste = ansehen([o], new Map(), HEUTE);
    expect(grundAn(liste, { art: "mietverhaeltnis", mietverhaeltnisId: "m1", zeile: "vorauszahlung" })).toBe("keine Vorauszahlung");
  });

  it("meldet eine fehlende Vorauszahlung nicht - das ist eine Lücke", () => {
    const o = objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({ vorauszahlungen: [] })] })] });
    expect(ansehen([o], new Map(), HEUTE)).toEqual([]);
  });

  it("meldet einen Mietbeginn nach heute", () => {
    const o = objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({ beginn: "2027-01-01" })] })] });
    const liste = ansehen([o], new Map(), HEUTE);
    expect(grundAn(liste, { art: "mietverhaeltnis", mietverhaeltnisId: "m1", zeile: "mietzeit" })).toBe("beginnt nach heute");
  });

  it("meldet einen Mietbeginn heute nicht", () => {
    const o = objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({ beginn: HEUTE })] })] });
    expect(ansehen([o], new Map(), HEUTE)).toEqual([]);
  });

  /* Seit ADR 0318, Punkt 5 (#786): eine fehlende Wohnflaeche ist am
     Abschluss kein Grund mehr; die Abrechnung fragt nach ihr, wenn nach
     Flaeche verteilt wird. Bis zum 2026-10-08 hiess der Fall "meldet eine
     Einheit ohne Wohnfläche". */
  it("meldet eine Einheit ohne Wohnfläche nicht mehr", () => {
    const o = objekt({ einheiten: [einheit({ wohnflaeche_m2: null })] });
    expect(grundAn(ansehen([o], new Map(), HEUTE), { art: "einheit", einheitId: "e1", zeile: "wohnflaeche" })).toBeNull();
  });

  it("meldet ein unsicher gelesenes Feld an seiner Zeile", () => {
    const liste = ansehen([ausDokument()], abgleich(zeile("beginn", false), zeile("mieter_vorname", true)), HEUTE);
    expect(grundAn(liste, { art: "mietverhaeltnis", mietverhaeltnisId: "m1", zeile: "mietzeit" })).toBe("unsicher gelesen");
    expect(grundAn(liste, { art: "mietverhaeltnis", mietverhaeltnisId: "m1", zeile: "name" })).toBeNull();
  });

  it("meldet eine unsicher gelesene Anschrift am Haus", () => {
    const liste = ansehen([ausDokument()], abgleich(zeile("objekt_plz", false)), HEUTE);
    expect(grundAn(liste, { art: "objekt", objektId: "o1", zeile: "anschrift" })).toBe("unsicher gelesen");
  });

  it("meldet nichts unsicher Gelesenes an einem Blatt, das der Vermieter auf dem Prüfbildschirm übernommen hat", () => {
    const liste = ansehen(
      [ausDokument()],
      abgleich(zeile("beginn", false), zeile("objekt_plz", false)),
      HEUTE,
      new Set(),
      new Set(["b1"]),
    );
    expect(liste).toEqual([]);
  });

  it("meldet Auffälliges auch an einem übernommenen Blatt", () => {
    const o = objekt({ einheiten: [einheit({ mietverhaeltnisse: [mietverhaeltnis({ beleg_id: "b1", beginn: "2027-01-01" })] })] });
    const liste = ansehen([o], abgleich(zeile("beginn", false)), HEUTE, new Set(), new Set(["b1"]));
    expect(grundAn(liste, { art: "mietverhaeltnis", mietverhaeltnisId: "m1", zeile: "mietzeit" })).toBe("beginnt nach heute");
  });

  it("meldet nichts, wenn alles klar gelesen ist", () => {
    const liste = ansehen([ausDokument()], abgleich(zeile("beginn", true), zeile("mieter_nachname", true)), HEUTE);
    expect(liste).toEqual([]);
  });

  it("meldet nichts, wenn zum Feld keine Abgleichzeile da ist", () => {
    expect(ansehen([ausDokument()], abgleich(), HEUTE)).toEqual([]);
  });

  it("meldet nichts, wenn der Abgleich gar nicht geladen wurde", () => {
    expect(ansehen([ausDokument()], new Map(), HEUTE)).toEqual([]);
  });

  it("lässt einen berichtigten Wert nicht als unsicher gelten", () => {
    const berichtigt = { ...zeile("beginn", false), ausgang: "korrigiert" };
    expect(ansehen([ausDokument()], abgleich(berichtigt), HEUTE)).toEqual([]);
  });

  it("vergisst die Markierungen eines gespeicherten Mietverhältnisses", () => {
    const liste = ansehen(
      [ausDokument({ beginn: "2027-01-01" })],
      abgleich(zeile("mieter_vorname", false)),
      HEUTE,
      new Set([angesehenMietverhaeltnis("e1", "2027-01-01")]),
    );
    expect(liste).toEqual([]);
  });

  it("vergisst die Markierung einer gespeicherten Einheit", () => {
    const o = objekt({ einheiten: [einheit({ wohnflaeche_m2: null })] });
    expect(ansehen([o], new Map(), HEUTE, new Set([angesehenEinheit("e1")]))).toEqual([]);
  });
});
