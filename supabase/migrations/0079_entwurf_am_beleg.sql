-- =============================================================================
-- Der Entwurf einer Rechnung, am Beleg. ADR 0255, Issue #580.
--
-- Wer auf der Rechnungsseite ohne den Haken "Geprueft" speichert, behaelt
-- seine Angaben: Kopfwerte, Positionen, Objekt, Zahlungsangabe, Notiz. Bis
-- hierher schickte die Seite dann nur "Bestaetigung zuruecknehmen", und alles
-- Eingetragene war verloren. Festlegung von Lasse am 2026-10-02: der Entwurf
-- liegt auf dem Server, weil ein Stapel Rechnungen ueber Tage und an
-- verschiedenen Geraeten geprueft wird und die Rechnungsliste "angefangen"
-- zeigen soll.
--
-- **Ein Entwurf zaehlt nie** (ADR 0052). Er ist eine Spalte neben den
-- bestaetigten Werten und keine Kostenzeile; kein Leser der Abrechnung, der
-- Finanzen oder der Pruefung waehlt sie aus. Er ist per Konstruktion
-- unvollstaendig, und die Datenbank prueft an ihm nur, dass er ein Objekt ist
-- und begrenzt; die Form prueft lib/belegentwurf.ts.
--
-- **Eine Spalte an `beleg` und keine eigene Tabelle.** Je Beleg gibt es
-- hoechstens einen Entwurf, und er lebt und stirbt mit dem Beleg. Als Spalte
-- geht er beim Entfernen der Zeile von selbst mit, die Zugriffsregel
-- `beleg_eigene` (Migration 0059) gilt je Zeile und deckt ihn, und die Regel
-- "kein Entwurf neben einer Bestaetigung" ist eine Bedingung an derselben
-- Zeile statt einer Regel ueber zwei Tabellen. Abgewogen in ADR 0255.
--
-- **Er verschwindet bei der Bestaetigung**, auf jedem Weg: sechs Stellen im
-- Server setzen `vom_nutzer_geprueft`, und eine Regel, die jede kennen muss,
-- ist an der siebten falsch. Ein Ausloeser leert ihn im selben Schreiben, in
-- dem der Beleg auf geprueft geht; die Bedingung darunter weist jeden
-- Entwurf an einem schon bestaetigten Beleg ab.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest nach Regel 6, wie bei Migration 0066 und 0069. Die Faelle
-- fuer die Spalte stehen trotzdem in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column entwurf jsonb,
  add column entwurf_geaendert_am timestamptz;

-- Ein Entwurf hat immer seinen Zeitpunkt, und ein Zeitpunkt nie ohne Entwurf.
alter table beleg
  add constraint beleg_entwurf_mit_zeitpunkt
    check ((entwurf is null) = (entwurf_geaendert_am is null));

-- Ein Objekt und keine Liste, keine Zahl, kein Text.
alter table beleg
  add constraint beleg_entwurf_ist_objekt
    check (entwurf is null or jsonb_typeof(entwurf) = 'object');

-- Begrenzt. Der Server nimmt hoechstens 64 KiB an, gemessen am JSON, wie er
-- es schreibt; die Textform von jsonb setzt Leerzeichen dazu. Die Grenze hier
-- ist die Rueckfallsicherung und deshalb doppelt so weit.
alter table beleg
  add constraint beleg_entwurf_begrenzt
    check (entwurf is null or octet_length(entwurf::text) <= 131072);

-- Kein Entwurf neben einer Bestaetigung (ADR 0052).
alter table beleg
  add constraint beleg_entwurf_nur_ungeprueft
    check (entwurf is null or not vom_nutzer_geprueft);

-- --- Bei der Bestaetigung weg ------------------------------------------------

create or replace function intern.beleg_entwurf_endet()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.entwurf := null;
  new.entwurf_geaendert_am := null;
  return new;
end;
$$;

revoke all on function intern.beleg_entwurf_endet() from public;

comment on function intern.beleg_entwurf_endet() is
  'Leert den Entwurf eines Belegs, wenn er auf geprueft geht. Gleich auf '
  'welchem Weg: die Bestaetigung einer Rechnung, die Uebernahme eines '
  'Vertrags, einer Anpassung oder einer eigenen Abrechnung. ADR 0255.';

create trigger beleg_entwurf_endet
  before update of vom_nutzer_geprueft on beleg
  for each row
  when (new.vom_nutzer_geprueft and not old.vom_nutzer_geprueft)
  execute function intern.beleg_entwurf_endet();

comment on trigger beleg_entwurf_endet on beleg is
  'Ein Entwurf zaehlt nie; mit der Bestaetigung entstehen die Zahlen, und der '
  'Entwurf hat keinen Grund mehr. ADR 0255.';

comment on column beleg.entwurf is
  'Was der Vermieter auf der Rechnungsseite eingetragen hat, ohne zu '
  'bestaetigen: Kopfwerte, Positionen, Objekt, Notiz (Form: Belegentwurf in '
  'lib/vertrag.ts). Zaehlt nie in einer Abrechnung, den Finanzen oder einer '
  'Pruefung. Nur am Kopf, nur ungeprueft. Geschrieben aus '
  'lib/server/belegentwurf.ts. ADR 0255.';

comment on column beleg.entwurf_geaendert_am is
  'Wann der Entwurf zuletzt gespeichert wurde. Null genau dann, wenn keiner '
  'vorliegt. Daran zeigt die Rechnungsliste "angefangen". ADR 0255.';
