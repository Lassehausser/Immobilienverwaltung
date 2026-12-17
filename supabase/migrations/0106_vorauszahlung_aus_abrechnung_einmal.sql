-- =============================================================================
-- Aus einem Dokument entsteht hoechstens eine geltende Anpassung der
-- Vorauszahlung. ADR 0325 (Folgen 2026-10-07, Durchsicht), Issue #865.
--
-- Der Server prueft vor dem Eintragen, ob aus der eigenen Abrechnung schon
-- eine Anpassung entstanden ist (`bestaetigeVorauszahlungsaenderung` in
-- lib/server/vorauszahlungsaenderung.ts). Zwei Bestaetigungen zugleich, etwa
-- aus zwei Fenstern mit verschiedenem Tag, liefen beide an dieser Pruefung
-- vorbei: `ma_je_stichtag_einmal` (Migration 0054) faengt nur denselben Tag
-- am selben Mietverhaeltnis. Der Index haelt es in der Datenbank.
--
-- Eng gefasst: nur der Anlass `vorauszahlungsanpassung` und nur geltende
-- Zeilen (`ausgang = 'gilt'`). Eine zurueckgenommene oder ersetzte Anpassung
-- (Migration 0054) zaehlt nicht, und ein Mieterhoehungsschreiben ergibt ohnehin
-- hoechstens eine Anpassung (ADR 0226). Keine neue Tabelle, keine neue
-- Zugriffsregel, keine neue Spalte.
-- =============================================================================

create unique index ma_vorauszahlung_je_beleg_einmal
  on mietanpassung (beleg_id)
  where beleg_id is not null and ausgang = 'gilt' and anlass = 'vorauszahlungsanpassung';
