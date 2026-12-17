-- =============================================================================
-- Die Antworten am Dokument bekommen eine Fassung. ADR 0419, Issue #1318.
--
-- Jede Antwort auf eine Rueckfrage oder einen Hinweis steht in
-- `beleg.hinweis_antworten` (Migration 0076), alle zusammen in einer Spalte.
-- Gespeichert wurde als Lesen, Aendern, Schreiben der ganzen Spalte. Zwei
-- Antworten 0,1 s auseinander lasen beide den Stand davor, und die zweite
-- schrieb die erste weg (Testlauf vom 2026-10-22, Wohnung 15: der Vorname
-- war verloren).
--
-- `hinweis_antworten_fassung` zaehlt jedes Schreiben der Spalte. Der Server
-- schreibt nur, wenn die Fassung noch die ist, die er gelesen hat, und zaehlt
-- sie dabei hoch; sonst liest er neu und wendet seine Aenderung auf den neuen
-- Stand an (lib/server/antwortspalte.ts). So geht keine Antwort verloren, und
-- die Oberflaeche erkennt an der Fassung, welcher Stand der neuere ist.
--
-- **Eine Spalte, keine neue Tabelle** (Lasse, 2026-10-26). Die Antworten
-- bleiben, wo sie sind; nur das Schreiben wird bedingt. Ohne
-- Datenbankfunktion (ADR 0005): die Bedingung steht im Filter des Schreibens.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6: die Spalte
-- steht unter der Regel, die `beleg` schon hat.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column hinweis_antworten_fassung bigint not null default 0
    constraint beleg_hinweis_antworten_fassung_ab_null check (hinweis_antworten_fassung >= 0);

comment on column beleg.hinweis_antworten_fassung is
  'Wie oft hinweis_antworten geschrieben wurde. Der Server schreibt die Antworten nur, wenn die Fassung '
  'noch die gelesene ist, und zaehlt sie dabei hoch. ADR 0419, Issue #1318.';
