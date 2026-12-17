import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MarkUmrechnen, markvorschlag } from "../mark-umrechnen";
import { sachenAusVorschlag } from "../pruefbildschirm";

/* ===========================================================================
   Issue #907, ADR 0343: Betraege aus einem Vertrag in Mark. Am Feld steht
   „Vertrag in DM“ und ein Knopf mit der Mark-Zahl und der Umrechnung des
   Servers; eingetragen wird nur mit dem Klick.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Mark umrechnen", () => {
  it("nimmt den Vorschlag nur mit beiden Zahlen vom Server", () => {
    expect(markvorschlag({ rechnerisch: 43460, aus_dm_pfennig: 85000 })).toEqual({ pfennig: 85000, cent: 43460 });
    expect(markvorschlag({ rechnerisch: 43460, aus_dm_pfennig: null })).toBeNull();
    expect(markvorschlag({ rechnerisch: null, aus_dm_pfennig: 85000 })).toBeNull();
    expect(markvorschlag(undefined)).toBeNull();
  });
  it("zeigt am Knopf die Mark-Zahl und die Umrechnung", () => {
    const html = renderToStaticMarkup(createElement(MarkUmrechnen, { vorschlag: { pfennig: 85000, cent: 43460 }, eingetragen: "", onUebernehmen: () => {} }));
    expect(html).toContain("Vertrag in DM");
    expect(html).toContain("850,00 DM → 434,60");
    expect(html).toContain("übernehmen");
  });
  it("ohne Knopf, sobald der Betrag eingetragen ist", () => {
    const html = renderToStaticMarkup(createElement(MarkUmrechnen, { vorschlag: { pfennig: 85000, cent: 43460 }, eingetragen: "434,60", onUebernehmen: () => {} }));
    expect(html).toContain("Vertrag in DM");
    expect(html).not.toContain("DM →");
  });
  it("die Sachen tragen den Vorschlag, das Feld bleibt leer", () => {
    const s = sachenAusVorschlag({ mietsachen: [{ art_code: "garage", bezeichnung: null, betrag_cent: null, rechnerisch: 2556, aus_dm_pfennig: 5000, sicherheit: 0.9, verankert: true, fundstelle: null }] });
    expect(s?.[0].betrag).toBe("");
    expect(s?.[0].mark).toEqual({ pfennig: 5000, cent: 2556 });
  });
  it("an Kaltmiete, Vorauszahlungen und Sachen, und der Kasten verlangt nichts mehr vor dem Uebernehmen", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q.match(/\{markKnopf\(name\)\}/g)?.length).toBe(2);
    expect(q).toContain("<MarkUmrechnen\n              vorschlag={x.mark}");
    expect(q).not.toContain("Bitte tragen Sie die Beträge\n              in Euro ein, bevor Sie übernehmen.");
  });
});
