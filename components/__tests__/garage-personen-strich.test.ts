import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { personenOhneZahl } from "@/components/mietverhaeltnisse-erfassung";

/* Nachpruefung 2026-10-19, von Nico freigegeben: bei der Garage steht bei
   Personen ein Strich statt „fehlt“; die Vorauszahlung bleibt unveraendert. */
describe("Personen ohne Zahl", () => {
  it("Garage: Strich, nicht als fehlend gewertet", () => {
    expect(personenOhneZahl(true)).toEqual({ wert: "—", fehlt: null });
  });
  it("sonst: fehlt", () => {
    expect(personenOhneZahl(false)).toEqual({ wert: "", fehlt: "fehlt" });
  });
  it("die Uebersicht reicht die Garage durch, die Vorauszahlung bleibt", () => {
    const q = readFileSync("components/mietverhaeltnisse-erfassung.tsx", "utf8");
    expect(q).toContain('garage={e.nutzungsart === "garage"}');
    expect(q).toContain('fehlt={vorauszahlung === null ? "fehlt" : null}');
    expect(q).toContain('umfang !== "einrichtung" && e.nutzungsart !== "garage"');
  });
});
