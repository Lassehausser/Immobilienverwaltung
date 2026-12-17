-- =============================================================================
-- Ein Testlauf wird archiviert, bevor das Konto geleert wird. ADR 0264.
--
-- Wer die Einrichtung testet, setzt sein Konto zurueck und faengt bei null an.
-- Bisher hiess das: das Profil faellt, und mit ihm per Kaskade alles, was am
-- Konto haengt -- auch das, woran sich messen laesst, wie gut gelesen wurde:
-- `beleg_extraktion`, `feldabgleich`, `zuordnungsabgleich`, `protokoll`. Eine
-- Sicherung gab es nur als Ordner auf dem Rechner dessen, der zurueckgesetzt
-- hat, und nur, wenn er vorher daran gedacht hat (2026-09-29: nicht).
--
-- Hier liegt ein Lauf danach weiter in der Datenbank, fuer beide lesbar und
-- ueber Laeufe hinweg abfragbar:
--
--   laeufe.lauf    je Zuruecksetzen eine Zeile: wessen Konto, wann, welcher
--                  Code-Stand, eine Notiz, und wieviele Zeilen je Tabelle
--   laeufe.zeile   jede Zeile, die beim Leeren verschwunden ist, unveraendert
--                  als jsonb, mit dem Namen ihrer Tabelle
--   Eimer laeufe   die Dateien des Kontos aus jedem Eimer, unter
--                  <lauf>/<eimer>/<alter pfad>
--
-- **Vollstaendig durch Aufbau, nicht durch eine Liste.** Archiviert wird jede
-- Tabelle in `public` mit `benutzer_id`, dazu das Profil, dazu jede Tabelle
-- ohne `benutzer_id`, deren Zeilen per Kaskade an einer archivierten Zeile
-- haengen. Danach wird gezaehlt: verschwindet in irgendeiner Tabelle eine Zeile
-- mehr oder weniger, als archiviert ist, scheitert alles, und nichts ist
-- geloescht. Eine Tabelle, die spaeter dazukommt, ist damit ohne Aenderung
-- hier dabei, oder sie haelt das Zuruecksetzen laut an.
--
-- **Erst einpacken, dann pruefen, dann leeren -- in einer Transaktion.** Die
-- Dateien kopiert das Skript vorher (die Datenbank kann keine Dateien
-- kopieren); die Funktion prueft, dass zu jeder Datei des Kontos eine Kopie
-- gleicher Groesse im Lauf liegt, und bricht sonst ab. Die Originale loescht
-- das Skript erst, wenn die Transaktion durch ist.
--
-- **Nicht ueber die Schnittstelle erreichbar.** Das Schema `laeufe` steht nicht
-- unter den freigegebenen Schemata (supabase/config.toml, [api] schemas), und
-- weder `anon` noch `authenticated` bekommt ein Recht darauf. Row Level
-- Security ist trotzdem an, ohne Regel: das verweigert jede Rolle ausser dem
-- Eigentuemer, der sichere Ausgangszustand aus ADR 0007. Gelesen wird mit der
-- Supabase-CLI (`npx supabase db query --linked`), geschrieben nur ueber die
-- Funktion unten. AGENTS.md Regel 6, ADR 0264.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================


-- --- Das Schema -----------------------------------------------------------------

create schema if not exists laeufe;

revoke all on schema laeufe from public;

comment on schema laeufe is
  'Archivierte Testlaeufe: was beim Zuruecksetzen eines Kontos verschwunden ist. '
  'Nicht ueber die Schnittstelle freigegeben. ADR 0264.';


-- --- Die Tabellen ---------------------------------------------------------------

create table laeufe.lauf (
  id            uuid primary key,
  -- Kein Verweis auf profil: das Profil ist nach dem Zuruecksetzen fort, und
  -- ein neues mit derselben Kennung ist ein anderer Lauf.
  benutzer_id   uuid not null,
  email         text,
  notiz         text,
  -- Der Commit, auf dem der Zuruecksetzende stand. Nicht zwingend der, mit dem
  -- gelesen wurde; den haelt `beleg_extraktion` (noch) nicht fest.
  code_stand    text,
  archiviert_am timestamptz not null default now(),
  -- Je Tabelle die Zahl der archivierten Zeilen, dazu `storage.objects`.
  zeilen        jsonb not null default '{}'::jsonb
);

create index lauf_benutzer_id_idx on laeufe.lauf (benutzer_id, archiviert_am);

create table laeufe.zeile (
  lauf_id  uuid not null references laeufe.lauf (id) on delete cascade,
  tabelle  text not null,
  zeile    jsonb not null
);

create index zeile_lauf_id_tabelle_idx on laeufe.zeile (lauf_id, tabelle);

alter table laeufe.lauf enable row level security;
alter table laeufe.zeile enable row level security;

comment on table laeufe.lauf is
  'Je Zuruecksetzen eines Kontos eine Zeile. ADR 0264.';
comment on table laeufe.zeile is
  'Jede Zeile, die beim Zuruecksetzen verschwunden ist, unveraendert als jsonb. '
  'Dateien stehen als tabelle = ''storage.objects''; ihre Kopie liegt im Eimer '
  'laeufe unter <lauf_id>/<bucket_id>/<name>. ADR 0264.';


-- --- Der Eimer ------------------------------------------------------------------

-- Ohne Groessen- und Typgrenze: hier liegen Kopien aus jedem Eimer, und jede
-- Grenze dort gilt schon beim Hochladen. Ohne Zugriffsregel auf
-- storage.objects: nur der Dienstschluessel kommt heran.
insert into storage.buckets (id, name, public)
values ('laeufe', 'laeufe', false)
on conflict (id) do nothing;


-- --- Einpacken, pruefen, leeren --------------------------------------------------

create function laeufe.archiviere_und_leere(
  p_lauf            uuid,
  p_benutzer        uuid,
  p_notiz           text,
  p_code_stand      text,
  p_dateien_pruefen boolean default true,
  p_probe           boolean default false
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  t           record;
  vorher      jsonb := '{}'::jsonb;
  gepackt     jsonb := '{}'::jsonb;
  abweichung  text  := '';
  bedingung   text;
  n           bigint;
  neu         bigint;
  runde       int   := 0;
  versuch     int;
begin
  if not exists (select 1 from public.profil where id = p_benutzer) then
    raise exception 'Zu % gibt es kein Profil. Nichts archiviert, nichts geloescht.', p_benutzer;
  end if;

  -- 1. Wieviele Zeilen jede Tabelle in public vorher hat.
  --
  --    Gezaehlt wird die ganze Tabelle, nicht nur das Konto: eine Zeile ohne
  --    benutzer_id, die per Kaskade mitgeht, gehoert erst durch ihren Verweis
  --    zum Konto. Schreibt waehrenddessen jemand anderes, stimmt die Zaehlung
  --    nicht mehr. Deshalb haelt die Funktion jede Tabelle fuer die Dauer der
  --    Transaktion gegen Schreiben fest; lesen bleibt frei.
  --
  --    Ohne zu warten (`nowait`): wer auf eine Sperre wartet, waehrend er
  --    andere haelt, kann sich mit einem fremden Schreibvorgang verhaken, und
  --    Postgres bricht dann eine Seite ab, womoeglich die fremde. Ist eine
  --    Tabelle gerade belegt, gibt der Block alle schon genommenen Sperren
  --    zurueck (er ist eine eigene Teiltransaktion) und versucht es nach einer
  --    Fuenftelsekunde neu, hoechstens zwanzig Sekunden lang.
  for versuch in 1..100 loop
    begin
      for t in
        select c.relname from pg_catalog.pg_class c
        join pg_catalog.pg_namespace s on s.oid = c.relnamespace
        where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
        order by c.relname
      loop
        execute format('lock table public.%I in share mode nowait', t.relname);
      end loop;
      exit;
    exception when lock_not_available then
      if versuch = 100 then
        raise exception 'Andere schreiben gerade; nach zwanzig Sekunden aufgegeben. Nichts geloescht.';
      end if;
      perform pg_sleep(0.2);
    end;
  end loop;

  -- Das Profil selbst: jede neue Zeile des Kontos verweist darauf und wartet
  -- damit, bis diese Transaktion durch ist.
  perform 1 from public.profil where id = p_benutzer for update;

  for t in
    select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
  loop
    execute format('select count(*) from public.%I', t.relname) into n;
    vorher := vorher || jsonb_build_object(t.relname, n);
  end loop;

  insert into laeufe.lauf (id, benutzer_id, email, notiz, code_stand)
  values (p_lauf, p_benutzer,
          (select u.email from auth.users u where u.id = p_benutzer),
          p_notiz, p_code_stand);

  -- 2. Das Profil und jede Tabelle mit benutzer_id.
  insert into laeufe.zeile (lauf_id, tabelle, zeile)
  select p_lauf, 'profil', to_jsonb(x) from public.profil x where x.id = p_benutzer;

  for t in
    select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid = c.oid
      and a.attname = 'benutzer_id' and not a.attisdropped
    where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
      and c.relname <> 'profil'
  loop
    execute format(
      'insert into laeufe.zeile (lauf_id, tabelle, zeile)
       select $1, %L, to_jsonb(x) from public.%I x where x.benutzer_id = $2',
      t.relname, t.relname)
    using p_lauf, p_benutzer;
  end loop;

  -- 3. Tabellen ohne benutzer_id, deren Zeilen per Kaskade an einer
  --    archivierten haengen (heute mietverhaeltnis_mieter und
  --    mietverhaeltnis_kostenart). Wiederholt, bis nichts mehr dazukommt, damit
  --    auch eine Kette ueber mehrere solcher Tabellen erfasst wird.
  loop
    runde := runde + 1;
    neu := 0;
    for t in
      select c.relname, c.oid from pg_catalog.pg_class c
      join pg_catalog.pg_namespace s on s.oid = c.relnamespace
      where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
        and c.relname <> 'profil'
        and not exists (select 1 from pg_catalog.pg_attribute a
                        where a.attrelid = c.oid and a.attname = 'benutzer_id' and not a.attisdropped)
    loop
      select string_agg(format(
               'x.%I::text in (select z.zeile->>%L from laeufe.zeile z where z.lauf_id = $1 and z.tabelle = %L)',
               ka.attname, fa.attname, fc.relname), ' or ')
        into bedingung
      from pg_catalog.pg_constraint k
      join pg_catalog.pg_class fc on fc.oid = k.confrelid
      join pg_catalog.pg_namespace fs on fs.oid = fc.relnamespace and fs.nspname = 'public'
      join pg_catalog.pg_attribute ka on ka.attrelid = k.conrelid and ka.attnum = k.conkey[1]
      join pg_catalog.pg_attribute fa on fa.attrelid = k.confrelid and fa.attnum = k.confkey[1]
      where k.conrelid = t.oid and k.contype = 'f' and k.confdeltype = 'c'
        and array_length(k.conkey, 1) = 1;

      continue when bedingung is null;

      execute format(
        'insert into laeufe.zeile (lauf_id, tabelle, zeile)
         select $1, %L, to_jsonb(x) from public.%I x
         where (%s)
           and not exists (select 1 from laeufe.zeile w
                           where w.lauf_id = $1 and w.tabelle = %L and w.zeile = to_jsonb(x))',
        t.relname, t.relname, bedingung, t.relname)
      using p_lauf;
      get diagnostics n = row_count;
      neu := neu + n;
    end loop;
    exit when neu = 0 or runde >= 10;
  end loop;

  -- 4. Die Dateien des Kontos, aus jedem Eimer ausser diesem: der erste Ordner
  --    im Pfad ist das Konto (Migration 0011 und 0072).
  insert into laeufe.zeile (lauf_id, tabelle, zeile)
  select p_lauf, 'storage.objects', to_jsonb(o)
  from storage.objects o
  where o.bucket_id <> 'laeufe'
    and (storage.foldername(o.name))[1] = p_benutzer::text;

  if p_dateien_pruefen then
    select count(*) into n
    from storage.objects o
    where o.bucket_id <> 'laeufe'
      and (storage.foldername(o.name))[1] = p_benutzer::text
      and not exists (
        select 1 from storage.objects k
        where k.bucket_id = 'laeufe'
          and k.name = p_lauf::text || '/' || o.bucket_id || '/' || o.name
          and k.metadata->>'size' is not distinct from o.metadata->>'size');
    if n > 0 then
      raise exception '% Dateien ohne gleich grosse Kopie im Lauf. Nichts geloescht.', n;
    end if;
  end if;

  -- 5. Leeren. Das Profil nimmt per Kaskade alles mit; Migration 0058 laesst
  --    das auch fuer eine freigegebene Abrechnung zu.
  delete from public.profil where id = p_benutzer;

  -- 6. Zaehlen: in jeder Tabelle muss genau das verschwunden sein, was
  --    archiviert ist. Sonst ist etwas verloren oder etwas zu viel gepackt, und
  --    die ganze Transaktion faellt.
  select coalesce(jsonb_object_agg(z.tabelle, z.n), '{}'::jsonb) into gepackt
  from (select tabelle, count(*) n from laeufe.zeile where lauf_id = p_lauf group by tabelle) z;

  for t in select key as relname, value::bigint as zahl from jsonb_each_text(vorher) loop
    execute format('select count(*) from public.%I', t.relname) into n;
    if t.zahl - n <> coalesce((gepackt->>t.relname)::bigint, 0) then
      abweichung := abweichung || format(' %s: verschwunden %s, archiviert %s;',
        t.relname, t.zahl - n, coalesce((gepackt->>t.relname)::bigint, 0));
    end if;
  end loop;

  if abweichung <> '' then
    raise exception 'Archiv und Loeschung decken sich nicht, nichts geloescht:%', abweichung;
  end if;

  -- Die Probe nimmt alles zurueck, auch wenn der Aufrufer es vergaesse: eine
  -- Ausnahme rollt die ganze Transaktion zurueck. Das Ergebnis steht im Text.
  if p_probe then
    raise exception 'PROBE %', (select string_agg(format('%s=%s', key, value), ' ' order by key)
                                from jsonb_each_text(gepackt));
  end if;

  update laeufe.lauf set zeilen = gepackt where id = p_lauf;
  return gepackt;
end;
$$;

-- Ausdruecklich, auch wenn heute keine Voreinstellung fuer dieses Schema etwas
-- vergibt: die Voreinstellungen von Supabase gelten fuer public und storage,
-- und wer sie spaeter erweitert, soll das Archiv nicht mit oeffnen.
revoke all on all tables in schema laeufe from public, anon, authenticated;
revoke all on function laeufe.archiviere_und_leere(uuid, uuid, text, text, boolean, boolean)
  from public, anon, authenticated;

comment on function laeufe.archiviere_und_leere(uuid, uuid, text, text, boolean, boolean) is
  'Archiviert alles, was am Konto haengt, prueft die Dateikopien, loescht das '
  'Profil und zaehlt nach. Scheitert als Ganzes. Aufruf nur ueber '
  'scripts/konto-zuruecksetzen.mjs. ADR 0264.';
