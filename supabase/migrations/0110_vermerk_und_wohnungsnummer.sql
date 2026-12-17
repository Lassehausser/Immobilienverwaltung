-- Migration 0110: Vermerke an der Wohnung und die Wohnungsnummer.
--
-- ADR 0339: was ohne eigenen Betrag zur Wohnung gehoert -- ein Stellplatz in
-- der Miete, ein Keller, eine Einbaukueche, ein Garten --, ist keine
-- mitvermietete Sache am Mietverhaeltnis mehr, sondern ein Vermerk an der
-- Wohnung. Er hat keinen Betrag, geht in keine Sollmiete und bleibt beim
-- Mieterwechsel stehen.
--
-- ADR 0340, Punkt 1: die Wohnungsnummer des Vermieters ("Wohnung Nr. 09")
-- steht getrennt vom Namen der Wohnung.
--
-- Der Bestand wird nicht umgewandelt (Lasse, 2026-10-10: er wird vor dem
-- naechsten Durchlauf geleert). Alte Sachen ohne Betrag bleiben, wie sie sind.


-- 1. Die Wohnungsnummer --------------------------------------------------------

alter table einheit
  add column wohnungsnummer text,
  add constraint einheit_wohnungsnummer_kurz
    check (wohnungsnummer is null or length(wohnungsnummer) between 1 and 20);

comment on column einheit.wohnungsnummer is
  'Die Wohnungsnummer des Vermieters, wie sie auf seinen Vertraegen steht '
  '("09", "20"). Nicht die Nummer des Messdienstes. Null: keine bekannt. '
  'ADR 0340.';


-- 2. Der Vermerk ---------------------------------------------------------------

create table einheit_vermerk (
  id           uuid primary key default gen_random_uuid(),
  benutzer_id  uuid not null references profil(id) on delete cascade,
  einheit_id   uuid not null references einheit(id) on delete cascade,

  -- Derselbe Katalog wie bei den Sachen mit Betrag (Migration 0056).
  art_code     text not null references mietsache_art(code),

  -- Was das Blatt dazu sagt: eine Anzahl ("2 Keller"), eine Nummer
  -- ("Stellplatz Nr. 1"), der Wortlaut ("Einbaukueche ohne Elektrogeraete").
  anzahl       integer,
  nummer       text,
  bezeichnung  text,

  -- Das Dokument, aus dem der Vermerk stammt. Faellt es weg, bleibt der
  -- Vermerk: er sagt etwas ueber die Wohnung, nicht ueber das Blatt.
  beleg_id     uuid references beleg(id) on delete set null,

  erstellt_am  timestamptz not null default now(),

  constraint ev_anzahl_positiv check (anzahl is null or anzahl between 1 and 99),
  constraint ev_nummer_kurz check (nummer is null or length(nummer) <= 20),
  constraint ev_bezeichnung_kurz check (bezeichnung is null or length(bezeichnung) <= 120)
);

create index einheit_vermerk_einheit_id_idx on einheit_vermerk (einheit_id);
create index einheit_vermerk_benutzer_id_idx on einheit_vermerk (benutzer_id);
create index einheit_vermerk_art_code_idx on einheit_vermerk (art_code);
create index einheit_vermerk_beleg_id_idx on einheit_vermerk (beleg_id);

comment on table einheit_vermerk is
  'Was ohne eigenen Betrag zur Wohnung gehoert: Keller, Stellplatz in der '
  'Miete, Einbaukueche, Garten. Kein Betrag, keine Sollmiete, keine '
  'Abrechnung; bleibt beim Mieterwechsel. Mit Betrag ist es eine mietsache '
  'am Mietverhaeltnis. ADR 0339.';

comment on column einheit_vermerk.bezeichnung is
  'Der Wortlaut vom Blatt, hoechstens 120 Zeichen. Bei der Art sonstiges das '
  'Wort selbst, etwa "Einstellplatz" (ADR 0339, Punkt 6).';


-- 3. Zugriff ------------------------------------------------------------------

alter table einheit_vermerk enable row level security;

create policy einheit_vermerk_eigene on einheit_vermerk
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );
