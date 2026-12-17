-- =============================================================================
-- Eine Zeile der eigenen Abrechnung, von Hand nachgetragen. ADR 0309,
-- Issue #732.
--
-- Bis hierher stand in `eigene_abrechnung_position` nur, was auf dem Blatt
-- gelesen war: der Text woertlich (ADR 0015), dazu Kostenart, Schluessel und
-- Betraege. Im Testlauf vom 2026-10-05 fehlte nach der Uebernahme eine
-- Kostenart, und eine Zeile, die beim Lesen uebersehen wird, liess sich gar
-- nicht nachholen. Lasse am 2026-10-06: eine fehlende Zeile darf von Hand
-- nachgetragen werden.
--
-- **Die Herkunft an der Zeile.** Eine eingetippte Zeile darf nicht aussehen
-- wie eine gelesene (ADR 0021). Der Feldabgleich haelt sie ohnehin fest, aber
-- nur als Verlauf; jede Anzeige muesste ihn lesen. Die Spalte sagt es dort,
-- wo die Zeile steht, und sie entscheidet, was sich entfernen laesst: eine
-- von Hand nachgetragene Zeile ja, eine gelesene nie (Migration 0039,
-- "verworfen wird nie etwas").
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel und
-- kein neuer Isolationstest nach Regel 6. Die Zugriffsregel der Tabelle gilt
-- je Zeile und deckt die Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table eigene_abrechnung_position
  add column von_hand boolean not null default false;

comment on column eigene_abrechnung_position.von_hand is
  'Wahr: vom Vermieter nach der Uebernahme nachgetragen, nicht vom Blatt '
  'gelesen. Nur eine solche Zeile laesst sich wieder entfernen. ADR 0309.';
