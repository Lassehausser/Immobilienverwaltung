import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #905, Notiz 23: der Abschnitt „Mieterhöhungen zu diesem Vertrag“
   steht direkt unter den Angaben aus dem Vertrag, nicht mehr nach der
   Zuordnung, und Stichtag und Betraege stehen auch ohne Haken da.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const pruef = lies("../pruefbildschirm.tsx");
const anpassungen = lies("../vertragsanpassungen.tsx");

describe("Mieterhöhungen beim Vertrag", () => {
  it("stehen vor „Mitvermietet“ und vor der Zuordnung", () => {
    const hier = pruef.indexOf("<MieterhoehungenZumVertrag");
    expect(hier).toBeGreaterThan(pruef.indexOf('<Abschnitt titel="Aus dem Vertrag gelesen">'));
    expect(hier).toBeLessThan(pruef.indexOf('titel="Mitvermietet"'));
    expect(hier).toBeLessThan(pruef.indexOf('<Abschnitt titel="Zuordnung"'));
    expect(pruef.match(/<MieterhoehungenZumVertrag/g)?.length).toBe(1);
  });
  it("zeigen Stichtag und Betraege auch ohne Haken", () => {
    expect(anpassungen).toContain('{form.gilt_ab ? <>Ab <span className="zahlen">{datum(form.gilt_ab)}</span>: </> : "Ohne Stichtag: "}');
  });
});
