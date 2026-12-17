import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { MarkUmrechnen, markkastentext, markziel, vertragInMark, zeigtMarkhinweis } from "../mark-umrechnen";
import { markortAusVorschlag, schluesselDerSachen, uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";

/* ===========================================================================
   Nachpruefung #907 (ADR 0343): Der Server schickt keinen Umrechnungsvorschlag,
   wenn das DM-Zeichen nicht an der Zahl steht oder eine Probe den Betrag
   verwirft (lib/server/vertragsvorschlag.ts). Der Hinweis „Vertrag in DM“
   steht trotzdem am Feld, der Knopf nicht, und der Kasten behauptet keine
   Umrechnung, die es nicht gibt. Ohne Eingabe geht kein Betrag hinaus.
   =========================================================================== */

const feld = (wert: string | null, mark?: { rechnerisch: number; aus_dm_pfennig: number }) => ({
  wert, sicherheit: 0.9, verankert: true, fehlt: null, fundstelle: null,
  rechnerisch: mark?.rechnerisch ?? null, aus_dm_pfennig: mark?.aus_dm_pfennig ?? null,
});

describe("Vertrag in Mark ohne Vorschlag", () => {
  it("liest die Waehrung am Feld des Vertrags", () => {
    expect(vertragInMark({ waehrung: { wert: "DM" } })).toBe(true);
    expect(vertragInMark({ waehrung: { wert: "EUR" } })).toBe(false);
    expect(vertragInMark({})).toBe(false);
  });
  it("zeigt „Vertrag in DM“ ohne Knopf", () => {
    const html = renderToStaticMarkup(createElement(MarkUmrechnen, { vorschlag: null, inMark: true, eingetragen: "", onUebernehmen: () => {} }));
    expect(html).toContain("Vertrag in DM");
    expect(html).not.toContain("übernehmen");
  });
  it("der Hinweis nur, wo ein Betrag ist (Nico, 2026-10-15)", () => {
    const leer = feld(null);
    const gelesen = { ...feld(null), fundstelle: { seite: 1 } };
    const vorschlag = feld(null, { rechnerisch: 7669, aus_dm_pfennig: 15000 });
    /* Die Kaltmiete immer, wie der Hinweis des Servers. */
    expect(zeigtMarkhinweis(true, { art: "feld", name: "kaltmiete_cent", feld: leer })).toBe(true);
    /* Keine Heizkostenvorauszahlung auf dem Blatt: kein Hinweis. */
    expect(zeigtMarkhinweis(true, { art: "feld", name: "vorauszahlung_heizkosten_cent", feld: leer })).toBe(false);
    expect(zeigtMarkhinweis(true, { art: "feld", name: "vorauszahlung_heizkosten_cent", feld: undefined })).toBe(false);
    /* Gelesen, aber ohne Vorschlag, oder mit Vorschlag: Hinweis. */
    expect(zeigtMarkhinweis(true, { art: "feld", name: "vorauszahlung_betriebskosten_cent", feld: gelesen })).toBe(true);
    expect(zeigtMarkhinweis(true, { art: "feld", name: "vorauszahlung_betriebskosten_cent", feld: vorschlag })).toBe(true);
    /* Kein Betragsfeld der Miete, und kein Vertrag in Mark: nie. */
    expect(zeigtMarkhinweis(true, { art: "feld", name: "kaution_cent", feld: vorschlag })).toBe(false);
    expect(zeigtMarkhinweis(false, { art: "feld", name: "kaltmiete_cent", feld: vorschlag })).toBe(false);
    /* Sachen: nur was gelesen ist - Vorschlag, gelesener Betrag, Stelle auf
       dem Blatt (Nico, Pruefrunde 2). Ein getippter Betrag, auch „0,00“,
       zaehlt nicht; der Ort kennt ihn gar nicht. */
    expect(zeigtMarkhinweis(true, { art: "sache", mark: { pfennig: 5000, cent: 2556 } })).toBe(true);
    expect(zeigtMarkhinweis(true, { art: "sache", mark: undefined, gelesen_cent: 5000 })).toBe(true);
    expect(zeigtMarkhinweis(true, { art: "sache", mark: undefined, fundstelle: { seite: 1 } })).toBe(true);
    /* Ohne Gelesenes, wird zum Vermerk: kein Hinweis, gleich was getippt ist. */
    expect(zeigtMarkhinweis(true, { art: "sache", mark: undefined, fundstelle: null, gelesen_cent: null })).toBe(false);
  });
  it("ein getippter Betrag macht keinen Hinweis, auch nicht „0,00“", () => {
    /* Eine Sache ohne Betrag, ohne Stelle und ohne Vorschlag, in die der
       Vermieter etwas tippt: der Ort traegt nur Gelesenes. */
    const gelesen = [{ art_code: "garage", betrag_cent: null, fundstelle: null }];
    const [schluessel] = schluesselDerSachen(gelesen);
    for (const betrag of ["25,56", "0,00", ""]) {
      const ort = markortAusVorschlag({ mark: undefined, fundstelle: null, schluessel, ...{ betrag } }, gelesen);
      expect(ort).toEqual({ art: "sache", mark: undefined, fundstelle: null, gelesen_cent: null });
      expect(zeigtMarkhinweis(true, ort)).toBe(false);
    }
    /* Mit gelesenem Betrag dagegen ja, gleich was im Feld steht. */
    const mitBetrag = [{ art_code: "garage", betrag_cent: 5000, fundstelle: null }];
    const ort = markortAusVorschlag({ mark: undefined, fundstelle: null, schluessel: schluesselDerSachen(mitBetrag)[0] }, mitBetrag);
    expect(zeigtMarkhinweis(true, ort)).toBe(true);
  });
  it("ohne Mark und ohne Vorschlag steht nichts", () => {
    const html = renderToStaticMarkup(createElement(MarkUmrechnen, { vorschlag: null, inMark: false, eingetragen: "", onUebernehmen: () => {} }));
    expect(html).toBe("");
  });
  it("der Kasten nennt die Umrechnung nur, wenn es eine gibt", () => {
    const ohne = markkastentext({ felder: { waehrung: feld("DM"), kaltmiete_cent: feld(null) }, mietsachen: [] });
    expect(ohne).toBe("Mietbeträge in Mark werden nicht als Euro übernommen. Tragen Sie die Beträge in Euro ein.");
    const mit = markkastentext({ felder: { kaltmiete_cent: feld(null, { rechnerisch: 43460, aus_dm_pfennig: 85000 }) } });
    /* Nico, 2026-10-27: sagen, dass umgerechnet ist, und beide Wege nennen. */
    expect(mit).toBe("Wir haben die Mietbeträge zum amtlichen Kurs in Euro umgerechnet. Übernehmen Sie die Umrechnung am Betrag oder tragen Sie Ihren eigenen Betrag ein.");
    const nurSache = markkastentext({ felder: {}, mietsachen: [{ rechnerisch: 2556, aus_dm_pfennig: 5000 }] });
    expect(nurSache).toContain("umgerechnet");
  });
  it("der Satz springt zum ersten Betrag mit Umrechnung, sonst zur Kaltmiete", () => {
    expect(markziel({ vorauszahlung_betriebskosten_cent: feld(null, { rechnerisch: 5113, aus_dm_pfennig: 10000 }) })).toBe("vorauszahlung_betriebskosten_cent");
    expect(markziel({ kaltmiete_cent: feld(null, { rechnerisch: 43460, aus_dm_pfennig: 85000 }), vorauszahlung_betriebskosten_cent: feld(null, { rechnerisch: 5113, aus_dm_pfennig: 10000 }) })).toBe("kaltmiete_cent");
    expect(markziel({ waehrung: feld("DM") })).toBe("kaltmiete_cent");
    const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
    /* Der Kasten mit dem Satz ist seit dem 2026-11-02 weg (Testlauf 2026-11-02, Notiz 10); die
       Regel bleibt fuer andere Aufrufer. */
    expect(q).not.toContain('titel="Die Beträge stehen in Mark"');
  });
  it("leere Felder schicken keine Kaltmiete und keine Vorauszahlung", () => {
    const stand: Formularstand = {
      felder: { waehrung: feld("DM"), kaltmiete_cent: feld(null), vorauszahlung_betriebskosten_cent: feld(null) },
      werte: { beginn: "1998-01-01", mieter_vorname: "A", mieter_nachname: "B", kaltmiete_cent: "", vorauszahlung_betriebskosten_cent: "", vorauszahlung_heizkosten_cent: "" },
      gemeinsam: false, unbefristet: true, auszug: null, hausWahl: "vorhanden", objektId: "o1",
      wohnungWahl: "vorhanden", einheitId: "e1", istWeg: false, anschriftBestaetigt: false,
      zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true,
      sachen: [{ art_code: "garage", bezeichnung: null, betrag: "", schluessel: "s1", fundstelle: null }],
    };
    const e = uebernahmeeingabe(stand);
    expect(e.mietverhaeltnis.kaltmieten).toEqual([]);
    expect(e.mietverhaeltnis.vorauszahlungen).toEqual([]);
    expect(e.mietverhaeltnis.mietsachen?.[0].betraege).toEqual([]);
  });
});
