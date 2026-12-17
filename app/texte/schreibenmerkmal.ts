import type { Schreibenmerkmal } from "@/app/anbindung";

/* ===========================================================================
   Wie die Merkmale eines Mieterhoehungsschreibens auf dem Bildschirm heissen,
   wenn es zu keinem Mietverhaeltnis passt (Issue #741, ADR 0294).

   Der Server nennt sie in `ohne_kandidat.mietverhaeltnis.abweichungen` als
   `feld`, mit dem Wert vom Schreiben (`gelesen`) und dem im Bestand
   (`bestand`). Den fertigen Satz schickt er in `satz` mit.

   Wortlaut seit dem 2026-10-07 von der Oberflaeche: "Name" statt
   "Empfaenger", weil auf der anderen Seite der Name des Mieters steht, und
   beim Datum, wessen Datum es ist.
   =========================================================================== */

export const SCHREIBENMERKMAL_TEXT: Record<Schreibenmerkmal, string> = {
  empfaenger: "Name",
  anschrift: "Anschrift",
  datum: "Datum des Schreibens",
  ende: "Mietende",
};
