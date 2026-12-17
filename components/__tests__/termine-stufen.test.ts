import { describe, expect, it } from "vitest";
import { rueckblickBilden } from "../rueckblick";
import { termineBilden, termineDemnaechst } from "../termine";
import type { Finanzuebersicht, Objekt, OffeneZustimmung } from "@/app/anbindung";

/* ===========================================================================
   #1343, erster Schritt der Fristen (Katalog und Stufen offen in #1345 und
   #1346; bis zum 2026-10-28 hiess es hier ADR 0412, die es nie gab, #1366):
   künftige Stufen der Kaltmiete und der
   Vorauszahlung als Termin, und die Zinsbindung in „Demnächst“ so früh wie
   im Wochenrückblick. Nur Daten verglichen, kein Betrag gelesen.
   =========================================================================== */

const HEUTE = "2026-10-23";

type Stufe = { gueltig_ab: string; herkunft?: { art: string; datum: string | null }; gueltig_ab_fruehestens?: string | null };
const objekt = ({ kaltmieten = [], vorauszahlungen = [], beendet = false }: { kaltmieten?: Stufe[]; vorauszahlungen?: Stufe[]; beendet?: boolean }) =>
  ({
    id: "o1",
    bezeichnung: "Barkonistraße 17",
    einheiten: [{ id: "e1", bezeichnung: "EG", mietverhaeltnisse: [{ id: "m1", aktuell: true, beendet, beginn: "2020-01-01", ende: null, kaltmieten, vorauszahlungen }] }],
  }) as unknown as Objekt;

const bilden = (objekte: Objekt[], zustimmungen: OffeneZustimmung[] = [], bis = "2027-01-21") =>
  termineBilden({ objekte, zustimmungen, abrechnungen: [], finanzen: null, von: HEUTE, bis });

describe("Neue Vorauszahlung wirksam", () => {
  it("eine künftige Stufe am Mietverhältnis, mit Weg zu den Mietverhältnissen der Einheit", () => {
    expect(bilden([objekt({ vorauszahlungen: [{ gueltig_ab: "2020-01-01" }, { gueltig_ab: "2026-12-01", herkunft: { art: "hand", datum: null } }] })])).toEqual([{
      art: "vorauszahlung",
      tag: "2026-12-01",
      text: "Neue Vorauszahlung wirksam, EG, Barkonistraße 17",
      href: "/objekte/o1/mietverhaeltnisse?einheit=e1",
    }]);
  });
  it("nicht die erste Stufe, nicht ohne bekannten Stichtag, nicht vergangen, nicht nach Ende", () => {
    expect(bilden([objekt({ vorauszahlungen: [{ gueltig_ab: "2020-01-01" }, { gueltig_ab: "2026-12-01", gueltig_ab_fruehestens: "2026-06-01" }, { gueltig_ab: "2026-10-01" }] })])).toEqual([]);
    expect(bilden([objekt({ beendet: true, vorauszahlungen: [{ gueltig_ab: "2026-12-01" }] })])).toEqual([]);
  });
});

describe("Neue Kaltmiete wirksam", () => {
  it("nennt die Herkunft, wie der Server sie sagt", () => {
    const t = bilden([objekt({ kaltmieten: [
      { gueltig_ab: "2026-11-01", herkunft: { art: "vertrag", datum: null } },
      { gueltig_ab: "2026-12-01", herkunft: { art: "schreiben", datum: "2026-09-01" } },
      { gueltig_ab: "2027-01-01", herkunft: { art: "hand", datum: "2026-10-01" } },
    ] })]);
    expect(t.map((x) => [x.art, x.text])).toEqual([
      ["mietstufe", "Neue Kaltmiete wirksam laut Vertrag, EG, Barkonistraße 17"],
      ["mietstufe", "Neue Kaltmiete wirksam laut Mieterhöhung, EG, Barkonistraße 17"],
      ["mietstufe", "Neue Kaltmiete wirksam, EG, Barkonistraße 17"],
    ]);
  });
  it("nicht doppelt neben „Mieterhöhung wirksam“ aus einer offenen Zustimmung", () => {
    const zustimmung = { mietanpassung_id: "z1", mietverhaeltnis_id: "m1", gilt_ab: "2026-12-01", anlass: "mieterhoehung", kaltmiete_alt_cent: null, kaltmiete_neu_cent: null } as OffeneZustimmung;
    const t = bilden([objekt({ kaltmieten: [{ gueltig_ab: "2026-12-01" }], vorauszahlungen: [{ gueltig_ab: "2026-12-01" }] })], [zustimmung]);
    expect(t.map((x) => x.art)).toEqual(["mieterhoehung"]);
  });
});

describe("Vorlauf an einer Stelle", () => {
  const finanzen = (bis: string) =>
    ({ objekte: [{ objekt_id: "o1", darlehen: [{ bezeichnung: "Sparkasse", zinsbindungBis: bis }] }] }) as unknown as Finanzuebersicht;
  const demnaechst = (o: Objekt[], f: Finanzuebersicht | null) => termineDemnaechst({ objekte: o, zustimmungen: [], abrechnungen: [], finanzen: f }, HEUTE);

  it("die Zinsbindung auf dem Start ab sechs Monaten vorher, wie im Wochenrückblick", () => {
    expect(demnaechst([], finanzen("2027-04-24"))).toHaveLength(1);
    expect(demnaechst([], finanzen("2027-04-25"))).toEqual([]);
  });
  it("die übrigen Arten auf dem Start weiter 90 Tage", () => {
    expect(demnaechst([objekt({ vorauszahlungen: [{ gueltig_ab: "2027-01-21" }] })], null)).toHaveLength(1);
    expect(demnaechst([objekt({ vorauszahlungen: [{ gueltig_ab: "2027-01-22" }] })], null)).toEqual([]);
  });
  it("neue Stufen kommen nicht in den Wochenrückblick (ADR 0406)", () => {
    const lage = { objekte: [objekt({ kaltmieten: [{ gueltig_ab: "2026-10-30" }], vorauszahlungen: [{ gueltig_ab: "2026-10-30" }] })], abrechnungen: [], zustimmungen: [], finanzen: null, dokumente: [], rueckfragen: [] };
    expect(rueckblickBilden(lage, HEUTE, HEUTE).fristen).toEqual([]);
  });
});
