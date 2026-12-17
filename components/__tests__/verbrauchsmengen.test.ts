import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { eingabenAus, formularAus } from "../verbrauchsmengen";
import { serverhindernisText } from "../../app/texte/serverhindernisse";
import type { Verbrauchsmengenansicht } from "@/app/anbindung";

/* ===========================================================================
   Issue #710 (ADR 0289): selbst abgelesene Wassermengen je Objekt und Jahr.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const ansicht = (teil: Partial<Verbrauchsmengenansicht> = {}): Verbrauchsmengenansicht => ({
  objekt_id: "o1", jahr: 2026, zeitraum: { von: "2026-01-01", bis: "2026-12-31" }, mengen: [], hauptzaehler_liter: null,
  wohnungen: [
    { id: "e1", bezeichnung: "DG", mietverhaeltnisse: [{ id: "m1", beginn: "2020-01-01", ende: null }] },
    { id: "e2", bezeichnung: "EG", mietverhaeltnisse: [{ id: "m2", beginn: "2015-01-01", ende: "2026-03-31" }, { id: "m3", beginn: "2026-04-01", ende: null }] },
  ],
  ...teil,
});

describe("Formular und Liter", () => {
  it("eine Zeile je Einheit, ohne Zeitraum, solange nichts je Mieter gespeichert ist", () => {
    const f = formularAus(ansicht());
    expect(f.e2.getrennt).toBe(false);
    expect(f.e2.zeilen).toHaveLength(1);
  });
  it("je Mieter, auf den Zeitraum zugeschnitten, wenn so gespeichert", () => {
    const f = formularAus(ansicht({ mengen: [
      { einheit_id: "e2", menge_liter: 12500, nutzung_von: "2026-01-01", nutzung_bis: "2026-03-31" },
      { einheit_id: "e2", menge_liter: 30000, nutzung_von: "2026-04-01", nutzung_bis: "2026-12-31" },
    ] }));
    expect(f.e2.getrennt).toBe(true);
    expect(f.e2.zeilen.map((z) => [z.von, z.bis, z.text])).toEqual([["2026-01-01", "2026-03-31", "12,5"], ["2026-04-01", "2026-12-31", "30"]]);
  });
  it("speichert in Litern, 0 als Menge, leer gar nicht, den Hauptzaehler immer mit", () => {
    const f = formularAus(ansicht());
    f.e1.zeilen[0].text = "0";
    const { eingaben, unlesbar } = eingabenAus(f, "45");
    expect(unlesbar).toEqual([]);
    expect(eingaben).toEqual({ mengen: [{ einheit_id: "e1", menge_liter: 0 }], hauptzaehler_liter: 45000 });
    expect(eingabenAus(f, "").eingaben.hauptzaehler_liter).toBeNull();
  });
  it("meldet, was keine Menge ist", () => {
    const f = formularAus(ansicht());
    f.e1.zeilen[0].text = "zwölf";
    expect(eingabenAus(f, "").unlesbar).toEqual(["zwölf"]);
  });
});

describe("Die Wege dorthin", () => {
  it("das Hindernis hat einen Satz und den Weg zur Eingabe", () => {
    expect(serverhindernisText({ art: "verbrauch_ohne_mengen", positionen: ["p1"], einheiten: ["e1", "e2"] })).toContain("2 Einheiten fehlt");
    expect(lies("../hinderniswege.tsx")).toContain("Wassermengen eintragen");
  });
  it("die Hinweise zu Tagen und Hauptzaehler fuehren zur Eingabe", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain('h.art === "verbrauch_nach_tagen" || h.art === "hauptzaehler_abweichung"');
  });
  it("die Seite rechnet nicht um, das tut lib/menge.ts", () => {
    const baustein = lies("../verbrauchsmengen.ts");
    expect(baustein).toContain('from "@/lib/menge"');
    expect(baustein).not.toMatch(/\* ?1000|\/ ?1000/);
  });
});
