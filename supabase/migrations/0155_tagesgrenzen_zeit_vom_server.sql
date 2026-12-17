-- =============================================================================
-- Tagesgrenzen: die Zeit setzt die Datenbank, und ein Upsert legt nichts an.
-- #1549, ADR 0464. Nachtrag zu 0150 aus der Durchsicht vom 2026-11-11.
--
-- Zwei Luecken in 0150:
--
-- 1. **Rueckdatieren.** 0150 zaehlt die Zeilen, deren Zeitspalte heute liegt.
--    Diese Spalte nimmt beim Anlegen aber, was mitkommt: eine Rueckmeldung mit
--    `erstellt_am = '2000-01-01'` zaehlte nie, und wer an der Anwendung vorbei
--    schreibt, hatte keine Grenze. Jetzt setzt der Ausloeser die Zeit an
--    `feedback` und `protokoll` selbst, wie 0143 es fuer `entfernung` tut
--    (Befund 13). Aendern kann ein Konto beide Tabellen nicht (0026, 0149),
--    also bleibt die Zeit danach stehen. Der Server gibt sie nie mit
--    (lib/server/feedback.ts, lib/server/protokoll.ts); die Vorgabe der
--    Spalte ist dieselbe Uhr.
--
--    An `beleg` bleibt es bei 0150: Zurueckholen (lib/server/wiederherstellen.ts)
--    legt ein entferntes Dokument mit seinem alten `erstellt_am` wieder an.
--    Wer dort rueckdatiert, umgeht die Grenze weiter; ADR 0464, Offene Punkte.
--
-- 2. **Upsert.** Postgres ruft einen Ausloeser vor dem Anlegen auch fuer jede
--    Zeile eines `insert ... on conflict do update`, die am Ende nur geaendert
--    wird. `lib/server/listenantworten.ts` speichert die Zahlungen einer Liste
--    von Rechnungen so; nach 500 Dokumenten an einem Tag schlug das fehl. Eine
--    Zeile, deren `id` es schon gibt, gilt jetzt nicht als neue.
--
-- Wiederhergestellt aus einer Sicherung wird ohne Ausloeser
-- (`session_replication_role = replica` im Abzug), die Zeiten bleiben dort.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0150. Keine neue Tabelle.
-- Die Faelle stehen in tests/isolation.test.ts unter "Tagesgrenzen".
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
  -- Dritte Angabe 'jetzt': die Zeitspalte setzt die Datenbank.
  zeit_von_hier boolean := coalesce(tg_argv[2], '') = 'jetzt';
  tagesbeginn timestamptz := date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  vorhanden boolean;
  anzahl bigint;
begin
  execute format('select exists (select 1 from %I.%I where id = $1)', tg_table_schema, tg_table_name)
    into vorhanden using new.id;
  if vorhanden then
    return new;
  end if;

  if zeit_von_hier then
    new := jsonb_populate_record(new, jsonb_build_object(spalte, now()));
  end if;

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
  'Weist eine neue Zeile ab, wenn das Konto heute (deutsche Zeit) schon so viele in '
  'dieser Tabelle hat, wie der Ausloeser erlaubt. Fehler HV429. Mit der dritten '
  'Angabe jetzt setzt sie die Zeitspalte selbst. Eine Zeile, deren id es schon '
  'gibt (Upsert), laesst sie durch. ADR 0464, #1549, Migrationen 0150 und 0155.';

drop trigger tagesgrenze on public.feedback;
create trigger tagesgrenze
  before insert on public.feedback
  for each row execute function intern.tagesgrenze('200', 'erstellt_am', 'jetzt');

drop trigger tagesgrenze on public.protokoll;
create trigger tagesgrenze
  before insert on public.protokoll
  for each row execute function intern.tagesgrenze('5000', 'zeitpunkt', 'jetzt');
