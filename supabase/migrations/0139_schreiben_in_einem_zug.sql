-- =============================================================================
-- Schreiben ueber mehrere Tabellen in einem Zug. ADR 0397, Issue #700.
--
-- Bis hierher schrieb jeder Ablauf unter lib/server/ Schritt fuer Schritt ueber
-- PostgREST, und jeder Schritt war seine eigene Transaktion. Brach etwas
-- dazwischen ab -- ein Netzabbruch, ein Zeitlimit, eine Regel --, stand der
-- Bestand halb geschrieben da: ein Mietverhaeltnis ohne Mieter, Mieter
-- geloest und nicht neu zugeordnet, eine zurueckgenommene Rechnung ohne
-- Kostenzeilen und noch mit Haken. Die selbstgebauten Ruecknahmen pruefen
-- ihre eigenen Fehler nicht und laufen bei einem Zeitlimit gar nicht.
--
-- Lasse, 2026-10-18 (Entscheidung 16): "lieber einmal richtig". Das Schreiben
-- wandert in die Datenbank, als eine Funktion je Ablauf, und laeuft dort in
-- einer Transaktion: alles oder nichts.
--
-- **Was wandert und was bleibt.** Der Server entscheidet weiter, was zu
-- schreiben ist: er liest, prueft, gleicht ab und sagt ab, mit denselben
-- Saetzen wie bisher. Was er frueher Schritt fuer Schritt schrieb, legt er
-- jetzt als Liste von Schritten vor, und diese Funktion fuehrt sie in der
-- Reihenfolge der Liste aus. Die Reihenfolge ist Teil der Entscheidung: die
-- Ueberschneidungsbedingung `mv_keine_ueberlappung` prueft nach jeder
-- Anweisung, also erst loeschen, dann was kuerzer wird, dann was laenger wird,
-- zuletzt anlegen -- wie bisher in lib/server/stammdaten.ts.
--
-- **`security invoker`.** Die Funktion hat keine Rechte ausser denen des
-- Aufrufers. Jede Zugriffsregel greift wie bei einem Aufruf ueber PostgREST:
-- eine fremde Zeile ist nicht zu sehen, also nicht zu aendern, und eine Zeile
-- unter fremder Kennung weist die Regel ab. Sie kann nichts, was der Aufrufer
-- nicht ohnehin ueber die Schnittstelle koennte -- nur alles auf einmal.
--
-- **Je Ablauf ein Rahmen in public**, mit der Liste der Tabellen, die er
-- anfassen darf. Die ausfuehrende Funktion liegt in `intern` und ist von aussen
-- nicht erreichbar. Eine Tabelle ausserhalb der Liste bricht ab.
--
-- **Ein Fehler kommt als Antwort, nicht als Ausnahme.** Der Rumpf faengt jede
-- Ausnahme, und mit ihr faellt alles, was er bis dahin geschrieben hat (der
-- Block ist eine eigene Teiltransaktion). Zurueck kommen die Nummer des
-- Schritts, der Zustand von Postgres und sein Satz: daran setzt der Server
-- dieselbe Absage wie vorher, etwa "Kaltmiete anlegen: ..." oder die
-- Ueberschneidung am Feld `beginn`. Ein Abbruch durch ein Zeitlimit faengt der
-- Block nicht; dann faellt die ganze Transaktion, und PostgREST meldet es.
--
-- **Postgres und nicht Supabase.** plpgsql ist Postgres; der Aufruf ueber
-- `/rest/v1/rpc` ist PostgREST, dieselbe Schnittstelle wie jede Abfrage.
-- ADR 0005 schliesst Supabase-Funktionen jenseits Auth, Storage und RLS aus,
-- also Edge Functions, Realtime und dergleichen; die Begruendung steht in
-- ADR 0397.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: keine neue Tabelle. Dass ein fremder Mandant ueber diese
-- Funktionen nichts schreibt, pruefen die Faelle unter "In einem Zug" in
-- tests/isolation.test.ts.
-- =============================================================================


-- 1. Die Bedingung eines Schritts ----------------------------------------------
--
-- Aus `{ "spalte": wert }` wird `z.spalte = wert`, mit dem Typ der Spalte;
-- eine Liste heisst `= any`, null heisst `is null`. Alle Teile mit `and`.
-- Ohne Bedingung gibt es keinen Schritt: ein Aendern oder Entfernen ueber die
-- ganze Tabelle gibt es in keinem Ablauf, und die Zugriffsregel waere dann die
-- einzige Grenze.
--
-- Die Spalte und ihr Typ kommen aus dem Katalog, die Werte als Literal mit
-- `%L`: nichts aus der Eingabe landet ungequotet im SQL.

create function intern.schrittbedingung(ziel regclass, wo jsonb)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  teil  record;
  typ   text;
  teile text[] := '{}';
begin
  if jsonb_typeof(wo) is distinct from 'object' or wo = '{}'::jsonb then
    raise exception 'Ohne Bedingung wird nichts geaendert oder entfernt.' using errcode = '22023';
  end if;

  for teil in select e.key, e.value from jsonb_each(wo) as e loop
    select format_type(a.atttypid, a.atttypmod) into typ
    from pg_catalog.pg_attribute a
    where a.attrelid = ziel and a.attname = teil.key and a.attnum > 0 and not a.attisdropped;
    if typ is null then
      raise exception 'Die Spalte % gibt es an % nicht.', teil.key, ziel using errcode = '42703';
    end if;

    if jsonb_typeof(teil.value) = 'null' then
      teile := teile || format('z.%I is null', teil.key);
    elsif jsonb_typeof(teil.value) = 'array' then
      teile := teile || format('z.%I = any (%L::%s[])', teil.key,
        coalesce((select array_agg(x) from jsonb_array_elements_text(teil.value) as x), '{}'::text[])::text,
        typ);
    elsif jsonb_typeof(teil.value) = 'object' then
      raise exception 'Die Bedingung an % ist ein Objekt.', teil.key using errcode = '22023';
    else
      teile := teile || format('z.%I = %L::%s', teil.key, teil.value #>> '{}', typ);
    end if;
  end loop;

  return array_to_string(teile, ' and ');
end;
$$;

revoke all on function intern.schrittbedingung(regclass, jsonb) from public, anon;
grant execute on function intern.schrittbedingung(regclass, jsonb) to authenticated;

comment on function intern.schrittbedingung(regclass, jsonb) is
  'Die Bedingung eines Schritts von intern.schreibe_in_einem_zug als SQL, mit '
  'Spalten und Typen aus dem Katalog. ADR 0397.';


-- 2. Die Schritte ausfuehren ---------------------------------------------------
--
-- Ein Schritt ist eines von:
--
--   { "art": "anlegen",   "tabelle": t, "zeilen": [ { spalte: wert, ... }, ... ] }
--   { "art": "aendern",   "tabelle": t, "werte": { spalte: wert }, "wo": { ... },
--     "mindestens": n }
--   { "art": "entfernen", "tabelle": t, "wo": { ... }, "mindestens": n }
--
-- Angelegt wird Zeile fuer Zeile mit genau den Spalten, die die Zeile nennt;
-- was sie nicht nennt, bekommt die Vorgabe der Spalte. **Ausnahme
-- `erstellt_am`:** hat die Tabelle diese Spalte und nennt die Zeile sie nicht,
-- bekommt sie `clock_timestamp()` und nicht die Vorgabe `now()`. In einer
-- Transaktion ist `now()` fuer jede Zeile derselbe Augenblick; wer danach mit
-- `order('erstellt_am')` liest (rund zwanzig Stellen unter lib/server/, etwa
-- die mitvermieteten Sachen in `ladeObjektbaeume`), bekaeme die Zeilen in der
-- Folge ihrer zufaelligen Kennung. Mit der Uhr folgt die Reihenfolge den
-- Schritten, wie vorher bei getrennten Anfragen. Die Kennungen neuer
-- Zeilen vergibt der Server vorher, damit spaetere Schritte auf sie zeigen
-- koennen. Die Werte gehen ueber `jsonb_populate_record`, also mit dem Typ
-- der Spalte.
--
-- `mindestens`: trifft ein Schritt weniger Zeilen, faellt alles. Ein Aendern,
-- das niemanden trifft, ist sonst still -- so wie bei PostgREST, wo eine
-- fremde oder fehlende Zeile null Treffer sind und kein Fehler.
--
-- Zurueck kommt `{ ok: true, zeilen: [n je Schritt] }` oder
-- `{ ok: false, schritt, code, meldung }`; `schritt` zaehlt ab 1.

create function intern.schreibe_in_einem_zug(schritte jsonb, erlaubt text[])
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  schritt    jsonb;
  nr         integer := 0;
  tabelle    text;
  ziel       regclass;
  art        text;
  zeile      jsonb;
  spalten    text;
  zuweisung  text;
  bedingung  text;
  n          bigint;
  mindestens integer;
  gezaehlt   jsonb := '[]'::jsonb;
  zustand    text;
  meldung    text;
  mit_erstellt boolean;
begin
  if jsonb_typeof(schritte) is distinct from 'array' then
    raise exception 'Die Schritte stehen nicht in einer Liste.' using errcode = '22023';
  end if;

  for schritt in select s from jsonb_array_elements(schritte) as s loop
    nr := nr + 1;
    tabelle := schritt ->> 'tabelle';
    art := schritt ->> 'art';
    if tabelle is null or not (tabelle = any (erlaubt)) then
      raise exception 'Die Tabelle % gehoert nicht zu diesem Schreibweg.', coalesce(tabelle, '(keine)')
        using errcode = '42501';
    end if;
    ziel := format('public.%I', tabelle)::regclass;

    if art = 'anlegen' then
      if jsonb_typeof(schritt -> 'zeilen') is distinct from 'array' then
        raise exception 'Schritt % nennt keine Zeilen.', nr using errcode = '22023';
      end if;
      n := 0;
      -- Ob die Tabelle `erstellt_am` fuehrt (siehe oben): dann bekommt jede
      -- Zeile die Uhrzeit ihres Anlegens, nicht den Beginn der Transaktion.
      select exists (
        select 1 from pg_catalog.pg_attribute a
        where a.attrelid = ziel and a.attname = 'erstellt_am' and a.attnum > 0 and not a.attisdropped
      ) into mit_erstellt;
      for zeile in select z from jsonb_array_elements(schritt -> 'zeilen') as z loop
        if jsonb_typeof(zeile) is distinct from 'object' or zeile = '{}'::jsonb then
          raise exception 'Schritt % hat eine Zeile ohne Spalten.', nr using errcode = '22023';
        end if;
        if mit_erstellt and not (zeile ? 'erstellt_am') then
          zeile := zeile || jsonb_build_object('erstellt_am', clock_timestamp());
        end if;
        select string_agg(format('%I', k), ', ') into spalten from jsonb_object_keys(zeile) as k;
        execute format(
          'insert into %s (%s) select %s from jsonb_populate_record(null::%s, $1)',
          ziel, spalten, spalten, ziel)
          using zeile;
        n := n + 1;
      end loop;

    elsif art = 'aendern' then
      if jsonb_typeof(schritt -> 'werte') is distinct from 'object' or schritt -> 'werte' = '{}'::jsonb then
        raise exception 'Schritt % nennt keine Werte.', nr using errcode = '22023';
      end if;
      select string_agg(format('%I = w.%I', k, k), ', ') into zuweisung
      from jsonb_object_keys(schritt -> 'werte') as k;
      bedingung := intern.schrittbedingung(ziel, schritt -> 'wo');
      execute format(
        'update %s as z set %s from jsonb_populate_record(null::%s, $1) as w where %s',
        ziel, zuweisung, ziel, bedingung)
        using schritt -> 'werte';
      get diagnostics n = row_count;

    elsif art = 'entfernen' then
      bedingung := intern.schrittbedingung(ziel, schritt -> 'wo');
      execute format('delete from %s as z where %s', ziel, bedingung);
      get diagnostics n = row_count;

    else
      raise exception 'Schritt % hat die unbekannte Art %.', nr, coalesce(art, '(keine)') using errcode = '22023';
    end if;

    mindestens := coalesce((schritt ->> 'mindestens')::integer, 0);
    if n < mindestens then
      raise exception 'Schritt % traf % Zeilen, erwartet waren mindestens %.', nr, n, mindestens
        using errcode = 'P0002';
    end if;
    gezaehlt := gezaehlt || to_jsonb(n);
  end loop;

  return jsonb_build_object('ok', true, 'zeilen', gezaehlt);
exception when others then
  get stacked diagnostics zustand = returned_sqlstate, meldung = message_text;
  return jsonb_build_object('ok', false, 'schritt', nr, 'code', zustand, 'meldung', meldung);
end;
$$;

revoke all on function intern.schreibe_in_einem_zug(jsonb, text[]) from public, anon;
grant execute on function intern.schreibe_in_einem_zug(jsonb, text[]) to authenticated;

comment on function intern.schreibe_in_einem_zug(jsonb, text[]) is
  'Fuehrt eine Liste von Schritten (anlegen, aendern, entfernen) in einer '
  'Transaktion aus, mit den Rechten des Aufrufers, nur an den genannten '
  'Tabellen. Alles oder nichts. Aufgerufen ueber die Rahmen in public. ADR 0397, '
  'Issue #700.';


-- 3. Die Rahmen je Ablauf ------------------------------------------------------

-- Die Mietverhaeltnisse einer Wohnung: anlegen (`legeMietverhaeltnisAn`),
-- aendern (`aendereMietverhaeltnis`) und die ganze Liste speichern
-- (`ersetzeMietverhaeltnisse`), samt Mietern, Stufen, Mitvermietetem,
-- Vermerken an der Wohnung und dem Ende einer verbundenen Garage.
create function public.speichere_mietverhaeltnisse(schritte jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select intern.schreibe_in_einem_zug(schritte, array[
    'mietverhaeltnis', 'mietverhaeltnis_mieter', 'mieter',
    'kaltmiete_zeitraum', 'vorauszahlung_zeitraum', 'personenzahl_zeitraum',
    'mietsache', 'mietsache_betrag', 'einheit_vermerk'
  ])
$$;

revoke all on function public.speichere_mietverhaeltnisse(jsonb) from public, anon;
grant execute on function public.speichere_mietverhaeltnisse(jsonb) to authenticated;

comment on function public.speichere_mietverhaeltnisse(jsonb) is
  'Schreibt die Mietverhaeltnisse einer Wohnung in einem Zug (lib/server/stammdaten.ts). '
  'ADR 0397, Issue #700.';

-- Die Bestaetigung eines Belegs zuruecknehmen (`nimmBestaetigungZurueck`):
-- die Kostenzeilen fallen, der Beleg ist wieder zu pruefen.
create function public.nimm_bestaetigung_zurueck(schritte jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select intern.schreibe_in_einem_zug(schritte, array['kostenposition', 'beleg'])
$$;

revoke all on function public.nimm_bestaetigung_zurueck(jsonb) from public, anon;
grant execute on function public.nimm_bestaetigung_zurueck(jsonb) to authenticated;

comment on function public.nimm_bestaetigung_zurueck(jsonb) is
  'Nimmt die Bestaetigung eines Belegs in einem Zug zurueck (lib/server/bestaetigen.ts). '
  'ADR 0397, Issue #700.';
