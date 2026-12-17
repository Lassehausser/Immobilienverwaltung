import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Was im Stand-Kasten als fehlende Pflichtangabe steht, ist ein Knopf, der
   zum Feld auf derselben Karte springt (2026-10-07).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Mietvertrag", () => {
  const karte = lies("../pruefbildschirm.tsx");
  /* Seit ADR 0417 (#1319) zaehlt der Kasten nicht mehr selbst: die eine
     Zaehlung kommt vom Server, als Marke am Namen. Der Sprung zur ersten
     Luecke beim Uebernehmen bleibt. */
  it("die Ueberschrift zaehlt nicht mehr selbst (ADR 0417)", () => {
    expect(karte).not.toContain("Pflichtangaben fehlen: <Sprungliste");
    /* Seit dem 2026-11-02 steht offen kein Kasten mehr (Testlauf 2026-11-02, Notiz 10). */
    expect(karte).not.toContain('"Prüfen Sie die markierten Angaben."');
  });
  it("jede Zeile und die Objektwahl tragen ihr Ziel, mit der Kennung des Dokuments", () => {
    expect(karte.match(/data-sprungziel=\{g\.z\.felder\.map\(\(f\) => `\$\{beleg\.id\}:\$\{f\}`\)\.join\(" "\)\}/g)?.length).toBe(2);
    expect(karte).toContain('data-sprungziel={`${beleg.id}:objekt`}');
  });
  it("Uebernehmen mit Luecke springt zur ersten", () => {
    expect(karte).toContain("if (pflichtSprung[0]) springe(pflichtSprung[0].ziel);");
    expect(karte).not.toContain('querySelector<HTMLElement>(`[name="beginn"]`)');
  });
});

describe("Eigene Abrechnung", () => {
  it("dieselben Knoepfe, zu Objekt und Zeitraum", () => {
    const karte = lies("../abrechnungspruefung.tsx");
    expect(karte).toContain("Pflichtangaben fehlen: <Sprungliste fehlt={pflichtSprung} onStelle={waehle} />");
    expect(karte).toContain('[name="objekt-${beleg.id}"]');
  });
});

describe("Der Sprung", () => {
  it("rollt ohne Gleiten bei weniger Bewegung und setzt den Cursor", () => {
    const sprung = lies("../sprung.tsx");
    expect(sprung).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(sprung).toContain("feld?.focus({ preventScroll: true });");
  });
});
