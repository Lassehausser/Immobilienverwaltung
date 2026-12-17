-- =============================================================================
-- Woher die Wohnflaeche einer Wohnung kommt. ADR 0356, Issue #1029.
--
-- Fehlt einer Wohnung die Flaeche und nennt eine eigene Abrechnung sie, traegt
-- der Server sie still ein, wenn sie aus mehreren Richtungen bestaetigt ist
-- (ADR 0356, Punkt 2); sonst schlaegt er sie vor, und der Vermieter uebernimmt
-- sie. Still heisst: er fragt nicht. Es heisst nicht, dass niemand sieht,
-- woher die Zahl kommt. Die Wohnung haelt dafuer die Herkunft fest und den
-- Beleg der Abrechnung, wie das Haus die Herkunft seines Abrechnungsjahres
-- (Migration 0108) und die Personenzahl ihren Beleg (Migration 0105).
--
-- - `hand`: im Objektformular eingetragen oder geaendert;
-- - `vertrag`: mit einer neuen Wohnung aus einem Mietvertrag uebernommen;
-- - `abrechnung`: aus einer eigenen Abrechnung, mit `wohnflaeche_aus_beleg_id`.
-- - **Leer heisst: unbekannt.** Jede bestehende Flaeche bleibt, wie sie ist;
--   woher sie kam, laesst sich im Bestand nicht sicher sagen.
--
-- **Wird der Beleg entfernt, bleibt die Flaeche** mit ihrer Herkunft, ohne
-- Verweis (`on delete set null`), wie bei der Personenzahl (0105): dass das
-- Blatt nicht mehr im Bestand liegt, macht die Zahl nicht falsch.
--
-- **Aendert der Vermieter die Flaeche von Hand, wird sie `hand`**, und der
-- Verweis faellt weg. Das tut der Server beim Speichern des Objektformulars,
-- nicht die Datenbank: eine Bedingung koennte den alten Wert nicht sehen.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6. Der neue
-- Verweis wird beim Schreiben geprueft, wie ADR 0192 Punkt 4 verlangt, und
-- bekommt seinen Index nach Punkt 6. Der Fall steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table einheit
  add column wohnflaeche_herkunft text
    constraint einheit_wohnflaeche_herkunft_bekannt
      check (wohnflaeche_herkunft in ('hand', 'vertrag', 'abrechnung')),
  add column wohnflaeche_aus_beleg_id uuid references beleg(id) on delete set null;

comment on column einheit.wohnflaeche_herkunft is
  'Woher wohnflaeche_m2 stammt: hand (Objektformular), vertrag (mit der Wohnung '
  'aus einem Mietvertrag) oder abrechnung (aus einer eigenen Abrechnung, '
  'ADR 0356). Leer: unbekannt, aus der Zeit davor.';

comment on column einheit.wohnflaeche_aus_beleg_id is
  'Der Beleg der eigenen Abrechnung, aus der die Wohnflaeche stammt (ADR 0356). '
  'Leer bei jeder anderen Herkunft.';

create index if not exists einheit_wohnflaeche_aus_beleg_id_idx
  on einheit (wohnflaeche_aus_beleg_id);

-- Die Regel aus 0059, um den Verweis auf den Beleg ergaenzt. Der Beleg muss
-- ein eigener sein.
alter policy einheit_eigene on einheit
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and (
      wohnflaeche_aus_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = wohnflaeche_aus_beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );
