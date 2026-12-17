// Gleiche Zeilen einer Rechnung finden, wenn an einer die Kostenart gewaehlt
// ist. Issue #1192.
//
// Im Testlauf vom 2026-10-15 trug die Aufstellung des Hausmeisterdienstes neun
// Einsaetze zu je 95,20 €, und Lasse waehlte die Kostenart neunmal. Entschieden
// (Lasse, 2026-10-16): nach der Wahl an einer Zeile ein Vorschlag „Auch fuer
// die 8 anderen Zeilen ueber 95,20 €?“, mit einem Klick, nie still. „Gleich“
// heisst: ohne Kostenart und mit demselben Betrag.
//
// Die Regel steht im Kern und nicht in der Oberflaeche (ADR 0045); die Maske
// ruft sie ueber `lib/rechnen.ts` auf und baut Frage und Klick. Gesetzt wird
// hier nichts: die Funktion nennt nur die Zeilen.
//
// Rein: keine Datenbank, keine Uhr, kein Modell (Regel 3).

import type { PositionEntwurf } from './vertrag.ts';

/** Die Zeilen, fuer die der Vorschlag gilt. */
export type GleicheZeilen = {
  /** Ihre Stellen in der Eingabe, in deren Folge. Die gewaehlte Zeile steht nicht darin. */
  aus: number[];
  /** Der Betrag, den alle tragen, in ganzen Cent. Die Maske zeigt ihn in Euro. */
  betrag_cent: number;
};

const ohneKostenart = (p: PositionEntwurf) => p.kostenart_code === null || p.kostenart_code.trim() === '';

/**
 * Die anderen Zeilen ohne Kostenart mit demselben Betrag wie die an `stelle`,
 * nachdem dort die Kostenart gewaehlt ist. Null, wenn es keine gibt, wenn die
 * Zeile an `stelle` keine Kostenart oder keinen Betrag traegt, oder wenn es
 * die Stelle nicht gibt.
 *
 * Verglichen wird nur der Betrag in Cent, nicht die Bezeichnung: auf der
 * Aufstellung heisst jeder Einsatz nach seinem Tag. Eine Zeile, die schon
 * eine Kostenart traegt, bleibt aussen vor, auch eine andere; der Vorschlag
 * ueberschreibt nichts.
 */
export function gleicheZeilen(zeilen: readonly PositionEntwurf[], stelle: number): GleicheZeilen | null {
  const gewaehlt = zeilen[stelle];
  if (!gewaehlt || ohneKostenart(gewaehlt) || gewaehlt.betrag_cent === null) return null;
  const aus = zeilen.flatMap((p, i) => (i !== stelle && ohneKostenart(p) && p.betrag_cent === gewaehlt.betrag_cent ? [i] : []));
  return aus.length > 0 ? { aus, betrag_cent: gewaehlt.betrag_cent } : null;
}
