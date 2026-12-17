// Die Saetze zu einem Doppelbefund der Abrechnung (ADR 0130, 0178; Issue #285).
//
// Der Kern (lib/doppelerfassung.ts) sagt, WELCHE Positionen dieselbe Rechnung
// sein koennten - als Befund mit Kennungen, ohne deutschen Satz. Was der
// Vermieter liest, steht hier und gehoert der Oberflaeche (ADR 0049).
//
// **Drei Dinge, die der Satz nicht tun darf:**
//
// Er darf nicht behaupten, es sei dieselbe Rechnung. Zwei gleiche Betraege
// derselben Kostenart im selben Zeitraum kommen vor, ohne dass etwas doppelt
// waere - zwei baugleiche Aufzuege, eine Abschlagszahlung zweimal in derselben
// Hoehe. Der Befund ist ein Verdacht.
//
// Er darf nicht wie eine Sperre klingen. Die Abrechnung rechnet weiter; der
// Vermieter entscheidet, ob er eine Position herausnimmt.
//
// Er nennt die Positionen so, dass man sie in der Tabelle darunter findet:
// Absender, Zeitraum, Betrag.

import { anzahl, betragEur } from "@/app/anbindung/format";
import type { Abrechnung, Abrechnungsposition, Doppelbefund } from "@/app/anbindung";

/** Ein Befund mit den Positionen, die er meint - nur die, die noch umgelegt werden. */
export type OffenerDoppelbefund = { befund: Doppelbefund; positionen: Abrechnungsposition[] };

/**
 * Welche Befunde noch etwas verlangen.
 *
 * Nimmt der Vermieter eine der beiden Positionen heraus ("nicht umlegen"),
 * bleibt vom Befund eine einzelne umgelegte Position - und dann ist nichts
 * mehr doppelt. Der Befund verschwindet, ohne dass jemand ihn wegklickt.
 */
export function offeneDoppelbefunde(a: Abrechnung): OffenerDoppelbefund[] {
  return a.doppelbefunde
    .map((befund) => ({
      befund,
      positionen: befund.positionen
        .map((id) => a.positionen.find((p) => p.id === id))
        .filter((p): p is Abrechnungsposition => p !== undefined && p.umlagefaehig),
    }))
    .filter((x) => x.positionen.length >= 2);
}

/** Titel und Satz zu einem Befund. Der Titel steht fett darueber. */
export function doppelbefundText(befund: Doppelbefund, positionen: readonly Abrechnungsposition[]): { titel: string; satz: string } {
  const kostenart = positionen[0]?.kostenart ?? befund.kostenartId;
  return {
    titel: `${anzahl(positionen.length)}-mal ${betragEur(befund.betragCent)} für ${kostenart}`,
    satz: `${anzahl(positionen.length)} Positionen aus ${anzahl(befund.belege.length)} verschiedenen Belegen `
      + "nennen dieselbe Kostenart, denselben Betrag und einen Zeitraum, der sich überschneidet. "
      + "Das kann dieselbe Rechnung sein, zweimal erfasst — oder zwei, die wirklich gleich sind. "
      + "Ist es dieselbe, nehmen Sie eine der Positionen heraus; sonst lassen Sie es so.",
  };
}
