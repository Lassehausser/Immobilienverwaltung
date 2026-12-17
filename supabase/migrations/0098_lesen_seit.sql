-- =============================================================================
-- Zwei Vermerke am Blatt: solange der Server es liest, und wann er es
-- aufgegeben hat. ADR 0311, Punkt 4; ADR 0310, Punkt 1; #311, #686.
--
-- Seit ADR 0311 liest der Server die Blaetter einer abgeschickten Station
-- selbst, bis zu vier zugleich, und wiederholt ein gescheitertes Lesen. Die
-- Oberflaeche stoesst daneben, bis sie umgestellt ist, weiter jedes Blatt
-- selbst an. Damit kein Blatt zweimal zugleich gelesen und bezahlt wird, nimmt
-- sich der Leser das Blatt, indem er `lesen_seit` setzt, und gibt es danach
-- frei. Gesetzt wird nur, wo die Spalte leer oder der Vermerk verwaist ist
-- (aelter als eine ganze Reihe von Versuchen dauern kann); das macht eine
-- einzige Anweisung, und von zwei gleichzeitigen gewinnt eine.
--
-- **`lesen_aufgegeben_am`**: wann eine ganze Reihe von Versuchen gescheitert
-- ist, gleich woran -- der Lesedienst, die Ablage, die Datenbank. Danach haelt
-- das Blatt seine Station nicht mehr an (ADR 0310). Die gescheiterten
-- Lesungen allein reichen dafuer nicht: nur ein Fehlschlag beim Lesedienst
-- legt eine ab. Ein neuer Anstoss ("Noch einmal lesen") leert den Vermerk und
-- beginnt eine neue Reihe.
--
-- **An der Zeile, die es schon gibt.** Eine eigene Tabelle braeuchte eine
-- eigene Zugriffsregel und einen eigenen Ausloeser fuer den Verlauf, fuer
-- einen Wert, der nur waehrend eines Lesens steht. Die Zugriffsregeln von
-- `beleg` decken das Setzen schon ab: jeder setzt ihn nur an seinen Blaettern.
--
-- **Nicht im Verlauf.** Der Ausloeser aus Migration 0084 legt den Stand vor
-- jeder Aenderung ab, die einen vorhandenen Wert ersetzt. Das Freigeben
-- ersetzt einen, bei jedem gelesenen Blatt; der Verlauf fuellte sich mit
-- Eintraegen, die nichts festhalten. Die Funktion wird deshalb mit genau einer
-- Aenderung neu angelegt: die beiden Vermerke zaehlen nicht als ersetzte
-- Werte. Aendert dieselbe Anweisung noch etwas anderes, wird wie bisher die
-- ganze Zeile abgelegt, samt Vermerken.
-- =============================================================================

alter table beleg
  add column lesen_seit          timestamptz,
  add column lesen_aufgegeben_am timestamptz;

comment on column beleg.lesen_seit is
  'Seit wann der Server dieses Blatt liest, solange er es liest; sonst null. '
  'Gilt als verwaist nach dreissig Minuten. ADR 0311, Punkt 4.';
comment on column beleg.lesen_aufgegeben_am is
  'Wann die letzte Reihe von Versuchen ohne Lesung endete; null, solange '
  'keine aufgegeben ist oder eine neue laeuft. ADR 0310, Punkt 1.';

-- Der Ausloeser aus Migration 0084, unveraendert bis auf die beiden Vermerke.
create or replace function intern.halte_vorher_fest()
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
  -- Die Vermerke des Lesens an `beleg` zaehlen dabei nicht (Migration 0098):
  -- kein Stand, den jemand zurueckhaben wollte.
  if tg_op = 'UPDATE' and not exists (
    select 1 from jsonb_each(alt - 'lesen_seit' - 'lesen_aufgegeben_am') a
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
