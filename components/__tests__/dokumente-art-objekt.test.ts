import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Beleg } from "@/app/anbindung";
import { artAenderbar, objektAenderbar } from "../zelle-aendern";

/* Nico am 2026-11-03: Art und Objekt in der Dokumentliste unterstrichen, ein
   Klick oeffnet eine Liste, die Wahl aendert das Dokument. Nur, wo der Server
   es heute traegt; geprueft gesperrt, Issue #1524. */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/dokumente/page.tsx");
const zelle = lies("../zelle-aendern.tsx");

const beleg = (x: Partial<Beleg>): Beleg => ({
  vom_nutzer_geprueft: false,
  uebernahme: undefined,
  frueherer_vertrag: false,
  dokumentart: "rechnung",
  liest_gerade: false,
  ...x,
}) as Beleg;

describe("Art und Objekt in der Dokumentliste aendern", () => {
  it("bietet beides an einem ungeprueften, gelesenen Dokument an", () => {
    expect(artAenderbar(beleg({}))).toBe(true);
    expect(objektAenderbar(beleg({}))).toBe(true);
  });

  it("sperrt beides an einem geprueften Dokument", () => {
    expect(artAenderbar(beleg({ vom_nutzer_geprueft: true }))).toBe(false);
    expect(objektAenderbar(beleg({ vom_nutzer_geprueft: true }))).toBe(false);
  });

  it("sperrt die Art, wo etwas uebernommen ist, vor dem Lesen und waehrend des Lesens", () => {
    expect(artAenderbar(beleg({ uebernahme: "ungeprueft" }))).toBe(false);
    expect(artAenderbar(beleg({ frueherer_vertrag: true }))).toBe(false);
    expect(artAenderbar(beleg({ dokumentart: null }))).toBe(false);
    expect(artAenderbar(beleg({ liest_gerade: true }))).toBe(false);
  });

  it("nimmt die vorhandenen Wege, keinen neuen am Server", () => {
    expect(seite).toContain("api().artBestaetigen(b.id, art, sperrfachGesehen)");
    expect(seite).toContain("api().belegZuordnen(b.id, objektId, false)");
  });

  it("fragt vor dem Wechsel aus der eigenen Abrechnung in eine Art mit Kosten", () => {
    expect(seite).toContain('e.code === "sperrfach_verlassen"');
    expect(seite).toContain("artWaehlen(artFrage.b, artFrage.art, true)");
  });

  it("zeigt den Wert unterstrichen, mit einem echten select darueber", () => {
    expect(zelle).toContain('className="underline');
    expect(zelle).toContain('className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"');
    expect(seite).toContain("<ZellenWahl");
    expect(seite.match(/<ZellenWahl/g)?.length).toBe(2);
  });
});
