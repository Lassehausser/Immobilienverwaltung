-- =============================================================================
-- Ein Schreiben nennt einen anderen bisherigen Betrag: gemerkt an der Anpassung
--
-- Anlass: Issue #1718, ADR 0519. Ein Schreiben vom 27.01.2025 erhoeht zum
-- 01.04.2025 die Miete und nennt die Vorauszahlung „bisher 235 €“. Das System
-- kennt bis zum 31.03.2025 nur die 190 € aus dem Vertrag. Der bisherige Betrag
-- laut Schreiben stand schon an der Anpassung (`vorauszahlung_*_alt_cent`,
-- 0042), aber nichts verglich ihn, und die Abrechnung 2025 rechnete Januar bis
-- Maerz still mit 190 €.
--
-- Entscheidung von Lasse am 2026-11-16/17: beim Uebernehmen merken, nicht
-- fragen; erst die Abrechnung fragt, und nur, wenn es sie betrifft. Die
-- Antwort wird gemerkt und nicht wieder gefragt.
--
-- Gemerkt wird an der Anpassung aus dem Schreiben und nicht in einer eigenen
-- Tabelle: Briefdatum (`schreiben_datum`), Stichtag (`gilt_ab`) und Betrag
-- laut Schreiben (`vorauszahlung_*_alt_cent`) stehen dort schon, und wird die
-- Anpassung entfernt, faellt die Abweichung mit ihr. Neu sind:
--
--   vorauszahlung_*_bisher_cent  die Vorauszahlung laut System am Tag vor dem
--                                Stichtag, beim Uebernehmen; gesetzt genau
--                                dann, wenn das Schreiben eine andere nennt
--   bisheriger_betrag_geklaert_am  wann die Frage der Abrechnung beantwortet
--                                  wurde; danach wird nicht wieder gefragt
--   bisheriger_betrag_ab           ab welchem Tag die Antwort den Betrag laut
--                                  Schreiben eingetragen hat
--
-- Keine neue Tabelle, keine neue Zugriffsregel: mietanpassung_eigene (0042,
-- Form aus ADR 0192) gilt fuer jede Spalte. Als neue Migration, nicht als
-- Aenderung an 0042 (AGENTS.md Regel 4). Bestehende Zeilen bleiben leer: eine
-- Abweichung wird erst beim naechsten Uebernehmen gemerkt.
-- =============================================================================

alter table mietanpassung
  add column vorauszahlung_betriebskosten_bisher_cent bigint,
  add column vorauszahlung_heizkosten_bisher_cent bigint,
  add column bisheriger_betrag_geklaert_am timestamptz,
  add column bisheriger_betrag_ab date;

-- Beide Betraege laut System oder keiner: gemerkt wird die Stufe als Ganzes.
alter table mietanpassung
  add constraint ma_bisher_beide_oder_keiner check (
    (vorauszahlung_betriebskosten_bisher_cent is null) = (vorauszahlung_heizkosten_bisher_cent is null)
  );

-- Eine Antwort gibt es nur zu einer gemerkten Abweichung, und mit ihrem Tag.
alter table mietanpassung
  add constraint ma_bisher_geklaert_mit_tag check (
    (bisheriger_betrag_geklaert_am is null) = (bisheriger_betrag_ab is null)
    and (bisheriger_betrag_geklaert_am is null or vorauszahlung_betriebskosten_bisher_cent is not null)
  );

comment on column mietanpassung.vorauszahlung_betriebskosten_bisher_cent is
  'Vorauszahlung Betriebskosten laut System am Tag vor dem Stichtag, beim '
  'Uebernehmen. Gesetzt nur, wenn das Schreiben eine andere bisherige '
  'Vorauszahlung nennt (ADR 0519).';
comment on column mietanpassung.vorauszahlung_heizkosten_bisher_cent is
  'Vorauszahlung Heizkosten laut System am Tag vor dem Stichtag, beim '
  'Uebernehmen. Gesetzt nur mit vorauszahlung_betriebskosten_bisher_cent (ADR 0519).';
comment on column mietanpassung.bisheriger_betrag_geklaert_am is
  'Wann die Frage der Abrechnung nach dem bisherigen Betrag beantwortet wurde. '
  'Danach wird nicht wieder gefragt (ADR 0519).';
comment on column mietanpassung.bisheriger_betrag_ab is
  'Ab welchem Tag die Antwort den bisherigen Betrag laut Schreiben eingetragen hat (ADR 0519).';
