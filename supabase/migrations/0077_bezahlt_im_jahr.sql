-- =============================================================================
-- Bezahlt im Abrechnungsjahr. ADR 0253, Issue #582.
--
-- Beim Abflussprinzip faellt eine Rechnung in das Abrechnungsjahr, in dem sie
-- bezahlt wurde. Bis hierher kannte der Beleg dafuer nur `zahlungsdatum`
-- (Migration 0001), und den Tag weiss der Vermieter beim Hochladen oft nicht.
-- Seit ADR 0253 genuegt das Jahr: "bezahlt im Abrechnungsjahr 2025". Das genaue
-- Datum bleibt freiwillig und gewinnt, wenn es da ist.
--
-- **Das Abrechnungsjahr, nicht das Kalenderjahr.** Es heisst nach dem Jahr, in
-- dem das Wirtschaftsjahr des Objekts beginnt, wie ueberall im Projekt. Bei den
-- Objekten, die es heute gibt, ist das dasselbe; bei einem Wirtschaftsjahr ab
-- dem 1. August nicht.
--
-- **Ob ein Datum zum Jahr passt, prueft der Server**, nicht diese Tabelle: das
-- haengt am Wirtschaftsjahr des Objekts, und ein Beleg im Eingang hat noch
-- keines. Die Bedingung hier haelt nur eine grobe Spanne, damit kein anderer
-- Schreibweg eine Jahreszahl ablegt, die keine ist. Enger prueft der Server:
-- er nimmt nur 2000 bis zum laufenden Jahr plus eins an (lib/abfluss.ts).
-- Diese Grenze waechst jedes Jahr und gehoert deshalb nicht in eine
-- Bedingung, die mit jedem Jahreswechsel eine neue Migration braeuchte.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: die Regel an `beleg` gilt je Zeile und deckt die neue
-- Spalte. Regel 6 ist damit erfuellt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column bezahlt_im_jahr smallint;

alter table beleg
  add constraint beleg_bezahlt_im_jahr_spanne
    check (bezahlt_im_jahr is null or bezahlt_im_jahr between 1900 and 2100);

comment on column beleg.bezahlt_im_jahr is
  'Das Abrechnungsjahr, in dem die Rechnung bezahlt wurde, wie der Vermieter es angibt. '
  'Beim Abflussprinzip gilt: zahlungsdatum, sonst dieses Jahr, sonst das Jahr des '
  'Rechnungsdatums (ADR 0253, lib/abfluss.ts). Null: nicht angegeben.';
