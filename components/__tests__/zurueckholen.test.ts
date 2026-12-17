import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   ADR 0330, Issue #921: Nach jedem Entfernen eines nicht bestaetigten
   Dokuments steht „‹Name› entfernt – Zurückholen“, je Dokument ein eigener
   Hinweis; die Rueckfrage entfaellt.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const hinweise = lies("../entfernt-hinweise.tsx");

describe("Der Hinweis", () => {
  it("steht in beiden Layouts und überlebt den Wechsel der Seite", () => {
    expect(lies("../../app/(anwendung)/layout.tsx")).toContain("<EntferntHinweise />");
    expect(lies("../../app/einrichtung/layout.tsx")).toContain("<EntferntHinweise />");
  });
  it("je Entfernen ein eigener Eintrag, mehrere übereinander", () => {
    expect(hinweise).toContain("setze([...eintraege, { schluessel: ++zaehler");
    expect(hinweise).toContain("{liste.map((e) => <Hinweis key={e.schluessel}");
  });
  it("steht zehn Sekunden und holt mit der Kennung genau dieses Dokument zurück", () => {
    expect(hinweise).toContain("const STEHT_MS = 10_000;");
    expect(hinweise).toContain("api().belegWiederherstellen(e.wiederherstellen.kennung)");
  });
  it("was zurückkommt, darf wieder gelesen werden, und Ungelesenes wird gelesen", () => {
    expect(hinweise).toContain("r.wiederhergestellt.forEach(zurueckMelden);");
    expect(hinweise).toContain("if (r.neu_zu_lesen.length > 0) lies(r.neu_zu_lesen);");
    expect(lies("../lesevorgang.tsx")).toContain("export function zurueckMelden(id: string): void {\n  entfernt.delete(id);");
  });
});

describe("Jeder Weg zum Entfernen meldet es", () => {
  for (const datei of ["../upload.tsx", "../dokument-dateien.tsx", "../dokument-entfernen.tsx", "../doppelverdacht-hinweis.tsx", "../dieselbe-datei.tsx", "../objekt-fall.tsx"]) {
    it(datei, () => {
      expect(lies(datei)).toMatch(/meldeEntfernt\([^)]*wiederherstellen/);
    });
  }
});

describe("Die Rückfrage entfällt bei nicht bestätigten Dokumenten", () => {
  it("Diese Datei entfernen", () => {
    expect(lies("../dokument-dateien.tsx")).not.toContain("Wirklich entfernen");
  });
  it("Dokument entfernen fragt nur noch bei bestätigten", () => {
    expect(lies("../dokument-entfernen.tsx")).toContain("if (!beleg.vom_nutzer_geprueft) { void entfernen(); return; }");
  });
});
