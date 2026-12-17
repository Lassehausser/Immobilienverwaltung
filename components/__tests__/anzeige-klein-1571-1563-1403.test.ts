import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { belegOffen, type Beleg } from "@/app/anbindung";

/* ===========================================================================
   Drei Anzeigehaelften, deren Server am 2026-11-12 auf main kam:
   #1571 Versandweg freiwillig (ADR 0494), #1563 Leerstand, Rundung und
   Uebriges als eigene Zeilen, #1403 die Aufstellung am Beleg (ADR 0492).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("#1571 Versandweg freiwillig", () => {
  const s = lies("../abrechnung-an-mieter.tsx");
  it("am Weg kein Pflichtzeichen, Eintragen nur am Datum gesperrt", () => {
    expect(s).not.toMatch(/beschriftung="Wie"\s+pflicht/);
    expect(s).toContain("disabled={laeuft !== null || !versand.tag}");
  });
  it("die leere Wahl geht als null, nie als leerer Text", () => {
    expect(s).toContain("versandweg: weg || null");
  });
  it("der Nachbau lehnt den leeren Text ab wie der Server", () => {
    expect(lies("../../app/anbindung/mock.ts")).toContain('throw absage("rumpf_ungueltig", "anfrage_ungeformt", {}, "versandweg")');
  });
});

describe("#1563 Leerstand, Rundung und Uebriges", () => {
  const s = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx");
  it("je eine Zeile, nur wenn der Server sie schickt", () => {
    expect(s).toContain('a.leerstandCent !== undefined ? (');
    expect(s).toContain('titel="Leerstand"');
    expect(s).toContain('a.rundungCent !== undefined ? (');
    expect(s).toContain('titel="Rundung"');
  });
  it("Uebriges nur, wenn nicht 0", () => {
    expect(s).toContain("{a.uebrigesCent ? (");
    expect(s).toContain('titel="Übriges"');
  });
  it("die Summe bleibt, die Seite rechnet nicht", () => {
    expect(s).toContain("betrag={betragEur(a.vermieterCent)}");
  });
});

describe("#1403 Aufstellung am Beleg", () => {
  const beleg = (aufstellung?: boolean) => ({
    objekt_id: "o1",
    lieferant: "Lieferant",
    rechnungsdatum: null,
    bruttobetrag_cent: 0,
    positionen: [],
    ...(aufstellung === undefined ? {} : { aufstellung }),
  }) as unknown as Beleg;

  it("ohne Aufstellung fehlt das Rechnungsdatum", () => {
    expect(belegOffen(beleg())).toContain("Rechnungsdatum");
    expect(belegOffen(beleg(false))).toContain("Rechnungsdatum");
  });
  it("eine Aufstellung am Beleg braucht kein Datum, in jeder Liste", () => {
    expect(belegOffen(beleg(true))).not.toContain("Rechnungsdatum");
  });
  it("die Maske darf es weiter aus der Vorbelegung geben", () => {
    expect(belegOffen(beleg(false), { aufstellung: true })).not.toContain("Rechnungsdatum");
  });
  it("die Maske kennt es auch beim Wiederoeffnen", () => {
    const m = lies("../rechnungsmaske.tsx");
    expect(m).toContain("useState(beleg?.aufstellung === true)");
    expect(m).toContain("aufstellung={aufstellung || beleg.aufstellung === true}");
  });
});
