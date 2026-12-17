-- =============================================================================
-- Die Elternpruefung fuer teil_von, ohne sich selbst aufzurufen
--
-- Berichtigt die Zugriffsregel aus 0034. Die erste Fassung prueft in
-- `with check`, ob der Kopf demselben Nutzer gehoert, und tut das mit einer
-- Unterabfrage auf `beleg` — dieselbe Tabelle, auf der die Regel sitzt.
-- Postgres wendet die Regel auch auf diese Unterabfrage an, und damit ruft sie
-- sich selbst auf:
--
--   infinite recursion detected in policy for relation "beleg"
--
-- Gefunden beim ersten Lauf von tests/belegroute.test.ts am 2026-09-11, an
-- einem Insert, der gar kein `teil_von` setzte: die Regel bricht ab, bevor sie
-- zum Vergleich kommt. Die Annahme davor war, `using` sei einfach und deshalb
-- sei die Unterabfrage in `with check` unbedenklich. Sie war falsch.
--
-- 0034 war bereits angewendet und wird nach Regel 4 nicht geaendert. Dieselbe
-- Lage wie bei 0015 und 0016: die zweite Datei berichtigt die erste.
--
-- Der Weg heraus ist eine Funktion mit `security definer`. Sie laeuft mit den
-- Rechten ihres Eigentuemers und damit ausserhalb der Zugriffsregeln — die
-- Unterabfrage loest die Regel nicht mehr aus. Sicher ist das, weil die
-- Funktion nichts herausgibt als ein Ja oder Nein und selbst gegen
-- `auth.uid()` prueft: wer sie aufruft, erfaehrt ueber einen fremden Beleg
-- genau dasselbe wie ueber einen nicht vorhandenen, naemlich "nein".
--
-- `search_path` steht fest, damit niemand ueber eine eigene Tabelle namens
-- `beleg` in einem vorgelagerten Schema etwas anderes pruefen laesst.
-- =============================================================================

create or replace function beleg_kopf_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from beleg
    where id = kandidat and benutzer_id = auth.uid()
  );
$$;

comment on function beleg_kopf_gehoert_mir(uuid) is
  'Gehoert dieser Beleg dem Anmelder? Nur fuer die Zugriffsregel von beleg '
  'selbst: eine Unterabfrage auf dieselbe Tabelle wuerde die Regel erneut '
  'ausloesen und rekursieren. Gibt ausschliesslich einen Wahrheitswert zurueck '
  'und prueft selbst gegen auth.uid(). ADR 0088.';

-- Nur der Anmelder darf die Funktion aufrufen; anonym ist hier nichts zu holen.
revoke all on function beleg_kopf_gehoert_mir(uuid) from public;
grant execute on function beleg_kopf_gehoert_mir(uuid) to authenticated;

drop policy if exists beleg_eigene on beleg;

create policy beleg_eigene on beleg
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and (
      objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_id and o.benutzer_id = auth.uid()
      )
    )
    and (teil_von is null or beleg_kopf_gehoert_mir(teil_von))
  );
