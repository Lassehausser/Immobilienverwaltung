-- =============================================================================
-- Bezahlt im Monat. ADR 0355, ersetzt ADR 0253; Issue #1034.
--
-- Beim Abflussprinzip faellt eine Rechnung in das Abrechnungsjahr, in dem sie
-- bezahlt wurde. Bis hierher fragte die Seite nach diesem Jahr selbst
-- (`bezahlt_im_jahr`, Migration 0077). Der Vermieter weiss beim Bezahlen aber
-- nicht, wo das Abrechnungsjahr seines Objekts beginnt; er weiss, in welchem
-- Monat er gezahlt hat. Seit ADR 0355 wird deshalb der Monat gefragt, und der
-- Server ordnet ihn dem Abrechnungsjahr zu.
--
-- **Ein Tag, und zwar der Erste.** Der Monat steht als `date` am Ersten des
-- Monats, neben `zahlungsdatum` (date) und `bezahlt_im_jahr` (smallint). Ein
-- `date` sortiert und vergleicht wie die Nachbarspalte; die Bedingung haelt,
-- dass nie ein Tag mitten im Monat als Monat gespeichert wird -- der waere
-- ein Zahlungsdatum, und das hat seine eigene Spalte.
--
-- **Der Monat haengt nicht am Objekt.** Welches Abrechnungsjahr er bedeutet,
-- rechnet der Server nach dem Wirtschaftsjahr des Objekts (lib/abfluss.ts).
-- Eine Antwort an einer Rechnung im Eingang bleibt so richtig, wenn das Objekt
-- feststeht. Beginnt das Wirtschaftsjahr nicht am Monatsersten, reicht der
-- Monat, in dem es beginnt, nicht (Grenzmonat, ADR 0355 Punkt 1); auch das
-- entscheidet der Server und nicht diese Tabelle.
--
-- **Die Spanne ist grob**, wie bei `bezahlt_im_jahr`: 1900 bis 2100, damit
-- kein anderer Schreibweg einen Monat ablegt, der keiner ist. Enger prueft der
-- Server: Januar 2000 bis Dezember des laufenden Jahres plus eins. Diese
-- Grenze waechst jedes Jahr und gehoert deshalb nicht in eine Bedingung.
--
-- `bezahlt_im_jahr` bleibt. Wo es gespeichert ist, zaehlt es weiter, nach dem
-- Monat (ADR 0355, Punkt 2).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: die Regel an `beleg` gilt je Zeile und deckt die neue
-- Spalte. Regel 6 ist damit erfuellt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column bezahlt_im_monat date;

alter table beleg
  add constraint beleg_bezahlt_im_monat_erster
    check (
      bezahlt_im_monat is null
      or (extract(day from bezahlt_im_monat) = 1
          and bezahlt_im_monat between date '1900-01-01' and date '2100-12-01')
    );

comment on column beleg.bezahlt_im_monat is
  'Der Monat, in dem die Rechnung bezahlt wurde, am Ersten des Monats, wie der Vermieter ihn angibt. '
  'Beim Abflussprinzip gilt: zahlungsdatum, sonst dieser Monat (ausser im Grenzmonat), sonst '
  'bezahlt_im_jahr, sonst bei Hausgeld und Messdienst der Leistungszeitraum, sonst das '
  'Rechnungsdatum (ADR 0355, lib/abfluss.ts). Null: nicht angegeben.';
