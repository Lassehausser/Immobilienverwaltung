import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { neuUebernehmenFuer } from "../neu-laden";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 3, Befund 3: Bricht ein
   Neuuebernehmen ab, steht die Rechnung ungeprueft da, mit Kostenzeilen
   (Reste) und dem alten Stand als Entwurf. Am Server ersetzt `uebernimmNeu`
   diese Reste (`ersetzeReste`, lib/server/bestaetigen.ts), aber nur mit
   `modus: 'neu_uebernehmen'`; das gewoehnliche Bestaetigen liest alte Zeilen
   nur bei einem Vermerk der Uebernahme ohne Karte und legte die neuen
   daneben. Die Maske schickt den Modus deshalb auch dort.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const server = lies("../../lib/server/bestaetigen.ts");

describe("neuUebernehmenFuer", () => {
  it("uebernommen geladen: ja", () => {
    expect(neuUebernehmenFuer({ vom_nutzer_geprueft: true, positionen: [{}] })).toBe(true);
    expect(neuUebernehmenFuer({ vom_nutzer_geprueft: true, positionen: [] })).toBe(true);
  });

  it("ungeprueft mit Kostenzeilen (Reste oder ohne Karte uebernommen): ja", () => {
    expect(neuUebernehmenFuer({ vom_nutzer_geprueft: false, positionen: [{}] })).toBe(true);
  });

  it("ungeprueft ohne Kostenzeilen, oder eine neue Rechnung: nein", () => {
    expect(neuUebernehmenFuer({ vom_nutzer_geprueft: false, positionen: [] })).toBe(false);
    expect(neuUebernehmenFuer(null)).toBe(false);
  });

  it("die Maske nimmt es fuer ihren Aufruf", () => {
    expect(maske).toContain("alsEingabe(true), { neuUebernehmen: neuUebernehmenFuer(beleg), ...(neu ? { neueKennung } : {}) });");
  });
});

describe("was der Server dazu tut (gelesen, nicht gebaut)", () => {
  it("ungeprueft mit Kostenzeilen und ohne Vermerk ersetzt uebernimmNeu die Reste", () => {
    expect(server).toContain("return bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr, 'angesehen', { ersetzeReste: true });");
    expect(server).toContain("const alteZeilen = vorherUebernommen || weg.ersetzeReste");
  });

  it("ein junger Entwurf daneben gilt als laufendes Speichern: stand_geaendert, und die Maske laedt neu", () => {
    expect(server).toContain("if (seit < LAUFENDES_SPEICHERN_MS) return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });");
  });
});
