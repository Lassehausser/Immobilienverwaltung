-- =============================================================================
-- Was ein Konto lesen laesst, je Tag gezaehlt. ADR 0397, Issue #1175 Punkt 3.
--
-- Jede Seite, die der Lesedienst liest, kostet den Betreiber Geld, und bis
-- hierher zaehlte niemand je Konto mit. Was ein Aufruf gekostet hat, steht seit
-- ADR 0265 an der Lesung (`beleg_extraktion.aufrufe`); aber diese Zeilen
-- schreibt der Nutzer selbst, und eine Summe ueber sie ist keine, auf die sich
-- spaeter eine Grenze stuetzen kann.
--
-- Lasse, 2026-10-18 (Entscheidung 15): jetzt nur zaehlen, ohne Sperre, mit
-- einem Zaehler, den der Nutzer nicht selbst schreiben kann. Die Grenze kommt
-- spaeter, abgeleitet aus echten Monaten.
--
-- **Eine Zeile je Konto und Tag**, hochgezaehlt. Der Monat ist die Summe seiner
-- Tage; der Tag gilt nach deutscher Zeit, damit ein Aufruf kurz nach
-- Mitternacht nicht im Vortag landet.
--
-- **Lesen ja, schreiben nie**, dasselbe Muster wie `verlauf` (Migration 0084):
-- es gibt nur eine Regel zum Lesen. Geschrieben wird allein ueber
-- `intern.zaehle_lesen`, `security definer`, an den Regeln vorbei. Die Funktion
-- zaehlt immer fuer das angemeldete Konto und nur aufwaerts. Ein Nutzer kann
-- seinen Zaehler damit hoechstens selbst erhoehen, nie senken oder leeren --
-- das schadet niemandem ausser ihm.
--
-- **Der Verlauf haelt jede Erhoehung fest** (Ausloeser `verlauf_haelt_fest`,
-- Pflicht fuer jede Tabelle in public nach ADR 0265): je Aufruf beim Dienst
-- eine Zeile dort. Das ist gewollt mitgenommen und nicht vermieden; ohne den
-- Ausloeser meldet `scripts/schema.mjs --pruefe` die Tabelle.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit, die Faelle
-- unter "Leseverbrauch" in tests/isolation.test.ts.
-- =============================================================================

create table leseverbrauch (
  benutzer_id  uuid not null references profil(id) on delete cascade,
  -- Der Tag nach deutscher Zeit.
  tag          date not null,
  -- Aufrufe beim Lesedienst, gelungen oder nicht, Texterkennung und Textmodell.
  aufrufe      integer not null default 0,
  -- Seiten, die der Dienst nach eigener Angabe berechnet hat.
  seiten       integer not null default 0,

  primary key (benutzer_id, tag),
  constraint leseverbrauch_nicht_negativ check (aufrufe >= 0 and seiten >= 0)
);

alter table leseverbrauch enable row level security;

create policy leseverbrauch_eigene_lesen on leseverbrauch
  for select
  to authenticated
  using (benutzer_id = (select intern.mandant()));

-- Die Rechte, die Supabase in public jeder neuen Tabelle gibt, braucht hier
-- niemand zum Schreiben: Row Level Security haelt es ohnehin auf, und TRUNCATE
-- kennt keine Zeilenregel.
revoke insert, update, delete, truncate on leseverbrauch from anon, authenticated;

create trigger verlauf_haelt_fest
  before update or delete on public.leseverbrauch
  for each row execute function intern.halte_vorher_fest();

comment on table leseverbrauch is
  'Was ein Konto je Tag lesen laesst: Aufrufe beim Lesedienst und berechnete '
  'Seiten. Geschrieben nur von intern.zaehle_lesen, gelesen vom Konto selbst. '
  'Noch ohne Grenze. ADR 0397, Issue #1175.';


-- Zaehlen --------------------------------------------------------------------
--
-- Nimmt, was ein Aufruf oder eine Lesung verbraucht hat, und gibt die Summen
-- des laufenden Monats zurueck. Die Schwelle, ab der das Protokoll es
-- vermerkt, steht in lib/server/leseverbrauch.ts und nicht hier: sie ist eine
-- Beobachtung und haelt nichts an.
--
-- Die Obergrenzen je Aufruf sind keine Kontingente, sondern ein Riegel gegen
-- eine Zahl, die nicht von einem Aufruf stammen kann: der Dienst liest
-- hoechstens 1000 Seiten je Datei, und eine Lesung hat hoechstens einige
-- Dutzend Aufrufe.

create function intern.zaehle_lesen(p_aufrufe integer, p_seiten integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  konto  uuid := intern.mandant();
  heute  date := (now() at time zone 'Europe/Berlin')::date;
  summe_aufrufe bigint;
  summe_seiten  bigint;
begin
  if konto is null then
    raise exception 'Ohne Anmeldung wird nichts gezaehlt.' using errcode = '42501';
  end if;
  if p_aufrufe is null or p_seiten is null or p_aufrufe < 0 or p_seiten < 0
     or p_aufrufe > 1000 or p_seiten > 100000 then
    raise exception 'Diese Zaehlung stammt nicht von einer Lesung: % Aufrufe, % Seiten.', p_aufrufe, p_seiten
      using errcode = '22023';
  end if;
  -- Ohne Profil gibt es kein Konto, an dem gezaehlt werden koennte.
  if not exists (select 1 from public.profil p where p.id = konto) then
    return null;
  end if;

  insert into public.leseverbrauch as v (benutzer_id, tag, aufrufe, seiten)
  values (konto, heute, p_aufrufe, p_seiten)
  on conflict (benutzer_id, tag) do update
    set aufrufe = v.aufrufe + excluded.aufrufe,
        seiten  = v.seiten + excluded.seiten;

  select coalesce(sum(v.aufrufe), 0), coalesce(sum(v.seiten), 0)
    into summe_aufrufe, summe_seiten
  from public.leseverbrauch v
  where v.benutzer_id = konto
    and v.tag >= date_trunc('month', heute)::date;

  return jsonb_build_object(
    'monat', to_char(heute, 'YYYY-MM'),
    'aufrufe', summe_aufrufe,
    'seiten', summe_seiten
  );
end;
$$;

revoke all on function intern.zaehle_lesen(integer, integer) from public, anon;
grant execute on function intern.zaehle_lesen(integer, integer) to authenticated;

comment on function intern.zaehle_lesen(integer, integer) is
  'Zaehlt Aufrufe und Seiten beim Lesedienst fuer das angemeldete Konto, nur '
  'aufwaerts, und gibt die Summen des Monats zurueck. Aufgerufen ueber '
  'public.zaehle_lesen. ADR 0397.';

-- Der Weg von aussen. `intern` ist nicht ueber die Schnittstelle freigegeben;
-- dieser Rahmen ist es, ohne eigene Rechte (`security invoker`), und tut
-- nichts, als weiterzureichen.
create function public.zaehle_lesen(aufrufe integer, seiten integer)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select intern.zaehle_lesen(aufrufe, seiten)
$$;

revoke all on function public.zaehle_lesen(integer, integer) from public, anon;
grant execute on function public.zaehle_lesen(integer, integer) to authenticated;

comment on function public.zaehle_lesen(integer, integer) is
  'Reicht an intern.zaehle_lesen weiter. Aufgerufen von lib/server/leseverbrauch.ts '
  'ueber /rest/v1/rpc. ADR 0397.';
