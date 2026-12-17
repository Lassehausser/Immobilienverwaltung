import type { Beleg, Zahlungsrumpf } from "@/app/anbindung";

/* ===========================================================================
   Der Haken „Bezahlt“ in der Dokumentliste (ADR 0253, ADR 0355), ueber die
   eigene Route `POST /api/belege/[id]/zahlung`. Was ein Klick schickt, folgt
   der Regel `neueZahlungsangabe` in lib/abfluss.ts: fehlt ein Feld, bleibt
   das gespeicherte; null leert es; ein Jahr ohne Monatsfeld leert den Monat,
   wenn er nicht zum Jahr passt; `bezahlt_im_jahr: null` ohne Monatsfeld
   leert beides.
   =========================================================================== */

/* Der Satz am gesperrten Haken, wenn der Server kein Jahr vorbelegen kann
   (Pruefung, Runde 3, Befund 4). Platzhalter nach ADR 0334: ohne „Bitte“,
   und mit dem Monat, nach dem die Rechnung seit ADR 0355 fragt. Bis zum
   2026-10-14: „Kein Jahr bekannt. Bitte auf der Rechnung angeben.“ */
export const HAKEN_GESPERRT_SATZ = "Den Monat der Zahlung tragen Sie an der Rechnung ein.";

/** Angehakt, wenn Datum, Monat oder ein frueheres Jahr gesetzt ist. */
export function hakenGesetzt(b: Pick<Beleg, "zahlungsdatum" | "bezahlt_im_monat" | "bezahlt_im_jahr">): boolean {
  return b.zahlungsdatum !== null || (b.bezahlt_im_monat ?? null) !== null || (b.bezahlt_im_jahr ?? null) !== null;
}

/**
 * Was ein Klick schickt.
 *
 * - Setzen: das Jahr, das der Server vorbelegt (`abflussjahr`). Datum und
 *   Monat fehlen im Rumpf und bleiben; gesetzt wird nur, wo keins von beiden
 *   steht, denn sonst ist der Haken schon gesetzt.
 * - Abnehmen: alle drei ausdruecklich null. Sonst bliebe ein Monat stehen,
 *   und der Haken waere nach dem Neuladen wieder gesetzt.
 */
export function zahlungZumHaken(b: Pick<Beleg, "abflussjahr">, bezahlt: boolean): Zahlungsrumpf {
  return bezahlt
    ? { bezahlt_im_jahr: b.abflussjahr ?? null }
    : { bezahlt_im_monat: null, bezahlt_im_jahr: null, zahlungsdatum: null };
}
