-- =============================================================================
-- Vorauszahlung als Zeitreihe, Personenzahl mit Nachkommastellen
--
-- Anlass: die Erfassungsoberflaeche bekommt Mietverhaeltnisse. Dabei sind drei
-- Abweichungen zwischen Schema und Fachlogik aufgefallen.
--
-- 1. vorauszahlung_zeitraum
--    mietverhaeltnis traegt genau einen Vorauszahlungsbetrag. Wird der Betrag
--    waehrend eines laufenden Mietverhaeltnisses angepasst, was nach jeder
--    Abrechnung der Normalfall ist, gilt der neue Wert rueckwirkend fuer das
--    ganze Jahr. Die Abrechnung waere still falsch. Dieselbe Ueberlegung, die
--    personenzahl_zeitraum in 0001 begruendet hat, gilt hier genauso.
--
-- 2. personenzahl_zeitraum.anzahl_personen ist integer
--    Der Rechenkern rechnet seit dem 2026-08-24 in Hundertsteln, damit
--    anteilige Personen abbildbar sind: wohnt ein Kind 84 von 366 Tagen
--    daheim, sind das 0,23 Personen. Ein integer haette 2,23 auf 2 gerundet,
--    ohne dass es jemand bemerkt.
--
-- 3. Die alten Betragsspalten am Mietverhaeltnis
--    Nach 1 gibt es zwei Orte fuer dieselbe Tatsache. Vorhandene Werte werden
--    in die neue Tabelle uebernommen, danach entfallen die Spalten.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 nicht, sie traegt nach.
-- AGENTS.md Regel 6: neue Tabelle heisst Policy und Isolationstest im selben
-- Commit. Beides ist enthalten, der Test in tests/isolation.test.ts.
-- =============================================================================

-- 1 ---------------------------------------------------------------------------
-- benutzer_id wird nach ADR 0010 direkt mitgefuehrt, obwohl sie ueber
-- mietverhaeltnis herleitbar waere. Das erlaubt eine Policy ohne Join.
create table vorauszahlung_zeitraum (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,

  gueltig_ab          date not null,
  gueltig_bis         date,          -- null = bis zum Ende des Mietverhaeltnisses

  -- Getrennt gefuehrt aus demselben Grund wie in 0001: viele Vertraege weisen
  -- Betriebs- und Heizkostenvorauszahlung getrennt aus, viele nicht.
  betriebskosten_cent bigint not null default 0,
  heizkosten_cent     bigint not null default 0,

  gueltigkeit         daterange generated always as (
                        daterange(gueltig_ab, gueltig_bis, '[]')
                      ) stored,

  erstellt_am         timestamptz not null default now(),

  constraint vz_bis_nach_ab check (gueltig_bis is null or gueltig_bis >= gueltig_ab),

  -- Zwei Betraege fuer denselben Tag waeren nicht aufloesbar.
  constraint vz_keine_ueberlappung exclude using gist (
    mietverhaeltnis_id with =,
    gueltigkeit with &&
  )
);

comment on table vorauszahlung_zeitraum is
  'Monatliche Vorauszahlung ab einem Stichtag. Zeitreihe, weil der Betrag '
  'waehrend eines laufenden Mietverhaeltnisses angepasst werden kann.';

create index on vorauszahlung_zeitraum (mietverhaeltnis_id);

alter table vorauszahlung_zeitraum enable row level security;

create policy vz_eigene on vorauszahlung_zeitraum
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

-- 2 ---------------------------------------------------------------------------
-- Umbenennen statt nur den Typ aendern: der neue Name sagt die Einheit dazu.
-- Eine Spalte namens anzahl_personen mit dem Wert 223 waere eine Falle.
alter table personenzahl_zeitraum
  rename column anzahl_personen to personen_hundertstel;

alter table personenzahl_zeitraum
  alter column personen_hundertstel type bigint
  using personen_hundertstel::bigint * 100;

comment on column personenzahl_zeitraum.personen_hundertstel is
  'Personenzahl in Hundertsteln. 2,23 Personen stehen als 223. Ganzzahlig aus '
  'demselben Grund wie die Geldbetraege: kein Fliesskomma in der Fachlogik.';

-- Die alte Pruefung haengt am alten Namen und wird ersetzt.
alter table personenzahl_zeitraum
  drop constraint if exists personenzahl_zeitraum_anzahl_personen_check;

alter table personenzahl_zeitraum
  add constraint pz_nicht_negativ check (personen_hundertstel >= 0);

-- 3 ---------------------------------------------------------------------------
-- Erst die vorhandenen Werte retten, dann die Spalten entfernen. Zeilen mit
-- zwei Nullbetraegen tragen keine Angabe und wuerden nur leere Zeitraeume
-- erzeugen.
insert into vorauszahlung_zeitraum
  (benutzer_id, mietverhaeltnis_id, gueltig_ab, gueltig_bis,
   betriebskosten_cent, heizkosten_cent)
select
  mv.benutzer_id, mv.id, mv.beginn, mv.ende,
  mv.vorauszahlung_betriebskosten_cent, mv.vorauszahlung_heizkosten_cent
from mietverhaeltnis mv
where mv.vorauszahlung_betriebskosten_cent <> 0
   or mv.vorauszahlung_heizkosten_cent <> 0;

alter table mietverhaeltnis
  drop column vorauszahlung_betriebskosten_cent,
  drop column vorauszahlung_heizkosten_cent;
