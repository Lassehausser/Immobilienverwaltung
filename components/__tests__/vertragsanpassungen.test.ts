import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anfangsform, anpassungsmaengel, bestaetigungen } from "../vertragsanpassungen";
import type { Vertragsanpassung } from "@/app/anbindung";

/* ===========================================================================
   Issue #472, Teil 3: Mieterhoehungen unter dem Vertrag, bestaetigt mit ihm
   (ADR 0226).
   =========================================================================== */

const schreiben = (teil: Partial<Vertragsanpassung> = {}): Vertragsanpassung => ({
  beleg_id: "e1",
  anlass: "mieterhoehung",
  schreiben_datum: "2019-05-02",
  gilt_ab: "2019-08-01",
  stichtag_aus_schreiben: false,
  stichtag_satz: null,
  nur_bestaetigung: false,
  neu: { kaltmiete_cent: 34000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  betrag_fehlt: false,
  unveraendert: null,
  alt_laut_blatt: { kaltmiete_cent: 30000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  erhoehung_cent: 4000,
  zeichen: { anschrift: true, empfaenger: true, empfaenger_genau: true, datum: true },
  satz: "Anschrift, Empfänger und Datum passen zu diesem Vertrag.",
  vorbelegt: true,
  zustimmung: "nicht_noetig",
  angewendet: false,
  befunde: [],
  ...teil,
});

describe("Wie ein Schreiben anfaengt", () => {
  it("vorbelegt heisst angehakt, mit Datum und Betraegen aus dem Blatt", () => {
    const f = anfangsform(schreiben());
    expect(f.an).toBe(true);
    expect(f.gilt_ab).toBe("2019-08-01");
    expect(f.betraege.kaltmiete_cent).toBe("340,00");
    expect(f.betraege.vorauszahlung_betriebskosten_cent).toBe("");
  });
  it("nicht vorbelegt oder schon angewendet heisst ohne Haken", () => {
    expect(anfangsform(schreiben({ vorbelegt: false })).an).toBe(false);
    expect(anfangsform(schreiben({ angewendet: true })).an).toBe(false);
  });
});

describe("Was mit dem Vertrag mitgeht", () => {
  it("nur die angehakten, mit den Werten aus dem Formular", () => {
    const liste = [schreiben(), schreiben({ beleg_id: "e2", vorbelegt: false })];
    const formen = { e1: { ...anfangsform(liste[0]), betraege: { kaltmiete_cent: "345,00" } }, e2: anfangsform(liste[1]) };
    expect(bestaetigungen(liste, formen)).toEqual([
      { beleg_id: "e1", gilt_ab: "2019-08-01", kaltmiete_neu_cent: 34500, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null },
    ]);
  });
});

describe("Was vor dem Uebernehmen fehlt", () => {
  it("ein Datum, wenn das Schreiben keines nennt", () => {
    const a = schreiben({ gilt_ab: null });
    expect(anpassungsmaengel([a], { e1: { ...anfangsform(a), an: true } })).toEqual([
      "Schreiben vom 02.05.2019: Ab wann gilt die neue Miete? Bitte das Datum eintragen.",
    ]);
  });
  it("ein Betrag, wenn keiner in Euro gelesen ist", () => {
    const a = schreiben({ betrag_fehlt: true, neu: { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null } });
    expect(anpassungsmaengel([a], { e1: { ...anfangsform(a), an: true } })).toEqual([
      "Schreiben vom 02.05.2019: Bitte den neuen Betrag in Euro eintragen.",
    ]);
  });
  it("nichts bei einem Schreiben ohne Haken", () => {
    const a = schreiben({ gilt_ab: null, vorbelegt: false });
    expect(anpassungsmaengel([a], { e1: anfangsform(a) })).toEqual([]);
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("die Uebernahme schickt die angehakten mit", () => {
    expect(pruef).toContain("mietanpassungen: anpassungen.length > 0 ? bestaetigungen(anpassungen, anpassungsformen) : null,");
  });
  it("der Hinweis am Schreiben nennt den Weg ueber den Vertrag zuerst", () => {
    /* Seit dem 2026-10-12 in zwei Saetzen (#922, Notiz 17). */
    expect(pruef).toContain("Passt es zu einem\n        Vertrag, wird es mit ihm übernommen, sonst finden Sie es später unter\n        „Dokumente“.");
  });
});
