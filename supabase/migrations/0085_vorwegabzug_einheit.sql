-- =============================================================================
-- Der Vorwegabzug nennt die Einheit, die ihn verursacht. ADR 0266, Issue #626.
--
-- Bis hierher sagte eine Zeile nur: fuer diese Kostenart entfaellt dieser
-- Betrag auf "das Gewerbe". Gerechnet wurde daraus, dass der Vermieter ihn
-- traegt und die Gewerbeeinheit beim Rest trotzdem mitzahlt. Ein Laden, der
-- 600 von 1.200 EUR Muell verursacht, zahlte so 200 EUR, die Wohnungen je
-- 200 EUR, und 600 EUR blieben beim Vermieter.
--
-- Festlegung von Lasse am 2026-10-04: der Betrag geht an die Einheit, die ihn
-- verursacht, und der Rest nur an die uebrigen. Dafuer braucht die Zeile die
-- Einheit -- und bei mehreren Gewerbeeinheiten eine Zeile je Einheit, also
-- faellt die Eindeutigkeit je Kostenart und Jahr.
--
-- **`in_pauschalmiete`**: der Vertrag der Einheit gilt die Nebenkosten mit der
-- Miete ab, der Vermieter traegt den Betrag selbst. Aus dem Rest faellt die
-- Einheit trotzdem heraus: ob ihr Mieter zahlt oder der Vermieter fuer ihn,
-- aendert nichts daran, was auf die Wohnungen faellt.
--
-- **Die Einheit darf fehlen**, und zwar aus zwei Gruenden. Bestehende Zeilen
-- aus einem Haus mit mehr als einer Gewerbeeinheit lassen sich nicht
-- eindeutig zuordnen; geraten wird nicht. Und wird die Einheit geloescht,
-- geht die Zeile nicht still mit (`on delete set null`): ein verschwundener
-- Abzug rechnete falsch und fiele nicht auf. Eine Zeile ohne Einheit haelt
-- die Abrechnung an, bis der Vermieter sie gewaehlt hat (lib/server/
-- abrechnung.ts).
--
-- Dass die Einheit zum selben Haus gehoert und `gewerbe` oder `gemischt`
-- fuehrt, prueft lib/server/vorwegabzug.ts beim Schreiben. Die Nutzungsart
-- darf sich danach aendern; eine Regel hier wuerde dann das Aendern der
-- Einheit sperren statt den Abzug sichtbar zu lassen (ADR 0180).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6. Der neue
-- Verweis wird beim Schreiben geprueft, wie ADR 0192 Punkt 4 verlangt, und
-- bekommt seinen Index nach Punkt 6. Der Fall steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table vorwegabzug
  add column einheit_id uuid references einheit(id) on delete set null,
  add column in_pauschalmiete boolean not null default false;

comment on column vorwegabzug.einheit_id is
  'Die Einheit, die den Abzug verursacht: ihr Anteil an der Kostenart, und '
  'beim Rest zaehlt sie nicht mit (ADR 0266). Leer heisst: nicht zugeordnet, '
  'die Abrechnung haelt an.';

comment on column vorwegabzug.in_pauschalmiete is
  'Der Vertrag der Einheit gilt die Nebenkosten mit der Miete ab; den Betrag '
  'traegt der Vermieter. Beim Rest zaehlt die Einheit trotzdem nicht mit.';

create index if not exists vorwegabzug_einheit_id_idx on vorwegabzug (einheit_id);

-- Je Einheit einmal statt je Kostenart einmal. Zeilen ohne Einheit duerfen
-- sich wiederholen (Postgres zaehlt null nicht als gleich): sie entstehen,
-- wenn Einheiten geloescht werden, und haben zwei Gewerbeeinheiten Abzuege
-- derselben Kostenart, stuenden nach dem zweiten Loeschen zwei davon da. Eine
-- Eindeutigkeit ueber null verweigerte dann das Loeschen der Einheit und des
-- ganzen Objekts. Geschrieben werden sie vom Server nie, und jede einzelne
-- haelt die Abrechnung an.
alter table vorwegabzug drop constraint vwa_je_jahr_einmal;
alter table vorwegabzug
  add constraint vwa_je_einheit_einmal
    unique (objekt_id, kostenart_id, jahr, einheit_id);

-- Bestehende Zeilen: zugeordnet, wo das Haus genau eine Einheit mit Gewerbe
-- fuehrt. Sonst bleibt die Einheit leer, und der Vermieter waehlt.
update vorwegabzug v
set einheit_id = (
  select e.id from einheit e
  where e.objekt_id = v.objekt_id and e.nutzungsart in ('gewerbe', 'gemischt')
)
where v.einheit_id is null
  and (
    select count(*) from einheit e
    where e.objekt_id = v.objekt_id and e.nutzungsart in ('gewerbe', 'gemischt')
  ) = 1;

-- Die Regel aus 0059, um den Verweis auf die Einheit ergaenzt.
alter policy vorwegabzug_eigene on vorwegabzug
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
  );
