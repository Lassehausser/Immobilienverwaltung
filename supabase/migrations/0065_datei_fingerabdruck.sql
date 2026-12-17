-- =============================================================================
-- Dieselbe Datei zweimal hochgeladen. Issue #436, Muster aus ADR 0130.
--
-- Laedt der Vermieter dieselbe Datei zweimal hoch, entstehen zwei Belege, und
-- nichts faellt auf: das Hochladen prueft nichts, und nirgends steht, welche
-- Bytes eine Datei hatte. Die Doppelprobe aus ADR 0130 greift erst beim
-- Bestaetigen und nur fuer Rechnungen; ein doppelt hochgeladener Mietvertrag
-- kann so zu einem zweiten Mietverhaeltnis werden.
--
-- **Am Beleg der Fingerabdruck seiner Datei**: sha256 ueber die Bytes, als 64
-- Zeichen hexadezimal. Gesetzt beim Hochladen (lib/server/belege.ts,
-- `nimmBelegAn`), sonst nirgends. Gleiche Bytes heissen dieselbe Datei, auch
-- in einem anderen Objekt.
--
-- **Ein Hinweis, keine Sperre**, wie in ADR 0130: ein Grundsteuerbescheid fuer
-- zwei Haeuser darf zweimal liegen. Der Server sagt beim Hochladen und in der
-- Liste, dass dieselbe Datei schon da ist; entschieden wird vom Vermieter.
-- Deshalb **kein eindeutiger Index**.
--
-- **Freiwillig und ohne Nachtrag.** Belege von vor dieser Migration haben
-- keinen Fingerabdruck, und er wird hier nicht nachgetragen: die Datenbank
-- kommt an die Bytes nicht heran. Ein alter Beleg ist fuer die Probe
-- unsichtbar, bis er noch einmal hochgeladen wird. Von Hand erfasste Belege
-- ohne Datei haben nie einen.
--
-- Der Index dient der einen Frage beim Hochladen: gibt es im Konto schon
-- eine Datei mit diesem Fingerabdruck? Nur ueber Zeilen, die einen tragen.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: `beleg_eigene`
-- (Migration 0059) gilt je Zeile und deckt die neue Spalte. Kein neuer
-- Fremdschluessel.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column datei_sha256 text
    constraint beleg_datei_sha256_form check (datei_sha256 ~ '^[0-9a-f]{64}$');

comment on column beleg.datei_sha256 is
  'sha256 der hochgeladenen Bytes, 64 Zeichen hexadezimal klein. Gesetzt beim '
  'Hochladen; null bei Belegen von vor Migration 0065 und bei solchen ohne '
  'Datei. Gleicher Wert im selben Konto heisst: dieselbe Datei liegt zweimal. '
  'Ein Hinweis, keine Sperre (ADR 0130, Issue #436).';

create index beleg_datei_sha256_idx on beleg (benutzer_id, datei_sha256)
  where datei_sha256 is not null;
