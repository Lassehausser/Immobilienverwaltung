import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { alsAngabe, betragsmaengel, ersetzteBetraege, mitzuschickendeAngaben } from "../betragsaenderung";
import type { Betragsfrage, Uebernahmeeingabe } from "@/app/anbindung";

/* ===========================================================================
   Issue #654 (ADR 0275, ersetzt die Rueckfrage aus ADR 0236 und #567): ein
   selbst eingetragener Betrag ist ein Lesefehler, ohne Rueckfrage. Nur ein
   Haekchen "seit Vertragsbeginn geaendert" fragt nach dem Tag.
   =========================================================================== */

const eingabe = (kaltmiete: number, bk: number, hk: number, mietanpassungen: unknown[] = []): Uebernahmeeingabe => ({
  mietverhaeltnis: {
    beginn: "2020-01-01",
    ende: "",
    kaltmiete_cent: kaltmiete,
    kaltmieten: [{ gueltig_ab: "2020-01-01", betrag_cent: kaltmiete }],
    vorauszahlungen: [{ gueltig_ab: "2020-01-01", betriebskosten_cent: bk, heizkosten_cent: hk }],
  },
  mietanpassungen,
} as unknown as Uebernahmeeingabe);

const GELESEN = { kaltmiete_cent: 80000, vorauszahlung_betriebskosten_cent: 10000, vorauszahlung_heizkosten_cent: 7000 };

const frage = (feld: Betragsfrage["feld"]): Betragsfrage => ({
  feld, gelesen_cent: 1, eingegeben_cent: 2, fruehestens: "2020-01-02", spaetestens: "2026-10-05",
});

describe("Welche Betraege ersetzt sind, nach der Regel des Servers", () => {
  it("nur die anders eingetragenen, mit der Spanne ab dem Tag nach Beginn", () => {
    const e = ersetzteBetraege(eingabe(85000, 10000, 7000), GELESEN, "2026-10-05");
    expect(e.map((f) => f.feld)).toEqual(["kaltmiete_cent"]);
    expect(e[0]).toMatchObject({ gelesen_cent: 80000, eingegeben_cent: 85000, fruehestens: "2020-01-02", spaetestens: "2026-10-05" });
  });
  it("nichts, wenn nichts gelesen war", () => {
    const leer = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
    expect(ersetzteBetraege(eingabe(85000, 12000, 0), leer, "2026-10-05")).toEqual([]);
  });
  it("die Kaltmiete nicht, wenn ein mitbestaetigtes Schreiben sie aendert", () => {
    const e = ersetzteBetraege(eingabe(85000, 10000, 7000, [{ kaltmiete_neu_cent: 85000 }]), GELESEN, "2026-10-05");
    expect(e).toEqual([]);
  });
});

describe("Was hinausgeht", () => {
  it("ohne Haekchen nichts: dann ein Lesefehler", () => {
    expect(alsAngabe(undefined)).toBeNull();
    expect(alsAngabe({ geaendert: false, tag: "2023-05-01", unbekannt: false })).toBeNull();
  });
  it("Haekchen ohne Tag ist noch keine Angabe, und das sagt die Seite", () => {
    const w = { kaltmiete_cent: { geaendert: true, tag: "", unbekannt: false } };
    expect(alsAngabe(w.kaltmiete_cent)).toBeNull();
    expect(betragsmaengel([frage("kaltmiete_cent")], w)).toHaveLength(1);
  });
  it("„Weiß ich nicht“ geht als geaendert_ab null, ein Tag als der Tag", () => {
    expect(alsAngabe({ geaendert: true, tag: "2023-05-01", unbekannt: true })).toEqual({ geaendert_ab: null });
    expect(alsAngabe({ geaendert: true, tag: "2023-05-01", unbekannt: false })).toEqual({ geaendert_ab: "2023-05-01" });
  });
  it("nur zu Betraegen, die jetzt ersetzt sind", () => {
    const wahlen = {
      kaltmiete_cent: { geaendert: true, tag: "2023-05-01", unbekannt: false },
      vorauszahlung_heizkosten_cent: { geaendert: true, tag: "", unbekannt: true },
    };
    expect(mitzuschickendeAngaben([frage("kaltmiete_cent")], wahlen)).toEqual({ kaltmiete_cent: { geaendert_ab: "2023-05-01" } });
    expect(mitzuschickendeAngaben([], wahlen)).toBeNull();
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("keine Rueckfrage mehr, das Haekchen steht am Feld", () => {
    expect(pruef).not.toContain('f.code === "betrag_frage"');
    expect(pruef).not.toContain("<Betragsfragen");
    expect(pruef).toContain("<BetragGeaendert");
  });
  it("die Angaben gehen mit der Uebernahme hinaus", () => {
    expect(pruef).toContain("mitzuschickendeAngaben(ersetzt, betragsaenderungen)");
    expect(pruef).toContain("{ ...ohneAngaben, ueberschrieben }");
  });
});

/* Issue #653 (ADR 0281): Hinweise an Betraegen ohne eigene Zeile fallen
   nicht mehr still weg. */
describe("Hinweise ohne Zeile", () => {
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("an mitvermieteten Sachen, der sonstigen Miete und den Heizkosten im gemeinsamen Betrag", () => {
    expect(pruef).toContain('/^mietsache\\.\\d+$/.test(b.feld) || b.feld === "sonstige_miete" || b.feld === "vorauszahlung_heizkosten"');
    expect(pruef).toContain("!gezeigt.has(b.feld)");
  });
  it("hinter dem Info-Knopf, wie an jeder Zeile", () => {
    expect(pruef).toContain("<Infohinweis beschriftung={`Warum ${wo} prüfen?`} text={b.text} />");
  });
});
