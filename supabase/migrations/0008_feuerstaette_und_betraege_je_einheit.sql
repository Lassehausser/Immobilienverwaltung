-- =============================================================================
-- Drei Nachtraege aus der ersten echten Erfassung
--
-- 1. einheit.hat_feuerstaette
--    Schornsteinfegerrechnungen enthalten Positionen, die nur die Wohnung mit
--    Kamin betreffen. Ohne diese Angabe ist nicht begruendbar, warum eine
--    Position direkt zugeordnet wird. Siehe ADR 0021.
--
-- 2. kostenposition_einheit
--    Eine Messdienstabrechnung liefert die Kosten bereits auf die Einheiten
--    verteilt. Der Umlageschluessel 'externe_abrechnung' war dafuer vorgesehen,
--    aber nicht benutzbar, weil kostenposition genau einen Betrag traegt.
--    Siehe ADR 0020.
--
-- 3. Row Level Security fuer mietverhaeltnis_mieter
--    Die Schleife in 0001 zaehlt fuenfzehn Tabellennamen auf, das Schema
--    erzeugt sechzehn. Nicht in der Liste steht ausgerechnet die Tabelle, die
--    Mieter mit Mietverhaeltnissen verbindet. Eine Policy dafuer wird erzeugt,
--    das Einschalten fehlt. ADR 0007 nennt diesen Nachtrag ausdruecklich als
--    vorziehbar, weil er keinen Zugriffspfad braucht.
-- =============================================================================

-- 1 ---------------------------------------------------------------------------
alter table einheit
  add column hat_feuerstaette boolean not null default false;

comment on column einheit.hat_feuerstaette is
  'Eigene Feuerstaette in dieser Wohnung, etwa Kamin oder Kachelofen. '
  'Grundlage fuer die Direktzuordnung von Schornsteinfegerleistungen.';

-- 2 ---------------------------------------------------------------------------
-- benutzer_id wird nach ADR 0010 direkt mitgefuehrt, obwohl sie ueber
-- kostenposition herleitbar waere. Das erlaubt eine Policy ohne Join.
create table kostenposition_einheit (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  kostenposition_id uuid not null references kostenposition(id) on delete cascade,
  einheit_id        uuid not null references einheit(id) on delete cascade,
  betrag_cent       bigint not null,

  -- Je Kostenzeile hoechstens ein Betrag pro Wohnung.
  unique (kostenposition_id, einheit_id)
);

comment on table kostenposition_einheit is
  'Betraege je Einheit fuer Kostenpositionen mit umlageschluessel '
  '= externe_abrechnung. Der Messdienst hat bereits verteilt; hier steht das '
  'Ergebnis, es wird nicht nachgerechnet.';

create index on kostenposition_einheit (kostenposition_id);

alter table kostenposition_einheit enable row level security;

create policy kpe_eigene on kostenposition_einheit
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

-- 3 ---------------------------------------------------------------------------
alter table mietverhaeltnis_mieter enable row level security;
