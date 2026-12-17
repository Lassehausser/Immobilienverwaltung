-- =============================================================================
-- Tagesgrenzen je Konto fuer Feedback, Protokoll und Dokumente. #1549,
-- ADR 0464.
--
-- Alle Tester teilen sich eine Datenbank mit 500 MB (ADR 0450). Bis hierher
-- begrenzten `feedback` und `protokoll` nur die Groesse einer Zeile, und
-- Dokumente gar nichts je Konto: ein Konto, das in einer Schleife schreibt,
-- fuellte die Datenbank, und danach scheiterte jedes Speichern fuer alle.
--
-- Die Grenzen, Lasse am 2026-11-04 (Antwort 5a):
--   feedback   200 Zeilen je Konto und Tag
--   protokoll  5000 Zeilen je Konto und Tag
--   beleg      500 Zeilen je Konto und Tag
-- Der Tag gilt nach deutscher Zeit, wie in `leseverbrauch` (Migration 0138).
--
-- Die Klickspur hat hier **keine** Grenze. Die Zahl aus Antwort 5a (20.000
-- Ereignisse) liegt unter dem, was eine Stunde gewoehnlicher Arbeit erzeugt;
-- die Grenze dort wartet auf eine neue Antwort (ADR 0464, Offene Punkte).
--
-- **Ein Ausloeser je Tabelle, eine Funktion fuer alle.** Gezaehlt wird vor dem
-- Anlegen, an den Regeln vorbei (`security definer` in `intern`, ADR 0192
-- Punkt 5): `feedback` darf das Konto nicht lesen (Migration 0149). Die
-- Funktion nimmt die Grenze und die Spalte mit der Zeit aus den Angaben des
-- Ausloesers. Wer die Grenze erreicht, bekommt den Fehler `HV429`; der Server
-- macht daraus `tagesgrenze_erreicht` (lib/meldungen.ts).
--
-- Zaehlen und Anlegen sind kein Vorgang: zwei Anfragen im selben Augenblick
-- koennen beide die letzte freie Zeile sehen. Eine Grenze, die um eine Zeile
-- ueberschritten wird, haelt trotzdem, was sie halten soll.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- Keine neue Tabelle, also keine neue Zugriffsregel. Die Faelle stehen in
-- tests/isolation.test.ts unter "Tagesgrenzen".
-- =============================================================================

create or replace function intern.tagesgrenze()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  grenze integer := tg_argv[0]::integer;
  spalte text := tg_argv[1];
  tagesbeginn timestamptz := date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  anzahl bigint;
begin
  execute format(
    'select count(*) from %I.%I where benutzer_id = $1 and %I >= $2',
    tg_table_schema, tg_table_name, spalte
  ) into anzahl using new.benutzer_id, tagesbeginn;
  if anzahl >= grenze then
    raise exception 'Tagesgrenze erreicht: % Zeilen heute in %, erlaubt %', anzahl, tg_table_name, grenze
      using errcode = 'HV429';
  end if;
  return new;
end
$$;

revoke all on function intern.tagesgrenze() from public, anon, authenticated;

comment on function intern.tagesgrenze() is
  'Weist eine Zeile ab, wenn das Konto heute (deutsche Zeit) schon so viele in '
  'dieser Tabelle hat, wie der Ausloeser erlaubt. Fehler HV429. ADR 0464, #1549.';

create trigger tagesgrenze
  before insert on public.feedback
  for each row execute function intern.tagesgrenze('200', 'erstellt_am');

create trigger tagesgrenze
  before insert on public.protokoll
  for each row execute function intern.tagesgrenze('5000', 'zeitpunkt');

create trigger tagesgrenze
  before insert on public.beleg
  for each row execute function intern.tagesgrenze('500', 'erstellt_am');

-- Gezaehlt wird je Konto ab Tagesbeginn. `feedback` und `protokoll` haben den
-- passenden Index schon (0149, 0026), `beleg` nicht.
create index beleg_je_konto_und_zeit on public.beleg (benutzer_id, erstellt_am);
