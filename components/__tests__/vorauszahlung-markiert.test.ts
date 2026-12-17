import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { alsEingabe, ausBestand, stehtZu, VORAUSZAHLUNG_FEHLT } from "@/components/mietverhaeltnisse-erfassung";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Issue #917, ADR 0320: Im Schritt Mieter wird die Vorauszahlung nur
   markiert, nicht verlangt. Das Feld steht von Anfang an da, auch ohne
   Stufe; die Karte bleibt offen, solange sie fehlt, und klappt nie waehrend
   des Tippens zu. Kein Platzhalter wird erzwungen.
   =========================================================================== */

const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");

const objekt = (vorauszahlungen: unknown[]) => ({
  id: "o1",
  einheiten: [{
    id: "e1", wird_vermietet: true,
    mietverhaeltnisse: [{
      id: "m1", einheit_id: "e1", beleg_id: null, beginn: "1982-10-01", ende: null,
      hauptmieter: { vorname: "A", nachname: "B", iban: null, email: null, telefon: null },
      mieter: [], kaltmiete_cent: 50000, kaltmieten: [], mietsachen: [], kaution_cent: 0,
      vorauszahlungen, personenzahlen: [],
    }],
  }],
}) as unknown as Objekt;

describe("Ein Mietverhaeltnis ohne Vorauszahlung", () => {
  it("bekommt eine leere Stufe, damit das Feld von Anfang an dasteht", () => {
    const [m] = ausBestand(objekt([]))["e1"];
    expect(m.vorauszahlungen).toHaveLength(1);
    expect(m.vorauszahlungen[0].a).toBe("");
  });
  it("die leere Stufe geht beim Speichern nicht mit: kein Platzhalter", () => {
    const [m] = ausBestand(objekt([]))["e1"];
    expect(alsEingabe(m).vorauszahlungen).toEqual([]);
  });
  it("eine gespeicherte Stufe bleibt, wie sie ist", () => {
    const [m] = ausBestand(objekt([{ id: "v1", gueltig_ab: "1982-10-01", betriebskosten_cent: 0, heizkosten_cent: 0 }]))["e1"];
    expect(m.vorauszahlungen).toHaveLength(1);
    expect(m.vorauszahlungen[0].a).toBe("0,00");
  });
});

describe("Markiert, nicht verlangt", () => {
  it("die Vorauszahlung ist kein offenes Pflichtfeld mehr", () => {
    expect(q).not.toContain("offen.push(`vorauszahlung-${m.schluessel}`)");
    expect(q).not.toContain("vorauszahlungPflicht");
    expect(q).not.toContain("Ohne Vorauszahlung kann die Abrechnung nicht rechnen");
  });
  it("die Marke steht von Anfang an am ersten Feld, taupe, mit dem Satz", () => {
    expect(q).toContain('ton={si === 0 && vorauszahlungFehlt(m) ? "pruefen" : undefined}');
    expect(q).toContain("hilfe={si === 0 && vorauszahlungFehlt(m) ? VORAUSZAHLUNG_FEHLT : undefined}");
    expect(VORAUSZAHLUNG_FEHLT.split(". ").length).toBeLessThanOrEqual(2);
  });
  it("nur in der Einrichtung", () => {
    expect(q).toContain('const vorauszahlungFehlt = (m: MvForm) => umfang === "einrichtung" &&');
  });
});

describe("Die Karte", () => {
  /* Bis zum 2026-10-09 hielt die fehlende Vorauszahlung die Karte offen.
     Seit ADR 0328 (Punkt 3) steht ein Mietverhaeltnis aus einem Vertrag
     zugeklappt, sobald keine Pflichtangabe fehlt; die Vorauszahlung ist
     keine (ADR 0320). Die Marke bleibt am Feld. */
  it("haelt eine Karte aus einem Vertrag nicht mehr offen (ADR 0328)", () => {
    const [m] = ausBestand(objekt([]))["e1"];
    const ausVertrag = { ...m, beleg_id: "b1" };
    expect(stehtZu(ausVertrag, { aufgeklappt: new Set(), angefasst: new Set(), gesucht: false })).toBe(true);
    expect(q).not.toContain("!vorauszahlungFehlt(m);");
  });
  it("klappt nicht von selbst zu, wenn in dieser Sitzung an ihr geaendert wurde", () => {
    const [m] = ausBestand(objekt([]))["e1"];
    expect(stehtZu({ ...m, beleg_id: "b1" }, { aufgeklappt: new Set(), angefasst: new Set(["m1"]), gesucht: false })).toBe(false);
    expect(q).toContain("!z.angefasst.has(m.schluessel)");
    expect(q.match(/\n    merke\(mvSchluessel\);\n/g)?.length).toBe(7);
  });
});
