-- =============================================================================
-- Ein Vormieter vor der Grenze wird von der Software selbst als frueherer
-- Vertrag abgelegt, und das Archiv sagt, wer es war. ADR 0336, Punkt 2,
-- Issue #913.
--
-- Liegt der Einzug des Nachfolgers vor der Grenze des Hauses, wird der aeltere
-- Vertrag zugeklappt: kein Mietverhaeltnis, nicht zu pruefen, nichts zu
-- bestaetigen (ADR 0336, Punkt 2). Bis hierher geschah das erst, wenn der
-- Vermieter den Vertrag oeffnete und etwas waehlte. Jetzt legt der Server ihn
-- selbst ab, sobald er ihn gelesen hat und die Wohnung sicher ueber die Lage
-- erkennt.
--
-- **`frueherer_vertrag_selbst_am`**: wann die Software ihn so abgelegt hat.
-- Leer heisst: der Vermieter hat ihn markiert, oder er ist kein frueherer
-- Vertrag. Das Archiv nennt danach den richtigen Urheber (ADR 0227, Punkt 9:
-- „wer es eingeordnet hat und warum“). Ein Zeitpunkt und kein Wahrheitswert,
-- wie `doch_umlegen_am` aus 0129: wann es geschah, ist die Spur.
--
-- Geleert wird die Spalte zusammen mit `frueherer_vertrag`, wenn der
-- Vermieter den Vertrag zurueckholt; danach legt die Software ihn nie wieder
-- selbst ab (`zurueckgeholt_am`, ADR 0227, Punkt 10).
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel
-- nach Regel 6; die Regeln an `beleg` gelten je Zeile und decken die neue
-- Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column frueherer_vertrag_selbst_am timestamptz;

comment on column beleg.frueherer_vertrag_selbst_am is
  'Wann die Software diesen Vertrag selbst als frueheren abgelegt hat, weil '
  'der Nachfolger vor der Grenze des Hauses einzog. Leer: vom Vermieter '
  'markiert oder kein frueherer Vertrag (ADR 0336, Punkt 2).';
