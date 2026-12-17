-- =============================================================================
-- Eine Direktzuordnung an mehrere Wohnungen, jede mit ihrem Anteil. ADR 0357,
-- Issue #864.
--
-- Die Rechnung des Messdienstes ueber die Wartung der Rauchwarnmelder nennt
-- 23,74 Euro fuer 5 Melder und keinen Betrag je Wohnung. Bis hierher traegt
-- eine Direktzuordnung genau eine Wohnung (`kostenposition.einheit_id`); jetzt
-- kann sie an mehrere gehen, und verteilt wird im Verhaeltnis ihrer Anteile.
-- Gerechnet wird im Kern (lib/abrechnung/umlage.ts, ueber `verteile`), nicht
-- hier: diese Migration gibt den Zahlen nur einen Platz.
--
-- Zwei neue Tabellen, weil zwei Dinge verschieden lange leben:
--
-- 1. **`kostenposition_anteil`: die Anteile an einer Kostenzeile.** Sie
--    entstehen mit dem Bestaetigen einer Rechnung und fallen mit ihrer Zeile
--    (Kaskade), wie die Betraege je Einheit. `kostenposition_einheit`
--    (ADR 0020) eignet sich dafuer nicht: dort stehen Betraege in Cent, die der
--    Messdienst schon verteilt hat und die nicht nachgerechnet werden, und
--    jeder Leser der Tabelle -- Abrechnung, Pruefung der Summe, Nummer des
--    Messdienstes, Rueckweg in die Maske -- nimmt sie als Betraege. Ein
--    Gewicht in derselben Spalte waere fuer jeden dieser Leser ein Betrag.
--    Ein Anteil ist eine ganze Zahl ab 0 ohne Einheit, etwa die Zahl der Melder
--    oder der Betrag einer frueheren Abrechnung.
--
-- 2. **`umlagepraxis_anteil`: die gemerkten Anteile des Hauses**, je Haus,
--    Kostenart und Wohnung (ADR 0357, Punkt 4). Was der Vermieter beim
--    Uebernehmen einer Rechnung als Anteile bestaetigt, belegt die naechste
--    Rechnung derselben Kostenart vor, bis er es aendert. Eine eigene Tabelle
--    und keine Spalte an `umlagepraxis`: jene hat eine Zeile je Haus, Kostenart
--    und Jahr, und sie entsteht nur mit Begruendung in der Umlage des Hauses
--    (ADR 0097, 0099). Die Anteile entstehen beim Uebernehmen einer Rechnung,
--    ohne Begruendung, und sind eine Zeile je Wohnung. Mit Herkunft:
--    `abrechnung` (aus der eigenen Abrechnung des Hauses, mit Blatt und
--    Zeitraum, ADR 0357 Punkt 2) oder `hand` (vom Vermieter eingetragen), die
--    Woerter wie bei der Wohnflaeche (Migration 0125). Der Server schreibt je
--    Haus und Kostenart immer alle Zeilen neu.
--
-- **Wird eine Wohnung entfernt**, faellt ihr Anteil an einer Kostenzeile mit
-- (Kaskade, wie bei den Betraegen je Einheit); traegt sie einen Anteil ueber 0,
-- weist der Server das Entfernen vorher ab (ADR 0121, `anhangAn`). Ihr
-- gemerkter Anteil bleibt ohne Wohnung stehen (`on delete set null`): ein Satz
-- Anteile mit einer Luecke belegt nichts mehr vor, statt still den Anteil der
-- entfernten Wohnung auf die uebrigen zu legen. Dasselbe Muster wie
-- `umlagepraxis.einheit_id` (Migration 0088).
--
-- **Die Bedingung an der Direktzuordnung aus 0001** verlangte die eine
-- Wohnung an jeder Zeile mit `direktzuordnung`. Mit Anteilen steht dort keine.
-- Sie wird ersetzt durch die Richtung, die eine Bedingung halten kann: eine
-- Wohnung nur bei einer Direktzuordnung. Dass eine Direktzuordnung eine
-- Wohnung **oder** Anteile hat, sieht eine Bedingung nicht (eine andere
-- Tabelle); das prueft der Server beim Bestaetigen, und die Abrechnung haelt
-- an, wenn beides fehlt (lib/server/abrechnung.ts).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: beide Tabellen mit Zugriffsregel in der Form aus
-- ADR 0192 und Isolationstest im selben Commit (tests/isolation.test.ts,
-- Abschnitt "Anteile einer Direktzuordnung").
-- =============================================================================

alter table kostenposition
  drop constraint kp_direktzuordnung_hat_einheit;

alter table kostenposition
  add constraint kp_einheit_nur_bei_direktzuordnung check (
    einheit_id is null or umlageschluessel = 'direktzuordnung'
  );


-- 1. Die Anteile an einer Kostenzeile ---------------------------------------

create table kostenposition_anteil (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  kostenposition_id uuid not null references kostenposition(id) on delete cascade,
  einheit_id        uuid not null references einheit(id) on delete cascade,
  anteil            integer not null,

  constraint kpa_je_wohnung_einmal unique (kostenposition_id, einheit_id),
  constraint kpa_anteil_nicht_negativ check (anteil >= 0)
);

comment on table kostenposition_anteil is
  'Die Anteile einer Kostenzeile mit umlageschluessel = direktzuordnung an '
  'mehreren Wohnungen (ADR 0357). Ganze Zahlen ab 0 ohne Einheit; verteilt wird '
  'im Verhaeltnis, im Rechenkern. Mit genau einer Wohnung steht diese an '
  'kostenposition.einheit_id und hier nichts.';

create index kostenposition_anteil_benutzer_id_idx on kostenposition_anteil (benutzer_id);
create index kostenposition_anteil_einheit_id_idx on kostenposition_anteil (einheit_id);

alter table kostenposition_anteil enable row level security;

create policy kpa_eigene on kostenposition_anteil
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from kostenposition kp
      where kp.id = kostenposition_id and kp.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
    )
  );

create trigger verlauf_haelt_fest before update or delete on public.kostenposition_anteil
  for each row execute function intern.halte_vorher_fest();


-- 2. Die gemerkten Anteile des Hauses ---------------------------------------

create table umlagepraxis_anteil (
  id               uuid primary key default gen_random_uuid(),
  benutzer_id      uuid not null references profil(id) on delete cascade,
  objekt_id        uuid not null references objekt(id) on delete cascade,
  kostenart_id     uuid not null references kostenart(id),
  einheit_id       uuid references einheit(id) on delete set null,
  anteil           integer not null,

  herkunft         text not null,
  quelle_beleg_id  uuid references beleg(id) on delete set null,
  zeitraum_von     date,
  zeitraum_bis     date,
  gemerkt_am       timestamptz not null default now(),

  constraint upa_je_wohnung_einmal unique (objekt_id, kostenart_id, einheit_id),
  constraint upa_anteil_nicht_negativ check (anteil >= 0),
  constraint upa_herkunft_bekannt check (herkunft in ('abrechnung', 'hand')),
  -- Aus einer eigenen Abrechnung: mit ihrem Zeitraum. Von Hand: ohne. Das
  -- Blatt kann spaeter entfernt werden (`on delete set null`), der Zeitraum
  -- bleibt und sagt weiter, woher die Zahl stammt.
  constraint upa_zeitraum_genau_aus_abrechnung check (
    (herkunft = 'abrechnung') = (zeitraum_von is not null and zeitraum_bis is not null)
    and (zeitraum_von is null) = (zeitraum_bis is null)
  ),
  constraint upa_zeitraum_gueltig check (zeitraum_bis is null or zeitraum_bis >= zeitraum_von)
);

comment on table umlagepraxis_anteil is
  'Die Anteile einer Direktzuordnung, die sich das Haus je Kostenart und Wohnung '
  'merkt (ADR 0357, Punkt 4). Entsteht beim Uebernehmen einer Rechnung mit '
  'Anteilen und belegt die naechste derselben Kostenart vor. Je Haus und '
  'Kostenart schreibt der Server alle Zeilen neu.';

comment on column umlagepraxis_anteil.einheit_id is
  'Leer, wenn die Wohnung entfernt wurde. Dann belegen die Anteile dieser '
  'Kostenart nichts mehr vor, bis neue gemerkt sind.';

create index umlagepraxis_anteil_benutzer_id_idx on umlagepraxis_anteil (benutzer_id);
create index umlagepraxis_anteil_kostenart_id_idx on umlagepraxis_anteil (kostenart_id);
create index umlagepraxis_anteil_einheit_id_idx on umlagepraxis_anteil (einheit_id);
create index umlagepraxis_anteil_quelle_beleg_id_idx on umlagepraxis_anteil (quelle_beleg_id);

alter table umlagepraxis_anteil enable row level security;

-- Dieselben Elternpruefungen wie `umlagepraxis_eigene` (0059, 0088): Haus,
-- Kostenart (eigene oder des Katalogs), Blatt und Wohnung, wo sie stehen.
create policy upa_eigene on umlagepraxis_anteil
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
    and (
      quelle_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = quelle_beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
  );

create trigger verlauf_haelt_fest before update or delete on public.umlagepraxis_anteil
  for each row execute function intern.halte_vorher_fest();
