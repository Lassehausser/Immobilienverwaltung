import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { restzeitSatz } from "../warteseite";

/* ===========================================================================
   #1647, Punkt 9: Auf „Objekt anlegen“ stand während des Lesens „Je Dokument
   dauert das einige Sekunden.“, auch nach einer halben Stunde. Jetzt steht
   dort die Restzeit des Servers, wie auf der Warteseite der Einrichtung.
   =========================================================================== */

const seite = readFileSync(new URL("../objekt-aus-unterlagen.tsx", import.meta.url), "utf8");

describe("Objekt anlegen: Restzeit beim Lesen", () => {
  it("verspricht keine Sekunden mehr", () => {
    expect(seite).not.toContain("Je Dokument dauert das einige Sekunden.");
  });
  it("nimmt die Restzeit der Station stammdaten vom Server", () => {
    expect(seite).toContain("api().uploadLesestand()");
    expect(seite).toContain('x.stufe === "stammdaten"');
    expect(seite).toContain("restzeitSatz(s.restzeit)");
  });
  it("sagt die Restzeit als Satz", () => {
    expect(restzeitSatz({ von_minuten: 4, bis_minuten: 6 } as never)).toBe("Noch etwa 4 bis 6 Minuten.");
    expect(restzeitSatz({ von_minuten: 1, bis_minuten: 1 } as never)).toBe("Noch etwa 1 Minute.");
    expect(restzeitSatz(null as never)).toBe("Die Dauer wird geschätzt.");
  });
});
