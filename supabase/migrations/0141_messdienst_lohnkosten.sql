-- =============================================================================
-- Die Lohnkosten nach § 35a EStG, die ein Messdienst je Wohnung druckt.
-- ADR 0403 (aendert ADR 0381, Punkt 7), Issue #1172.
--
-- Promess weist je Wohnung einen Block „Haushaltsnahe Dienstleistungen,
-- Leistungsart 3 §35a Abs 3 EStG“ aus, je Kostenposition (Kaminreinigung,
-- Wartung Heizung) mit dem Lohnanteil des Nutzers. Seit ADR 0403 steht dieser
-- Betrag **unveraendert** auf der Lohnkostenseite des Briefs, als eigene
-- Gruppe „aus der Abrechnung des Messdienstes“. Minol druckt keinen solchen
-- Block; dann gibt es keine Zeile, und der Brief behaelt seinen Satz.
--
-- Eine Zeile je Messdienstabrechnung, Wohnung und Kostenposition, wie
-- gedruckt. Nie gerechnet: `anteil_cent` ist der Lohnanteil des Nutzers vom
-- Blatt, `gesamt_cent` und `lohnkosten_cent` Betrag und Lohnanteil des Hauses,
-- soweit gedruckt. Ganze Cent (Regel 1).
--
-- **Eine eigene Tabelle, keine Spalte an `kostenposition_einheit`.** Dort
-- steht je Kostenart des Messdienstes (Heizung, Warmwasser) der Betrag der
-- Wohnung, und jeder Leser nimmt ihn als Betrag der Umlage. Die Lohnkosten
-- stehen je Kostenposition innerhalb dieser Kostenarten (Kaminreinigung
-- steckt in den Heizkosten) und gehen in keine Umlage ein. Sie haengen am
-- Beleg und nicht an einer Kostenzeile: zu welcher der Kostenarten eine
-- Kostenposition gehoert, sagt das Blatt nicht.
--
-- **Mit dem Beleg und mit der Wohnung fallen sie** (Kaskade). Das Bestaetigen
-- schreibt je Beleg alle Zeilen neu; das Zuruecknehmen entfernt sie
-- (lib/server/bestaetigen.ts). Gezaehlt werden sie nur an einem Beleg, der
-- in der Abrechnung zaehlt (lib/server/abrechnung.ts).
--
-- `reihe`: die Folge auf dem Blatt, damit der Brief die Kostenpositionen so
-- nennt, wie der Messdienst sie nennt.
--
-- Rechtlich ungeprueft, siehe ADR 0381, Offene Punkte, und
-- docs/fachwissen/lohnkosten-35a.md.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Zugriffsregel in der Form aus ADR 0192 und
-- Isolationstest im selben Commit (tests/isolation.test.ts, Abschnitt
-- "Lohnkosten des Messdienstes").
-- =============================================================================

create table messdienst_lohnkosten (
  id               uuid primary key default gen_random_uuid(),
  benutzer_id      uuid not null references profil(id) on delete cascade,
  beleg_id         uuid not null references beleg(id) on delete cascade,
  einheit_id       uuid not null references einheit(id) on delete cascade,
  reihe            integer not null,

  bezeichnung      text not null,
  art              text not null,
  gesamt_cent      bigint,
  lohnkosten_cent  bigint,
  anteil_cent      bigint not null,
  nutzung_von      date,
  nutzung_bis      date,

  constraint mlk_bezeichnung_nicht_leer check (btrim(bezeichnung) <> ''),
  constraint mlk_art_bekannt check (art in ('haushaltsnah', 'handwerk')),
  constraint mlk_reihe_ab_null check (reihe >= 0),
  constraint mlk_betraege_ab_null check (
    anteil_cent >= 0
    and (gesamt_cent is null or gesamt_cent >= 0)
    and (lohnkosten_cent is null or lohnkosten_cent >= 0)
  ),
  -- Wie gedruckt, aber nicht widersinnig: kein Lohnanteil ueber dem Betrag,
  -- kein Anteil der Wohnung ueber dem Lohnanteil des Hauses. Ein falsch
  -- gelesener Betrag kommt so nicht in den Brief.
  constraint mlk_lohnkosten_im_betrag check (
    gesamt_cent is null or lohnkosten_cent is null or lohnkosten_cent <= gesamt_cent
  ),
  constraint mlk_anteil_in_lohnkosten check (lohnkosten_cent is null or anteil_cent <= lohnkosten_cent),
  -- Beide Daten oder keines, wie bei `kostenposition_einheit` (Migration 0090).
  constraint mlk_nutzung_ganz check ((nutzung_von is null) = (nutzung_bis is null)),
  constraint mlk_nutzung_gueltig check (nutzung_bis is null or nutzung_bis >= nutzung_von)
);

comment on table messdienst_lohnkosten is
  'Die Lohnkosten nach § 35a EStG, die eine Messdienstabrechnung je Wohnung und '
  'Kostenposition druckt (ADR 0403). Wie gedruckt, nie gerechnet; der Brief '
  'setzt anteil_cent unveraendert auf die Lohnkostenseite.';

comment on column messdienst_lohnkosten.anteil_cent is
  'Der Lohnanteil des Nutzers vom Blatt, in Cent.';

-- Je Fremdschluessel ein Index (ADR 0192, Punkt 6). Der zum Beleg mit der
-- Reihe, in der gelesen wird.
create index messdienst_lohnkosten_benutzer_id_idx on messdienst_lohnkosten (benutzer_id);
create index messdienst_lohnkosten_beleg_id_idx on messdienst_lohnkosten (beleg_id, reihe);
create index messdienst_lohnkosten_einheit_id_idx on messdienst_lohnkosten (einheit_id);


-- Row Level Security ------------------------------------------------------------
--
-- Beide Verweise mit Eigentuemer werden beim Schreiben geprueft (ADR 0192,
-- Punkt 4), wie bei `kostenposition_anteil` (Migration 0126).

alter table messdienst_lohnkosten enable row level security;

create policy mlk_eigene on messdienst_lohnkosten
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
    )
  );


-- Verlauf (ADR 0265) -----------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.messdienst_lohnkosten
  for each row execute function intern.halte_vorher_fest();


-- Ruecknahme in einem Zug (ADR 0397, Issue #700) --------------------------------
--
-- `nimm_bestaetigung_zurueck` (Migration 0139) schreibt nur die Tabellen, die es
-- damals gab. Die Lohnkosten des Messdienstes fallen mit den Kostenzeilen
-- (ADR 0403); sie gehoeren deshalb in denselben Zug, sonst stuende nach einem
-- Abbruch ein gepruefter Beleg ohne seine Lohnkosten da. Dieselbe Form wie in
-- 0139: security invoker, leerer Suchpfad, ausgefuehrt nur von `authenticated`.

create or replace function public.nimm_bestaetigung_zurueck(schritte jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select intern.schreibe_in_einem_zug(schritte, array['messdienst_lohnkosten', 'kostenposition', 'beleg'])
$$;

revoke all on function public.nimm_bestaetigung_zurueck(jsonb) from public, anon;
grant execute on function public.nimm_bestaetigung_zurueck(jsonb) to authenticated;

comment on function public.nimm_bestaetigung_zurueck(jsonb) is
  'Nimmt die Bestaetigung eines Belegs in einem Zug zurueck, mit den Lohnkosten des Messdienstes '
  '(lib/server/bestaetigen.ts). ADR 0397, ADR 0403, Issue #700.';
