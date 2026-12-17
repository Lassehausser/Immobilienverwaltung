import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #668, ADR 0291: Hat eine Wohnung im Leistungszeitraum mehr als ein
   Mietverhaeltnis, laesst sich der Messdienstbetrag je Mieter eintragen. Je
   Mieter geht ein Eintrag mit nutzung_von und nutzung_bis an den Server.
   Die Maske zieht React herein; geprueft wird deshalb an der Quelle.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const http = readFileSync(new URL("../../app/anbindung/http.ts", import.meta.url), "utf8");
const typen = readFileSync(new URL("../../app/anbindung/typen.ts", import.meta.url), "utf8");

describe("Messdienstbetraege je Mieter", () => {
  it("bietet die Trennung erst ab zwei Mietverhaeltnissen im Leistungszeitraum an", () => {
    expect(maske).toContain("{mvs.length >= 2 ? (");
    expect(maske).toContain('beschriftung="Der Messdienst weist je Mieter aus"');
  });

  /* Seit dem 2026-10-21 aus dem Kern, dieselbe Regel wie am Server (#1178,
     Punkt 5); vorher schnitt die Maske selbst zu. */
  it("nimmt die Zeitraeume je Mieter aus dem Kern, auf den der Zeile beschnitten", () => {
    expect(maske).toContain("const mvs = zeitraeumeJeMieter(e.mietverhaeltnisse, { von: p.von, bis: p.bis });");
    expect(maske).toContain("neu[e.id] = mvs.map((m) => ({ von: m.von, bis: m.bis, text: \"\" }));");
    expect(maske).not.toContain("m.beginn > von ? m.beginn : von");
  });

  it("schickt eine getrennte Einheit nicht zusaetzlich mit einem Betrag ohne Zeitraum", () => {
    expect(maske).toContain('v.trim() !== "" && !p.je_mieter?.[k]');
    expect(maske).toContain("betraege_je_zeitraum: p.umlageschluessel === \"externe_abrechnung\" ? zeitraumbetraege(p) : []");
  });

  /* Bis zum 2026-10-15 zaehlte die Maske die Betraege je Mieter selbst in
     die Summe der Zeile (`summeExtern`). Seither rechnet sie nicht mehr
     (Regel 3, Entscheidung von Nico): die Uebersicht zeigt `betrag_cent` vom
     Server, der beim Bestaetigen die Gleichheit mit allen Betraegen je
     Einheit verlangt, auch denen je Zeitraum. */
  it("die Summe der Zeile kommt vom Server, nicht aus der Maske", () => {
    expect(maske).not.toContain("summeExtern");
    expect(maske).toContain("const betragVon = (p: (typeof b.positionen)[number]) => betragEur(p.betrag_cent);");
  });

  it("traegt nutzung_von und nutzung_bis bis zum Server", () => {
    /* Seit #927 mit der Bezeichnung der Zeile. */
    expect(typen).toContain("betraege_je_zeitraum?: { einheit_id: Kennung; betrag_cent: number; nutzung_von: string; nutzung_bis: string; bezeichnung?: string | null }[];");
    expect(http).toContain("nutzung_von");
  });
});
