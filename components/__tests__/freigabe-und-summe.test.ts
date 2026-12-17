import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #793 (Lasse, 2026-10-10, #965): schon das erste freigegebene PDF vermerkt
   ohne Klick uebernommene Rechnungen als geprueft; die Seite sagt es wieder
   und nennt nach der Freigabe, wie viele.
   #799 (#965): Summe der Kostenarten und Rest vom Server, nie selbst addiert,
   ein Rest von null oder darunter steht nicht da.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");

describe("Freigabe vermerkt Rechnungen als geprueft (#793)", () => {
  it("der Satz an der Rechnung und in der Sammelpruefung sagt es wieder", () => {
    expect(maske).toContain("Mit der ersten Abrechnung, die Sie an einen Mieter freigeben, gilt sie als geprüft.");
    expect(lies("../../app/(anwendung)/belege/pruefen/page.tsx")).toContain("gelten als geprüft, sobald Sie die erste Abrechnung an einen Mieter freigeben.");
  });
  it("nach der Freigabe die Zahl der so geprueften Rechnungen", () => {
    const a = lies("../abrechnung-an-mieter.tsx");
    expect(a).toContain("setRechnungenGeprueft(a.rechnungen_geprueft?.length ?? 0);");
    expect(a).toContain("klar gelesene Rechnungen gelten damit als geprüft.");
  });
});

describe("Summe und Rest in der Uebersicht (#799)", () => {
  it("die Werte kommen vom Server", () => {
    expect(maske).toContain("{betragEur(b.summe_positionen_cent)}");
    expect(maske).toContain("{betragEur(b.nicht_uebernommen_cent)}");
  });
  it("kein Rest von null oder darunter", () => {
    expect(maske).toContain("b.nicht_uebernommen_cent != null && b.nicht_uebernommen_cent > 0 ?");
  });
});
