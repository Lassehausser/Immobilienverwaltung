-- =============================================================================
-- Die Antwort „behalten“ auf eine abweichende Flaeche aus der eigenen
-- Abrechnung. ADR 0385, Issue #1163.
--
-- Nennt die juengste ganzjaehrige eigene Abrechnung einer Wohnung eine andere
-- Flaeche als die eingetragene (ADR 0342, Punkt 3), steht die Abweichung in
-- Schritt 1 der Abrechnung. Behaelt der Vermieter seine Zahl, wird die
-- Kombination gemerkt, und die Abweichung kommt erst wieder, wenn sich eine
-- der beiden Zahlen aendert (ADR 0385, Punkt 3). Gemerkt wird deshalb, was
-- verglichen war:
--
-- - `wohnflaeche_behalten_m2`: die eingetragene Flaeche, die behalten wurde;
-- - `wohnflaeche_behalten_abrechnung_m2`: die Flaeche, die die Abrechnung
--   damals nannte;
-- - `wohnflaeche_behalten_beleg_id`: der Beleg dieser Abrechnung, als
--   Herkunft der Antwort.
--
-- Geschwiegen wird, solange beide Zahlen gleich bleiben. Eine neuere eigene
-- Abrechnung mit derselben Flaeche aendert keine der beiden Zahlen; eine mit
-- einer anderen schon. Der Beleg allein entscheidet darum nicht, er sagt nur,
-- woher die Antwort kommt.
--
-- **Wird der Beleg entfernt, bleibt die Antwort** ohne Verweis
-- (`on delete set null`), wie bei `wohnflaeche_aus_beleg_id` (0125): die
-- beiden Zahlen bleiben die, auf die geantwortet wurde.
--
-- **Aendert der Vermieter die Flaeche von Hand, faellt die Antwort weg.** Das
-- tut der Server beim Speichern (`flaechenherkunftBeimAendern`), nicht die
-- Datenbank, wie bei der Herkunft der Flaeche.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6. Der neue
-- Verweis wird beim Schreiben geprueft, wie ADR 0192 Punkt 4 verlangt: die
-- Regel aus 0125 bekommt die Pruefung dazu. Index nach Punkt 6. Der Fall
-- steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table einheit
  add column wohnflaeche_behalten_m2 numeric(10,2),
  add column wohnflaeche_behalten_abrechnung_m2 numeric(10,2),
  add column wohnflaeche_behalten_beleg_id uuid references beleg(id) on delete set null,
  add constraint einheit_wohnflaeche_behalten_zusammen check (
    (wohnflaeche_behalten_m2 is null) = (wohnflaeche_behalten_abrechnung_m2 is null)
    and (wohnflaeche_behalten_m2 is not null or wohnflaeche_behalten_beleg_id is null)
  );

comment on column einheit.wohnflaeche_behalten_m2 is
  'Die eingetragene Wohnflaeche, die der Vermieter gegen eine abweichende '
  'Flaeche aus seiner eigenen Abrechnung behalten hat (ADR 0385). Leer: keine '
  'Antwort. Faellt weg, wenn die Flaeche von Hand geaendert wird.';

comment on column einheit.wohnflaeche_behalten_abrechnung_m2 is
  'Die Flaeche, die die eigene Abrechnung nannte, als behalten wurde '
  '(ADR 0385). Zusammen mit wohnflaeche_behalten_m2 gesetzt und geleert.';

comment on column einheit.wohnflaeche_behalten_beleg_id is
  'Der Beleg der eigenen Abrechnung, gegen die behalten wurde (ADR 0385). '
  'Nur die Herkunft der Antwort; ob sie noch gilt, sagen die beiden Zahlen.';

create index if not exists einheit_wohnflaeche_behalten_beleg_id_idx
  on einheit (wohnflaeche_behalten_beleg_id);

-- Die Regel aus 0125, um den neuen Verweis ergaenzt. Der Beleg muss ein
-- eigener sein.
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
    and (
      wohnflaeche_behalten_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = wohnflaeche_behalten_beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );
