import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Gesamtpruefung 2026-10-19, von Nico freigegeben: ist keine Rechnung zu
   pruefen, steht auf /belege/pruefen der Satz statt Auswahl und Knopf. */
const quelle = readFileSync(new URL("../../app/(anwendung)/belege/pruefen/page.tsx", import.meta.url), "utf8");

describe("Pruefen ohne offene Rechnung", () => {
  it("der Satz steht vor der Auswahl, ohne Knopf und mit Rueckweg", () => {
    const satz = quelle.indexOf("Keine Rechnung wartet auf Prüfung.");
    const knopf = quelle.indexOf("Prüfen beginnen");
    const bedingung = quelle.indexOf("if (offenAlle.length === 0)");
    expect(bedingung).toBeGreaterThan(0);
    expect(satz).toBeGreaterThan(bedingung);
    expect(knopf).toBeGreaterThan(satz);
    const zweig = quelle.slice(bedingung, quelle.indexOf("unterzeile={offenAlle.length === 1"));
    expect(zweig).toContain("{zurueck}");
    expect(zweig).not.toContain("<Knopf");
  });
  it("was noch gelesen wird, bleibt im Satz dabei", () => {
    const zweig = quelle.slice(quelle.indexOf("if (offenAlle.length === 0)"), quelle.indexOf("unterzeile={offenAlle.length === 1"));
    expect(zweig).toContain("nochGelesen > 0");
    expect(zweig).toContain("kommt danach dazu");
  });
  it("offen zaehlt weiter belegOffen() ueber offeneReihe, nicht eine eigene Regel", () => {
    expect(quelle).toContain("const offenAlle = offeneReihe(belege ?? [], erledigtIds);"); // seit ADR 0477 mit Stand je Rechnung
  });
});
