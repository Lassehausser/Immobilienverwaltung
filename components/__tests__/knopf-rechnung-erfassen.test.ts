import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Gesamtpruefung 2026-10-19: Die Knoepfe, die auf /belege/neu fuehren,
   heissen ueberall gleich, nicht "Dokument hochladen". Seit dem 2026-11-03
   „Rechnung hinzufügen“ statt „Rechnung erfassen“: das Wort deckt Hochladen
   und Eingabe von Hand (Lasse, Testlauf 2026-11-02, ADR 0454). */
const lies = (p: string) => readFileSync(p, "utf8");

describe("Knopf zur Rechnungserfassung", () => {
  it("Start, Dokumente und Tour nennen ihn Rechnung hinzufügen", () => {
    const start = lies("components/start-uebersicht.tsx");
    /* Seit #1578 (2026-11-09) am Handy „Dokument hinzufügen“, sonst
       weiter „Rechnung hinzufügen“: `RechnungOderDokument` aus handy.tsx. */
    expect(start).toMatch(/href="\/belege\/neu"[^>]*>\s*<IconPlus \/>\s*<RechnungOderDokument \/>/);
    const dok = lies("app/(anwendung)/dokumente/page.tsx");
    expect(dok.match(/href="\/belege\/neu"[\s\S]{0,120}?<RechnungOderDokument \/>/g)?.length).toBe(2);
    expect(lies("components/tour/schritte.ts")).toContain("über „Rechnung hinzufügen“ dazu");
    expect(lies("components/tour-film.tsx")).toContain('knopf="Rechnung hinzufügen"');
  });

  it("kein Knopf heisst mehr Dokument hochladen", () => {
    for (const p of ["components/start-uebersicht.tsx", "app/(anwendung)/dokumente/page.tsx", "components/tour/schritte.ts", "components/tour-film.tsx"]) {
      expect(lies(p).replace(/\/\*[\s\S]*?\*\//g, "")).not.toContain("Dokument hochladen");
    }
  });
});
