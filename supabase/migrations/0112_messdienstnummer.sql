-- Migration 0112: die Nummer des Messdienstes an der Wohnung, mit seiner Firma.
--
-- ADR 0340, Punkt 2: die Nummer, unter der ein Messdienst eine Wohnung fuehrt
-- ("5-DG rechts", "Nutzer 04"), ist eine eigene Angabe an der Wohnung,
-- zusammen mit dem Namen der Firma, die sie vergeben hat, und dem Dokument,
-- aus dem sie stammt. Je Firma eine; kommt eine neue Firma, kommt ihre Nummer
-- dazu, und die alte bleibt stehen. Lasse am 2026-10-10: "die
-- Messdienstnummer irgendwo speichern und auch welcher Messdienst, also
-- welche Firma die Nummer verteilt hat".
--
-- Nicht die Wohnungsnummer des Vermieters: die steht in einheit.wohnungsnummer
-- (Migration 0110).


create table einheit_messdienstnummer (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  einheit_id        uuid not null references einheit(id) on delete cascade,

  -- Die Firma im Wortlaut des Belegs ("Techem Energy Services GmbH").
  firma             text not null,
  -- Woran zwei Schreibweisen derselben Firma als eine gelten: ohne Gross- und
  -- Kleinschreibung und ohne Leerraum am Rand. Mehr wird nicht gedeutet.
  firma_schluessel  text generated always as (lower(btrim(firma))) stored,

  nummer            text not null,

  -- Das Ende des Abrechnungszeitraums der Abrechnung, aus der die Nummer
  -- stammt. Eine aeltere Abrechnung ueberschreibt eine juengere nicht.
  stand_bis         date,

  -- Das Dokument, aus dem die Nummer stammt. Faellt es weg, bleibt die
  -- Nummer: sie sagt etwas ueber die Wohnung, nicht ueber das Blatt.
  beleg_id          uuid references beleg(id) on delete set null,

  erstellt_am       timestamptz not null default now(),

  constraint emn_firma_kurz check (length(btrim(firma)) between 1 and 120),
  constraint emn_nummer_kurz check (length(nummer) between 1 and 20),
  constraint emn_je_firma_eine unique (einheit_id, firma_schluessel)
);

create index einheit_messdienstnummer_benutzer_id_idx on einheit_messdienstnummer (benutzer_id);
create index einheit_messdienstnummer_beleg_id_idx on einheit_messdienstnummer (beleg_id);

comment on table einheit_messdienstnummer is
  'Die Nummer, unter der ein Messdienst eine Wohnung fuehrt, mit der Firma, '
  'die sie vergeben hat. Je Wohnung und Firma eine. Entsteht beim Bestaetigen '
  'einer Messdienstabrechnung. ADR 0340, Punkt 2.';

comment on column einheit_messdienstnummer.stand_bis is
  'Das Ende des Abrechnungszeitraums der Abrechnung, aus der die Nummer '
  'stammt. Eine aeltere ueberschreibt eine juengere nicht. Null: unbekannt.';


-- Zugriff ---------------------------------------------------------------------

alter table einheit_messdienstnummer enable row level security;

create policy einheit_messdienstnummer_eigene on einheit_messdienstnummer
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


-- Verlauf (ADR 0265) ----------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.einheit_messdienstnummer
  for each row execute function intern.halte_vorher_fest();
