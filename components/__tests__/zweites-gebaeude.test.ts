import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Das Haekchen "zweites Gebaeude" kommt beim Server an.

   Seit ADR 0147 weist der Server ein zweites Objekt an einer belegten
   Anschrift ab, solange `anschrift_bestaetigt` nicht mitkommt. Die Warnung
   mit dem Haekchen gab es an beiden Stellen, an denen ein Objekt entsteht -
   aber an keiner ging der Wert in die Nutzlast: der Pruefbildschirm liess ihn
   beim Zusammenbauen des neuen Objekts weg, das Objektformular in
   `alsObjektaenderung`. Ein gesetztes Haekchen blieb damit wirkungslos, und
   der Vermieter kam nicht weiter (Issue #291, gemessen am 2026-09-22).

   Dazu die Rueckfrage des Servers: `anschrift_belegt` ist kein Abbruch,
   sondern oeffnet dieselbe Warnung, auch wenn dieser Bildschirm die Anschrift
   nicht selbst wiedergefunden hat.

   Geprueft wird an der Quelldatei, wie in den Nachbartests: beide Dateien
   tragen "use client" und ziehen React herein.
   =========================================================================== */

const PRUEFBILDSCHIRM = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
const OBJEKTFORMULAR = readFileSync(new URL("../objektformular.tsx", import.meta.url), "utf8");

describe("Das Haekchen zum zweiten Gebaeude", () => {
  it("geht aus dem Pruefbildschirm mit dem neuen Objekt hinaus", () => {
    expect(PRUEFBILDSCHIRM).toContain("anschrift_bestaetigt: anschriftBestaetigt,");
  });

  it("geht aus dem Objektformular mit der Aenderung hinaus", () => {
    expect(OBJEKTFORMULAR).toContain("anschrift_bestaetigt: o.anschrift_bestaetigt,");
  });

  it("wird vom Pruefbildschirm auch auf die Rueckfrage des Servers hin angeboten", () => {
    /* Die Absage des Servers hat einen eigenen Weg, getrennt vom roten Satz. */
    expect(PRUEFBILDSCHIRM).toContain('f.code === "anschrift_belegt"');
    expect(PRUEFBILDSCHIRM).toContain("setBelegtLautServer(");
  });
});
