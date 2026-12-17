import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { personenSatz } from "../personen-aus-vertraegen";

/* ===========================================================================
   Issue #731 (ADR 0305): nennt die alte Abrechnung keine Personen im Objekt,
   schlaegt die Pruefseite die feste Summe aus den bestaetigten Vertraegen vor.
   =========================================================================== */

const p = (teil: object) => ({ objekt_id: "o1", art: "fest" as const, hundertstel: 300, vertraege: 2, nur_erfasste: false, ungepruefte: [], ...teil });

describe("Der Satz", () => {
  it("fest: die Summe, auf Wunsch mit dem Zusatz zu den erfassten Einheiten", () => {
    expect(personenSatz(p({}))).toBe("Ihre bestätigten Mietverträge nennen zusammen 3 Personen, im ganzen Abrechnungszeitraum.");
    expect(personenSatz(p({ nur_erfasste: true }))).toContain("Gezählt sind nur die erfassten Einheiten.");
    expect(personenSatz(p({ hundertstel: 150 }))).toContain("1,5 Personen");
  });
  it("wechselnd, Luecke und nur ungepruefte ohne Zahl", () => {
    expect(personenSatz(p({ art: "wechselnd", hundertstel: null }))).toContain("wechselnde Personenzahlen");
    expect(personenSatz(p({ art: "luecke", hundertstel: null }))).toContain("fehlt für einen Teil");
    expect(personenSatz(p({ art: "keine", hundertstel: null }))).toContain("noch nicht bestätigt");
  });
});

describe("Die Karte", () => {
  it("steht unter dem Feld Personen, nur vor der Uebernahme, und traegt die Zahl ins Feld", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain('z.schluessel === "personen_gesamt" && !uebernommen && personenAusVertraegen ? (');
    expect(karte).toContain('setKopftext((t) => ({ ...t, personen_gesamt: eingabetext("personen", h) }))');
  });

  /* Lasse, 2026-10-05 an #731; ADR 0305: nur bei einem Personenschluessel,
     einer gelesenen Zahl oder einer Eingabe. Und der Vorschlag nur fuer das
     Objekt, fuer das der Server ihn gebildet hat. */
  it("zeigt die Zeile nur, wenn nach Personen verteilt wird", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toMatch(/const zeigePersonen = formular\.some\(\(f\) => f\?\.schluessel === "personen"\)/);
    expect(karte).toContain('.filter((z) => z.schluessel !== "personen_gesamt" || zeigePersonen)');
  });

  it("nimmt den Vorschlag nur fuer das gewaehlte Objekt", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain("vorschlag?.personen_aus_vertraegen?.objekt_id === hausId");
  });
});
