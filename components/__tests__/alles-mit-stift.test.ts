import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abrechnungseingabe, betragsfeld, eingabetext, eingabewert } from "../abrechnungspruefung";
import type { Abrechnungsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   2026-10-06, Rueckmeldung des Projektinhabers: "Alle Felder in dem
   Betriebskosten-Prüfscreen müssen mit einem Stift versehen und bearbeitbar
   sein." Die Miteigentumsanteile und die Betraege der Kostenarten haben
   seitdem ein Feld; Absender, Anschrift und Einheit einen Stift, der dorthin
   fuehrt, wo sie entschieden werden.
   =========================================================================== */

const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");

describe("Jede Kopfangabe traegt einen Stift", () => {
  it("Absender, Anschrift und Einheit fuehren an ihre Stelle", () => {
    expect(karte).toContain('fehltfelder: ["absender"], ziel: "absender" }');
    expect(karte).toContain('ziel: "objekt",');
    expect(karte).toContain('form: "text", ziel: "einheit",');
    expect(karte).toContain("name={`einheit-${beleg.id}`}");
  });
  it("die Miteigentumsanteile haben ein Feld", () => {
    expect(karte).toContain('eingabe: "anteil", feld: "miteigentumsanteile_gesamt_zehntausendstel"');
    expect(karte).toContain('eingabe: "anteil", feld: "miteigentumsanteil_einheit_zehntausendstel"');
  });
});

describe("Anteil als Text und zurueck", () => {
  it("liest Zehntausendstel ohne Rechnen mit Kommazahlen", () => {
    expect(eingabewert("anteil", "207,5")).toEqual({ wert: 2075000, lesbar: true });
    expect(eingabewert("anteil", "1.000")).toEqual({ wert: 10000000, lesbar: true });
    expect(eingabewert("anteil", "0,0001")).toEqual({ wert: 1, lesbar: true });
    expect(eingabewert("anteil", "1,23456").lesbar).toBe(false);
    expect(eingabewert("anteil", "abc").lesbar).toBe(false);
  });
  it("schreibt den gelesenen Wert so, wie er zurueckgelesen wird", () => {
    expect(eingabetext("anteil", 2075000)).toBe("207,5");
    expect(eingabewert("anteil", eingabetext("anteil", 10000000)).wert).toBe(10000000);
  });
});

describe("Betrag einer Kostenart", () => {
  const v = (p: { betrag_einheit_cent: number | null; gesamt_cent: number | null }) => ({
    gesamtflaeche_hundertstel: null, personen_gesamt_hundertstel: null, einheiten_gesamt: null, bezugsgroesse_einheit_hundertstel: null,
    vorauszahlung_cent: null, saldo_cent: null, erstellt_am: null,
    positionen: [{ kostenart_text: "Wasser", kostenart_code: null, schluessel_text: null, schluessel: null, grundanteil_hundertstel: null,
      bezugsgroesse_einheit_text: null, bezugsgroesse_gesamt_text: null, ...p }],
  }) as unknown as Abrechnungsvorschlag;
  const stand = (betrag?: string) => ({ objektId: "o1", einheitId: "", von: "2024-01-01", bis: "2024-12-31", angesehen: true,
    formular: [{ kostenartCodes: [], schluessel: "", ...(betrag !== undefined ? { betrag } : {}) }] });

  it("aendert den Anteil der Einheit, sonst den fuer das Objekt", () => {
    expect(betragsfeld({ betrag_einheit_cent: 100, gesamt_cent: 900 })).toBe("betrag_einheit_cent");
    expect(betragsfeld({ betrag_einheit_cent: null, gesamt_cent: 900 })).toBe("gesamt_cent");
    expect(betragsfeld({ betrag_einheit_cent: null, gesamt_cent: null })).toBe("betrag_einheit_cent");
  });
  it("schickt den eingetragenen Betrag statt des gelesenen", () => {
    const e = abrechnungseingabe(v({ betrag_einheit_cent: 10000, gesamt_cent: 90000 }), stand("412,50"));
    expect(e.positionen[0].betrag_einheit_cent).toBe(41250);
    expect(e.positionen[0].gesamt_cent).toBe(90000);
    const o = abrechnungseingabe(v({ betrag_einheit_cent: null, gesamt_cent: 90000 }), stand("-12,00"));
    expect(o.positionen[0].gesamt_cent).toBe(-1200);
  });
  it("laesst den gelesenen stehen, ohne Eintrag oder bei Unlesbarem", () => {
    expect(abrechnungseingabe(v({ betrag_einheit_cent: 10000, gesamt_cent: null }), stand()).positionen[0].betrag_einheit_cent).toBe(10000);
    expect(abrechnungseingabe(v({ betrag_einheit_cent: 10000, gesamt_cent: null }), stand("zwölf")).positionen[0].betrag_einheit_cent).toBe(10000);
  });
});
