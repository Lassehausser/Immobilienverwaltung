import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { doppelbefundText, offeneDoppelbefunde } from "../texte/doppelbefund";
import type { Abrechnung, Abrechnungsposition } from "../anbindung";

/* ===========================================================================
   Der Doppelbefund der Abrechnung hat einen Ort und einen Weg heraus.

   ADR 0178, Issue #285: der Befund steht ueber der Positionstabelle, nennt
   seine Positionen und verschwindet von selbst, sobald eine davon nicht mehr
   umgelegt wird. Der Satz behauptet nicht, es sei dieselbe Rechnung.
   =========================================================================== */

function position(id: string, belegId: string, umlagefaehig = true): Abrechnungsposition {
  return {
    id, beleg_id: belegId, kostenart_code: "grundsteuer", kostenart: "Grundsteuer", lieferant: "Stadt",
    leistungszeitraum_von: "2026-01-01", leistungszeitraum_bis: "2026-12-31", betrag_cent: 100000,
    umlageschluessel: umlagefaehig ? "wohnflaeche" : "nicht_umlagefaehig", umlagefaehig, geprueft: true,
  };
}

function abrechnung(positionen: Abrechnungsposition[]): Abrechnung {
  return {
    id: "o:2026", lauf_schritt: null, objekt_id: "o", objekt_bezeichnung: "Objekt", anzahl_einheiten: 2,
    zeitraum_von: "2026-01-01", zeitraum_bis: "2026-12-31", status: "entwurf", abgeschlossen: false, positionen,
    doppelbefunde: [{ kostenartId: "grundsteuer", betragCent: 100000, positionen: ["p1", "p2"], belege: ["b1", "b2"] }],
    umlagefaehig_gesamt_cent: 0, vorwegabzug_gesamt_cent: 0,
  };
}

describe("Ein Doppelbefund", () => {
  it("steht, solange beide Positionen umgelegt werden", () => {
    const offen = offeneDoppelbefunde(abrechnung([position("p1", "b1"), position("p2", "b2")]));
    expect(offen).toHaveLength(1);
    expect(offen[0].positionen.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("geht von selbst, sobald eine Position nicht mehr umgelegt wird", () => {
    expect(offeneDoppelbefunde(abrechnung([position("p1", "b1"), position("p2", "b2", false)]))).toHaveLength(0);
  });

  it("behauptet nicht, es sei dieselbe Rechnung, und sperrt nichts", () => {
    const { titel, satz } = doppelbefundText(
      { kostenartId: "grundsteuer", betragCent: 100000, positionen: ["p1", "p2"], belege: ["b1", "b2"] },
      [position("p1", "b1"), position("p2", "b2")],
    );
    expect(titel).toBe("2-mal 1.000,00 EUR für Grundsteuer");
    expect(satz).toContain("kann dieselbe Rechnung sein");
    expect(satz).toContain("oder zwei, die wirklich gleich sind");
    expect(satz).not.toMatch(/gesperrt|Sperre|nicht möglich/);
  });
});

describe("Der Ort des Befunds", () => {
  const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

  /* Bis zum 2026-11-09 an zwei Stellen; die Seite der Abrechnung leitet
     seither in den Lauf. */
  it("ist die Positionstabelle im Schritt „Kosten“", () => {
    for (const seite of ["../(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx"]) {
      const quelle = lies(seite);
      expect(quelle).toContain("<Doppelbefunde");
      expect(quelle.indexOf("<Doppelbefunde")).toBeLessThan(quelle.indexOf("<Positionstabelle"));
    }
  });
});
