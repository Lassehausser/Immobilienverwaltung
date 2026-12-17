-- =============================================================================
-- Der Vorschlag aus 0061 unter derselben Zugriffsregel wie die Wahl
--
-- Nach ADR 0214 und ADR 0192. Migration 0061 hat `kostenart_vorschlag_id`
-- als zweiten Verweis auf `kostenart` angelegt, ohne Index und ohne dass die
-- Zugriffsregel beim Schreiben prueft, wem die vorgeschlagene Kostenart
-- gehoert (ADR 0035). `scripts/schema.mjs --pruefe` hat beides in der CI
-- angemahnt. Eine eigene Datei, weil Migrationen unveraenderlich sind
-- (AGENTS.md Regel 4), auch eine, die noch nicht eingespielt ist.
--
-- Die Regel ist die aus Migration 0059, um die Pruefung des Vorschlags
-- ergaenzt. Isolationstest: tests/isolation.test.ts, "Nutzer B kann keinen
-- Vorschlag auf die eigene Kostenart von A setzen", im selben Commit.
-- =============================================================================

create index if not exists eigene_abrechnung_position_kostenart_vorschlag_id_idx
  on eigene_abrechnung_position (kostenart_vorschlag_id);

-- Wie in 0059, und fuer den Vorschlag dieselbe Pruefung wie fuer die Wahl.
alter policy eigene_abrechnung_position_eigene on eigene_abrechnung_position
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from eigene_abrechnung a
      where a.id = eigene_abrechnung_id and a.benutzer_id = (select intern.mandant())
    )
    and (
      kostenart_id is null
      or exists (
        select 1 from kostenart k
        where k.id = kostenart_id
          and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
      )
    )
    and (
      kostenart_vorschlag_id is null
      or exists (
        select 1 from kostenart k
        where k.id = kostenart_vorschlag_id
          and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
      )
    )
  );
