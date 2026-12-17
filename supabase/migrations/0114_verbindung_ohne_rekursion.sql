-- Migration 0114: die Verbindung zur Wohnung, geprueft ohne Rekursion.
--
-- Migration 0113 hat die Zugriffsregel von mietverhaeltnis um den Verweis
-- `verbunden_mit` erweitert und ihn mit einer Unterabfrage auf mietverhaeltnis
-- selbst geprueft. Eine Regel kann nicht in ihrer eigenen Tabelle nachsehen:
-- die Unterabfrage loest dieselbe Regel erneut aus. Gefunden in der
-- Durchsicht vom 2026-10-12, bevor 0113 irgendwo eingespielt war. 0113 ist
-- trotzdem unveraenderlich (Regel 4); die Berichtigung steht hier.
--
-- Dieselbe Bauart wie die Hilfsfunktionen aus Migration 0059: eine Funktion,
-- die an der Regel vorbei liest und nur Ja oder Nein sagt. ADR 0192, ADR 0346.

create or replace function intern.mietverhaeltnis_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from mietverhaeltnis
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

revoke all on function intern.mietverhaeltnis_gehoert_mir(uuid) from public;
grant execute on function intern.mietverhaeltnis_gehoert_mir(uuid) to authenticated;

comment on function intern.mietverhaeltnis_gehoert_mir(uuid) is
  'Gehoert dieses Mietverhaeltnis dem Mandanten? Fuer '
  'mietverhaeltnis.verbunden_mit, gegen die Rekursion. Gibt ausschliesslich '
  'einen Wahrheitswert zurueck. ADR 0192, ADR 0346.';

alter policy mietverhaeltnis_eigenes on mietverhaeltnis
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (verbunden_mit is null or intern.mietverhaeltnis_gehoert_mir(verbunden_mit))
  );
