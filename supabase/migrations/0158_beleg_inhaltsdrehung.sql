-- =============================================================================
-- Die Drehung eines Blattes nach seinem Inhalt, je Seite der Datei. ADR 0490,
-- Issue #1648, Teil C.
--
-- Am 2026-11-10 standen 6 von 347 Anzeigebildern quer im Viewer: das Telefon
-- war quer gehalten, und die Datei sagte richtig „quer“. `beleg.ausrichtung`
-- (EXIF, Migration 0038) traegt dazu nichts, und sie darf es auch nicht: die
-- Anzeigefassung eines HEIC richtet sich nach ihr schon auf, und eine zweite
-- Drehung dort drehte zweimal (`giltAlsAufgerichtet`, lib/server/blatt.ts).
-- Deshalb eine eigene Spalte, getrennt von EXIF.
--
-- Je Seite der Datei ein rechter Winkel im Uhrzeigersinn: ein Foto hat eine
-- Seite, ein PDF so viele, wie gelesen wurden, und in einem PDF kann eine
-- einzelne Seite quer liegen. Gesetzt nach dem Lesen aus den Kaesten der
-- Lesung (`drehungAusKaesten`, lib/beleg/ausrichtung.ts) und, als Notweg, vom
-- Vermieter (`PUT /api/belege/[id]/drehung`). Null: nicht gedreht.
--
-- `inhaltsdrehung_von_hand`: die Drehung hat der Vermieter gesetzt. Dann
-- ueberschreibt das naechste Lesen sie nicht mehr (Durchsicht vom
-- 2026-11-11).
--
-- Keine neue Tabelle. Die Zugriffsregel an `beleg` gilt fuer die neue Spalte
-- wie fuer jede andere; sie aendert sich nicht.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column inhaltsdrehung smallint[],
  add column inhaltsdrehung_von_hand boolean not null default false;

alter table beleg
  add constraint beleg_inhaltsdrehung_rechte_winkel
  check (inhaltsdrehung is null or inhaltsdrehung <@ array[0, 90, 180, 270]::smallint[]);

comment on column beleg.inhaltsdrehung is
  'Um wie viel Grad im Uhrzeigersinn jede Seite der Datei nach ihrem Inhalt zu drehen ist, damit sie aufrecht steht '
  '(ADR 0490): 0, 90, 180 oder 270, in der Reihenfolge der Seiten. Getrennt von ausrichtung (EXIF), damit nichts zweimal '
  'dreht. Null: nicht gedreht.';

comment on column beleg.inhaltsdrehung_von_hand is
  'Ob der Vermieter die Drehung nach dem Inhalt selbst gesetzt hat (ADR 0490, Punkt 5). Dann setzt das Lesen sie nicht neu.';
