/* ===========================================================================
   Einheiten bei einer Kostenart herausnehmen und „Nach Anzahl“ in der
   Rechnungsmaske (ADR 0510, #1763).

   Nacharbeit mit Nico am 2026-11-17: weniger Text. Der Bereich steht
   zugeklappt, die Erklaerung liegt im Infoknopf neben der Ueberschrift, und
   der Herkunftssatz „Wie bei der letzten Rechnung dieser Kostenart.“ faellt
   weg. Bis hierher standen die Saetze als PLATZHALTER im Baustein.
   =========================================================================== */

/** Die Wahl in „Wie wird verteilt?“. */
export const NACH_ANZAHL_WAHL = "Nach Anzahl";

/** Das Feld neben den Anteilen: was gezaehlt wird. */
export const ANZAHL_BEZEICHNUNG = "Was wird gezählt?";
/* Kein Beispiel als Platzhalter im Feld: in der Pruefmaske sah es aus wie
   ein gelesener Wert (#1198). Das Beispiel steht deshalb im Infoknopf. */
export const ANZAHL_BEZEICHNUNG_INFO = "Im Plural, etwa „Rauchwarnmelder“. In der Abrechnung steht dann „Nach Anzahl der Rauchwarnmelder“.";

/** Der zugeklappte Bereich unter dem Schluessel. */
export const HERAUSNEHMEN_UEBERSCHRIFT = "Einheiten herausnehmen";
export const HERAUSNEHMEN_INFO =
  "Eine herausgenommene Einheit zählt bei dieser Kostenart nicht mit, auch nicht als Leerstand. Die übrigen Einheiten tragen die Kosten.";
