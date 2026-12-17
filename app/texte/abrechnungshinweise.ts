// Saetze der Oberflaeche zu Hinweisen der Abrechnung (`hinweise_abrechnung`),
// wo der Server nur einen Platzhalter schickt und die Seite den Satz
// schreibt. Gerechnet wird nichts: Betrag, Datum und Zeitraum kommen vom
// Server und werden hier nur geschrieben.

import type { Abrechnungshinweis } from "@/lib/vertrag";
import { betragEur, datum } from "@/app/anbindung/format";

/**
 * `rechnung_in_anderem_jahr` (ADR 0355, Punkt 5; Issue #1034): eine
 * Rechnung ohne Zahlungsangabe zaehlt nach ihrem Rechnungsdatum in einem
 * anderen Jahr, ihre Leistung reicht aber mindestens 30 Tage in dieses
 * (`HINWEIS_AB_TAGEN` in lib/abfluss.ts, Folge vom 2026-10-14). Die
 * Schwelle prueft der Server; die Seite zeigt, was er schickt.
 *
 * „wann sie bezahlt wurde“ statt „den Monat“: die Frage nach dem Monat stellt
 * die Rechnungsmaske noch nicht, und ein Datum oder Jahr der Zahlung nimmt
 * den Hinweis ebenso weg. PLATZHALTER: Wortlaut offen. Bei der
 * Meldungsdurchsicht kommt der Satz als Kennung in lib/meldungen.ts (ADR 0334,
 * Punkt 2), in einer eigenen Einreichung; dann liest die Seite ihn ueber
 * `satzZu` wie `vorauszahlung_angenommen`.
 */
export function rechnungInAnderemJahrSatz(h: Extract<Abrechnungshinweis, { art: "rechnung_in_anderem_jahr" }>): string {
  return wannBezahlt(h.lieferant, h.rechnungsdatum);
}

/* Seit ADR 0474 steht unter „Zur Kenntnis“ nur, welche Rechnung und die
   Frage; warum, steht im Infoknopf daneben. */
export function rechnungInAnderemJahrInfo(h: Extract<Abrechnungshinweis, { art: "rechnung_in_anderem_jahr" }>): string {
  const ueber = h.betrag_cent !== null ? ` über ${betragEur(h.betrag_cent)}` : "";
  return `Die Rechnung${ueber} zählt nach ihrem Datum für ${datum(h.faellt_in.von)} – ${datum(h.faellt_in.bis)}, `
    + "ihre Leistung reicht in diese Abrechnung. Tragen Sie ein, wann sie bezahlt wurde.";
}

/**
 * `zahlung_nahe_zeitraumende` (ADR 0355, Punkt 4): der Server schickt einen
 * langen Satz; die Seite zeigt seit ADR 0474 den kurzen und den Grund im
 * Infoknopf. Die Grenze `ab` kommt vom Server.
 */
export function zahlungNaheZeitraumendeSatz(h: Extract<Abrechnungshinweis, { art: "zahlung_nahe_zeitraumende" }>): string {
  return wannBezahlt(h.lieferant, h.rechnungsdatum);
}

export function zahlungNaheZeitraumendeInfo(h: Extract<Abrechnungshinweis, { art: "zahlung_nahe_zeitraumende" }>): string {
  return `Ihr Datum liegt kurz vor Ende des Abrechnungszeitraums, ab dem ${datum(h.ab)}. `
    + "Wurde sie erst nach dem Ende bezahlt, zählt sie im nächsten Jahr.";
}

function wannBezahlt(lieferant: string | null, rechnungsdatum: string): string {
  return `${rechnungsname(lieferant)}${wannBezahltRest(rechnungsdatum)}`;
}

/* Fuer die Seite in zwei Teilen: der Name ist der Verweis zur Rechnung
   (Nico, 2026-11-09: „Rechnung öffnen“ kann immer der Name sein). */
export function rechnungsname(lieferant: string | null): string {
  return lieferant?.trim() || "Eine Rechnung";
}

export function wannBezahltRest(rechnungsdatum: string): string {
  return ` vom ${datum(rechnungsdatum)}: Wann bezahlt?`;
}
