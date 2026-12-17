import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dokumentstand, zuPruefen } from "../dokumentstand";
import type { Beleg } from "@/app/anbindung";

/* ===========================================================================
   Testlauf 2026-11-02, Dokumentliste.

   Notiz 3 und 1: Die Zahlen an „Alle“ und „offen“ folgen Art und Objekt, und
   offene Dokumente stehen oben. Die Liste zieht React und Next herein;
   geprueft wird dort an der Quelle.

   Notiz 15: Eine alte eigene Abrechnung und ein Mieterhoehungsschreiben, die
   noch ihre Pruefkarte haben, stehen als „zu prüfen“ da, nicht grau als
   „gelesen“.
   =========================================================================== */

const liste = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");

function beleg(teil: Partial<Beleg>): Beleg {
  return { kostenbeleg: false, vom_nutzer_geprueft: false, frueherer_vertrag: false, dokumentart: null, ...teil } as Beleg;
}

describe("Dokumentliste: Zahlen und Reihenfolge", () => {
  it("zaehlt an „Alle“ und „offen“ nur, was Art und Objekt zeigen", () => {
    expect(liste).toContain("alle.filter((b) => passtZu(b, schalter) && (!objektFilter || b.objekt_id === objektFilter))");
    expect(liste).toContain('text="Alle" n={imFilter.length} />');
    expect(liste).toContain("const offen = imFilter.filter(istOffen).length;");
  });

  it("stellt die offenen vor die uebrigen", () => {
    expect(liste).toContain("return [...liste.filter(istOffen), ...liste.filter((b) => !istOffen(b))];");
  });
});

describe("Dokumentliste: was zu pruefen ist", () => {
  it("nimmt eine alte eigene Abrechnung, die nicht im Archiv liegt", () => {
    expect(zuPruefen(beleg({ dokumentart: "eigene_abrechnung" }))).toBe(true);
    expect(dokumentstand(beleg({ dokumentart: "eigene_abrechnung" })).text).toBe("zu prüfen");
  });

  it("laesst eine alte Abrechnung im Archiv und eine gepruefte aus", () => {
    expect(zuPruefen(beleg({ dokumentart: "eigene_abrechnung", abrechnung_im_archiv: true }))).toBe(false);
    expect(zuPruefen(beleg({ dokumentart: "eigene_abrechnung", vom_nutzer_geprueft: true }))).toBe(false);
  });

  it("nimmt ein Mieterhoehungsschreiben, bis es angewendet ist", () => {
    expect(zuPruefen(beleg({ dokumentart: "mietanpassung" }))).toBe(true);
    expect(zuPruefen(beleg({ dokumentart: "mietanpassung", vom_nutzer_geprueft: true }))).toBe(false);
  });

  it("laesst ein Dokument ohne Wirkung grau", () => {
    expect(zuPruefen(beleg({ dokumentart: "informationsblatt" }))).toBe(false);
    expect(dokumentstand(beleg({ dokumentart: "informationsblatt" })).text).toBe("gelesen");
  });
});
