-- =============================================================================
-- Eine Zeile der alten Abrechnung, mehrere Kostenarten
--
-- Nach ADR 0215, Punkt 8. Auf alten Abrechnungen stehen Sammelzeilen wie
-- "Frisch- und Abwasser": der Vermieter hat zwei Kostenarten zusammengerechnet.
-- `eigene_abrechnung_position.kostenart_id` traegt genau eine, und die
-- Umlagepraxis entstand deshalb nur fuer diese eine (Issue #442).
--
-- Die Zuordnung zieht in eine eigene Tabelle: je Zeile und Kostenart ein
-- Eintrag. Schluessel, Grundanteil und Betraege bleiben an der Zeile und
-- gelten fuer alle ihre Kostenarten (ADR 0215, Punkt 2).
--
-- **Warum eine Tabelle und keine Liste in einer Spalte.** Nur ein echter
-- Verweis laesst sich in der Zugriffsregel auf Eigentum pruefen (ADR 0035) und
-- von der Datenbank gegen den Katalog halten.
--
-- **Die alte Spalte bleibt.** Diese Migration wird vor dem Code eingespielt,
-- und der Code auf `main` schreibt bis dahin nur `kostenart_id`. Der neue Code
-- liest sie als Rueckfall fuer Zeilen ohne Eintrag hier. Entfernt wird sie in
-- einer spaeteren Migration (ADR 0215, Offene Punkte).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel in der Form aus ADR 0192 und Isolationstest im
-- selben Commit. Der Test steht in tests/isolation.test.ts, Abschnitt
-- "Mehrere Kostenarten je Zeile (Migration 0063)".
-- =============================================================================

-- Die Bedingungen tragen ausdrueckliche Namen: der erzeugte Name des
-- Verweises auf die Zeile laege ueber 63 Zeichen und wuerde gekuerzt.
create table eigene_abrechnung_position_kostenart (
  benutzer_id                   uuid not null,
  eigene_abrechnung_position_id uuid not null,
  kostenart_id                  uuid not null,

  constraint eapk_benutzer_fkey foreign key (benutzer_id)
    references profil(id) on delete cascade,
  constraint eapk_position_fkey foreign key (eigene_abrechnung_position_id)
    references eigene_abrechnung_position(id) on delete cascade,
  constraint eapk_kostenart_fkey foreign key (kostenart_id)
    references kostenart(id),

  -- Dieselbe Kostenart steht in einer Zeile hoechstens einmal (ADR 0215,
  -- Punkt 1). Zugleich der Index auf den ersten Verweis (ADR 0192, Punkt 6).
  constraint eapk_pkey primary key (eigene_abrechnung_position_id, kostenart_id)
);

create index eigene_abrechnung_position_kostenart_kostenart_id_idx
  on eigene_abrechnung_position_kostenart (kostenart_id);
create index eigene_abrechnung_position_kostenart_benutzer_id_idx
  on eigene_abrechnung_position_kostenart (benutzer_id);

alter table eigene_abrechnung_position_kostenart enable row level security;

-- Wie die Regel der Zeile selbst (Migration 0062): der Eintrag gehoert dem
-- Mandanten, die Zeile auch, und die Kostenart ist eine des Systemkatalogs oder
-- eine eigene.
create policy eigene_abrechnung_position_kostenart_eigene
  on eigene_abrechnung_position_kostenart
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from eigene_abrechnung_position p
      where p.id = eigene_abrechnung_position_id
        and p.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
  );

-- Was bisher zugeordnet war, steht ab jetzt auch hier. Die Migration laeuft an
-- der Regel vorbei und uebernimmt den Eigentuemer der Zeile.
insert into eigene_abrechnung_position_kostenart
  (benutzer_id, eigene_abrechnung_position_id, kostenart_id)
select benutzer_id, id, kostenart_id
from eigene_abrechnung_position
where kostenart_id is not null
on conflict do nothing;

comment on table eigene_abrechnung_position_kostenart is
  'Die Kostenarten einer Zeile der alten Abrechnung, eine oder mehrere. Der '
  'Schluessel der Zeile gilt fuer alle (ADR 0215). Geschrieben aus '
  'lib/server/eigene-abrechnung.ts.';

comment on column eigene_abrechnung_position.kostenart_id is
  'Seit Migration 0063 nicht mehr geschrieben. Die Kostenarten einer Zeile '
  'stehen in eigene_abrechnung_position_kostenart; diese Spalte wird nur noch '
  'als Rueckfall gelesen (ADR 0215).';
