import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anwendungsangaben } from "../anpassungspruefung";

/* ===========================================================================
   Issue #469, Belegseite einer Mieterhoehung nach ADR 0226: was beim Anwenden
   mitgeht, und was an der Quelle stehen muss.
   =========================================================================== */

const gelesen = {
  gilt_ab: "2026-11-01",
  neu: { kaltmiete_cent: 68000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
};
const unveraendert = { kaltmiete_cent: "680,00", vorauszahlung_betriebskosten_cent: "", vorauszahlung_heizkosten_cent: "" };

describe("Was beim Anwenden mitgeht", () => {
  it("nichts, wenn der Vermieter nichts geaendert hat: dann gilt das Gelesene", () => {
    expect(anwendungsangaben(gelesen, { gilt_ab: "2026-11-01", betraege: unveraendert })).toEqual({});
  });

  it("das Datum, wenn das Schreiben keines nennt", () => {
    expect(anwendungsangaben({ ...gelesen, gilt_ab: null }, { gilt_ab: "2026-12-01", betraege: unveraendert }))
      .toEqual({ gilt_ab: "2026-12-01" });
  });

  it("einen berichtigten Betrag in Cent", () => {
    expect(anwendungsangaben(gelesen, { gilt_ab: "2026-11-01", betraege: { ...unveraendert, kaltmiete_cent: "690,00" } }))
      .toEqual({ kaltmiete_neu_cent: 69000 });
  });

  it("einen Betrag, der nicht gelesen war, etwa aus einem Schreiben in Mark", () => {
    const inMark = { gilt_ab: "2026-11-01", neu: { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null } };
    expect(anwendungsangaben(inMark, { gilt_ab: "2026-11-01", betraege: { ...unveraendert, kaltmiete_cent: "350,00" } }))
      .toEqual({ kaltmiete_neu_cent: 35000 });
  });

  it("null fuer einen geleerten Betrag: der bleibt dann, wie er ist", () => {
    expect(anwendungsangaben(gelesen, { gilt_ab: "2026-11-01", betraege: { ...unveraendert, kaltmiete_cent: "" } }))
      .toEqual({ kaltmiete_neu_cent: null });
  });
});

describe("An der Quelle", () => {
  const q = readFileSync(new URL("../anpassungspruefung.tsx", import.meta.url), "utf8");
  it("zeigt den Satz des Servers statt der alten Gruende", () => {
    expect(q).toContain("${k.satz}");
    expect(q).not.toContain("ZUORDNUNGSGRUND_TEXT");
  });
  it("sagt, wenn die Miete dort schon so gilt", () => {
    expect(q).toContain("k.aendert_nichts");
  });
  it("sperrt das Anwenden ohne Datum und ohne Betrag", () => {
    expect(q).toContain("disabled={!gewaehlt || laeuft || fehltDatum || fehltBetrag}");
  });
  it("zeigt ein fehlendes Datum am Feld, wenn der Server es abweist", () => {
    expect(q).toContain('f.code === "rumpf_ungueltig" && f.feld === "gilt_ab"');
  });
  it("hat keinen Knopf, der ohne Stufe erledigt (Festlegung 16)", () => {
    /* Einzige Ausnahme seit ADR 0227, Punkt 14 (Issue #741): archivieren
       ohne Mietverhaeltnis, wenn keines passt. */
    expect(q.split("ohne_stufe: true").length - 1).toBe(1);
    expect(q).toContain("api().anpassungAnwenden(beleg.id, null, { ohne_stufe: true })");
  });
});
