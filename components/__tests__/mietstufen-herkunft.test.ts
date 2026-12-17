import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { herkunftText } from "../mietverhaeltnisse-erfassung";
import { serverhindernisText } from "@/app/texte/serverhindernisse";

/* ===========================================================================
   Issue #523 (ADR 0236): woher jede Stufe der Kaltmiete und der Vorauszahlung
   stammt, und der Satz zum unbekannten Stichtag.
   =========================================================================== */

describe("Herkunft einer Stufe", () => {
  it("die vier Arten, mit Datum wo eines da ist", () => {
    expect(herkunftText({ art: "vertrag", datum: null })).toBe("laut Vertrag");
    expect(herkunftText({ art: "lesefehler", datum: null })).toBe("als Lesefehler korrigiert");
    expect(herkunftText({ art: "schreiben", datum: "2023-04-01" })).toBe("laut Mieterhöhung vom 01.04.2023");
    expect(herkunftText({ art: "schreiben", datum: null })).toBe("laut Mieterhöhung");
    expect(herkunftText({ art: "hand", datum: "2026-10-05" })).toBe("von Hand eingetragen am 05.10.2026");
    expect(herkunftText(undefined)).toBeNull();
  });
  it("steht an allen vier Stellen der Maske", () => {
    const maske = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
    expect(maske.split("<Erfasst am={s.erfasst_am} herkunft={s.herkunft} fruehestens={s.fruehestens} />").length - 1).toBe(4);
  });
});

describe("Der unbekannte Stichtag", () => {
  it("nennt beide Betraege einzeln und die Spanne", () => {
    const satz = serverhindernisText({
      art: "vorauszahlung_stichtag_offen", mietverhaeltnis: "m1", stufe: "s1",
      betriebskosten_cent: 12000, heizkosten_cent: 8000, frueher_betriebskosten_cent: null, frueher_heizkosten_cent: null,
      fruehestens: "2021-02-01", spaetestens: "2026-10-05", von: "2025-01-01", bis: "2025-12-31",
      antworten: ["ganzer_zeitraum", "ab", "frueher"], ab_von: "2025-01-02", ab_bis: "2025-12-31",
    } as never);
    expect(satz).toContain("Betriebskosten 120,00 EUR, Heizkosten 80,00 EUR");
    expect(satz).toContain("frühestens ab dem 01.02.2021 und spätestens ab dem 05.10.2026");
  });
});
