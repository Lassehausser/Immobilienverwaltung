"use client";

import { useSyncExternalStore } from "react";

/* Laeuft der Rundgang gerade?
 *
 * Der Rundgang erklaert Stellen, an denen bei einem neuen Vermieter noch
 * nichts steht: die Belegtabelle ist leer, der Zaehler neben "Belege" fehlt.
 * Ein Rahmen um nichts erklaert nichts. Deshalb zeigen diese beiden Stellen
 * waehrend des Rundgangs ein **als Beispiel gekennzeichnetes** Muster.
 * Entscheidung des Projektinhabers vom 2026-09-10.
 *
 * **Die Gegenregel und warum sie hier nicht greift.** In der Einrichtung
 * gilt: eine Attrappe mit erfundenen Werten waere dort das Schlechteste. Der
 * Vermieter soll *bestaetigen*, und bestaetigen kann er nur, was wirklich da
 * ist — nachzulesen an den beiden Pruefbildschirmen unter
 * app/einrichtung/upload/. (Der Satz stand bis zum 2026-09-24 auf der
 * Bestaetigen-Seite; die gibt es seit ADR 0198 nicht mehr.)
 * Im Rundgang bestaetigt er nichts, er lernt. Der Unterschied ist die
 * Handlung, nicht die Ehrlichkeit: Das Beispiel traegt das Wort "Beispiel",
 * es verschwindet mit dem Rundgang, und gespeichert wird es nie.
 *
 * **Warum ein Modulspeicher und kein Kontext.** Rundgang, Belegtabelle und
 * Navigationsleiste stehen nebeneinander im Baum und haben bewusst keinen
 * gemeinsamen Zustand. Ein Provider darum haette drei Dateien gekoppelt, um
 * einen Wahrheitswert zu tragen. `useSyncExternalStore` ist React selbst und
 * keine Zustandsverwaltung im Sinne von ADR 0005.
 */

let laeuft = false;
const hoerer = new Set<() => void>();

/** Nur der Rundgang setzt das. */
export function setzeRundgangLaeuft(wert: boolean): void {
  if (laeuft === wert) return;
  laeuft = wert;
  for (const melde of hoerer) melde();
}

function abonniere(melde: () => void): () => void {
  hoerer.add(melde);
  return () => {
    hoerer.delete(melde);
  };
}

const lies = () => laeuft;
/* Auf dem Server laeuft nie ein Rundgang. Ohne diesen Wert warnt React beim
   Abgleich der Serverausgabe. */
const liesAufDemServer = () => false;

export function useRundgangLaeuft(): boolean {
  return useSyncExternalStore(abonniere, lies, liesAufDemServer);
}
