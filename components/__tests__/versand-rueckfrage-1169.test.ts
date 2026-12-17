import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* #1169, ADR 0449: die Rueckfrage „schon verschickt?“ traegt „Nein“ als
   Hauptknopf links; solange sie offen ist, tritt „freigeben“ zurueck. */

const q = readFileSync(new URL("../abrechnung-an-mieter.tsx", import.meta.url), "utf8");

describe("Rueckfrage zum Versand", () => {
  it("„Nein“ ist der Hauptknopf und steht vor „Ja, Versand eintragen“", () => {
    const nein = q.indexOf('<Knopf art="primaer" groesse="klein" onClick={() => setOffenOb(null)}>');
    const ja = q.indexOf("Ja, Versand eintragen");
    expect(nein).toBeGreaterThan(0);
    expect(nein).toBeLessThan(ja);
  });

  it("solange die Frage offen ist, ist „freigeben“ kein zweiter Hauptknopf", () => {
    /* Auch waehrend „Eintragen“ im Versandformular der Hauptknopf ist. */
    expect(q).toContain('art={offenOb || versand ? "sekundaer" : "primaer"}');
  });

  it("„freigeben“ ist gesperrt, bis die Frage beantwortet ist (Nico am 2026-10-30)", () => {
    expect(q).toContain("disabled={laeuft !== null || Boolean(offenOb) || Boolean(versand)}");
    expect(q).toContain('"Erst die Frage zum Versand beantworten"');
  });
});
