import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { OHNE_OBJEKT_ZUSATZ, ungeprueftTeile, ungeprueftZeile } from "@/app/texte/pruefenseite";

/* ===========================================================================
   #1406: unter „noch nicht geprüft“ stehen auch Rechnungen ohne Objekt
   (Server in #1450, `ohne_haus`). Sie tragen einen Zusatz, damit sie nicht
   so klingen, als gehoerten sie zu jedem Objekt.
   =========================================================================== */

describe("Ungeprüfte Rechnungen ohne Objekt (#1406)", () => {
  it("trägt bei ohne_haus den Zusatz, sonst nicht", () => {
    const b = { beleg_id: "b", lieferant: "Stadtwerke", rechnungsdatum: "2025-09-06", betrag_cent: 12345 };
    expect(ungeprueftZeile(b)).toBe("Stadtwerke · 06.09.2025 · 123,45 EUR");
    expect(ungeprueftZeile({ ...b, ohne_haus: true })).toBe(`Stadtwerke · 06.09.2025 · 123,45 EUR · ${OHNE_OBJEKT_ZUSATZ}`);
    expect(ungeprueftZeile({ ...b, lieferant: null, rechnungsdatum: null, betrag_cent: null, ohne_haus: true })).toBe(`Rechnung · ${OHNE_OBJEKT_ZUSATZ}`);
  });
  it("die Prüfseite der Abrechnung benutzt die Zeile", () => {
    const q = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx", import.meta.url), "utf8");
    /* Seit dem 2026-11-09 in zwei Teilen: der Name ist der Verweis. */
    expect(q).toContain("{ungeprueftTeile(b).name}</Textverweis>");
    expect(ungeprueftTeile({ beleg_id: "b", lieferant: "Stadtwerke", rechnungsdatum: "2025-09-06", betrag_cent: 12345 })).toEqual({ name: "Stadtwerke", rest: "06.09.2025 · 123,45 EUR" });
  });
});
