import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { POSITION_FEHLT } from "../pruefbildschirm";

/* #1390, ADR 0434 (Lasse, 2026-10-28): Steht am Feld des Vertragsvorschlags
   `fundstelle_fehlt`, zeigt die Pruefseite dort „Position nicht erkannt“. */
const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Gelesen, aber ohne Stelle", () => {
  it("nennt den Satz aus Lasses Kommentar", () => {
    expect(POSITION_FEHLT).toBe("Position nicht erkannt");
  });
  it("zeigt ihn an jeder Zelle, nur ohne Rahmen", () => {
    expect(q).toContain('return !g.fundstelle && g.z.felder.some((n) => felder[n]?.fundstelle_fehlt === "nicht_gefunden");');
    expect(q).toContain('{positionFehlt(g) ? <p className="mt-a1 text-klein text-text/60">{POSITION_FEHLT}</p> : null}');
  });
  it("der Typ der Oberfläche kennt das Feld", () => {
    const t = readFileSync(new URL("../../app/anbindung/typen.ts", import.meta.url), "utf8");
    expect(t).toContain('fundstelle_fehlt?: "nicht_gefunden";');
  });
});
