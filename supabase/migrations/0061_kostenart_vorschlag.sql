-- =============================================================================
-- Was die Wortliste vorgeschlagen hat, neben dem, was gewaehlt wurde
--
-- Nach ADR 0214, Issue #437. Beim Uebernehmen einer eigenen Abrechnung haelt
-- der Server zu jeder Zeile fest, welche Kostenart die Wortliste zu ihrem Text
-- vorgeschlagen hat. Er deutet dafuer den uebernommenen Text selbst neu
-- (lib/server/eigene-abrechnung.ts) und nimmt nichts aus der Anfrage.
--
-- Bis hierher stand nur die Wahl des Vermieters da (`kostenart_id`). Ob die
-- Liste traegt, liess sich deshalb nur an Stichproben messen. Mit diesen zwei
-- Spalten wird abfragbar, wie oft Vorschlag und Wahl auseinandergehen, und bei
-- welchen Woertern.
--
-- Die Spalten wirken auf nichts. Keine Stelle liest sie, um etwas zu
-- entscheiden oder vorzubelegen.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: die Spalten stehen unter
-- den Regeln aus Migration 0039 und 0059.
-- =============================================================================

alter table eigene_abrechnung_position
  add column kostenart_vorschlag_id uuid references kostenart(id),
  add column kostenart_vorschlag_kandidaten text[];

alter table eigene_abrechnung_position
  add constraint eap_vorschlag_eindeutig_oder_kandidaten check (
    kostenart_vorschlag_id is null
    or kostenart_vorschlag_kandidaten is not distinct from '{}'
  );

comment on column eigene_abrechnung_position.kostenart_vorschlag_id is
  'Die Kostenart, die die Wortliste zu kostenart_text vorgeschlagen hat, '
  'festgehalten beim Uebernehmen. Null heisst: kein eindeutiger Vorschlag. '
  'Wird nie gelesen, um etwas zu entscheiden. Siehe ADR 0214.';

comment on column eigene_abrechnung_position.kostenart_vorschlag_kandidaten is
  'Die Katalogcodes einer mehrdeutigen Zeile, etwa {heizung,wasserversorgung} '
  'bei "Heizung, Warm/Kaltwasser". Leer heisst: festgehalten, aber nicht '
  'mehrdeutig. Null heisst: nicht festgehalten -- bei Zeilen aus der Zeit vor '
  'Migration 0061 der Normalfall. Siehe ADR 0214.';
