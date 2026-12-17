import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lesestandVon } from "@/app/einrichtung/upload/mietvertraege/pruefen/lesestand";

/* ===========================================================================
   Issue #944, Punkte 3 und 4: solange der Server liest oder auf den
   naechsten Versuch wartet, sagt die Karte „Wird gelesen“ mit der Uhrzeit,
   und ein Vorschlag, der nicht kam, wird neu geholt, sobald das Blatt
   weiter gelesen ist. Dazu ein Knopf „Neu laden“ am Fehler.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const pruef = lies("../pruefbildschirm.tsx");
const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");

describe("Karte, solange gelesen wird", () => {
  it("nicht mehr „sobald Sie abgeschickt haben“, sondern der naechste Versuch", () => {
    expect(pruef).not.toContain("Gelesen wird, sobald Sie den Schritt „Mietverträge“ abgeschickt haben.");
    expect(pruef).toContain('<Hinweis art="neutral" titel="Wird gelesen" className="mt-a3">');
    expect(pruef).toContain("Der nächste folgt um ${uhrzeit(beleg.naechster_versuch)} Uhr.");
  });
  it("am Fehler des Vorschlags ein Weg weiter", () => {
    expect(pruef).toMatch(/titel="Vorschlag nicht abrufbar"[\s\S]{0,400}Neu laden<\/Textknopf>/);
  });
});

describe("Vorschlag neu holen (#944, Punkt 3)", () => {
  const b = { status: "abgelegt" as const, dokumentart: null, lesefehler: null, naechster_versuch: "2026-10-12T10:00:00Z" };
  it("der Stand aendert sich, wenn das Blatt weiter gelesen ist", () => {
    expect(lesestandVon(b)).not.toBe(lesestandVon({ ...b, status: "gelesen" as never, dokumentart: "mietvertrag" as never, naechster_versuch: null }));
    expect(lesestandVon(b)).toBe(lesestandVon({ ...b }));
  });
  it("die Seite holt nach einem Fehler einmal je Stand neu", () => {
    expect(seite).toContain("(vorschlaege[b.id].fehler !== null && vorschlaege[b.id].stand !== lesestandVon(b))");
    expect(seite).toContain("{ vorschlag: null, fehler: text, stand: lesestandVon(b) }");
  });
});
