import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Testlauf 2026-11-10 (Nico): „nach dem erstellen sind die icons immernoch
   gelb“. Das Zeichen der Abrechnung je Mieter hat drei Stufen: gelb, solange
   nichts erstellt ist, dunkelblau mit einem Entwurf, gruen mit Haken, wenn
   freigegeben.
   =========================================================================== */

const zeile = readFileSync(new URL("../abrechnung-an-mieter.tsx", import.meta.url), "utf8");

describe("Zeichen der Abrechnung je Mieter", () => {
  it("hat drei Stufen: freigegeben gruen, Entwurf dunkelblau, sonst gelb", () => {
    expect(zeile).toContain("(fertig ? zeichenFlaeche.gruen : entwurf ? zeichenFlaeche.blau : zeichenFlaeche.gelb)");
  });
  it("Haken nur, wenn freigegeben", () => {
    expect(zeile).toContain("{fertig ? <VollHaken groesse={20} /> : <VollDokument groesse={20} />}");
  });
});
