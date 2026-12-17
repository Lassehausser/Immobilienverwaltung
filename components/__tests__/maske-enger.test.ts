import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die Rechnungsmaske dichter (Nico, 2026-10-22): ab 1024 px weniger Luft je
   Angabe, Felder 38 statt 44 px, Beschriftung 4 statt 8 px ueber dem Feld.
   Darunter bleibt alles, wie es war: am Finger zaehlt die Klickflaeche.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const css = lies("../../app/globals.css");
const feld = lies("../feld.tsx");

describe("Rechnungsmaske dichter ab 1024 px", () => {
  it("die Spalte der Angaben traegt data-dicht", () => {
    expect(maske).toContain('<div data-dicht="an" className={mitDatei ? "" : "max-w-[760px]"}>');
  });
  it("Zelle, Positionskarte und Karte sind nur ab desktop enger", () => {
    expect(maske).toContain("py-a3 desktop:py-a2 px-a2");
    expect(maske).toContain("px-a4 desktop:px-a3 pb-a2 desktop:pb-a1 pt-a3 desktop:pt-a2");
    expect(maske).toContain('"desktop:p-a4"');
  });
  it("die Regeln gelten nur innerhalb von data-dicht und erst ab 1024 px", () => {
    expect(css).toMatch(/@media \(min-width: 1024px\) \{\s*\[data-dicht="an"\] \{\s*--groesse-klick: 38px;/);
    expect(css).toContain('[data-dicht="an"] [data-feldkopf]');
  });
  it("die Beschriftung von Feld und Liste ist als Feldkopf markiert", () => {
    expect(feld).toContain('<div data-feldkopf className="mb-a2 flex items-center gap-a2 min-h-[20px]">');
    expect(feld).toContain('data-feldkopf={beschriftungVersteckt ? undefined : ""}');
  });
});
