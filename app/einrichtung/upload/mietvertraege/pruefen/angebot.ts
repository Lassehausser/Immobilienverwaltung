/* Was die Warteseite der Vertraege inzwischen anbietet (ADR 0326, Punkt 2).

   Die Abrechnungen nur, wenn es schon ein Objekt gibt. Ohne Objekt zeigt die
   Seite der Abrechnungen nur "Noch kein Objekt angelegt", hochladen geht dort
   nicht: das Angebot fuehrte in eine Sackgasse. Nachpruefung des
   Projektinhabers vom 2026-10-15. Ohne geladene Objekte (noch nicht da oder
   gescheitert) gibt es ebenfalls kein Angebot: lieber keins als eins, das
   nicht traegt.

   Der zweite Satz "Das geht auch später, wenn Objekte und Einheiten angelegt
   sind." ist am 2026-10-15 entfallen: das Angebot steht seither nur noch,
   wenn es Objekte schon gibt, und der Satz versprach etwas fuer einen Fall,
   in dem er gar nicht mehr erscheint. */

export const ABRECHNUNGSANGEBOT = {
  satz: "Inzwischen: die letzte Betriebskostenabrechnung hochladen.",
  knopf: "Abrechnungen hochladen",
  href: "/einrichtung/upload/abrechnung",
} as const;

/* Seit #1325 (Lasse, 2026-10-22, Notiz 25) erst, wenn alle Vertraege gelesen
   oder endgueltig gescheitert sind: das Zuordnen der Abrechnung haengt an
   ihnen. Auf der Warteseite also nur noch beim Zusammenfuegen, nie waehrend
   gelesen wird. Abweichung von ADR 0326, Punkt 2, dort in den Folgen. */
export function abrechnungsangebot(
  objekte: readonly unknown[] | null,
  vertraegeGelesen = true,
): typeof ABRECHNUNGSANGEBOT | undefined {
  return vertraegeGelesen && objekte !== null && objekte.length > 0 ? ABRECHNUNGSANGEBOT : undefined;
}
