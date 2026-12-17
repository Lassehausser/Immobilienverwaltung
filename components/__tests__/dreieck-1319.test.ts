import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Textknopf } from "../knopf";

/* ===========================================================================
   #1319, Punkt 4 (Notiz 16) und „eine Zählung“: das Warndreieck neben der
   ersten Zeile, und Marke und Kasten nach derselben Zahl vom Server.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Textknopf kompakt statt min-h-0 (#1319)", () => {
  it("ohne kompakt die Klickhöhe, mit kompakt keine", () => {
    expect(renderToStaticMarkup(createElement(Textknopf, null, "x"))).toContain("min-h-[var(--groesse-klick)]");
    expect(renderToStaticMarkup(createElement(Textknopf, { kompakt: true }, "x"))).not.toContain("min-h-");
  });
  it("kein Textknopf trägt mehr die Klasse min-h-0", () => {
    for (const p of ["../sprung.tsx", "../pruefbildschirm.tsx", "../rechnungsmaske.tsx", "../abrechnung-an-mieter.tsx", "../umlagepraxis.tsx"]) {
      expect(lies(p)).not.toMatch(/<Textknopf[^>]*className="min-h-0/);
    }
  });
});

describe("Eine Zählung: Kasten wie Marke (#1319)", () => {
  it("der Kasten fragt die offenen Punkte vom Server, nicht zuPruefen()", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).toContain("|| (offenVomServer ? offenVomServer.length > 0 : zuPruefen() > 0);");
    /* Seit dem 2026-11-02 offen kein Kasten mehr, nur gruen bei klar (Testlauf 2026-11-02, Notiz 10). */
    expect(q).toContain('<Hinweis art="erfolg" titel="Klar gelesen" className="mb-a4" />');
  });
});
