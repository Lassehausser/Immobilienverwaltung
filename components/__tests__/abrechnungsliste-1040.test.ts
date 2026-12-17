import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1040, ADR 0369 Punkt 5 (Lasse, Notiz 23): die Liste der Abrechnungen
   stellt beendete Zeitraeume zuerst, darunter die laufenden, beide nach
   Zeitraumende aufsteigend. Ob ein Zeitraum zu Ende ist, sagt der Server.
   =========================================================================== */

const seite = readFileSync(new URL("../../app/(anwendung)/abrechnungen/page.tsx", import.meta.url), "utf8");
const http = readFileSync(new URL("../../app/anbindung/http.ts", import.meta.url), "utf8");

describe("Reihenfolge der Abrechnungsliste (#1040)", () => {
  it("zwei Gruppen nach zeitraum_beendet vom Server, kein Vergleich mit der Uhr des Browsers", () => {
    expect(seite).toContain('const beendet = nachEnde(gefiltert.filter((a) => a.zeitraum_beendet === true));');
    expect(seite).toContain('return [["Zeitraum beendet", beendet], ["Laufend", laufend]]');
    expect(seite).not.toMatch(/new Date\(\)/);
  });
  it("in jeder Gruppe nach Zeitraumende aufsteigend, dann nach Objekt", () => {
    expect(seite).toContain('x.zeitraum_bis.localeCompare(y.zeitraum_bis) || x.objekt_bezeichnung.localeCompare(y.objekt_bezeichnung, "de")');
  });
  it("jede Zeile nennt den Namen der Abrechnung vom Server", () => {
    expect(seite).toContain("titel={`${a.objekt_bezeichnung} · ${a.jahr_bezeichnung ?? jahr(a.zeitraum_von)}`}");
  });
  /* #1784, Notiz 37: die Anbindung liess das Feld fallen, und jedes Jahr
     stand unter „Laufend“, auch zwei beendete. */
  it("die Anbindung reicht zeitraum_beendet vom Server durch", () => {
    const stueck = http.slice(http.indexOf("function alsAbrechnung("), http.indexOf("function alsAbrechnung(") + 3000);
    expect(stueck).toContain("zeitraum_beendet: e.zeitraum_beendet,");
  });
});
