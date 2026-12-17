import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { OHNE_BETRAG_SATZ, VERMERK_INFO, ohneBetrag } from "../vermerke";

/* ===========================================================================
   #909 (ADR 0339), Entscheidung von Nico am 2026-10-15: unter dem Betragsfeld
   einer mitvermieteten Sache ohne Betrag steht sichtbar, dass sie als „gehört
   zur Einheit“ vermerkt wird - im Pruefbildschirm und im Schritt Mieter. Die
   Bedingung ist die des Servers: kein Betrag ueber 0 (Pruefrunde 1, Befund
   5). Der Info-Text „Mitvermietet“ nimmt die Aussage zum Vermerk aus einer
   Quelle, ohne Ort und ohne Handlung (Befund 1).
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const pruef = lies("../pruefbildschirm.tsx");
const mieter = lies("../mietverhaeltnisse-erfassung.tsx");

describe("Sache ohne Betrag", () => {
  it("der Satz im Wortlaut der Entscheidung", () => {
    expect(OHNE_BETRAG_SATZ).toBe("Ohne Betrag wird es als ‚gehört zur Einheit‘ vermerkt.");
  });
  it("ohne Betrag heisst: kein Betrag ueber 0, wie am Server", () => {
    expect(ohneBetrag([""])).toBe(true);
    expect(ohneBetrag(["0"])).toBe(true);
    expect(ohneBetrag(["0,00"])).toBe(true);
    expect(ohneBetrag(["", "0,00"])).toBe(true);
    expect(ohneBetrag(["25,00"])).toBe(false);
    expect(ohneBetrag(["", "25,00"])).toBe(false);
  });
  it("beide Bildschirme nehmen dieselbe Regel", () => {
    expect(pruef).toContain("hilfe={ohneBetrag([x.betrag]) ? OHNE_BETRAG_SATZ : undefined}");
    expect(mieter).toContain('const leer = ohneBetrag(mv.kaltmieten.map((k) => sa.betraege[k.schluessel] ?? ""));');
    /* Seit der kompakten Zeile (2026-10-24) unter der Zeile statt am Feld. */
    expect(mieter).toContain("{leer ? <p className=\"mt-a1 text-klein text-text/60\">{OHNE_BETRAG_SATZ}</p> : null}");
  });
  it("der Info-Text: eine Quelle, ohne Ort und ohne Handlung", () => {
    expect(mieter).toContain('+ "und die Obergrenze der Kaution. " + VERMERK_INFO;');
    expect(pruef).toContain("${VERMERK_INFO}");
    expect(pruef).not.toContain("einen Keller, mit dem Betrag je Monat");
    expect(VERMERK_INFO).not.toContain("oben");
    expect(VERMERK_INFO).not.toContain("Speichern");
    expect(VERMERK_INFO).toContain("an der Einheit vermerkt");
  });
});
