import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Drei kleine Dinge in der Einrichtung (Issue #655, Lasse 2026-10-04/05).
   Geprueft an den Quelldateien wie in den Nachbartests.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("1. Nach dem Uebernehmen keine falschen Hinweise", () => {
  const karte = lies("../pruefbildschirm.tsx");
  const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");

  it("die Karte vergleicht nach der eigenen Uebernahme nicht mehr gegen die Objekte", () => {
    expect(karte).toContain('const schonDa = hausWahl !== "neu" || uebernommenHier ? null');
    expect(karte).toContain("setUebernommenHier(true);");
    expect(karte).toContain("{versucht && !uebernommenHier && fehltVorher.length > 0 ? (");
  });

  it("die Seite zaehlt eine eben uebernommene Karte als erledigt", () => {
    expect(seite).toContain("const fertig = (b: Beleg) => erledigt(b) || uebernommen[b.id] !== undefined;");
    expect(seite).toContain("lesbare.every(fertig)");
    expect(seite).not.toContain("lesbare.filter(erledigt)");
  });
});

describe("3. Der Willkommensklang schliesst genau einmal", () => {
  const q = lies("../../app/willkommensklang.ts");

  it("hat nur noch eine Stelle, die close() aufruft", () => {
    expect(q.match(/ctx\.close\(\)/g)?.length).toBe(1);
    expect(q).toContain("if (geschlossen) return;");
  });

  it("faengt die Absage ab, statt sie unbehandelt zu lassen", () => {
    expect(q).toContain("ctx.close().catch(");
  });
});
