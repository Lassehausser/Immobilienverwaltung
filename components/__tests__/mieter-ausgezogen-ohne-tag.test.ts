import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";

/* ===========================================================================
   Issue #913, ADR 0336: „Mieter ausgezogen“ ohne Pflichtfeld. Wer den Tag
   nicht weiss, uebernimmt mit `auszug_unbekannt`; der Server setzt ein
   vorlaeufiges Ende, die Abrechnung fragt spaeter nach dem Tag.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const stand = (auszug: string | null, auszugUnbekannt: boolean): Formularstand => ({
  felder: {}, werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B" },
  gemeinsam: false, unbefristet: true, auszug, auszugUnbekannt, hausWahl: "vorhanden", objektId: "o1",
  wohnungWahl: "vorhanden", einheitId: "e1", istWeg: false, anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen: null,
});

describe("Mieter ausgezogen, Tag unbekannt", () => {
  it("geht ohne Tag mit auszug_unbekannt hinaus", () => {
    const e = uebernahmeeingabe(stand(null, true));
    expect(e.auszug_unbekannt).toBe(true);
    expect("auszug" in e).toBe(false);
  });
  it("mit Tag gilt der Tag, ohne das Kennzeichen", () => {
    const e = uebernahmeeingabe(stand("2025-03-31", true));
    expect(e.auszug).toBe("2025-03-31");
    expect("auszug_unbekannt" in e).toBe(false);
  });
  it("ohne Auszug keines von beiden", () => {
    const e = uebernahmeeingabe(stand(null, false));
    expect("auszug" in e || "auszug_unbekannt" in e).toBe(false);
  });
  it("das Fenster bietet „Tag unbekannt“, und das Feld ist dann keine Pflicht", () => {
    const q = lies("../mieter-ausgezogen.tsx");
    expect(q).toContain("pflicht={!onUnbekannt}");
    expect(q).toContain('onUnbekannt && stand.datum.trim() === "" ? (');
    expect(lies("../pruefbildschirm.tsx")).toContain("onUnbekannt={() => { setAuszug(null); setAuszugUnbekannt(true); setAuszugsfenster(null); }}");
  });
});
