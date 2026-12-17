import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #652, ADR 0278: Mehr als 200 Dateien in einer Station fuegt der
   Server nicht zusammen (`zu_gross` im Lesestand). Die Leiste sagt es als
   Hinweis (Stufe 3 nach ADR 0307), der stehen bleibt, bis er weggenommen wird.
   =========================================================================== */

const vorgang = readFileSync(new URL("../lesevorgang.tsx", import.meta.url), "utf8");
const leiste = readFileSync(new URL("../leseleiste.tsx", import.meta.url), "utf8");

describe("Mehr als 200 Dateien", () => {
  it("nimmt die Antwort des Servers und meldet sie je Station einmal", () => {
    expect(vorgang).toContain("if (s.zu_gross && !gemeldet.current.has(`zu_gross:${st}`)) {");
    expect(vorgang).toContain('"Mehr als 200 Dateien: jede bleibt ein eigenes Dokument."');
  });
  it("haelt die Leiste wie ein Problem, ohne sie rot zu machen", () => {
    expect(leiste).toContain("const nurErfolg = fertigGelesen && probleme.length === 0 && hinweise.length === 0 && bereitHin.length === 0;");
    expect(leiste).toContain(": hinweise.length > 0 && probleme.length === 0");
  });
  it("raeumt ihn mit den Problemen weg", () => {
    expect(vorgang).toContain("{ ...s, funde: [], probleme: [], hinweise: [], bereit: [] }");
  });
});
