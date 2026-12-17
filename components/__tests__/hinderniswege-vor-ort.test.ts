import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die Hindernisse im Schritt "Pruefen" werden dort geklaert, nicht im
   Schritt "Kosten" (2026-10-07). Der Lauf leitet einen noch nicht
   erreichten Schritt auf den erreichten zurueck - ein Verweis nach "Kosten"
   fuehrte auf dieselbe Seite.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const wege = lies("../hinderniswege.tsx");

describe("Kein Weg in den Schritt Kosten", () => {
  it("kein Verweis auf /kosten", () => {
    expect(wege).not.toMatch(/href=\{`[^`]*\/kosten`\}/);
  });
  it("der Lauf leitet weiterhin zurueck - deshalb gilt die Regel oben", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx")).toContain("router.replace(`${basis}/${erreicht}`)");
  });
});

describe("Gezahlte Vorauszahlung", () => {
  it("der Betrag wird hier eingetragen, wie im Schritt Kosten", () => {
    expect(wege).toContain("Nein, Betrag eintragen");
    expect(wege).toContain("{ ist_cent: cent }");
  });
  it("nennt Mieter und vereinbarten Betrag vom Server", () => {
    expect(wege).toContain("z.einheit_bezeichnung}, {z.bezeichnung}");
    expect(wege).toContain("betragEur(z.soll_cent)");
  });
});

describe("Vorwegabzug und Schluessel", () => {
  it("der Abzug laesst sich hier entfernen, erst nach Rueckfrage", () => {
    expect(wege).toContain("api().vorwegabzugSchreiben(abrechnungId, rest)");
    expect(wege).toContain("Ja, entfernen");
  });
  it("die betroffenen Zeilen stehen am Hindernis, ohne Summe", () => {
    /* Die Zeilen am Schluessel-Hindernis entfielen mit ADR 0368 (#1040). */
    expect(wege).not.toContain("SchluesselDurchgesehen");
    expect(wege).toContain("zeilen={(p) => p.kostenart_code === h.kostenart_code}");
    expect(wege).toContain("nurZeilen");
  });
});
