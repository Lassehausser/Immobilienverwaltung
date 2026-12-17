import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #916 (Lasse, 2026-10-09, Frage G): Der Abschluss der Einrichtung
   zeigt die Uebersicht der Angaben und die Bestaetigung, keine Fragen zu
   gezahlten Vorauszahlungen und fehlenden Rechnungen. (Der Satz der
   Begruessung danach, den hier ein zweiter Teil pruefte, ist am 2026-10-16
   entfallen: die Ankunft fragt nur noch "Bereit für eine Tour?", ADR 0386.)
   =========================================================================== */

const abschluss = readFileSync(new URL("../../app/einrichtung/abschluss/page.tsx", import.meta.url), "utf8");

describe("Der Abschluss", () => {
  it("hat keinen Kasten mit offenen Punkten mehr", () => {
    expect(abschluss).not.toContain("Eine Angabe fehlt noch für die Abrechnung");
    expect(abschluss).not.toContain("Abschließen können Sie trotzdem.");
    expect(abschluss).not.toContain("<Hinderniswege");
  });
  it("Uebersicht und Bestaetigung bleiben", () => {
    expect(abschluss).toContain("<Objektkarte key={o.id} objekt={o} p={pruefung} />");
    expect(abschluss).toContain("await api().einrichtungAbschliessen();");
  });
});
