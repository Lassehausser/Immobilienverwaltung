import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { einheitWahltext, mieterImZeitraum } from "@/app/texte/einheitwahl";

/* ===========================================================================
   #918, Notizen 39 und 42 (ADR 0391): die Liste der Abrechnungen gruppiert
   nach dem sicher erkannten Haus, und die Auswahl der Einheit nennt den
   Mieter aus dem Zeitraum der Abrechnung vor der Lage. Seit dem 2026-11-10
   in der Form aller Auswahllisten, „Name (Lage)“ (Nico).
   =========================================================================== */

const e = { bezeichnung: "EG links" };
const z = (teil: Record<string, unknown>) => [{ einheit_id: "e1", objekt_id: "o1", lage: "EG links", mieter: [], stand: "vermietet", ...teil }] as never;
const wahl = (teil: Record<string, unknown> | undefined, id = "e1") => einheitWahltext(e, 1, mieterImZeitraum(id, teil ? z(teil) : undefined));

describe("Einheit in der Auswahl (#918, Notiz 42)", () => {
  it("vermietet: erst der Mieter, dann die Lage", () => {
    expect(wahl({ mieter: ["Anna Muster"] })).toBe("Anna Muster (EG links)");
    expect(wahl({ mieter: ["Anna Muster", "Ben Muster"] })).toBe("Anna Muster und Ben Muster (EG links)");
    expect(wahl({ mieter: ["A", "B", "C"] })).toBe("A, B und C (EG links)");
  });
  it("Leerstand mit eigenem Wort", () => {
    expect(wahl({ stand: "leerstand" })).toBe("Leerstand (EG links)");
  });
  it("ohne Mietverhältnis, ohne Zeitraum oder ohne Angabe: nur die Lage, nie der heutige Mieter", () => {
    expect(wahl({ stand: "ohne_mietverhaeltnis" })).toBe("EG links");
    expect(wahl({ stand: "ohne_zeitraum" })).toBe("EG links");
    expect(wahl(undefined)).toBe("EG links");
    expect(wahl({ mieter: ["Anna Muster"] }, "andere")).toBe("EG links");
    const heute = { bezeichnung: "EG links", mietverhaeltnisse: [{ aktuell: true, hauptmieter: { vorname: "Heute", nachname: "Mieter" } }] };
    expect(einheitWahltext(heute, 1, mieterImZeitraum("e1", undefined))).toBe("EG links");
  });
  it("die Karte benutzt es in der Auswahl", () => {
    const q = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(q).toContain("mieterImZeitraum(e.id, vorschlag.einheiten_im_zeitraum)");
  });
});

describe("Gruppe in der Liste (#918, Notiz 39)", () => {
  const q = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx", import.meta.url), "utf8");
  it("übernommenes Haus, sonst das sicher erkannte, sonst „Ohne Objekt“", () => {
    expect(q).toContain("const hausDes = (b: Beleg) => b.objekt_id ?? b.erkanntes_objekt_id ?? null;");
    expect(q).toContain("blaetter.filter((b) => hausDes(b) === o.id)");
    expect(q).toContain("blaetter.filter((b) => !haeuser.some((o) => o.id === hausDes(b)))");
  });
});
