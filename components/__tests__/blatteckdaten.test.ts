import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gezeigteBlaetter } from "../blatteckdaten";
import type { Blatteckdaten } from "@/app/anbindung";

/* ===========================================================================
   Issue #476 (ADR 0216): die Umlage zeigt die gespeicherten Werte der
   uebernommenen Blaetter, und ihre Bestaetigung nennt die gezeigten.
   =========================================================================== */

const blatt = (beleg_id: string, uebernahme: Blatteckdaten["uebernahme"]): Blatteckdaten => ({
  beleg_id, eigene_abrechnung_id: `ea-${beleg_id}`, einheit_id: null,
  zeitraum_von: "2025-01-01", zeitraum_bis: "2025-12-31",
  vorauszahlung_cent: null, saldo_cent: null, uebernahme, positionen: [],
});

describe("Welche Blaetter als gesehen gelten", () => {
  it("alle gezeigten, geprueft oder nicht", () => {
    expect(gezeigteBlaetter([blatt("a", "geprueft"), blatt("b", "ungeprueft")])).toEqual(["a", "b"]);
  });
  it("keines ohne Eckdaten - dann bestaetigt der Server auch keines", () => {
    expect(gezeigteBlaetter(undefined)).toEqual([]);
  });
});

describe("An der Quelle", () => {
  const praxis = readFileSync(new URL("../umlagepraxis.tsx", import.meta.url), "utf8");
  it("die Bestaetigung schickt die gezeigten Blaetter mit", () => {
    expect(praxis).toContain("gesehene_blaetter: gezeigteBlaetter(vorschlag.eckdaten),");
  });
  it("die Seiten nehmen auch ohne Pruefbildschirm uebernommene Blaetter auf", () => {
    for (const pfad of ["../../app/einrichtung/upload/abrechnung/umlage/page.tsx", "../../app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx"]) {
      expect(readFileSync(new URL(pfad, import.meta.url), "utf8")).toContain('b.uebernahme === "ungeprueft"');
    }
  });
});
