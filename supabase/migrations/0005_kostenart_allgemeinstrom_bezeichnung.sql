-- =============================================================================
-- Bezeichnung: "Beleuchtung, Allgemeinstrom" -> "Allgemeinstrom, Beleuchtung"
--
-- Anlass: beim Erfassen einer Stromrechnung hat der Nutzer die Position nicht
-- gefunden und angenommen, der Katalog kenne keine Kostenart fuer Strom. Sie
-- war vorhanden, aber das gesuchte Wort stand hinten in einem zusammengesetzten
-- Wort und am Zeilenende. In einer Auswahlliste mit 34 Eintraegen wird so etwas
-- ueberlesen.
--
-- Geaendert wird nur die bezeichnung, also der angezeigte Text. Der code
-- 'allgemeinstrom' bleibt unveraendert; ADR 0015 schuetzt den code, nicht die
-- Beschriftung. Keine erfasste Zeile aendert dadurch ihre Bedeutung.
--
-- Als neue Migration, nicht als Aenderung an 0002 (AGENTS.md Regel 4).
-- =============================================================================

update kostenart
   set bezeichnung = 'Allgemeinstrom, Beleuchtung'
 where code = 'allgemeinstrom'
   and benutzer_id is null;
