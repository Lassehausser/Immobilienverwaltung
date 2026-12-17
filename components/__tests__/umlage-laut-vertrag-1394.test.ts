import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UmlageLautVertrag, vereinbarteNamen } from "../umlage-laut-vertrag";
import type { Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   #1394, Punkt 4 (ADR 0433): Der Pruefbildschirm des Mietvertrags zeigt,
   was der Vertrag zur Umlage vereinbart. Nach Regel 9 (ADR 0306): Art und
   Kostenarten mit Haken, „prüfen“ nur an einem Eintrag ohne Kostenart.
   =========================================================================== */

const zeige = (umlage: Vertragsvorschlag["umlage"]) => renderToStaticMarkup(createElement(UmlageLautVertrag, { umlage }));

const einzeln: Vertragsvorschlag["umlage"] = {
  art: "einzeln",
  kostenarten: [
    { code: "grundsteuer", wortlaut: "Grundsteuer" },
    { code: "versicherung_umlegbar", wortlaut: "Versicherung" },
    { code: "versicherung_gebaeude", wortlaut: "Versicherung" },
  ],
  ohneKostenart: ["Sonstige Kosten laut Anlage"],
};

describe("Umlage laut Vertrag auf dem Pruefbildschirm", () => {
  it("ohne Gelesenes und bei einer Garage kein Abschnitt", () => {
    expect(zeige(null)).toBe("");
    expect(zeige(undefined)).toBe("");
    expect(zeige({ art: null, kostenarten: [], ohneKostenart: [] })).toBe("");
  });

  it("Verweis auf die Verordnung: nur die Art, mit Haken, ohne prüfen", () => {
    const html = zeige({ art: "pauschal", kostenarten: [], ohneKostenart: [] });
    expect(html).toContain("Umlage laut Vertrag");
    expect(html).toContain("Verweis auf die Betriebskostenverordnung");
    expect(html).toContain("sicher gelesen");
    expect(html).not.toContain("prüfen");
    expect(html).not.toContain("Vereinbart");
  });

  it("Einzelliste: Kostenarten in einer Zeile mit Haken, Unzugeordnetes mit prüfen", () => {
    const html = zeige(einzeln);
    expect(html).toContain("Kostenarten einzeln aufgezählt");
    expect(html).toContain("Vereinbart");
    expect(html).toContain("Grundsteuer · Versicherung umlegbar");
    expect(html).toContain("„Sonstige Kosten laut Anlage“");
    expect(html.match(/>prüfen</g)?.length).toBe(1);
    expect(html.match(/sicher gelesen/g)?.length).toBe(2);
  });

  it("kein Stift: vor der Uebernahme gibt es kein Mietverhaeltnis", () => {
    expect(zeige(einzeln)).not.toContain("bearbeiten");
  });

  it("Versicherungsarten, die nicht zur Wahl stehen, fallen weg, jeder Name einmal", () => {
    expect(vereinbarteNamen(einzeln!.kostenarten)).toEqual(["Grundsteuer", "Versicherung umlegbar"]);
    expect(vereinbarteNamen([{ code: "grundsteuer" }, { code: "grundsteuer" }])).toEqual(["Grundsteuer"]);
  });

  it("steht im Pruefbildschirm des Mietvertrags", () => {
    const quelle = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
    expect(quelle).toContain("<UmlageLautVertrag umlage={vorschlag.umlage}");
  });
});
