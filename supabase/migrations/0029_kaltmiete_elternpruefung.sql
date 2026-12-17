-- =============================================================================
-- Die Elternpruefung fuer kaltmiete_zeitraum
--
-- Anlass: der Isolationstest aus Migration 0028 ist in der CI rot geworden.
-- "Nutzer B kann keine Kaltmiete an ein fremdes Mietverhaeltnis haengen" hat
-- erwartet, dass die Datenbank ablehnt, und sie hat angenommen.
--
-- Der Fehler ist eine Wiederholung. Migration 0028 hat die Regel von
-- vorauszahlung_zeitraum abgeschrieben -- aber aus Migration 0010, also aus
-- der Fassung VOR Migration 0012. Genau die trug die Luecke, die 0012
-- geschlossen hat.
--
-- Die Luecke, noch einmal, weil sie nicht offensichtlich ist: "with check
-- (benutzer_id = auth.uid())" prueft nur, dass die neue Zeile dem Schreibenden
-- gehoert. Sie prueft nicht, woran sie haengt. Postgres wertet Fremdschluessel
-- intern mit umgangener Zugriffsregel aus; dass Nutzer B das fremde
-- Mietverhaeltnis gar nicht sehen kann, hindert ihn nicht daran, seine eigene
-- Kaltmiete daran zu haengen. Siehe ADR 0035.
--
-- Warum es bei der Vorauszahlung damals trotzdem gruen aussah, steht im Kopf
-- von 0012: dort schlug vorher der Exclusion-Constraint zu. Der neue Test
-- zielt deshalb auf das zweite Mietverhaeltnis, das noch keine Kaltmiete
-- traegt -- und damit ist die Regel das Einzige, was noch abweisen kann.
--
-- AGENTS.md Regel 4: 0028 wird nicht geaendert, diese Datei traegt nach. Die
-- Reihenfolge ist unerheblich, weil 0028 nirgends angewendet ist; nachtragen
-- ist trotzdem der Weg, weil eine Migration im Baum als vorhanden gilt.
-- =============================================================================

-- Ersetzt km_eigene aus 0028. using bleibt unveraendert, nur with check
-- bekommt die Elternpruefung. Wortgleich mit vz_eigene aus 0012: dieselbe
-- Tabellenform, dieselbe Gefahr, dieselbe Regel.
drop policy if exists km_eigene on kaltmiete_zeitraum;

create policy km_eigene on kaltmiete_zeitraum
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid()
    )
  );
