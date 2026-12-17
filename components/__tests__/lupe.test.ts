import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lupenausschnitt, namenAnDerStelle, type Rahmen } from "../blattpruefer";

/* ===========================================================================
   Die Rechnung am Dokument pruefen (ADR 0252, Issue #585): Lupe, breite
   Seite, Knopf "Dokument vergroessern", Feld und Stelle verbunden.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const A4 = 842 / 595;

const rahmen = (schluessel: string, beschriftung: string, links = 60, oben = 40): Rahmen => ({
  schluessel,
  beschriftung,
  seite: 1,
  kasten: { links, oben, breite: 12, hoehe: 1.5 },
  zustand: "klar",
});

describe("Lupe", () => {
  it("vergroessert eine kleine Stelle, hoechstens vierfach", () => {
    const a = lupenausschnitt({ links: 60, oben: 40, breite: 5, hoehe: 1.5 }, A4);
    // 5 % breit plus 1,5 % Luft je Seite = 8 %, vierfach = 32 %.
    expect(a.w).toBe(8);
    expect(a.breite).toBe(32);
  });

  it("vergroessert eine breite Stelle mindestens anderthalbfach, aber nie breiter als die Seite", () => {
    const a = lupenausschnitt({ links: 5, oben: 10, breite: 80, hoehe: 3 }, A4);
    expect(a.breite).toBeLessThanOrEqual(96);
    expect(a.links).toBeGreaterThanOrEqual(0);
    expect(a.links + a.breite).toBeLessThanOrEqual(100);
  });

  it("bleibt innerhalb der Seite, auch an ihrem Rand", () => {
    const rechts = lupenausschnitt({ links: 90, oben: 50, breite: 9, hoehe: 1 }, A4);
    expect(rechts.links + rechts.breite).toBeLessThanOrEqual(98);
    const links = lupenausschnitt({ links: 0, oben: 50, breite: 9, hoehe: 1 }, A4);
    expect(links.x).toBe(0);
    expect(links.links).toBeGreaterThanOrEqual(2);
  });

  it("steht unter der Stelle, wenn darunter Platz ist, sonst darueber", () => {
    expect(lupenausschnitt({ links: 50, oben: 20, breite: 10, hoehe: 2 }, A4).unten).toBe(true);
    expect(lupenausschnitt({ links: 50, oben: 90, breite: 10, hoehe: 2 }, A4).unten).toBe(false);
  });

  it("hat das Seitenverhaeltnis des Ausschnitts, nicht das der Seite", () => {
    const a = lupenausschnitt({ links: 50, oben: 20, breite: 10, hoehe: 2 }, 2);
    // 13 % breit, 3,6 % hoch, auf einer Seite doppelt so hoch wie breit.
    expect(a.verhaeltnis).toBe(`${13} / ${3.6 * 2}`);
  });
});

describe("Mehrere Felder auf einer Stelle", () => {
  it("nennt den gezeigten zuerst und die uebrigen danach", () => {
    const brutto = rahmen("bruttobetrag", "Gesamtbetrag");
    const netto = rahmen("nettobetrag", "Nettobetrag");
    const zahl = rahmen("zahlbetrag", "Zahlbetrag");
    const datum = rahmen("rechnungsdatum", "Rechnungsdatum", 10, 10);
    expect(namenAnDerStelle(netto, [brutto, netto, zahl, datum])).toEqual(["Nettobetrag", "Gesamtbetrag", "Zahlbetrag"]);
    expect(namenAnDerStelle(datum, [brutto, netto, zahl, datum])).toEqual(["Rechnungsdatum"]);
  });

  it("zaehlt eine Stelle auf einer anderen Seite nicht mit", () => {
    const eins = rahmen("bruttobetrag", "Gesamtbetrag");
    const zwei = { ...rahmen("zahlbetrag", "Zahlbetrag"), seite: 2 };
    expect(namenAnDerStelle(eins, [eins, zwei])).toEqual(["Gesamtbetrag"]);
  });
});

describe("An der Quelle", () => {
  const seite = lies("../rechnungsmaske.tsx");
  const blatt = lies("../blattpruefer.tsx");
  const css = lies("../../app/globals.css");

  it("die Upload-Karte steht mittig", () => {
    expect(seite).toContain('<div className="mx-auto max-w-[760px]">');
  });

  it("die Pruefseite einer Rechnung ist breit, ausser in der Fokusansicht", () => {
    expect(seite).toContain('"pruefraster pruefbreit mt-a5"');
    expect(css).toContain('html:not([data-fokus="an"]):has(.pruefbreit) {');
  });

  it("der Knopf heisst \"Dokument vergroessern\"", () => {
    expect(blatt).toContain('"Dokument vergrößern"');
    expect(blatt).toContain('"Normale Ansicht"');
    expect(blatt).not.toContain('"Fokusansicht beenden"');
  });

  it("die Rechnung zeigt die Lupe, und die Kopffelder sind mit ihren Stellen verbunden", () => {
    expect(seite).toMatch(/onNeuLaden=\{neuLaden\}\s+lupe\s+\/>/);
    /* Seit ADR 0306 je Angabe in `zelle`; die Positionen sind nicht
       verbunden, leeren die Markierung aber seit dem 2026-10-28 (`leert`).
       Ausnahme seit #1407: die Kostenzeile des Messdienstes. */
    expect(seite).toContain('a.k.startsWith("position.") ? positionsstelle(a.k) : verbunden(a.k)');
    for (const s of ["lieferant", "rechnungsnummer", "rechnungsdatum", "bruttobetrag"]) {
      expect(seite, s).toContain(`k: "${s}",`);
    }
  });
});
