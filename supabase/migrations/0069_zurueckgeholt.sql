-- =============================================================================
-- Der Vermieter holt ein Dokument aus dem Archiv zurueck. ADR 0227, Punkt 10,
-- Issue #495.
--
-- Das Archiv ist berechnet und nicht gespeichert (ADR 0227, Punkt 1): ob ein
-- Mieterhoehungsschreiben ohne Wirkung ist, stuft der Server bei jedem Aufruf
-- gegen den heutigen Stand ein. Zum Archiv gehoeren ausserdem, was der
-- Vermieter selbst archiviert hat (`vom_nutzer_geprueft` ohne Stufe), und die
-- frueheren Vertraege (`frueherer_vertrag`, ADR 0213). Alles davon laesst sich
-- zurueckholen (Festlegung 26).
--
-- **Eine Tatsache, kein Zustand.** Die Berechnung allein kann nicht wissen,
-- dass der Vermieter ein Dokument zurueckgeholt hat; ordnete die Software es
-- beim naechsten Aufruf wieder ein, fiele derselbe Irrtum ein zweites Mal,
-- still. Gespeichert wird deshalb genau das eine: wann zurueckgeholt wurde.
-- Welcher der drei Faelle es war, sagen die uebrigen Spalten
-- (`vom_nutzer_geprueft`, `frueherer_vertrag`, die Art), und was die Spalte
-- verbietet, ist in allen dreien dasselbe: ein Einordnen oder Uebernehmen ohne
-- den Vermieter. Kein Grund und kein Zustand der Einordnung kommt in die
-- Datenbank; die Gruende stehen im Code (lib/server/archiv.ts).
--
-- Leer, solange nicht zurueckgeholt ist. Kein Vorgabewert und keine Pflicht:
-- ein neues Dokument ist nie zurueckgeholt, und wer einfuegt, laesst sie leer.
-- Legt der Vermieter das Dokument danach selbst wieder ab, bleibt sie gesetzt
-- und haelt nur die Software fern.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `beleg_eigene` (Migration 0059) gilt je Zeile und deckt die
-- neue Spalte, wie bei `bestaetigte_art` (Migration 0066). Regel 6 ist damit
-- erfuellt, ohne dass etwas dazukommt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column zurueckgeholt_am timestamptz;

comment on column beleg.zurueckgeholt_am is
  'Wann der Vermieter dieses Dokument aus dem Archiv zurueckgeholt hat. Null: '
  'nie zurueckgeholt. Gesetzt, ordnet die Software es nie wieder von selbst ins '
  'Archiv ein und uebernimmt einen Vertrag nie ohne Pruefbildschirm. Nur am '
  'Kopf gesetzt. Siehe ADR 0227, Punkt 10.';
