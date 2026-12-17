import { describe, expect, it } from "vitest";
import { warteBisGelesen } from "../lese-warten";

/* Das Warten auf den Server beim Lesen hat ein Ende (Nico, 2026-11-10). */

const sofort = async () => {};

describe("warteBisGelesen", () => {
  it("endet mit Ausfall, wenn jede Frage scheitert", async () => {
    let fragen = 0;
    const r = await warteBisGelesen(async () => { fragen += 1; throw new Error("weg"); }, { wartenMs: 0, hoechstensFehler: 4, aktiv: () => true, schlafe: sofort });
    expect(r).toEqual({ stand: "ausfall" });
    expect(fragen).toBe(4);
  });

  it("ein einzelner Fehler zwischendurch ist kein Ausfall", async () => {
    const antworten = [null, { liest: true }, null, null, null, { liest: false, n: 7 }];
    let i = 0;
    const r = await warteBisGelesen(async () => {
      const a = antworten[i++];
      if (a === null) throw new Error("kurz weg");
      return a;
    }, { wartenMs: 0, hoechstensFehler: 4, aktiv: () => true, schlafe: sofort });
    expect(r).toEqual({ stand: "fertig", antwort: { liest: false, n: 7 } });
  });

  it("solange der Server liest, wird weiter gewartet, ohne Grenze", async () => {
    let i = 0;
    const r = await warteBisGelesen(async () => ({ liest: ++i < 50 }), { wartenMs: 0, hoechstensFehler: 4, aktiv: () => true, schlafe: sofort });
    expect(r.stand).toBe("fertig");
    expect(i).toBe(50);
  });

  it("hoert auf, wenn die Seite weg ist", async () => {
    let da = true;
    const r = await warteBisGelesen(async () => { da = false; return { liest: true }; }, { wartenMs: 0, hoechstensFehler: 4, aktiv: () => da, schlafe: sofort });
    expect(r).toEqual({ stand: "abgebrochen" });
  });
});
