import { describe, it, expect } from "vitest";
import { bedarfAus, ALLES } from "../bedarf";

/* Eine Zeile der Praxis, nur mit dem, was die Regel liest. */
const zeile = (schluessel: string, bestaetigtAm = "2026-09-20T10:00:00Z") =>
  ({ kostenartCode: `k-${schluessel}`, schluessel, bestaetigtAm }) as never;

describe("bedarfAus", () => {
  it("braucht alles, wenn keine Praxis da ist", () => {
    expect(bedarfAus(null)).toEqual(ALLES);
  });

  it("braucht alles, wenn die Praxis leer ist", () => {
    expect(bedarfAus({ zeilen: [] })).toEqual(ALLES);
  });

  it("braucht alles, wenn keine Zeile bestätigt ist", () => {
    expect(bedarfAus({ zeilen: [zeile("einheiten", "")] })).toEqual(ALLES);
  });

  it("braucht nichts Zusätzliches bei Verteilung nach Einheiten", () => {
    expect(bedarfAus({ zeilen: [zeile("einheiten")] })).toEqual({ wohnflaeche: false, miteigentumsanteil: false, personen: false });
  });

  it("braucht die Wohnfläche, sobald eine Zeile nach Fläche verteilt", () => {
    expect(bedarfAus({ zeilen: [zeile("einheiten"), zeile("wohnflaeche")] }).wohnflaeche).toBe(true);
  });

  it("braucht die Personen nur bei Verteilung nach Personen", () => {
    const b = bedarfAus({ zeilen: [zeile("wohnflaeche"), zeile("personen")] });
    expect(b).toEqual({ wohnflaeche: true, miteigentumsanteil: false, personen: true });
  });

  it("braucht den Miteigentumsanteil bei Verteilung nach Anteilen", () => {
    expect(bedarfAus({ zeilen: [zeile("miteigentumsanteile")] }).miteigentumsanteil).toBe(true);
  });

  it("zählt unbestätigte Zeilen neben bestätigten nicht mit", () => {
    const b = bedarfAus({ zeilen: [zeile("einheiten"), zeile("personen", "")] });
    expect(b.personen).toBe(false);
  });

  it("braucht bei direkt zugeordneten und extern abgerechneten Kosten nichts", () => {
    const b = bedarfAus({ zeilen: [zeile("direktzuordnung"), zeile("externe_abrechnung"), zeile("nicht_umlagefaehig")] });
    expect(b).toEqual({ wohnflaeche: false, miteigentumsanteil: false, personen: false });
  });
});
