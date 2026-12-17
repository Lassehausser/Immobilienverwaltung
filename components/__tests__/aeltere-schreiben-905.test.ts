import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MieterhoehungenZumVertrag } from "../vertragsanpassungen";

/* ===========================================================================
   #905: abgeloeste und vor dem Abrechnungsjahr liegende Schreiben stehen
   zugeklappt unter den uebrigen. Die Grenze rechnet der Server
   (ADR 0392, Punkt 6); ein angehaktes Schreiben bleibt sichtbar.
   =========================================================================== */

const schreiben = (id: string, teil: Record<string, unknown> = {}) => ({
  beleg_id: id, schreiben_id: id, anlass: "erhoehung", schreiben_datum: "2024-05-01", gilt_ab: "2024-07-01",
  stichtag_aus_schreiben: false, stichtag_satz: null, nur_bestaetigung: false,
  neu: { kaltmiete_cent: 70000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  betrag_fehlt: false, alt_laut_blatt: { kaltmiete_cent: 62000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  erhoehung_cent: null, vorbelegt: false, befunde: [], anpassung: null, zeichen: {}, satz: "",
  ...teil,
}) as never;
const zeige = (liste: never[], formen = {}) => renderToStaticMarkup(createElement(MieterhoehungenZumVertrag, { anpassungen: liste, formen, onAendern: () => {} }));

describe("Ältere Schreiben zugeklappt (#905)", () => {
  it("abgelöste und vor dem Abrechnungsjahr liegende stehen hinter „Ältere Schreiben (n)“", () => {
    const html = zeige([schreiben("neu"), schreiben("alt", { abgeloest: true, schreiben_datum: "2010-01-01" }), schreiben("davor", { vor_dem_abrechnungsjahr: true, schreiben_datum: "2012-01-01" })]);
    expect(html).toContain("Ältere Schreiben (2)");
    expect(html).toContain("01.05.2024");
    expect(html).not.toContain("01.01.2010");
  });
  it("ohne ältere kein Knopf", () => {
    expect(zeige([schreiben("neu")])).not.toContain("Ältere Schreiben");
  });
  it("ein angehaktes bleibt sichtbar", () => {
    const html = zeige([schreiben("alt", { abgeloest: true, schreiben_datum: "2010-01-01" })], { alt: { an: true, gilt_ab: "2010-03-01", betraege: {} } });
    expect(html).not.toContain("Ältere Schreiben");
  });
});
