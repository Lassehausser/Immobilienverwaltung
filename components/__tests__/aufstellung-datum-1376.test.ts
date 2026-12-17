import { describe, expect, it } from "vitest";
import { belegOffen, type Beleg } from "@/app/anbindung/typen";

/* ===========================================================================
   #1376, ADR 0429: Bei einer Aufstellung ist das Rechnungsdatum keine
   Pflicht. Das Jahr kommt aus der Zahlung. Ob ein Blatt eine Aufstellung
   ist, entscheidet der Server an der Lesung; die Maske reicht es durch.
   =========================================================================== */

const ohneDatum = {
  objekt_id: "o1",
  lieferant: "Stadtwerke",
  rechnungsdatum: null,
  bruttobetrag_cent: 1000,
  positionen: [],
} as unknown as Beleg;

describe("belegOffen bei einer Aufstellung (#1376)", () => {
  it("verlangt das Datum bei einer gewöhnlichen Rechnung", () => {
    expect(belegOffen(ohneDatum)).toContain("Rechnungsdatum");
  });
  it("verlangt es nicht bei einer Aufstellung", () => {
    expect(belegOffen(ohneDatum, { aufstellung: true })).not.toContain("Rechnungsdatum");
  });
});

describe("Sammelprüfung nach einer Aufstellung (#1376, Prüfung)", () => {
  it("geht weiter, wenn die gespeicherte Aufstellung ohne Datum ist", async () => {
    const { readFileSync } = await import("node:fs");
    const seite = readFileSync(new URL("../../app/(anwendung)/belege/pruefen/page.tsx", import.meta.url), "utf8");
    /* Seit ADR 0477 (#1605): noch offen heisst zurueck in die Reihe. */
    expect(seite).toContain("function gespeichert(b: Beleg, imHintergrund?: boolean, aufstellung?: boolean, antwort?: BelegGespeichert) {");
    expect(seite).toContain("if (belegOffen(b, { aufstellung }).length > 0) {\n      setErledigt((alt) => alt.filter((e) => e.id !== b.id));");
  });
});
