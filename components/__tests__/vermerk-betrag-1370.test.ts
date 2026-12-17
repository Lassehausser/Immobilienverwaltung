import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { betragMoeglich, sacheAusVermerk, vermerkeOhneOffeneSache } from "../mietverhaeltnisse-erfassung";

/* ===========================================================================
   #1370, #1241 Punkt 1: „+ Betrag“ am Vermerk macht daraus eine Sache mit
   Art, Nummer und Bezeichnung des Vermerks. Mit Betrag gespeichert,
   verbraucht der Server den Vermerk (`planeVermerkverbrauch`).
   =========================================================================== */

const garage = { art_code: "garage", bezeichnung: null, anzahl: null, nummer: "4" };
const keller = { art_code: "sonstiges", bezeichnung: "Kellerabteil", anzahl: null, nummer: null };

describe("„+ Betrag“ am Vermerk (#1370)", () => {
  it("übernimmt Art, Nummer und Bezeichnung wortgleich", () => {
    const s = sacheAusVermerk({ ...garage, nummer: "04" });
    expect(s).toMatchObject({ art_code: "garage", nummer: "04", bezeichnung: "", betraege: {}, ausVermerk: true });
    expect(sacheAusVermerk(keller)).toMatchObject({ art_code: "sonstiges", bezeichnung: "Kellerabteil" });
  });
  it("blendet den Vermerk aus, solange seine Zeile offen ist, und nur ihn", () => {
    const mvs = [{ mietsachen: [sacheAusVermerk(garage)] }];
    expect(vermerkeOhneOffeneSache([garage, keller], mvs)).toEqual([keller]);
    expect(vermerkeOhneOffeneSache([garage, keller], [{ mietsachen: [] }])).toEqual([garage, keller]);
  });
  it("zählt einen Vermerk mit Anzahl über 1 herunter, wie der Server", () => {
    const zwei = { ...garage, anzahl: 2 };
    expect(vermerkeOhneOffeneSache([zwei], [{ mietsachen: [sacheAusVermerk(zwei)] }])).toEqual([{ ...zwei, anzahl: 1 }]);
    expect(vermerkeOhneOffeneSache([zwei], [{ mietsachen: [sacheAusVermerk(zwei), sacheAusVermerk(zwei)] }])).toEqual([]);
  });
  /* Pruefung zu #1370: steht dieselbe Sache schon am Mietverhaeltnis, gilt die
     neue am Server nicht als neu, und der Vermerk bliebe stehen. */
  it("bietet „+ Betrag“ nicht an, wenn der Server die Sache nicht als neu sähe", () => {
    const bestand = (nummer: string, art_code = "garage", bezeichnung = "") => ({ schluessel: "s", art_code, bezeichnung, nummer, betraege: {} });
    expect(betragMoeglich(garage, [])).toBe(true);
    expect(betragMoeglich(garage, [bestand("4")])).toBe(false);
    expect(betragMoeglich(garage, [bestand("")])).toBe(false);
    expect(betragMoeglich(garage, [bestand("7")])).toBe(true);
    expect(betragMoeglich({ ...garage, nummer: null }, [bestand("7")])).toBe(false);
    expect(betragMoeglich(keller, [bestand("", "sonstiges", "kellerabteil")])).toBe(false);
    expect(betragMoeglich(keller, [bestand("", "sonstiges", "Dachboden")])).toBe(true);
    expect(betragMoeglich(garage, [{ ...bestand("4"), ausVermerk: true as const }])).toBe(true);
  });
});

/* Pruefung am 2026-11-02 auf localhost:3000: in der Anwendung stand das
   Mietverhaeltnis als Uebersicht, „+ Betrag“ liess nur den Vermerk
   verschwinden. Jetzt oeffnet der Knopf das Formular mit Betragsfeld. */
describe("„+ Betrag“ in der Übersicht", () => {
  const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
  it("öffnet das Mietverhältnis als Formular", () => {
    expect(q).toContain("if (uebersicht) setBearbeitet((b) => new Set(b).add(ziel.schluessel));");
  });
  it("tut nichts, solange an der Einheit gespeichert wird", () => {
    expect(q).toContain("if (!ziel || unterwegs.has(e.id)) return;");
  });
});
