import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #485, ADR 0323 (#883): eine Personenzahl, die der Server still aus
   einer alten Abrechnung eingetragen hat, sagt "Aus Ihrer Abrechnung 2024"
   mit dem Weg zum Dokument, solange die Zahl dieselbe ist.
   =========================================================================== */

const e = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");

describe("Personenzahl aus einer alten Abrechnung", () => {
  it("die Herkunft kommt aus dem Bestand mit der Zahl von damals", () => {
    expect(e).toContain("ausAbrechnung: { beleg_id: s.aus_abrechnung.beleg_id, jahr: s.aus_abrechnung.jahr, a }");
  });
  it("sie steht nur, solange die Zahl dieselbe ist", () => {
    expect(e).toContain("if (!aus || aus.a !== s.a) return null;");
  });
  /* Seit ADR 0338 (Issue #915) nur noch in der Anwendung: die Einrichtung
     fragt nicht nach der Personenzahl. */
  it("an der Stelle, an der Personen erfasst werden", () => {
    expect(e.match(/<AusAbrechnung s=\{s\} \/>/g)?.length).toBe(1);
  });
});
