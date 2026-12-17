import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { beschriftung } from "../feldabgleich";

/* ===========================================================================
   Issue #472, Teil 4a: die Felder und Hinweise aus #484 und #494 am
   Pruefbildschirm der Vertraege, und die Beschriftung weiterer Mieter auf der
   Dokumentseite.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const pruef = lies("../pruefbildschirm.tsx");

describe("Die Dokumentseite beschriftet weitere Mieter", () => {
  it("statt des rohen Schluessels", () => {
    expect(beschriftung("mieter.2.vorname")).toBe("Vorname des 2. Mieters");
    expect(beschriftung("mieter.3.nachname")).toBe("Nachname des 3. Mieters");
  });
  it("und laesst die bekannten Felder, wie sie sind", () => {
    expect(beschriftung("kaltmiete_cent")).toBe("Kaltmiete je Monat");
    expect(beschriftung("unbekannt")).toBe("unbekannt");
  });
});

describe("Am Pruefbildschirm", () => {
  it("Befristung: das Kaestchen kommt aus dem Kreuz, gesetzt gibt es kein Ende", () => {
    expect(pruef).toContain('const [unbefristet, setUnbefristet] = useState(befristungGelesen === "unbefristet");');
    expect(pruef).toContain('const ende = auszug ?? (unbefristet ? "" : wert("ende").trim());');
  });
  it("Mark: kein Kasten vorn, der Hinweis steht am Betrag", () => {
    /* Seit dem 2026-11-02 nicht mehr als Kasten vorn, nur am Betrag
       (Testlauf, Notiz 10). */
    expect(pruef).not.toContain('titel="Die Beträge stehen in Mark"');
  });
  /* Seit ADR 0338 (Issue #915) fragt die Pruefseite nicht nach der
     Personenzahl, auch nicht als Knopf am leeren Feld. */
  it("Personenzahl: weder Feld noch Vorschlag", () => {
    expect(pruef).not.toContain('beschriftung: "Personen bei Einzug"');
    expect(pruef).not.toContain("vorschlagPersonen");
    expect(pruef).toContain("personenzahlen: [],");
  });
  it("Ort mit Stadtteil: der Ort steht im Hinweis, nicht die Strasse", () => {
    expect(pruef).toContain("vorschlag.objekt_vorschlag.ort_abweichend ? (");
  });
  it("die neuen Hinweise haengen an ihren Zeilen", () => {
    expect(pruef).toContain('befundfelder: ["vermieter"]');
    expect(pruef).toContain('befundfelder: ["einheit_lage", "einheit"]');
    expect(pruef).toContain('befundfelder: ["sonstige_miete"], optional: true');
  });
  it("der Kommentar behauptet keinen grosszuegigeren Vergleich am Server mehr", () => {
    expect(pruef).not.toContain("er vergleicht grosszuegiger");
  });
});

describe("Im Schritt Mieter", () => {
  it("steht ein beendetes Mietverhaeltnis als nicht mehr aktiv da", () => {
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).toContain('{m.beendet ? <Statusmarke art="neutral">nicht mehr aktiv</Statusmarke> : null}');
  });
});
