// Die Beschriftung der aktuellen Kaltmiete in den Finanzen (Issue #1284, Punkt 3).
//
// Der Server nennt in `monatsmieteAm` den Tag, an dem die Zahl gilt: im
// laufenden Jahr heute, in vergangenen Jahren der letzte Tag. Hier wird nur
// verglichen und beschriftet, nichts gerechnet.

import { datum } from "@/app/anbindung/format";
import { heuteOrtszeit } from "@/app/tagesgruss";

export function kaltmieteAmBeschriftung(am: string | null | undefined, heute: string = heuteOrtszeit()): string {
  if (!am) return "Kaltmiete je Monat";
  if (am === heute) return "Kaltmiete je Monat, heute";
  // Mittag, damit die Zeitzone den Kalendertag nicht verschiebt.
  return `Kaltmiete je Monat am ${datum(`${am}T12:00:00`)}`;
}
