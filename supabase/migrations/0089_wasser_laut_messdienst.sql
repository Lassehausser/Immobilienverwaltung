-- =============================================================================
-- Wasser und Abwasser: der Katalog schlaegt "laut Messdienst" vor
--
-- Bis hierher stand bei 'wasserversorgung' und 'entwaesserung' der Schluessel
-- 'verbrauch'. Der Server gab dem Rechenkern aber nie Mengen, und eintragen
-- liessen sie sich nirgends. Wer den Vorschlag uebernahm, bekam eine
-- Abrechnung, die abbrach (Issue #671).
--
-- Jetzt 'externe_abrechnung', wie bei Heizung und Warmwasser: Wasser rechnet
-- in aller Regel der Messdienst ab, und seine Betraege lassen sich je Wohnung
-- und je Mieter eintragen (ADR 0291). Angeboten wird der Schluessel nur auf
-- einer Messdienstabrechnung mit Betraegen je Einheit (ADR 0254, Punkt 3).
--
-- Nur der Systemkatalog, kein Schema. Die eigenen Kostenarten eines
-- Vermieters bleiben, wie sie sind. `lib/katalog.ts` traegt dieselbe Aenderung;
-- tests/katalog.test.ts haelt beide gegeneinander.
--
-- → ADR 0289, Issue #671
-- =============================================================================

update kostenart set standard_schluessel = 'externe_abrechnung'
 where benutzer_id is null and code = 'wasserversorgung';

update kostenart set standard_schluessel = 'externe_abrechnung'
 where benutzer_id is null and code = 'entwaesserung';
