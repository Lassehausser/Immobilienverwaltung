-- =============================================================================
-- Woher die Anteile einer Kostenzeile stammen. ADR 0357, Folgen vom
-- 2026-10-14, Issue #864.
--
-- Das Dokument an den Mieter nennt eine Direktzuordnung an mehrere Einheiten
-- je nach Herkunft der Anteile verschieden (Lasse, 2026-10-14, Frage 32):
--
-- - `hand`: vom Vermieter eingetragen, etwa die Zahl der Rauchwarnmelder.
--   Das Dokument sagt „Ihre Wohnung 3 von 5“.
-- - `abrechnung`: die Betraege je Einheit aus der eigenen Abrechnung des
--   Objekts (ADR 0357, Punkt 2), unveraendert uebernommen. „1.390 von 2.317“
--   sagte dem Mieter nichts; das Dokument sagt „Ihr Anteil 59,99 %“, im
--   Rechenkern gerechnet.
--
-- Die Herkunft bestimmt der Server beim Bestaetigen (`herkunftDerAnteile` in
-- lib/schluesselvorlage.ts), nicht die Seite: dieselben Zahlen wie die
-- Vorbelegung aus der Abrechnung heissen `abrechnung`, jede Aenderung `hand`.
-- Alle Zeilen einer Kostenzeile tragen dieselbe.
--
-- **Die Vorgabe `hand`** fuellt den Bestand (Zeilen aus 0126, es gibt noch
-- keine eingespielten) und haelt jeden Schreibweg lauffaehig, der die Spalte
-- nicht kennt -- dasselbe Muster wie `schluessel_herkunft` in 0078. Ein
-- Schreibweg, der sie vergisst, fuehrt Anteile aus der Abrechnung als
-- Stueckzahl; das Dokument nennt dann „Ihre Wohnung 1.390 von 2.317“, was
-- stimmt, aber weniger sagt.
--
-- Eine eigene Migration und keine Aenderung an 0126: jene lag schon auf dem
-- Server, als die Frage entschieden war (AGENTS.md Regel 4).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6:
-- `kpa_eigene` (0126) gilt je Zeile und deckt die neue Spalte. Kein neuer
-- Verweis.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition_anteil
  add column herkunft text not null default 'hand',
  add constraint kpa_herkunft_bekannt check (herkunft in ('abrechnung', 'hand'));

comment on column kostenposition_anteil.herkunft is
  'Woher die Anteile stammen: abrechnung (Betraege je Einheit der eigenen '
  'Abrechnung, unveraendert) oder hand (vom Vermieter eingetragen). Bestimmt, '
  'wie das Dokument an den Mieter den Anteil nennt (ADR 0357).';
