import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Ein Eingabefeld sagt, wovon es spricht.

   Der Pruefbildschirm baut seine Felder aus einem Katalog von Zeilen, und jede
   Zeile traegt ihre eigene Beschriftung. Die meisten Zweige reichen sie
   unveraendert an das Feld weiter. Zwei teilen eine Zeile auf mehrere Felder
   auf - die Anschrift und der Name - und muessen die Beschriftung dabei
   selbst tragen.

   Bei der Anschrift geht das von allein auf: "Strasse", "Hausnummer",
   "Postleitzahl" und "Ort" sagen fuer sich, was gemeint ist. Beim Namen nicht:
   "Vorname" und "Nachname" sagen nicht, wessen. Am 2026-09-22 standen sie so
   auf dem Bildschirm, zwischen der Anschrift des Objekts und den Betraegen,
   und der Projektinhaber hat gemeldet, dort stehe nicht, dass das der Mieter
   ist.

   Geprueft wird an der Quelldatei: `pruefbildschirm.tsx` traegt "use client"
   und zieht React herein.
   =========================================================================== */

const QUELLE = readFileSync(
  new URL("../pruefbildschirm.tsx", import.meta.url),
  "utf8",
);

describe("Die Namensfelder des Prüfbildschirms", () => {
  it("nennen den Hauptmieter", () => {
    expect(QUELLE).toContain('beschriftung="Vorname des Hauptmieters"');
    expect(QUELLE).toContain('beschriftung="Nachname des Hauptmieters"');
  });

  it("tragen nicht mehr die nackte Beschriftung", () => {
    /* Genau diese beiden Zeichenketten standen dort und sagten nicht, wessen
       Name gemeint ist. Kommen sie zurueck, ist der Hinweis wieder weg. */
    expect(QUELLE).not.toContain('beschriftung="Vorname" pflicht');
    expect(QUELLE).not.toContain('beschriftung="Nachname" pflicht');
  });

  it("bleiben mit dem Katalog einig", () => {
    /* Die Zeile heisst im Katalog "Hauptmieter". Wer sie umbenennt, ohne die
       Felder mitzunehmen, laesst zwei Woerter fuer dieselbe Sache stehen. */
    expect(QUELLE).toContain('beschriftung: "Hauptmieter"');
  });
});
