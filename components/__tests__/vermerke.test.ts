import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Vermerkliste, vermerktext } from "../vermerke";

/* ===========================================================================
   Issue #909, ADR 0339 und 0340: Was ohne eigenen Betrag zur Einheit
   gehoert, steht als Vermerk an der Einheit, ohne Betragsfeld, neben den
   Sachen mit Betrag. Dazu die Wohnungsnummer getrennt von der Lage.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Vermerke an der Einheit", () => {
  it("nennt Art, Anzahl und Nummer", () => {
    expect(vermerktext({ art_code: "keller", bezeichnung: null, anzahl: null, nummer: "3" })).toBe("Keller Nr. 3");
    expect(vermerktext({ art_code: "stellplatz", bezeichnung: null, anzahl: 2, nummer: null })).toBe("Stellplatz (2)");
  });
  it("als Liste ohne Betragsfeld, und nichts ohne Vermerk", () => {
    const html = renderToStaticMarkup(createElement(Vermerkliste, { vermerke: [{ art_code: "keller", bezeichnung: null, anzahl: null, nummer: "3" }] }));
    expect(html).toContain("Gehört zur Einheit, ohne eigenen Betrag");
    expect(html).toContain("Keller Nr. 3");
    expect(html).not.toContain("<input");
    expect(renderToStaticMarkup(createElement(Vermerkliste, { vermerke: [] }))).toBe("");
  });
  /* Seit dem 2026-10-24 in einer Zeile (Nico: platzsparend). „·“ trennt die
     Vermerke, das Komma Art und Bezeichnung desselben (#1241, Notiz 4). */
  it("in einer Zeile, Vermerke durch „·“ getrennt, damit „Art, Bezeichnung“ nicht wie zwei Sachen aussieht", () => {
    const html = renderToStaticMarkup(createElement(Vermerkliste, { vermerke: [
      { art_code: "garage", bezeichnung: null, anzahl: null, nummer: null },
      { art_code: "einbaukueche", bezeichnung: "Küche", anzahl: null, nummer: null },
    ] }));
    expect(html).not.toContain("<li");
    expect(html).toContain(" · ");
    expect(html).toContain("Einbauküche, Küche");
  });
  it("auf der Pruefseite neben den Sachen, und die Wohnungsnummer als Zeile", () => {
    const q = lies("../pruefbildschirm.tsx");
    /* Seit #1650 stehen die Sachen in der Hauptliste, die Vermerke bleiben im Abschnitt. */
    expect(q).toContain("{(vorschlag.vermerke?.length ?? 0) > 0 || befundeDerSachen.length > 0 || leereSachen.length > 0 ? (");
    expect(q).toContain('<Vermerkliste vermerke={vorschlag.vermerke ?? []} className="mt-a3" />');
    expect(q).toContain('{ beschriftung: "Wohnungsnummer", felder: ["wohnungsnummer"], form: "text", optional: true },');
  });
  it("„+ Betrag“ nur, wo die Seite es anbietet", () => {
    const v = [{ art_code: "garage", bezeichnung: null, anzahl: null, nummer: "4" }];
    expect(renderToStaticMarkup(createElement(Vermerkliste, { vermerke: v }))).not.toContain("+ Betrag");
    expect(renderToStaticMarkup(createElement(Vermerkliste, { vermerke: v, onBetrag: () => {} }))).toContain("+ Betrag");
  });
  it("im Schritt Mieter an der Einheit, mit „+ Betrag“ und der Wohnungsnummer im Titel", () => {
    const q = lies("../mietverhaeltnisse-erfassung.tsx");
    expect(q).toContain("vermerke={vermerkeOhneOffeneSache(e.vermerke ?? [], mvs)}");
    expect(q).toContain("mietsachen: [...ziel.mietsachen, sacheAusVermerk(v)]");
    /* Ohne Betrag geht die Zeile aus dem Vermerk nicht mit (ADR 0339). */
    expect(q).toContain(".filter((sa) => !(sa.ausVermerk && ohneBetrag(Object.values(sa.betraege))))");
    expect(q).toContain("titel={e.wohnungsnummer ? `${name}, Nr. ${e.wohnungsnummer}` : name}");
  });
});
