import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #741 (ADR 0227): ein Mieterhoehungsschreiben ohne passendes
   Mietverhaeltnis ist keine Sackgasse mehr. Die Belegseite nennt die Regel
   und bietet die beiden Auswege des Servers an.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const seite = lies("../anpassungspruefung.tsx");

describe("Kein passendes Mietverhaeltnis", () => {
  it("sagt die Regel statt nur den Empfaenger", () => {
    expect(seite).toContain("wenn der Empfänger dort Mieter ist und");
    expect(seite).toContain("dazu die Anschrift oder das Datum passt");
    expect(seite).not.toContain("Legen Sie das Mietverhältnis zuerst an.\n");
  });
  it("von Hand zuordnen schickt von_hand mit", () => {
    expect(seite).toContain('<Radiogruppe beschriftung="Von Hand zuordnen"');
    expect(seite).toContain("...(vonHand ? { von_hand: true } : {})");
  });
  it("archivieren schickt kein Mietverhaeltnis und steht nur ohne Kandidaten", () => {
    expect(seite).toContain("api().anpassungAnwenden(beleg.id, null, { ohne_stufe: true })");
    expect(seite).toMatch(/kandidaten\.length === 0 \? \(\s*<Knopf onClick=\{archivieren\}/);
  });
  it("die Anbindung laesst das Feld ohne Mietverhaeltnis weg", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain("koerper: mietverhaeltnisId === null ? angaben : { ...angaben, mietverhaeltnis_id: mietverhaeltnisId }");
  });
});
