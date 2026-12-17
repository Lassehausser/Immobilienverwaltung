-- Die Zaehlung, gegen die der geuebte Ruecksprung vergleicht. ADR 0450,
-- Punkt 5; Issue #1426.
--
-- Die naechtliche Sicherung (.github/workflows/sicherung.yml) laesst sie gegen
-- die Datenbank der Tester laufen und legt das Ergebnis neben den Abzug. Der
-- Ruecksprung (.github/workflows/ruecksprung.yml) laesst sie gegen die
-- zurueckgespielte Datenbank laufen. Beide Ausgaben muessen Zeile fuer Zeile
-- gleich sein.
--
-- Zwei Teile:
--   1. jede Tabelle in public, intern und laeufe, dazu die Konten und die
--      Eintraege der Ablage, mit ihrer Zeilenzahl. `intern` und `laeufe`
--      seit dem 2026-11-04 (#1426, Durchsicht, Befund 4): vorher zeigte die
--      Uebung nicht, ob sie vollstaendig zurueckkommen;
--   2. je Konto die Zeilen in jeder Tabelle mit `benutzer_id`. Das ist die
--      Stichprobe "ein Konto, seine Dokumente" aus ADR 0450, fuer alle Konten.
--
-- Nur lesend. Geordnet, damit zwei Laeufe dieselbe Ausgabe ergeben.

with tabellen as (
  select table_schema as s, table_name as t
  from information_schema.tables
  where table_type = 'BASE TABLE'
    and (table_schema in ('public', 'intern', 'laeufe')
         or (table_schema = 'auth' and table_name = 'users')
         or (table_schema = 'storage' and table_name = 'objects'))
),
gesamt as (
  select 'tabelle' as art, s || '.' || t as name, '' as konto,
         (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', s, t), false, true, '')))[1]::text::bigint as zeilen
  from tabellen
),
je_konto as (
  select 'konto' as art, c.table_schema || '.' || c.table_name as name, z.konto, z.zeilen
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
  cross join lateral (
    select (x ->> 'konto') as konto, (x ->> 'zeilen')::bigint as zeilen
    from jsonb_array_elements(
      (xpath('/row/j/text()', query_to_xml(format(
        'select coalesce(jsonb_agg(jsonb_build_object(''konto'', k, ''zeilen'', n)), ''[]'')::text as j
           from (select benutzer_id::text as k, count(*) as n from %I.%I group by 1) z',
        c.table_schema, c.table_name), false, true, '')))[1]::text::jsonb
    ) as x
  ) z
  where c.table_schema in ('public', 'laeufe') and c.column_name = 'benutzer_id'
)
select art, name, konto, zeilen from gesamt
union all
select art, name, konto, zeilen from je_konto
order by art, name, konto;
