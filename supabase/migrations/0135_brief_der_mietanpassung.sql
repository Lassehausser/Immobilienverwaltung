-- =============================================================================
-- Aus welchem Brief eine Mietanpassung stammt. ADR 0392, Issue #905.
--
-- Eine Datei kann mehrere Erhoehungsschreiben tragen, und je Brief entsteht
-- eine Mietanpassung (ADR 0392, Punkt 3). `beleg_id` nennt nur die Datei. Bis
-- hierher erkannte der Server am Datum des Schreibens, welcher Brief schon
-- angewendet war, und fiel bei zwei Briefen vom selben Tag oder ohne Datum
-- auf den ersten zurueck -- der zweite galt dann als erledigt oder liess sich
-- ein zweites Mal anwenden.
--
-- `brief` ist die Kennung des Briefes in seiner Datei, wie der Server sie aus
-- der Lesung bildet: Briefdatum, Stichtag und die neuen Betraege
-- (`briefkennung`, lib/server/mietanpassung.ts). Null bei einer Anpassung von
-- Hand und bei Zeilen von vor dieser Migration; eine solche Zeile ordnet der
-- Server einem Brief nur zu, wo die Datei einen einzigen traegt oder das
-- Datum eindeutig ist, sonst bleibt der Brief offen, mit Hinweis.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6: die Spalte
-- steht unter der Regel, die `mietanpassung` schon hat (Migration 0059). Kein
-- Verweis, also nichts beim Schreiben zu pruefen (ADR 0192, Punkt 4), und
-- kein Index: gesucht wird je Datei ueber `beleg_id`, der seinen hat.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table mietanpassung
  add column brief text;

comment on column mietanpassung.brief is
  'Der Brief der Datei (beleg_id), aus dem die Anpassung stammt: Briefdatum, Stichtag und neue Betraege, wie '
  'lib/server/mietanpassung.ts (briefkennung) sie bildet. Null bei einer Anpassung von Hand und bei Zeilen von '
  'vor 0135. ADR 0392.';
