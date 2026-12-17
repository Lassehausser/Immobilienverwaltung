import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PRINZIP_INFO } from "@/app/texte/abrechnungsprinzip";
import { PRINZIP_INFO as AUS_DEM_FORMULAR } from "../objektformular";

/* ===========================================================================
   Issue #1064: die Erklaerung von „Wann bezahlt wurde“ und „Wann die
   Leistung erbracht wurde“ ausfuehrlicher, mit Beispiel, an allen Stellen
   der Frage gleich. Lasse am 2026-10-13: „eine der wichtigsten Erklärungen
   im ganzen Produkt“. Ohne Wertung (ADR 0348, Punkt 3).
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const absaetze = PRINZIP_INFO.split("\n\n");

describe("Erklaerung des Abrechnungsprinzips", () => {
  it("steht an einer Stelle und gilt fuer alle drei Orte der Frage", () => {
    expect(AUS_DEM_FORMULAR).toBe(PRINZIP_INFO);
    expect(lies("../objektformular.tsx")).toContain('from "@/app/texte/abrechnungsprinzip"');
    for (const datei of ["../objektformular.tsx", "../aenderungskarte.tsx"]) {
      expect(lies(datei)).toContain("info={PRINZIP_INFO}");
    }
    /* In der Abrechnung seit dem 2026-10-28 zwei Knoepfe statt einer
       Radiogruppe; die Erklaerung haengt am Info-Knopf selbst. */
    expect(lies("../abrechnungsprinzip-frage.tsx")).toContain("text={PRINZIP_INFO}");
  });

  /* Seit #1784 (Notiz 40, Nico am 2026-11-18): zwei Saetze und ein
     Beispiel statt vier Absaetzen. Die Sonderregeln stehen nicht mehr da. */
  it("ist kurz: ein Satz, dann das Beispiel", () => {
    expect(absaetze).toHaveLength(2);
    expect(absaetze[0]).toBe("Die Wahl legt fest, in welchem Abrechnungsjahr eine Rechnung zählt: im Jahr der Zahlung oder im Jahr der Leistung.");
    expect(absaetze[1]?.startsWith("Beispiel:")).toBe(true);
  });

  it("hat ein Beispiel, das beide Antworten an demselben Fall zeigt", () => {
    const beispiel = absaetze.find((a) => a.startsWith("Beispiel:"));
    expect(beispiel).toBeDefined();
    expect(beispiel).toContain("Nach „Wann bezahlt wurde“");
    expect(beispiel).toContain("nach „Wann die Leistung erbracht wurde“");
  });

  it("nennt im Beispiel nur feste Angaben, keinen errechneten Anteil", () => {
    /* Die Oberflaeche rechnet nie (Regel 3). Der einzige Betrag ist der der
       Rechnung; wie viel nach Tagen in jedes Jahr faellt, steht nicht da. */
    const betraege = PRINZIP_INFO.match(/\d{1,3}(?:\.\d{3})*,\d{2} EUR/g) ?? [];
    expect(new Set(betraege)).toEqual(new Set(["600,00 EUR"]));
    expect(PRINZIP_INFO).not.toMatch(/Hälfte|Prozent|%/);
  });

  it("wertet nicht und empfiehlt nichts (ADR 0348)", () => {
    expect(PRINZIP_INFO).not.toMatch(/häufig|üblich|meist|empfehl|besser|einfacher|Bitte/i);
  });

  it("der Infotext zeigt Leerzeilen als Absaetze", () => {
    expect(absaetze.length).toBeGreaterThan(1);
    expect(lies("../feld.tsx")).toContain("whitespace-pre-line");
  });
});
