-- =============================================================================
-- Was ein Lauf festhaelt. ADR 0265.
--
-- Das Archiv eines Laufs (Migration 0083) hebt auf, was am Ende dasteht. Was
-- waehrend des Laufs ueberschrieben oder geloescht wurde, war bis hierher
-- nirgends: ein entfernter Beleg nahm seine Lesungen und Abgleiche mit, eine
-- zurueckgenommene Bestaetigung ihre Kostenzeilen, und ein zweites Speichern
-- von Profil, Mietverhaeltnissen oder Umlagepraxis den Wert davor. Die
-- Durchsicht vom 2026-10-02 hat das an rund zwanzig Stellen gefunden.
--
-- Drei Teile:
--
--   1. `verlauf`: der Stand jeder Zeile vor einer Aenderung oder Loeschung,
--      geschrieben von einem Ausloeser auf jeder Tabelle in public.
--   2. An `beleg_extraktion`: was der erste Durchgang gesagt hat, mit welcher
--      Fassung gelesen wurde, was die Aufrufe gekostet haben, und welches
--      Objekt beim Lesen vorgeschlagen wurde.
--   3. `zuordnungsabgleich` kennt die Art `mietverhaeltnis`: welches
--      Mietverhaeltnis zu einem Erhoehungsschreiben vorgeschlagen und welches
--      gewaehlt wurde.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================


-- --- 1. Der Verlauf ---------------------------------------------------------------
--
-- **Neben dem Protokoll, nicht statt seiner.** Migration 0026 hat einen
-- Ausloeser je Tabelle als Protokoll verworfen: er "faengt mehr und sagt
-- weniger", aus zwanzig Zeilenaenderungen geht die Handlung nicht hervor.
-- Das gilt weiter, und das Protokoll bleibt der Ort fuer die Handlung. Der
-- Verlauf beantwortet die andere Frage: was stand vorher da. Genau die kann
-- das Protokoll nicht beantworten, weil es nur festhaelt, dass etwas
-- geschah. Beides zusammen ergibt den Lauf.
--
-- **Ein Ausloeser und nicht die Anwendung**, aus demselben Grund wie in 0058:
-- eine Regel der Anwendung setzt voraus, dass jeder Schreibweg sie kennt, und
-- die Kaskaden schreiben an der Anwendung vorbei. Ein entfernter Beleg nimmt
-- per Kaskade Lesungen, Abgleiche und Kostenzeilen mit -- jede davon loest
-- hier aus und bleibt.
--
-- **Nur der Stand davor, und nur wenn er etwas verliert.** Der Stand danach
-- ist die Zeile selbst oder der naechste Eintrag. Eine Aenderung, die keinen
-- vorhandenen Wert ersetzt -- nichts geaendert, oder nur leere Felder
-- gefuellt --, hinterlaesst nichts. Sonst laege beim Nachtragen des
-- Objektvorschlags die ganze Lesung samt Rohantwort ein zweites Mal hier, und
-- nichts davon waere verloren gewesen.
--
-- **Nicht beim Loeschen des Kontos.** Faellt das Profil, gehen alle Zeilen
-- des Kontos mit, und der Verlauf mit ihnen: wer sein Konto loescht, will
-- nichts zuruecklassen. Ein Testkonto wird vorher archiviert (Migration
-- 0083). Der Ausloeser erkennt den Fall daran, dass das Profil schon fort ist.

create table verlauf (
  id           uuid primary key default gen_random_uuid(),
  benutzer_id  uuid not null references profil(id) on delete cascade,
  tabelle      text not null,
  -- Die Kennung der Zeile als Text. Leer bei Tabellen ohne Spalte `id`,
  -- etwa den Zuordnungstabellen.
  zeile_id     text,
  vorgang      text not null,
  vorher       jsonb not null,
  -- Die Uhr und nicht der Beginn der Transaktion: in einer Kaskade sollen die
  -- Eintraege ihre Reihenfolge behalten.
  am           timestamptz not null default clock_timestamp(),

  constraint verlauf_vorgang_bekannt check (vorgang in ('update', 'delete'))
);

create index verlauf_benutzer_id_idx on verlauf (benutzer_id, tabelle, am);
create index verlauf_zeile_idx on verlauf (tabelle, zeile_id, am);

alter table verlauf enable row level security;

-- Lesen ja, schreiben nie: geschrieben wird nur vom Ausloeser, an den Regeln
-- vorbei. Ein Verlauf, den der Nutzer selbst fuellen oder leeren koennte,
-- waere keiner (dieselbe Begruendung wie fuer das Protokoll in 0026).
create policy verlauf_eigene_lesen on verlauf
  for select
  to authenticated
  using (benutzer_id = (select intern.mandant()));

comment on table verlauf is
  'Der Stand einer Zeile vor jeder Aenderung oder Loeschung, aus jeder Tabelle '
  'in public. Geschrieben vom Ausloeser verlauf_haelt_fest, nie von der '
  'Anwendung. Nicht beim Loeschen des Kontos. ADR 0265.';
comment on column verlauf.vorher is
  'Die ganze Zeile vor dem Vorgang. Bei mietverhaeltnis zusaetzlich unter '
  '_mieter und _kostenarten die Zuordnungen, die beim Loeschen mitgehen.';


create function intern.halte_vorher_fest()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  alt   jsonb := to_jsonb(old);
  konto uuid;
begin
  -- Ersetzt die Aenderung keinen vorhandenen Wert, geht nichts verloren.
  if tg_op = 'UPDATE' and not exists (
    select 1 from jsonb_each(alt) a
    where a.value <> 'null'::jsonb and a.value is distinct from (to_jsonb(new) -> a.key)
  ) then
    return new;
  end if;

  if tg_table_name = 'profil' then
    -- Das Profil zu loeschen heisst, das Konto zu loeschen.
    if tg_op = 'DELETE' then return old; end if;
    konto := (alt->>'id')::uuid;
  elsif alt ? 'benutzer_id' then
    konto := (alt->>'benutzer_id')::uuid;
  elsif alt ? 'mietverhaeltnis_id' then
    -- Die beiden Zuordnungstabellen. Geht das Mietverhaeltnis gerade selbst,
    -- ist es schon fort, und die Zeilen stehen in seinem eigenen Eintrag.
    select m.benutzer_id into konto
    from public.mietverhaeltnis m where m.id = (alt->>'mietverhaeltnis_id')::uuid;
  end if;

  -- Katalogzeilen ohne Eigentuemer, und das Konto, das gerade selbst geht.
  if konto is null or not exists (select 1 from public.profil p where p.id = konto) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  -- Beim Mietverhaeltnis die Zuordnungen dazu, solange sie noch stehen: der
  -- Ausloeser laeuft vor dem Loeschen, die Kaskade auf sie danach.
  if tg_table_name = 'mietverhaeltnis' and tg_op = 'DELETE' then
    alt := alt
      || jsonb_build_object('_mieter', coalesce((
           select jsonb_agg(to_jsonb(z)) from public.mietverhaeltnis_mieter z
           where z.mietverhaeltnis_id = old.id), '[]'::jsonb))
      || jsonb_build_object('_kostenarten', coalesce((
           select jsonb_agg(to_jsonb(z)) from public.mietverhaeltnis_kostenart z
           where z.mietverhaeltnis_id = old.id), '[]'::jsonb));
  end if;

  insert into public.verlauf (benutzer_id, tabelle, zeile_id, vorgang, vorher)
  values (konto, tg_table_name, alt->>'id', lower(tg_op), alt);

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function intern.halte_vorher_fest() from public, anon, authenticated;

comment on function intern.halte_vorher_fest() is
  'Ausloeser verlauf_haelt_fest: legt den Stand vor einer Aenderung oder '
  'Loeschung in verlauf ab. ADR 0265.';

-- Auf jeder Tabelle in public ausser dem Verlauf selbst. Eine Tabelle, die
-- spaeter dazukommt, braucht ihn auch; `scripts/schema.mjs --pruefe` meldet,
-- wo er fehlt.
--
-- `before`, weil beim Loeschen eines Mietverhaeltnisses seine Zuordnungen
-- noch dastehen muessen. Ein Ausloeser, der danach eine Ausnahme wirft, nimmt
-- den Eintrag mit zurueck; ein Eintrag fuer etwas, das nicht geschah, bleibt
-- also nicht stehen.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition
      and c.relname <> 'verlauf'
  loop
    execute format(
      'create trigger verlauf_haelt_fest before update or delete on public.%I '
      'for each row execute function intern.halte_vorher_fest()', t.relname);
  end loop;
end $$;


-- --- 2. Was eine Lesung zusaetzlich festhaelt ----------------------------------

alter table beleg_extraktion
  add column einordnung            jsonb,
  add column einordnung_rohantwort jsonb,
  add column fassung               jsonb,
  add column aufrufe               jsonb,
  add column objektvorschlag       jsonb;

comment on column beleg_extraktion.einordnung is
  'Was der erste Durchgang gesagt hat: Art, Begruendung, Anmerkung. Null ohne '
  'ersten Durchgang (E-Rechnung, bestaetigte Art). ADR 0265.';
comment on column beleg_extraktion.einordnung_rohantwort is
  'Die Antwort des Anbieters auf den ersten Durchgang, unveraendert. Bei '
  'nur-eingeordnet der einzige Aufruf. ADR 0265.';
comment on column beleg_extraktion.fassung is
  'Womit gelesen wurde: Modell, Endpunkt, Pruefsumme jedes Fragebogens, '
  'Code-Stand. Ohne sie sind zwei Laeufe ueber eine Aenderung hinweg nicht '
  'vergleichbar. ADR 0265.';
comment on column beleg_extraktion.aufrufe is
  'Je Aufruf beim Anbieter: Fragebogen, Dauer, Versuche, Zustand, Fehler, '
  'Seiten und Groesse, soweit der Anbieter sie nennt. ADR 0265.';
comment on column beleg_extraktion.objektvorschlag is
  'Welches Objekt beim Lesen vorgeschlagen wurde und welche passten. Der '
  'Vorschlag haengt am Bestand der Objekte und wird sonst nur berechnet. '
  'ADR 0265.';


-- --- 3. Das Mietverhaeltnis eines Erhoehungsschreibens --------------------------

alter table zuordnungsabgleich drop constraint zuordnungsabgleich_art_bekannt;

alter table zuordnungsabgleich add constraint zuordnungsabgleich_art_bekannt
  check (art in ('haus', 'wohnung', 'mehrheit', 'mietverhaeltnis'));

comment on column zuordnungsabgleich.art is
  'haus, wohnung, mehrheit oder mietverhaeltnis. mehrheit: die Schreibweise '
  'der Strasse, die die Mehrheit der Dokumente desselben Hauses liest (ADR '
  '0235). haus auch bei Rechnungen: das beim Lesen vorgeschlagene Objekt gegen '
  'das gewaehlte. mietverhaeltnis: das zu einem Erhoehungsschreiben '
  'vorgeschlagene gegen das gewaehlte (ADR 0265).';
