import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ABRECHNUNGEN_FREIGEGEBEN } from "@/app/texte/pruefenseite";

/* ===========================================================================
   Testlauf 2026-11-10 (Nico): „hier fehlt dann wenn alles fertig ist noch
   ein … Zurück zur Anwendung button“. Variante A: Ist jede Abrechnung
   freigegeben, steht oben die Erfolgsmeldung und unten „Zur Zentrale“.
   =========================================================================== */

const lauf = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx", import.meta.url), "utf8");
const abschluss = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx", import.meta.url), "utf8");

describe("Abschluss einer fertigen Abrechnung", () => {
  it("zeigt die Erfolgsmeldung statt „Abgeschlossen“", () => {
    expect(ABRECHNUNGEN_FREIGEGEBEN).toBe("Alle Abrechnungen freigegeben");
    expect(abschluss).toContain("{ABRECHNUNGEN_FREIGEGEBEN}");
    expect(abschluss).not.toContain('"Abgeschlossen"');
  });
  it("führt unten zur Zentrale, ohne „Zurück“ und ohne „Später weitermachen“", () => {
    expect(lauf).toMatch(/fertigImAbschluss \? \(\s*<Fusszeile ohneAusgang>\s*<span \/>\s*<Verweisknopf href="\/start" art="primaer">\s*Zur Zentrale/);
  });
});
