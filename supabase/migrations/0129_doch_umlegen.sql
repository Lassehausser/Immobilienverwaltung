-- =============================================================================
-- Eine Rechnung, die schon in der Heizkostenabrechnung steht, doch umlegen,
-- und im Zweifelsfall die eine waehlen, die nicht umgelegt wird: die
-- Antworten je Kostenzeile. ADR 0372, Punkt 7, und ADR 0376, Issue #1066.
--
-- Steht eine bestaetigte Kostenzeile mit derselben Kostenart und auf den Cent
-- demselben Betrag schon als Posten in einer Messdienstabrechnung desselben
-- Hauses, die in der Abrechnung zaehlt, geht sie nicht zusaetzlich in die
-- Betriebskostenabrechnung ein (ADR 0372, Punkte 3 bis 5). Ausgelassen wird
-- beim Rechnen, nicht beim Bestaetigen: die Zeile bleibt gespeichert.
--
-- Zwei Rechnungen ueber denselben Betrag bei derselben Kostenart kommen vor.
-- Dafuer der Ausweg: der Vermieter sagt je Zeile, dass sie doch umgelegt
-- wird.
--
-- **`doch_umlegen_am`**: wann er das gesagt hat. Leer heisst: keine Antwort,
-- und die Zeile bleibt aus der Abrechnung, solange sie im Messdienst steckt.
-- Ein Zeitpunkt und kein Wahrheitswert, wie `umlage_bestaetigt_am` aus 0091:
-- die Antwort ist eine Nutzerhandlung, und wann sie geschah, ist die Spur,
-- die sie hinterlaesst. Sie gilt, bis er sie zuruecknimmt; dann wird die
-- Spalte wieder leer.
--
-- Gesetzt und geleert nur ueber `POST` und `DELETE`
-- /api/kostenpositionen/[id]/doch-umlegen.
--
-- **`nicht_umlegen_am`**, das Gegenstueck fuer den Zweifelsfall (ADR 0376,
-- Lasse am 2026-10-15): kommt fuer denselben Posten mehr als eine Kostenzeile
-- in Frage, wird keine still ausgelassen, sondern der Vermieter waehlt die
-- eine, die nicht umgelegt wird. Wann er das getan hat, steht hier. Leer
-- heisst: nicht gewaehlt, und im Zweifelsfall geht die Zeile ein. Gesetzt und
-- geleert nur ueber `POST` und `DELETE`
-- /api/kostenpositionen/[id]/nicht-umlegen; die Wahl einer Zeile leert sie an
-- den anderen Kandidaten desselben Postens.
--
-- Uebernimmt der Vermieter die Rechnung neu, behaelt eine unveraenderte Zeile
-- beide Antworten, wie ihre anderen Vermerke (`VERMERKE` in
-- lib/server/bestaetigen.ts).
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel
-- nach Regel 6; `kostenposition_eigene` gilt je Zeile und deckt die neue
-- Spalte.
--
-- Die Nummer 0128 haelt ein anderer Zweig; diese ist die naechste danach.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  add column doch_umlegen_am timestamptz,
  add column nicht_umlegen_am timestamptz;

comment on column kostenposition.doch_umlegen_am is
  'Wann der Vermieter gesagt hat, diese Zeile doch umzulegen, obwohl dieselben '
  'Kosten schon als Posten in einer Messdienstabrechnung desselben Hauses '
  'stehen. Leer: keine Antwort, die Zeile bleibt dann aus der Abrechnung '
  '(ADR 0372).';

comment on column kostenposition.nicht_umlegen_am is
  'Wann der Vermieter diese Zeile als die gewaehlt hat, die nicht umgelegt '
  'wird, weil mehrere Kostenzeilen zu demselben Posten einer '
  'Messdienstabrechnung passen. Leer: nicht gewaehlt (ADR 0376).';
