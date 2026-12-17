import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { einheitslesung, quellenWennGleich } from "../rechnungsmaske";

/* ===========================================================================
   #1177 nach Regel 9 (ADR 0306, ADR 0384):
   - Punkt 3: Betraege je Einheit des Messdienstes klar gelesen mit Haken und
     Stift, unsicher mit „prüfen“; die Quellen gehen in den Entwurf zurueck.
   - Punkt 6: die Umlagepraxis ohne den Haken „Geprüft — der Schlüssel stimmt
     so“; die Marke „prüfen“ bleibt, das Uebernehmen bestaetigt.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const QUELLEN = { lesung: "l1", zeilen: ["einheitsbetrag.3"] };

describe("Punkt 3: Betraege je Einheit", () => {
  it("die Lesung nur, wo der Server Quellen oder Lesezustand schickt", () => {
    expect(einheitslesung({ betrag_cent: 12345 })).toBeUndefined();
    expect(einheitslesung({ betrag_cent: 12345, quellen: QUELLEN, lesezustand: "klar" }))
      .toEqual({ quellen: QUELLEN, lesezustand: "klar", text: "123,45" });
  });
  it("die Quellen gehen nur mit, solange der Betrag der gelesene ist", () => {
    const l = einheitslesung({ betrag_cent: 12345, quellen: QUELLEN, lesezustand: "klar" });
    expect(quellenWennGleich(l, "123,45")).toEqual({ quellen: QUELLEN });
    expect(quellenWennGleich(l, " 123,45 ")).toEqual({ quellen: QUELLEN });
    expect(quellenWennGleich(l, "120,00")).toEqual({});
    expect(quellenWennGleich(undefined, "123,45")).toEqual({});
  });
  it("die Maske zeigt klar als Zeile mit Stift, unsicher mit „prüfen“, und nur unveraendert", () => {
    const m = lies("../rechnungsmaske.tsx");
    expect(m).toContain("const gleich = lesung !== undefined && lesung.text.trim() === text.trim();");
    expect(m).toContain('if (z === "klar" && !geoeffnet.has(k) && text.trim() !== "") {');
    expect(m).toContain('ton={z !== undefined && z !== "klar" ? "pruefen" : undefined}');
    /* Beide Felder laufen durch denselben Weg, ohne und mit Zeitraum. */
    expect(m.match(/einheitsfeld\(\n\s+`einheitsbetrag:/g)?.length).toBe(2);
    expect(m).toContain("...quellenWennGleich(p.lesungen?.[einheit_id], v),");
    expect(m).toContain("...quellenWennGleich(z.lesung, z.text)");
  });
});

describe("Punkt 6: Umlagepraxis", () => {
  const u = lies("../umlagepraxis.tsx");
  it("kein Haken mehr, die Marke heisst „prüfen“", () => {
    expect(u).not.toContain("Geprüft — der Schlüssel stimmt so");
    expect(u).not.toContain("bitte prüfen und abhaken");
    /* Seit #1375 als Pille im Feld des Schluessels. */
    expect(u).toContain('ton={v.hakenFaellig || (v.schluessel === null && f.schluessel === "") ? "pruefen" : undefined}');
    expect(u).toContain("<PilleImFeld.Provider value={true}>");
  });
  it("der Sammelknopf nimmt auch Zeilen mit „prüfen“", () => {
    expect(u).toContain("v.schluessel !== null && f.herkunft === null && !f.weglassen\n");
  });
});
