-- =============================================================================
-- Woher eine Stufe der Personenzahl kommt. ADR 0323, Issue #485.
--
-- Nennt eine alte eigene Abrechnung die Personenzahl einer Wohnung fuer ein
-- ganzes Jahr, traegt der Server sie still als Stufe ab Beginn dieses Jahres
-- ein, vor der Zahl aus dem Vertrag (Lasse, 2026-10-07). Still heisst: er
-- fragt nicht. Es heisst nicht, dass niemand sieht, woher die Zahl kommt. Die
-- Stufe nennt dafuer den Beleg der Abrechnung, und die Oberflaeche zeigt ihn
-- („aus Ihrer Abrechnung 2024“).
--
-- - **Leer heisst: Vertrag oder von Hand.** Jede bestehende Stufe bleibt so,
--   wie sie ist.
-- - **Eine eigene Spalte und nicht erraten.** Eine Stufe am ersten Tag einer
--   Abrechnung mit derselben Zahl fiele mit einer zusammen, die der Vermieter
--   selbst gesetzt hat (ADR 0323, Verworfene Alternativen).
-- - **Wird der Beleg entfernt, bleibt die Stufe, ohne Herkunft** (`on delete
--   set null`). Die Zahl hat der Vermieter damals selbst abgerechnet; dass das
--   Blatt nicht mehr im Bestand liegt, macht sie nicht falsch. Wie beim
--   Vorwegabzug (0085) und bei der Umlagepraxis (0088).
-- - **Aendert sich die Zahl einer Stufe, faellt die Herkunft weg.** Das tut der
--   Server beim Abgleich der Reihe (lib/server/reihe.ts), nicht die Datenbank:
--   eine Bedingung koennte den alten Wert nicht sehen.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6. Der neue
-- Verweis wird beim Schreiben geprueft, wie ADR 0192 Punkt 4 verlangt, und
-- bekommt seinen Index nach Punkt 6. Der Fall steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table personenzahl_zeitraum
  add column aus_beleg_id uuid references beleg(id) on delete set null;

comment on column personenzahl_zeitraum.aus_beleg_id is
  'Der Beleg der eigenen Abrechnung, aus der diese Stufe still eingetragen wurde '
  '(ADR 0323). Leer: aus dem Vertrag oder von Hand. Faellt weg, wenn sich die Zahl '
  'der Stufe aendert.';

create index if not exists personenzahl_zeitraum_aus_beleg_id_idx
  on personenzahl_zeitraum (aus_beleg_id);

-- Die Regel aus 0059, um den Verweis auf den Beleg ergaenzt. Der Beleg muss
-- ein eigener sein.
alter policy personenzahl_eigene on personenzahl_zeitraum
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
    and (
      aus_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = aus_beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );
