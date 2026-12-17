-- =============================================================================
-- Suchpfad der Pruefungen und Rechte von anon. Issue #1176, Punkte 3 und 4;
-- Entscheidung 8 vom 2026-10-18; ADR 0192, ADR 0395.
--
-- Zwei Luecken, die heute nichts bewirken und erst bei einer spaeteren
-- Aenderung zu einer wuerden. Gefunden in der Sicherheitsdurchsicht vom
-- 2026-10-15 auf main 83e3e300.
--
--   1. Die fuenf Pruefungen `intern.*_gehoert_mir` laufen mit den Rechten
--      ihres Eigentuemers (`security definer`) und suchen ihre Tabelle ueber
--      den Suchpfad `public`. Wer in `public` ein Objekt anlegen koennte,
--      bestimmte damit, was sie lesen. Ueber die Schnittstelle kann das
--      niemand; die Form ist trotzdem die aus `intern.mandant()` (Migration
--      0059) und `intern.halte_vorher_fest()` (Migration 0084): leerer
--      Suchpfad, jedes Objekt mit Schema.
--
--   2. `anon` hat auf den Tabellen in `public` die Rechte, die Supabase von
--      sich aus vergibt, darunter TRUNCATE. Die Zugriffsregeln gelten seit
--      Migration 0059 nur fuer `authenticated`, deshalb sieht `anon` heute
--      nichts; ueber PostgREST ist TRUNCATE ohnehin nicht zu erreichen. Die
--      Rechte werden entzogen, auch fuer kuenftige Tabellen, damit eine
--      einzige Regel `to public` nicht reicht, um etwas zu oeffnen.
--
-- Die Rumpfe sind die juengsten Fassungen: 0059 fuer beleg_kopf, abrechnung
-- und mietanpassung, 0072 fuer ausgangsfassung, 0114 fuer mietverhaeltnis.
-- Keine spaetere Migration aendert eine der fuenf. `create or replace`
-- behaelt Rechte und Beschreibung; beide stehen trotzdem noch einmal da, damit
-- diese Datei fuer sich lesbar ist.
--
-- Was danach anders ist: eine Anfrage ohne Anmeldung an eine Tabelle in
-- `public` scheitert mit 42501 (permission denied), statt leer zu antworten.
-- tests/isolation.test.ts haelt das fest. Die Anwendung fragt nie ohne
-- Anmeldung; jeder Client traegt das Token der Anfrage (ADR 0010).
--
-- Geprueft: `scripts/schema.mjs --pruefe` meldet seit diesem Zweig jede
-- Funktion mit `security definer` und anderem als leerem Suchpfad und jede
-- Tabelle, auf der `anon` ein Recht hat.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer frueheren.
-- AGENTS.md Regel 6: keine neue Tabelle.
-- =============================================================================


-- 1. Die fuenf Pruefungen mit leerem Suchpfad ---------------------------------

create or replace function intern.beleg_kopf_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.beleg
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.abrechnung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.abrechnung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.mietanpassung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mietanpassung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.ausgangsfassung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ausgangsfassung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.mietverhaeltnis_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mietverhaeltnis
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

-- `anon` ausdruecklich: `revoke ... from public` trifft das Recht nicht, das
-- Supabase `anon` einzeln vergibt (Migration 0059, Kopf).
revoke all on function intern.beleg_kopf_gehoert_mir(uuid) from public, anon;
revoke all on function intern.abrechnung_gehoert_mir(uuid) from public, anon;
revoke all on function intern.mietanpassung_gehoert_mir(uuid) from public, anon;
revoke all on function intern.ausgangsfassung_gehoert_mir(uuid) from public, anon;
revoke all on function intern.mietverhaeltnis_gehoert_mir(uuid) from public, anon;
grant execute on function intern.beleg_kopf_gehoert_mir(uuid) to authenticated;
grant execute on function intern.abrechnung_gehoert_mir(uuid) to authenticated;
grant execute on function intern.mietanpassung_gehoert_mir(uuid) to authenticated;
grant execute on function intern.ausgangsfassung_gehoert_mir(uuid) to authenticated;
grant execute on function intern.mietverhaeltnis_gehoert_mir(uuid) to authenticated;


-- 2. Keine Rechte fuer anon in public ------------------------------------------
--
-- Tabellen, Folgen und Funktionen, die es gibt, und dieselben fuer kuenftige.
-- Die Voreinstellung gilt fuer die Rolle, die diese Migration ausfuehrt; das
-- ist dieselbe, die jede weitere Migration und damit jede kuenftige Tabelle
-- anlegt.
--
-- Bei den Funktionen nur die eigenen: die der Erweiterung btree_gist gehoeren
-- supabase_admin, und ein Entzug dort liefe als Warnung je Funktion ins
-- Leere. Es bleibt das Recht, das jede Rolle ueber `public` hat; es zu
-- entziehen hiesse, es `authenticated` fuer jede einzeln zurueckzugeben. In
-- `public` stehen nur Ausloeser, und ein Ausloeser braucht kein Aufrufrecht,
-- um zu feuern.

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and p.proowner = (select oid from pg_roles where rolname = current_user)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke all on function %s from anon', f);
  end loop;
end;
$$;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;
