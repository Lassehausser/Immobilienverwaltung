import { describe, it, expect } from "vitest";
import { luecken } from "../vollstaendigkeit";
import type { Objekt } from "@/app/anbindung";

/* Ein vollstaendiges Objekt als Ausgangspunkt. Jeder Test nimmt genau eine
   Angabe weg - so steht in jedem Fall fest, welche Luecke gemeint ist. */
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
    bezeichnung: "",
    hauptmieter: { vorname: "Erika", nachname: "Mustermann", iban: null, email: null, telefon: null },
    mieter: [],
    beginn: "1998-03-01",
    ende: null,
    kaltmiete_cent: 74000,
    kaltmieten: [],
    kaution_cent: 0,
    vorauszahlungen: [{ id: "v1", gueltig_ab: "1998-03-01", betriebskosten_cent: 23000, heizkosten_cent: 0 }],
    personenzahlen: [{ id: "p1", gueltig_ab: "1998-03-01", personen_hundertstel: 200 }],
    ...teil,
  } as never;
}

describe("luecken", () => {
  it("meldet nichts, wenn alles dasteht", () => {
    expect(luecken([objekt()])).toEqual([]);
  });

  it("meldet nichts bei gar keinem Objekt", () => {
    expect(luecken([])).toEqual([]);
  });

  describe("am Objekt", () => {
    it("nennt eine fehlende Anschrift mit dem fehlenden Teil", () => {
      const l = luecken([objekt({ plz: "" })]);
      expect(l).toHaveLength(1);
      expect(l[0].text).toContain("die Postleitzahl");
      expect(l[0].href).toContain("/einrichtung/objekt");
    });

    it("zaehlt mehrere fehlende Teile in einem Satz auf", () => {
      const l = luecken([objekt({ plz: "", ort: "" })]);
      expect(l).toHaveLength(1);
      expect(l[0].text).toContain("die Postleitzahl und der Ort");
    });

    it("beanstandet eine fehlende Heizungsart nicht mehr", () => {
      /* Sie kommt von der Heizkostenabrechnung, die der Vermieter ohnehin
         hochlaedt. → ADR 0184, ADR 0188 */
      expect(luecken([objekt({ heizungsart: null })])).toEqual([]);
    });

    it("nimmt die Bezeichnung, wenn die Anschrift ganz fehlt", () => {
      const l = luecken([objekt({ strasse: "", hausnummer: "", bezeichnung: "Altbau am Ring" })]);
      expect(l[0].text.startsWith("Altbau am Ring")).toBe(true);
    });
  });

  describe("an der Einheit", () => {
    it("beanstandet eine fehlende Wohnflaeche nicht mehr", () => {
      /* Sie steht im verbreiteten Vordruck gar nicht. → ADR 0183, ADR 0188 */
      expect(luecken([objekt({ einheiten: [einheit({ wohnflaeche_m2: null })] })])).toEqual([]);
    });

    it("nimmt die Nummer, wenn die Einheit keine Bezeichnung hat", () => {
      /* Die Einheit wird nur noch im Satz genannt, nicht mehr selbst
         beanstandet - also ueber einen Mangel am Mietverhaeltnis. */
      const mvs = [mietverhaeltnis({ beginn: "" })];
      const l = luecken([objekt({ einheiten: [einheit({ bezeichnung: "", mietverhaeltnisse: mvs })] })]);
      expect(l[0].text).toContain("Einheit 1");
    });

    /* Bis zum 2026-09-24 stand hier „meldet nichts an einer Einheit ohne
       Mietverhaeltnis". Seither ist die vermietete Einheit ohne
       Mietverhaeltnis eine Luecke: der Abschluss kann sie an Ort und Stelle
       anlegen lassen (ADR 0207). Die nicht vermietete bleibt, was sie war. */
    it("meldet eine vermietete Einheit ohne Mietverhaeltnis", () => {
      const l = luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: [] })] })]);
      expect(l).toHaveLength(1);
      expect(l[0].ziel.art).toBe("mietverhaeltnis");
      expect(l[0].text).toContain("kein Mietverhältnis");
    });

    it("meldet nichts an einer Einheit, die nicht vermietet wird", () => {
      expect(luecken([objekt({ einheiten: [einheit({ wird_vermietet: false, mietverhaeltnisse: [] })] })])).toEqual([]);
    });

    it("nennt zu jeder Luecke die Stelle, an der sie sitzt", () => {
      const l = luecken([objekt({ strasse: "", einheiten: [einheit({ mietverhaeltnisse: [] })] })]);
      expect(l.map((x) => x.ziel.art)).toEqual(["anschrift", "mietverhaeltnis"]);
      expect(l.every((x) => x.ziel.objektId !== "")).toBe(true);
    });
  });

  describe("am Mietverhaeltnis", () => {
    it("meldet einen halben Namen", () => {
      const mvs = [mietverhaeltnis({ hauptmieter: { vorname: "Erika", nachname: "", iban: null, email: null, telefon: null } })];
      const l = luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: mvs })] })]);
      expect(l).toHaveLength(1);
      expect(l[0].text).toContain("Hauptmieters");
    });

    it("meldet einen fehlenden Mietbeginn", () => {
      const mvs = [mietverhaeltnis({ beginn: "" })];
      const l = luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: mvs })] })]);
      expect(l).toHaveLength(1);
      expect(l[0].text).toContain("Mietbeginn");
      expect(l[0].text).toContain("Erika Mustermann");
    });

    it("meldet eine fehlende Vorauszahlung", () => {
      /* Die einzige Angabe, an der der Abrechnungslauf selbst schon scheitert:
         ohne sie verweigert er den Start mit `keine_vorauszahlung`.
         → ADR 0200 */
      const mvs = [mietverhaeltnis({ vorauszahlungen: [] })];
      const l = luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: mvs })] })]);
      expect(l).toHaveLength(1);
      expect(l[0].text).toContain("Vorauszahlung");
      expect(l[0].href).toContain("feld=vorauszahlung");
    });

    it("nimmt eine Vorauszahlung von null als Angabe", () => {
      /* „Nichts vorausgezahlt" ist eine Antwort; „unbekannt" ist keine. Der
         Kern sagt es an derselben Stelle: ohne Angabe waere die Nachzahlung um
         den gesamten vorausgezahlten Betrag zu hoch. → ADR 0200 */
      const mvs = [mietverhaeltnis({
        vorauszahlungen: [{ id: "v1", gueltig_ab: "1998-03-01", betriebskosten_cent: 0, heizkosten_cent: 0 }],
      })];
      expect(luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: mvs })] })])).toEqual([]);
    });

    it("beanstandet eine fehlende Personenzahl nicht mehr", () => {
      /* Die Zahl bei Einzug sagt nichts darueber, wer heute dort wohnt.
         → Durchsicht von #362, ADR 0188 */
      const mvs = [mietverhaeltnis({ personenzahlen: [] })];
      expect(luecken([objekt({ einheiten: [einheit({ mietverhaeltnisse: mvs })] })])).toEqual([]);
    });
  });

  it("sammelt ueber mehrere Objekte in der Reihenfolge des Bildschirms", () => {
    const a = objekt({ id: "o1", strasse: "Ahornweg", hausnummer: "3", plz: "" });
    const mvs = [mietverhaeltnis({ beginn: "" })];
    const b = objekt({ id: "o2", strasse: "Buchenweg", hausnummer: "7", einheiten: [einheit({ mietverhaeltnisse: mvs })] });
    const l = luecken([a, b]);
    expect(l).toHaveLength(2);
    expect(l[0].text).toContain("Ahornweg 3");
    expect(l[1].text).toContain("Buchenweg 7");
  });
});
