import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1168, Variante B (Nico am 2026-10-29): eine klar gelesene Position steht
   als Zeile, gleiche klar gelesene als eine Gruppe „· N gleiche“, die sich
   aufklappen laesst. Was zu pruefen ist, bleibt eine Karte. Keine Summe.
   =========================================================================== */

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Klar gelesene Positionen als Zeile (#1168)", () => {
  it("nur, wenn jede Angabe fertig ist und nichts zu klären bleibt", () => {
    expect(q).toContain("if (einzeln || positionen.length < 2 || offenePositionen.has(p.schluessel) || angefuegt.has(p.schluessel)) return false;");
    expect(q).toContain("if (p.eingeklappt || p.nachlass) return false;");
    expect(q).toContain('if (p.umlageschluessel === "externe_abrechnung" || p.umlageschluessel === "direktzuordnung") return false;');
    expect(q).toContain('if (!k || k.umlagefaehigkeit === "klaerung_erforderlich") return false;');
    expect(q).toContain("return positionsAngaben(p, i).every((a) => fertig(a) || (a.anzeige === null && !a.pflicht && !markiert(a)));");
  });
  it("der Stift öffnet die Position als Karte", () => {
    expect(q).toContain("onClick={() => setOffenePositionen((s) => new Set(s).add(p.schluessel))}");
  });
  it("gleiche als Gruppe mit „je“, ohne Summe, aufklappbar", () => {
    expect(q).toContain("<span className=\"text-text/60\"> · {gleiche.length} gleiche</span>");
    expect(q).toContain("je {angabeVon(p, i, \"betrag\") ?? \"—\"}");
    expect(q).toContain('beschriftung="Gleiche Positionen einzeln zeigen"');
    expect(q).toContain("const klarePositionen = positionen.map((p, i) => positionKlar(p, i));");
  });
});
