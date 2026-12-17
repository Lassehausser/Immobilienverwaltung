import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #874, Server #965: ein Grund im Stand-Kasten, zu dem der Server ein
   Feld nennt (`Rueckfragestand.sprungziele`), springt als Satz dorthin, statt
   auf eine Pruefseite zu verweisen, auf der man schon steht.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Satz springt zur Zuordnung (#874)", () => {
  it("der Baustein springt zum Feld und zeigt die Stelle", () => {
    const s = lies("../sprung.tsx");
    expect(s).toContain("export function Satzsprung(");
    expect(s).toContain("onClick={() => springe(ziel)}");
  });
  it("der Vertrag vergleicht am genauen Wortlaut und springt zum Feld", () => {
    const p = lies("../pruefbildschirm.tsx");
    expect(p).toContain("const feld = sprungziele.find((s) => s.grund === g)?.feld;");
    expect(p).toContain("<Satzsprung satz={g} ziel={sprungziel(feld)}");
    expect(p).toContain('sprungziele={rueckfragen?.weg === "pruefseite" ? rueckfragen.sprungziele ?? [] : []}');
  });
  it("die alte Abrechnung springt zur Wahl des Objekts", () => {
    const a = lies("../abrechnungspruefung.tsx");
    expect(a).toContain('rueckfragen.sprungziele?.find((s) => s.grund === g)?.feld');
    expect(a).toContain('<Satzsprung satz={g} ziel={`[name="objekt-${beleg.id}"]`}');
  });
});
