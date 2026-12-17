import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #922, Notizen 24, 43 und 17 (Wortlaut Nico am 2026-10-12): der Kasten ueber
   den Rueckfragen ist gruen und heisst „Sicher gelesen“, der Text zum
   Mieterhoehungsschreiben hat zwei Saetze und nennt „Dokumente“.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Rest aus #922", () => {
  it("ueber den Rueckfragen: gruen, „Sicher gelesen“, ein Satz, keine „kurze Frage“", () => {
    const q = lies("../rueckfragen.tsx");
    expect(q).toContain('<Hinweis art="erfolg" titel="Sicher gelesen" className="mb-a4">');
    expect(q).not.toContain("kurze Frage");
    expect(q).not.toContain("den Rest übernehmen wir danach selbst");
  });
  it("die Startseite sagt dasselbe, ohne „Bitte“", () => {
    const q = lies("../start-uebersicht.tsx");
    expect(q).toContain('"Sicher gelesen, nur einzelne Angaben brauchen Ihre Antwort."');
    expect(q).not.toContain("Bitte prüfen Sie sie.");
  });
  it("das Mieterhoehungsschreiben: zwei Saetze, „Dokumente“ statt „Belege“", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).toContain("Es ändert Miete oder Vorauszahlung ab einem Stichtag.");
    expect(q).not.toContain("unter „Belege“ an");
  });
});
