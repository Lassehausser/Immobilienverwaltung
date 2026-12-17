/* ===========================================================================
   Zaehlt Aenderungen an einem Formular, damit ein Speichern den Merker
   "ungespeichert geaendert" nur loescht, wenn seit dem Abschicken nichts
   dazukam (Pruefung von objekt-zurueck, Runde 3, Befund 3). Ohne ihn loeschte
   ein langsames Speichern eine Eingabe, die waehrenddessen getippt wurde, aus
   dem Merker, und vor dem Zuruecklegen fragte niemand mehr nach.

   Verwendet in components/rechnungsmaske.tsx: `marke()` beim Abschicken,
   `unveraendertSeit(marke)` nach dem `await`.
   =========================================================================== */

export class Aenderungszaehler {
  private stand = 0;

  /** Eine Aenderung am Formular. */
  geaendert(): void {
    this.stand += 1;
  }

  /** Der Stand beim Abschicken. */
  marke(): number {
    return this.stand;
  }

  /** Ob seit `marke` nichts geaendert wurde. */
  unveraendertSeit(marke: number): boolean {
    return this.stand === marke;
  }
}
