-- =============================================================================
-- Der Beleg merkt sich, aus welchem Schritt des gefuehrten Uploads er kam
--
-- Nach ADR 0074. Der Browser haengt beim Hochladen ein Feld `art` an das
-- Formular: den Teilschritt, in dem der Vermieter die Datei abgelegt hat.
-- app/api/belege/route.ts hat es bisher nicht gelesen, und es fiel lautlos
-- weg. Diese Migration gibt ihm einen Ort.
--
-- Die Spalte steht NEBEN `dokumentart` und nicht an ihrer Stelle. Die beiden
-- sind zwei verschiedene Tatsachen: `erklaerte_art` ist die Aussage des
-- Vermieters, `dokumentart` das Ergebnis der Einordnung. Zusammengelegt waere
-- spaeter nicht mehr zu sagen, welche von beiden dort steht — dasselbe
-- Argument, mit dem `beleg_extraktion` neben dem Beleg steht statt in ihm.
--
-- Warum die Trennung mehr ist als Ordnungsliebe: die vier Stufen bilden nicht
-- auf die sechzehn Arten aus lib/beleg/feldverzeichnis.ts ab. Die Stufe
-- `betriebskostenabrechnung` kann ein Messdienstpaket meinen, die Abrechnung
-- eines Verwalters oder die eigene ausgehende an einen Mieter — und die
-- letzte ist nach ADR 0040 ein Sperrfach, aus dem nie eine Kostenzeile
-- entstehen darf. Eine Stufe, die als Dokumentart eingetragen wuerde, koennte
-- genau diese Sperre aufheben.
--
-- Weichen Stufe und gelesene Art voneinander ab, entsteht ein Befund fuer den
-- Vermieter. Der Widerspruch wird nicht still aufgeloest, in keine Richtung.
--
-- Keine neue Tabelle, also keine neue Policy und kein neuer Isolationstest:
-- die Zugriffsregeln von `beleg` aus Migration 0001 gelten unveraendert auch
-- fuer diese Spalte. Regel 6 ist damit erfuellt, ohne dass etwas dazukommt.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0019 nicht, sie traegt nach.
-- =============================================================================

alter table beleg add column erklaerte_art text;

-- Die vier Stufen des gefuehrten Uploads, wie sie in app/anbindung/typen.ts
-- unter `Uploadart` stehen.
--
-- Diese Liste wird hier wiederholt, und das ist die Ausnahme von dem, was
-- Migration 0013 zu `beleg_extraktion.herkunft` sagt ("zwei Listen an zwei
-- Orten laufen auseinander"). Der Grund: an dieser Liste haengt eine Sperre.
-- `dokumentart` durfte ungeprueft bleiben, solange ein falscher Wert nur eine
-- schlechte Auskunft war; eine Stufe steuert dagegen, welcher Fragebogen
-- gelesen wird. Ein unbekannter Wert soll hier scheitern und nicht
-- durchlaufen.
--
-- Eine fuenfte Stufe ist deshalb immer eine Aenderung an drei Stellen: hier,
-- in app/anbindung/typen.ts und in lib/beleg/weiche.ts. Ein Test haelt die
-- beiden Codelisten gegeneinander; diese Regel haelt die Datenbank dagegen.
--
-- null heisst: ausserhalb des gefuehrten Uploads hochgeladen — von Hand
-- erfasst, oder in den Eingang gelegt, bevor klar war, wohin er gehoert
-- (Migration 0019).
alter table beleg add constraint beleg_erklaerte_art_bekannt
  check (erklaerte_art is null or erklaerte_art in (
    'mietvertrag', 'betriebskostenabrechnung', 'rechnung', 'stammdaten'
  ));

comment on column beleg.erklaerte_art is
  'Der Teilschritt des gefuehrten Uploads, in dem der Vermieter die Datei '
  'abgelegt hat. Vorauswahl fuer die Einordnung, nie ihr Ergebnis. '
  'Siehe ADR 0074.';
