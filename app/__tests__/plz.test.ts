import { describe, expect, it } from "vitest";
import { ortZuPostleitzahl, postleitzahlZuOrt } from "../plz";

/* Die Tabelle aus geonames (app/plz-orte.json), beide Richtungen. Die
   Beispiele sind Orte, deren Lage sich nicht aendert; aendert geonames die
   Zuordnung, ist das ein neuer Stand der Datei und kein Testfehler. */
describe("Postleitzahl und Ort", () => {
  it("nennt den Ort zu einer Postleitzahl", async () => {
    expect(await ortZuPostleitzahl("70173")).toBe("Stuttgart");
  });

  it("nennt die Postleitzahl zu einem Ort, der genau eine hat", async () => {
    const plz = await postleitzahlZuOrt("Ettlingen");
    expect(plz).toMatch(/^\d{5}$/);
    expect(await ortZuPostleitzahl(plz!)).toBe("Ettlingen");
  });

  it("vergleicht ohne Gross- und Kleinschreibung und Randleerzeichen", async () => {
    expect(await postleitzahlZuOrt("  ettlingen ")).toBe(await postleitzahlZuOrt("Ettlingen"));
  });

  it("raet nicht bei einem Ort mit vielen Postleitzahlen", async () => {
    expect(await postleitzahlZuOrt("Stuttgart")).toBeNull();
  });

  it("raet nicht bei einem Stadtteil, den die Tabelle nicht kennt", async () => {
    expect(await postleitzahlZuOrt("Stuttgart Heumaden")).toBeNull();
    expect(await postleitzahlZuOrt("")).toBeNull();
  });
});
