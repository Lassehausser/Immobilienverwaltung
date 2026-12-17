import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { aufgabenBilden } from "@/components/start-uebersicht";
import { aenderungAufgabe, vorauszahlungText } from "@/app/texte/vorauszahlungsaenderung";
import type { Objekt, Vorauszahlungsaenderung } from "@/app/anbindung";

/* ===========================================================================
   Issue #865, ADR 0325: Die neue Vorauszahlung aus einer eigenen Abrechnung.
   Der Server sagt, was ist; die Seite zeigt es, laesst Tag und Betraege
   aendern und traegt erst auf den Klick des Vermieters ein. Offene stehen als
   Aufgabe auf der Zentrale, damit eine ohne Karte uebernommene Abrechnung
   ihre Aenderung nicht verliert.
   =========================================================================== */

const abschnitt = readFileSync(new URL("../vorauszahlungsaenderung.tsx", import.meta.url), "utf8");
const pruefung = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
const dokument = readFileSync(new URL("../../app/(anwendung)/dokumente/[id]/page.tsx", import.meta.url), "utf8");
const start = readFileSync(new URL("../../app/(anwendung)/start/page.tsx", import.meta.url), "utf8");

const aenderung = (teil: Partial<Vorauszahlungsaenderung> = {}): Vorauszahlungsaenderung => ({
  beleg_id: "a1", stand: "vorschlag", gilt_ab: "2025-08-01",
  neu: { betriebskosten_cent: 24000, heizkosten_cent: null },
  alt_laut_blatt: { betriebskosten_cent: 20000, heizkosten_cent: null },
  bisher: { betriebskosten_cent: 20000, heizkosten_cent: null },
  fundstelle: null, objekt_id: "o1", einheit_id: "e1", mietverhaeltnis_id: "m1", waehlbar: ["m1"],
  satz: "Ab dem 01.08.2025: 240 € auf die Betriebskosten Vorauszahlung im Monat, laut Abrechnung.",
  hinweise: [], mietanpassung_id: null, ...teil,
});

const objekte = [{
  id: "o1", bezeichnung: "Testobjekt",
  einheiten: [{ id: "e1", bezeichnung: "EG links", mietverhaeltnisse: [{ id: "m1", hauptmieter: { vorname: "Maria", nachname: "Schulz" } }] }],
}] as unknown as Objekt[];

describe("Die Saetze", () => {
  it("nennen nur, was das Blatt nennt", () => {
    expect(vorauszahlungText({ betriebskosten_cent: 24000, heizkosten_cent: null })).toBe("240,00 EUR Betriebskosten");
    expect(vorauszahlungText({ betriebskosten_cent: 24000, heizkosten_cent: 8000 })).toBe("240,00 EUR Betriebskosten und 80,00 EUR Heizkosten");
  });
});

describe("Die Aufgabe auf der Zentrale", () => {
  const bilden = (v: Vorauszahlungsaenderung[]) => aufgabenBilden({
    objekte, belege: [], abrechnungen: [], zustimmungen: [], vorauszahlungsaenderungen: v, fristen: {}, lueckenZahl: 0,
    onLuecken: () => undefined, onErstesMv: () => undefined,
  }).aufgaben.filter((a) => a.schluessel.startsWith("vorauszahlung-"));

  it("ein Vorschlag nennt Mieter, Einheit, Objekt, Betrag und Tag und fuehrt zum Dokument", () => {
    const [a] = bilden([aenderung()]);
    expect(a.titel).toBe("Neue Vorauszahlung eintragen");
    expect(a.text).toBe("Maria Schulz, EG links, Testobjekt: 240,00 EUR Betriebskosten im Monat ab 01.08.2025, laut Abrechnung.");
    expect(a.href).toBe("/dokumente/a1");
    expect(a.objektId).toBe("o1");
  });
  it("eine Aufgabe sagt, dass das Mietverhaeltnis zu waehlen ist", () => {
    const t = aenderungAufgabe(aenderung({ stand: "aufgabe", mietverhaeltnis_id: null }), new Map());
    expect(t.titel).toBe("Neue Vorauszahlung: Mietverhältnis wählen");
  });
  it("ohne offene keine Aufgabe", () => {
    expect(bilden([])).toHaveLength(0);
  });
  it("die Zentrale laedt die Liste", () => {
    expect(start).toContain("api().vorauszahlungsaenderungenLesen()");
    expect(start).toContain("vorauszahlungsaenderungen: aenderungen");
  });
});

describe("Der Abschnitt", () => {
  it("traegt nur auf den Klick ein, mit von_hand bei einer Aufgabe", () => {
    expect(abschnitt).toContain("api().vorauszahlungsaenderungBestaetigen(v.beleg_id, eingabe)");
    expect(abschnitt).toContain('if (v.stand === "aufgabe") eingabe.von_hand = true;');
  });
  it("schickt Tag und Betraege nur, wenn sie geaendert werden", () => {
    expect(abschnitt).toMatch(/if \(aendern\) \{[\s\S]*eingabe\.gilt_ab = giltAb;/);
  });
  it("kennt keinen Knopf zum Verwerfen (ADR 0325, offener Punkt)", () => {
    expect(abschnitt).not.toMatch(/Nicht eintragen|Verwerfen/);
  });
  it("steht vor der Uebernahme unter den Angaben, danach oben", () => {
    expect(pruefung).toMatch(/\{!uebernommen && aenderung \? \([\s\S]{0,300}<VorauszahlungsaenderungAbschnitt/);
    expect(pruefung).toContain("{uebernommen && aenderung ? <VorauszahlungsaenderungAbschnitt");
  });
  it("steht auf der Seite einer geprueften Abrechnung, solange sie offen ist", () => {
    expect(dokument).toContain("alle.find((v) => v.beleg_id === id)");
    expect(dokument).toContain("{abrechnungGeprueft && aenderung ? (");
  });
});
