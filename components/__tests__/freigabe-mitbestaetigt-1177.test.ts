import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1177: keine Frage an einer klar gelesenen Rechnung in der
   Sammelpruefung (Punkt 4, ADR 0306). Punkt 1, die Marke an ungesehenen
   Rechnungen im Schritt „Kosten“, ist mit ADR 0384 wieder entfallen.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Schritt „Kosten“: Ungesehenes wird nicht markiert (ADR 0384, Punkt 3)", () => {
  const t = lies("../positionstabelle.tsx");
  it("keine Marke und kein Satz an ohne Karte uebernommenen Rechnungen", () => {
    expect(t).not.toContain("p.ungeprueft_uebernommen");
    expect(t).not.toContain("ungeprueft-uebernommen");
  });
  it("das Feld des Servers bleibt im Typ, gezeigt wird es nicht", () => {
    expect(lies("../../app/anbindung/typen.ts")).toContain("ungeprueft_uebernommen?: boolean;");
  });
});

describe("Sammelpruefung: Meldung statt Frage (Regel 9)", () => {
  const s = lies("../sauber-gelesen.tsx");
  it("„Alles Wichtige ist klar gelesen“ und „Übernehmen“, kein „geprüft“ mehr", () => {
    expect(s).toContain('<Statusmarke art="erfolg" className="mt-a2">Alles Wichtige ist klar gelesen</Statusmarke>');
    expect(s).toContain('{laeuft ? "Wird gespeichert …" : "Übernehmen"}');
    expect(s).not.toContain('"Stimmt so, als geprüft speichern"');
  });
});
