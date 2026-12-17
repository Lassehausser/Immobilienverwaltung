-- =============================================================================
-- Die Antwort zur Eigentuemergemeinschaft ist die des Vermieters, und das steht
-- am Haus. ADR 0369, Punkt 6, Issue #1040 (Notiz 34).
--
-- Migration 0109 hat jedes Nein auf „noch offen“ gesetzt, weil sich ein
-- bewusstes Nein von der Vorgabe nicht unterscheiden liess (ADR 0337). Im Lauf
-- vom 2026-10-12 wurde Lasse deshalb gefragt, obwohl er schon „nein“ gesagt
-- hatte. Ohne Herkunft laesst sich eine Antwort von einer Vorgabe nicht
-- unterscheiden, und dann setzt die naechste Bereinigung sie zurueck.
--
-- `eigentuemergemeinschaft_beantwortet_am` haelt fest, dass und wann der
-- Vermieter die Angabe gesetzt hat: beim Beantworten in der Abrechnung
-- (`PUT /api/objekte/[id]/eigentuemergemeinschaft`) und wenn das
-- Objektformular sie wirklich aendert. Ein Speichern, das die Angabe nicht
-- aendert, laesst Antwort und Zeitpunkt stehen. Leer heisst: der Vermieter
-- hat nicht geantwortet; nur dann fragt die Abrechnung.
--
-- **Die Bedingung** `objekt_weg_antwort_hat_wert`: ein festgehaltener
-- Zeitpunkt verlangt eine Antwort. Eine gegebene Antwort laesst sich damit
-- nicht still auf „noch offen“ zuruecksetzen; wer das versucht, bekommt eine
-- Absage statt eines leeren Feldes.
--
-- **Kein Wert fuer den Bestand** (ADR 0369, Folgen): er wird vor dem
-- naechsten Lauf geleert.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6; die
-- bestehenden Regeln an `objekt` decken die Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table objekt
  add column eigentuemergemeinschaft_beantwortet_am timestamptz,
  add constraint objekt_weg_antwort_hat_wert
    check (eigentuemergemeinschaft_beantwortet_am is null or ist_weg is not null);

comment on column objekt.eigentuemergemeinschaft_beantwortet_am is
  'Wann der Vermieter gesagt hat, ob das Haus zu einer Eigentuemergemeinschaft '
  'gehoert (ADR 0369). Leer: nicht geantwortet, die Abrechnung fragt. Ein '
  'Speichern, das ist_weg nicht aendert, laesst den Zeitpunkt stehen.';
