import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Hinweis } from "../schale";

/* ===========================================================================
   Ruhigere Vertragspruefung (Nico, 2026-10-29, Variante A): der Stand-Kasten
   ohne Dreieck, solange etwas zu pruefen ist. Die Felder darunter tragen ihre
   eigene Marke.
   =========================================================================== */

const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Hinweis ohne Zeichen", () => {
  it("zeichnet ohne ohneZeichen ein Zeichen, mit ohneZeichen keines", () => {
    const mit = renderToStaticMarkup(createElement(Hinweis, { art: "pruefen", titel: "x" }));
    const ohne = renderToStaticMarkup(createElement(Hinweis, { art: "pruefen", titel: "x", ohneZeichen: true }));
    expect(mit).toContain("<svg");
    expect(ohne).not.toContain("<svg");
    expect(ohne).toContain("x");
  });
});

describe("Stand-Kasten der Vertragspruefung", () => {
  it("laesst das Dreieck weg, solange etwas offen ist", () => {
    /* Seit dem 2026-11-02 steht offen gar kein Kasten mehr (Testlauf 2026-11-02, Notiz 10). */
    expect(q).toContain("kastenOffen ? (\n            alleGruende.length > 0 ? (");
  });
});
