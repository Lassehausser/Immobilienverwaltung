import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { zwischensummeText } from "@/app/texte/zwischensumme";

/* ===========================================================================
   Issue #789, ADR 0319: Zeilen aus einem nicht umlegbaren Abschnitt stehen
   eingeklappt und gehen mit; nach dem Speichern die Zwischensummen vom Blatt
   und der zweite Pruefwert. Die Oberflaeche rechnet keine Summe selbst.
   =========================================================================== */

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const pruefung = { summeCent: 90000, sollCent: 90000, differenzCent: 0, zeilen: 2, ohneKostenart: 0, ohneBetrag: 0 };

describe("Der Satz zur Zwischensumme", () => {
  it("schweigt, wenn sie aufgeht", () => {
    expect(zwischensummeText(pruefung)).toBeNull();
  });
  it("nennt beide Zahlen, ohne Platzhalter und ohne Deutung", () => {
    const t = zwischensummeText({ ...pruefung, summeCent: 85000, differenzCent: 5000 });
    expect(t?.satz).toBe("Zusammen 850,00 EUR, die Abrechnung nennt 900,00 EUR.");
    expect(JSON.stringify(t)).not.toContain("Platzhalter");
  });
  it("nennt Zeilen ohne Betrag", () => {
    expect(zwischensummeText({ ...pruefung, ohneBetrag: 2 })?.satz).toContain("2 Zeilen haben keinen Betrag.");
  });
});

describe("Eingeklappte Zeilen", () => {
  it("klappt nur eine Zeile mit Kostenart ein, die noch niemand geoeffnet hat", () => {
    expect(q).toContain('p.eingeklappt && p.kostenart_code !== "" && !aufgeklappt.has(p.schluessel) ? (');
  });
  it("laesst eine ohne Kostenart offen, weil der Server sie sonst ablehnt", () => {
    expect(q).toContain('{p.eingeklappt && p.kostenart_code === "" ? (');
  });
  it("uebernimmt Abschnitt und Einklappen aus der Vorbelegung", () => {
    expect(q).toContain("eingeklappt: zeile?.eingeklappt === true,");
  });
  it("zeigt nach dem Speichern die Zwischensummen vom Blatt, gerechnet wird nichts", () => {
    expect(q).toContain("setZwischenpruefung(gespeichert.zwischensummenpruefung ?? null);");
    expect(q).toContain("{betragEur(z.betrag_cent)}");
  });
});
