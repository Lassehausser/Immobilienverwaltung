import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { STIMME, stimmeFuer } from "../tour-stimme";

/* ===========================================================================
   Die Stimme der Tour (2026-10-20, Nico): zu jedem Satz genau eine
   Aufnahme, und keine Aufnahme ohne Satz. Aendert sich ein Satz in
   components/tour-film.tsx, wird dieser Test rot, bis der Satz neu
   aufgenommen und in components/tour-stimme.ts eingetragen ist - sonst
   spraeche die Stimme etwas anderes, als darunter steht.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const film = lies("../tour-film.tsx");
const block = film.slice(film.indexOf("const SCHRITTE: Schritt[] = ["), film.indexOf("];", film.indexOf("const SCHRITTE: Schritt[] = [")));
const saetze = [...block.matchAll(/satz: "([^"]*)"/g)].map((m) => m[1]);
const ordner = new URL("../../public/tour/stimme/", import.meta.url);

describe("Stimme der Tour", () => {
  it("findet die Saetze der Tour", () => {
    expect(saetze.length).toBeGreaterThan(20);
  });

  it("hat zu jedem Satz genau eine Aufnahme mit demselben Wortlaut", () => {
    for (const satz of saetze) {
      expect(STIMME.filter((e) => e.satz === satz), satz).toHaveLength(1);
    }
  });

  it("fuehrt keine Aufnahme fuer einen Satz, den es nicht mehr gibt", () => {
    for (const e of STIMME) expect(saetze, e.datei).toContain(e.satz);
  });

  it("jede eingetragene Datei liegt unter public/tour/stimme, und dort liegt nichts anderes", () => {
    for (const e of STIMME) expect(existsSync(new URL(e.datei, ordner)), e.datei).toBe(true);
    expect(readdirSync(ordner).filter((f) => f.endsWith(".mp3")).sort()).toEqual(STIMME.map((e) => e.datei).sort());
  });

  it("schweigt bei einem Satz ohne Aufnahme", () => {
    expect(stimmeFuer("Ein Satz, den es nicht gibt.")).toBeNull();
    expect(stimmeFuer(saetze[0])).toBe("/tour/stimme/tour-01.mp3");
  });
});

describe("Stimme und Ton", () => {
  it("\"Klang aus\" schaltet auch die Stimme ab", () => {
    expect(film).toContain('const stimmeDatei = aktuell && ton === "an" ? stimmeFuer(aktuell.satz) : null;');
  });

  it("Musik und Geraeusche treten unter der Stimme zurueck", () => {
    expect(film).toContain("klang.current?.ducken(true);");
    const klang = lies("../../app/filmklang.ts");
    expect(klang).toContain("const UNTER_DER_STIMME = 0.35;");
    expect(klang).toMatch(/summe\.gain\.setTargetAtTime\(an \? VOLL \* UNTER_DER_STIMME : VOLL/);
  });

  it("\"Automatisch weiter\" wartet, bis die Stimme fertig ist", () => {
    expect(film).toContain("schritt >= SCHRITTE.length - 1 || sprichtNoch) return;");
  });
});
