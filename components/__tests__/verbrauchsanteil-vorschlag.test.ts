import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #354 (ADR 0241): der Verbrauchsanteil aus den Abrechnungen am
   Objekt, mit Dokument und "Übernehmen". Uebernommen wird das Dokument,
   nicht die Zahl, und danach laedt die Seite Bestand und Formular neu.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Verbrauchsanteil am Objekt", () => {
  const baustein = lies("../verbrauchsanteil-vorschlag.tsx");
  const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
  const http = lies("../../app/anbindung/http.ts");
  it("zeigt nur, was der Server als offenen Punkt nennt, mit seinem Satz", () => {
    expect(baustein).toContain("v[art].offener_punkt");
    expect(baustein).toContain("<p>{je.offener_punkt}</p>");
  });
  it("schickt das Dokument, nicht die Zahl", () => {
    expect(http).toContain("koerper: { art, beleg_id: belegId },");
  });
  it("laedt danach Bestand und Formular neu", () => {
    expect(seite).toContain("setObjekt(ausObjekt(o).objekt);");
  });
});
