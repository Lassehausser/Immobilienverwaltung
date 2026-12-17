import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die uebrigen Oberflaechenteile aus Lasses Serverrunde vom 2026-10-02:
   Finanzen "noch nicht verteilt" (#605, Punkt 4), Durchsicht der
   Verteilerschluessel in der Kostenliste (#605, Punkt 3) und die
   Paketpruefung eines Einzelblatts (#602, #586). Die Hinweise vor der
   Freigabe und der Aufruf der Durchsicht kamen am 2026-10-04 ueber `main`
   (Hinderniswege) und werden dort geprueft.

   Geprueft an den Quelldateien wie in den Nachbartests.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Finanzen: noch nicht verteilt (ADR 0254)", () => {
  const karte = lies("../ausgaben-karte.tsx");
  const ansicht = lies("../finanzen-ansicht.tsx");
  const objekt = lies("../../app/(anwendung)/finanzen/[id]/page.tsx");

  it("die Ausgaben-Karte hat eine dritte Zeile und ein drittes Stueck im Balken", () => {
    expect(karte).toContain("Noch nicht verteilt");
    expect(karte).toContain("g.kostenNochNichtVerteiltCent / g.kostenGesamtCent");
  });

  it("die Kennzahlen heissen vorlaeufig, solange Zeilen ohne Schluessel da sind", () => {
    expect(ansicht).toContain("k.kostenNochNichtVerteiltZeilen > 0");
    expect(ansicht).toContain("Kennzahlen vorläufig");
  });

  it("eine Art ohne Schluessel heisst nicht 'tragen Sie' und hat einen eigenen Schluessel", () => {
    expect(objekt).toContain('k.umlagefaehig === null ? "noch nicht verteilt"');
    expect(objekt).toContain('k.umlagefaehig === null ? "o"');
  });
});

/* Die Durchsicht der Verteilerschluessel (ADR 0254, Punkt 4) entfiel am
   2026-10-15 mit ADR 0368 (#1040): wer eine Rechnung uebernimmt, hat ihren
   Schluessel damit durchgesehen. Die Vorlage bleibt nur als Knopf. */
describe("Verteilerschluessel aus der alten Abrechnung", () => {
  const kosten = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
  const tabelle = lies("../positionstabelle.tsx");

  it("ohne Durchsicht und ohne orange Zeile", () => {
    expect(kosten).not.toContain("schluesseldurchsichtBestaetigen");
    expect(tabelle).not.toContain("Aus Ihrer alten Abrechnung übernommen, bitte durchsehen");
  });

  it("bietet die Vorlage nur als Knopf an", () => {
    expect(tabelle).toContain('"Unser Vorschlag"');
  });
});

describe("Paketpruefung eines Einzelblatts (#586)", () => {
  const paket = lies("../paketpruefung.tsx");

  it("zaehlt auf einem Einzelblatt keine Probe als 'geht nicht auf'", () => {
    expect(paket).toContain("einzelblatt ? 0 :");
    expect(paket).toContain("Abrechnung einer Einheit");
  });

  it("zeigt den CO2-Anteil des Vermieters, ohne ihn abzuziehen", () => {
    expect(paket).toContain("CO2-Kostenanteil des Vermieters laut Dokument");
    expect(paket).toContain("noch nicht von den Kosten abgezogen");
  });
});
