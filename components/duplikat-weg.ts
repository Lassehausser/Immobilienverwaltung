/* ===========================================================================
   Der Weg zur Duplikat-Seite (ADR 0367) und das Wort am Verweis dorthin.
   Eine eigene Datei, damit die Hinweise (components/dieselbe-datei.tsx,
   components/doppelverdacht-hinweis.tsx) sie nehmen koennen, ohne
   components/duplikat.ts zu laden: das nimmt den Satz des Hinweises
   (`dieselbeDateiSatz`), und so entstuende ein Ring.
   =========================================================================== */

/** Der Weg zur Duplikat-Seite eines Dokuments. */
export function duplikatSeite(belegId: string): string {
  return `/dokumente/${encodeURIComponent(belegId)}/duplikat`;
}

/** Das Wort am Verweis dorthin, in den Hinweisen; von Nico abgenommen, 2026-10-14. */
export const NEBENEINANDER = "Nebeneinander ansehen";
