import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { hundertstelAus } from "../../app/anbindung/format";

/* ===========================================================================
   Issue #666 (ADR 0288): fehlt die Personenzahl ab einem Tag, fragt die
   Abrechnung am Hindernis nach ihr und traegt sie ueber den eigenen Weg nach.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const wege = lies("../hinderniswege.tsx");

describe("Personenzahl am Hindernis", () => {
  it("fragt mit Lasses Wortlaut", () => {
    expect(wege).toContain('case "keine_personenzahl":\n      return <Personenzahlfrage');
    expect(wege).toContain("`Wie viele Personen wohnten hier ab ${datum(h.ab)}?`");
  });
  it("in Hundertsteln: zwei Personen sind 200", () => {
    expect(hundertstelAus("2")).toBe(200);
    expect(hundertstelAus("1,5")).toBe(150);
    expect(wege).toContain("{ ab: h.ab, ...(zeitraumBis ? { bis: zeitraumBis } : {}), personen_hundertstel: personen }");
  });
  it("der Klick auf die folgende Zahl nur, wenn es eine gibt", () => {
    expect(wege).toContain("h.folgende_personen_hundertstel !== null ? (");
    expect(wege).toContain("gilt seit ${datum(h.ab)}");
  });
  it("ueber den eigenen Weg, nie ueber das Speichern des Mietverhaeltnisses", () => {
    expect(wege).toContain("api().personenzahlNachtragen(h.mietverhaeltnis,");
    expect(wege).not.toContain("mietverhaeltnisSpeichern");
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.personenzahlNachtragen, { id: mietverhaeltnisId })");
  });
});
