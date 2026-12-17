import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ansehen } from "@/app/einrichtung/abschluss/ansehen";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   ADR 0318 (#744, #786): eine fehlende Wohnflaeche wird vor der Abrechnung
   nicht mehr angesprochen, und eine fehlende Kaltmiete fehlt, sie ist nicht 0.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Wohnflaeche (#786, ADR 0318 Punkt 5)", () => {
  it("steht am Abschluss nicht mehr als fehlend", () => {
    const objekt = { id: "o1", einheiten: [{ id: "e1", wohnflaeche_m2: null, mietverhaeltnisse: [] }] } as unknown as Objekt;
    expect(ansehen([objekt], new Map(), "2026-10-08")).toEqual([]);
  });
  it("ist auf der Objektseite kein offener Punkt und keine taupe Mahnung", () => {
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).not.toContain("fehlt die Wohnfläche.`");
    expect(lies("../objekt-ansicht.tsx")).not.toContain(': "Fläche fehlt"}');
  });
  it("nennt die Flaeche beim neuen Anlegen nur, wenn eine gelesen ist", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain('hilfe={wert("wohnflaeche_hundertstel").trim() ? "Mit Lage und Fläche von oben" : "Mit der Lage von oben"}');
  });
});

describe("Kaltmiete (#744, ADR 0318 Punkt 6)", () => {
  it("schickt im Mieterschritt keine Stufe ohne lesbaren Betrag", () => {
    const q = lies("../mietverhaeltnisse-erfassung.tsx");
    expect(q).toContain('.filter((s) => belegt("kaltmieten", s) && centAus(s.a) !== null)');
    expect(q).not.toContain("betrag_cent: centAus(s.a) ?? 0,");
  });
  it("erklaert in den Finanzen, warum die Rendite fehlt, und fuehrt zum Eintragen", () => {
    const q = lies("../finanzen-ansicht.tsx");
    expect(q).toContain("kaltmieteFehltText(kaltmieteFehlt.liste)");
    expect(q).toContain("Kaltmiete eintragen");
    expect(lies("../../app/(anwendung)/finanzen/page.tsx")).toContain('? "Kaltmiete fehlt"');
  });
  it("zeigt auf der Objektseite fehlt statt 0,00", () => {
    expect(lies("../objekt-ansicht.tsx")).toContain('(mv.kaltmieten ?? []).length === 0 && !mv.kaltmiete_cent ? "fehlt"');
  });
});
