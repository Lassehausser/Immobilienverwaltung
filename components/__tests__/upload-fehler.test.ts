import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { nichtHochgeladen, type Absage } from "../upload";

/* ===========================================================================
   Issue #459: eine gescheiterte Datei wird genannt, laesst sich wiederholen
   und fehlt nicht mehr still.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const datei = new File(["%PDF"], "vertrag.pdf");
const absage = (teil: Partial<Absage>): Absage => ({ schluessel: 1, dateiname: "vertrag.pdf", unmoeglich: false, text: "…", datei, ...teil });

describe("Was als nicht hochgeladen zaehlt", () => {
  it("jede Datei mit einer Absage, auch eine, die in diesem Schritt nicht liegen kann", () => {
    expect(nichtHochgeladen([absage({}), absage({ schluessel: 2, unmoeglich: true })])).toBe(2);
  });
  it("keine Absage beim Entfernen: da fehlt keine Datei", () => {
    expect(nichtHochgeladen([absage({ datei: null })])).toBe(0);
  });
});

describe("An der Quelle", () => {
  const upload = lies("../upload.tsx");
  it("die Meldung nennt die Datei", () => {
    expect(upload).toContain('{a.dateiname}: {a.unmoeglich ? "nicht abgelegt." : "nicht hochgeladen."}');
  });
  it("erscheint sofort und raeumt bei neuer Auswahl nichts weg", () => {
    expect(upload).toContain("legeAb(absage(schluessel, datei.name, datei, f,");
    expect(upload).not.toContain("setAbsagen([]);");
  });
  it("eine gescheiterte Datei laesst sich erneut hochladen", () => {
    expect(upload).toContain("Erneut hochladen");
    expect(upload).toContain("await hochladen([{ datei: a.datei, schluessel: a.schluessel }]);");
  });
  it("beide Upload-Seiten der Einrichtung fragen vor Weiter nach", () => {
    for (const seite of ["../../app/einrichtung/upload/mietvertraege/page.tsx", "../../app/einrichtung/upload/abrechnung/page.tsx"]) {
      const q = lies(seite);
      expect(q, seite).toContain("onNichtHochgeladen={setFehlend}");
      expect(q, seite).toContain("if (fehlend > 0 && !trotzdem) {");
    }
  });
});
