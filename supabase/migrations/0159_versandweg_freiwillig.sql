-- =============================================================================
-- Der Weg des Versands wird freiwillig, das Datum bleibt Pflicht
--
-- Anlass: Issue #1571. Wer die Abrechnung per WhatsApp oder Nachricht
-- schickt, konnte den Versand nur mit einem falschen Weg eintragen (Post,
-- E-Mail, persoenlich) oder musste ihn offen lassen; dann fragte die naechste
-- Fassung, ob die vorige schon verschickt ist.
--
-- Entscheidung von Lasse am 2026-11-11 (ADR 0494, ersetzt ADR 0246 in diesem
-- Satz): beim Eintragen des Versands ist der Weg freiwillig, das Datum
-- Pflicht. Ohne Weg gilt die Fassung mit dem Datum als verschickt.
--
-- Die Regel `ausgangsfassung_versand_vollstaendig` aus 0072 verlangte Datum
-- und Weg nur zusammen (`(versendet_am is null) = (versandweg is null)`).
-- Gelockert zu: ein Weg nur mit einem Datum. Die beiden anderen Teile bleiben
-- wortgleich: eine versendete Fassung hat ein Datum, und nur eine versendete
-- oder ersetzte traegt eines. Jede bestehende Zeile erfuellt auch die neue
-- Regel; keine Zeile aendert sich.
--
-- Unberuehrt: `ausgangsfassung_versandweg_bekannt` (nur Post, E-Mail,
-- persoenlich oder leer) und der Ausloeser `ausgangsfassung_unveraenderlich`,
-- der den Versand nur beim Uebergang von geprueft nach versendet eintragen
-- laesst. Keine neue Tabelle, keine neue Spalte, keine neue Zugriffsregel.
-- Als neue Migration, nicht als Aenderung an 0072 (AGENTS.md Regel 4).
-- =============================================================================

-- Ohne `if exists`: hiesse die Regel anders, bricht die Migration ab, statt
-- die alte Regel still stehen zu lassen, die ein Datum ohne Weg weiter abwiese.
alter table ausgangsfassung
  drop constraint ausgangsfassung_versand_vollstaendig;

alter table ausgangsfassung
  add constraint ausgangsfassung_versand_vollstaendig
  check ((versandweg is null or versendet_am is not null)
    and (zustand <> 'versendet' or versendet_am is not null)
    and (zustand in ('versendet', 'ersetzt') or versendet_am is null));

comment on column ausgangsfassung.versandweg is
  'Wie der Vermieter die Fassung verschickt hat: post, email oder persoenlich. '
  'Freiwillig; steht nur mit versendet_am (ADR 0494, Migration 0159).';
