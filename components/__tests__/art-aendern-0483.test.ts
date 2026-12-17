import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* ===========================================================================
   Jeder Pruefbildschirm traegt „Art ändern“ selbst (ADR 0483).

   Bis zum 2026-11-10 stand die Wahl nur auf der Seite eines Dokuments und
   in der Pruefung des Mietvertrags. In der Rechnungsmaske, auf der Seite
   einer Rechnung wie in der Sammelpruefung, und in der eigenen Abrechnung
   der Einrichtung fehlte sie: sie sass in der Seite um den Bildschirm, nicht
   im Bildschirm.

   Die Liste unten ist die aus `klar-gelesen-fertig.test.ts` (Regel 9) und
   dazu die Mietanpassung. Kommt dort ein Pruefbildschirm dazu, wird dieser
   Test rot, bis auch er „Art ändern“ traegt.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const TRAEGT: Record<string, string> = {
  Mietvertrag: "../pruefbildschirm.tsx",
  "eigene Abrechnung": "../abrechnungspruefung.tsx",
  Rechnung: "../rechnungsmaske.tsx",
  Mietanpassung: "../anpassungspruefung.tsx",
};

describe("„Art ändern“ auf jedem Prüfbildschirm (ADR 0483)", () => {
  it("jeder Prüfbildschirm aus Regel 9 steht auch hier", () => {
    const regel9 = lies("./klar-gelesen-fertig.test.ts");
    const block = regel9.slice(regel9.indexOf("const PRUEFBILDSCHIRME"), regel9.indexOf("};", regel9.indexOf("const PRUEFBILDSCHIRME")));
    const pfade = [...block.matchAll(/"(\.\.\/[^"]+\.tsx)"/g)].map((m) => m[1]);
    expect(pfade.length).toBeGreaterThan(0);
    expect(pfade.filter((p) => !Object.values(TRAEGT).includes(p))).toEqual([]);
  });

  for (const [name, pfad] of Object.entries(TRAEGT)) {
    it(`${name}: Verweis und Wahl stehen im Bildschirm selbst`, () => {
      const quelle = lies(pfad);
      expect(quelle).toContain("useArtAendern(");
      expect(quelle).toContain("{artAendern.knopf}");
      expect(quelle).toMatch(/artAendern\.wahl/);
    });
  }

  it("„Nur ablegen“ ist ein Eintrag der Wahl, kein eigener Knopf", () => {
    const artwahl = lies("../artwahl.tsx");
    expect(artwahl).toContain("nur ablegen, nichts übernehmen");
    expect(artwahl).not.toMatch(/>\s*\{?laeuft \? "Wird abgelegt …" : "Nur ablegen"/);
    expect(artwahl).not.toContain("nurAblegen");
  });

  it("die Seite eines Dokuments zeigt die Wahl nicht noch einmal", () => {
    const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(seite).toMatch(/const artAenderbar = [^\n]*!eigeneAbrechnung && !\(anpassungOffen && objekte\)/);
    /* Die Karten stehen unter genau diesen Bedingungen; aendert sich eine,
       fehlt „Art ändern“ oder steht doppelt. */
    expect(seite).toContain("{beleg && eigeneAbrechnung ? (");
    expect(seite).toContain("{beleg && anpassungOffen && objekte ? (");
  });
});
