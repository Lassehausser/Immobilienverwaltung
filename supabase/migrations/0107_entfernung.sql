-- =============================================================================
-- Ein entferntes Dokument laesst sich zurueckholen. ADR 0330, Issue #921.
--
-- Zurueckgeholt wird aus dem Verlauf (Migration 0084) und aus `entfernt/`
-- (ADR 0265, Punkt 4). Der Verlauf sagt, was vorher dastand, aber nicht,
-- welche seiner Eintraege zu welchem Entfernen gehoeren: entfernt der
-- Vermieter drei Dokumente kurz hintereinander, laufen die drei
-- Schreibfolgen ineinander, und daneben liest der Server womoeglich gerade
-- ein freigewordenes Blatt.
--
-- Diese Tabelle haelt deshalb je Entfernen fest:
--
--   - das Zeitfenster, in dem es geschrieben hat, nach der Uhr der Datenbank,
--     dieselbe wie die des Verlaufs. Begonnen beim Anlegen der Zeile,
--     fertig beim ersten Fortschreiben (Ausloeser unten);
--   - welche Dateien entfernt, geloest und abgespalten wurden, und an welchem
--     Kopf. Mit diesen Kennungen sucht das Zurueckholen im Fenster nur, was
--     zu diesem Dokument gehoert.
--
-- Ihre Kennung ist die, mit der zurueckgeholt wird. Zurueckgeholt wird eine
-- Viertelstunde lang; danach bleibt die Zeile als Spur, wie der Verlauf.
--
-- **Ohne Fremdschluessel auf `beleg`**: die Belege, die sie nennt, sind
-- gerade geloescht, und ein Schluessel naehme die Zeile mit oder verboete das
-- Loeschen.
--
-- Regel 6: Zugriffsregel in der Form aus ADR 0192 und Isolationstest im
-- selben Commit; der Ausloeser des Verlaufs wie auf jeder Tabelle (ADR 0265).
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

create table entfernung (
  id                   uuid primary key default gen_random_uuid(),
  benutzer_id          uuid not null references profil(id) on delete cascade,
  -- Die Uhr und nicht der Beginn der Transaktion, wie im Verlauf.
  begonnen_am          timestamptz not null default clock_timestamp(),
  fertig_am            timestamptz,
  -- Der Kopf des Dokuments, aus dem entfernt wurde. Leer, wenn eine Datei
  -- fuer sich entfernt wurde und nichts an ihr hing.
  kopf                 uuid,
  -- Leer statt einer leeren Liste: ein Fortschreiben, das nur leere Felder
  -- fuellt, hinterlaesst im Verlauf nichts (Migration 0084).
  entfernt             uuid[],
  geloest              uuid[],
  abgespalten          uuid[],
  wiederhergestellt_am timestamptz,

  constraint entfernung_fertig_nach_beginn check (fertig_am is null or fertig_am >= begonnen_am)
);

create index entfernung_benutzer_id_idx on entfernung (benutzer_id, begonnen_am);

comment on table entfernung is
  'Je Entfernen eines Dokuments oder einer Datei: das Zeitfenster und die '
  'Kennungen, mit denen es aus dem Verlauf zurueckgeholt wird. Die Kennung der '
  'Zeile ist die zum Zurueckholen. ADR 0330.';
comment on column entfernung.fertig_am is
  'Gesetzt vom Ausloeser entfernung_fertig beim ersten Fortschreiben, nach der '
  'Uhr der Datenbank. Was der Verlauf danach festhaelt, gehoert nicht mehr zu '
  'diesem Entfernen.';
comment on column entfernung.wiederhergestellt_am is
  'Wann zurueckgeholt. Ein zweites Zurueckholen aendert dann nichts mehr.';


-- --- Das Ende des Fensters ----------------------------------------------------
--
-- Gesetzt von der Datenbank und nicht von der Anwendung: deren Uhr ist nicht
-- die des Verlaufs. Nur beim ersten Fortschreiben; das Zurueckholen schreibt
-- spaeter `wiederhergestellt_am` und laesst das Fenster stehen.

create function intern.entfernung_fertig()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.fertig_am is null then
    new.fertig_am := clock_timestamp();
  else
    new.fertig_am := old.fertig_am;
  end if;
  new.begonnen_am := old.begonnen_am;
  return new;
end;
$$;

revoke all on function intern.entfernung_fertig() from public, anon, authenticated;

create trigger entfernung_fertig before update on public.entfernung
  for each row execute function intern.entfernung_fertig();


-- --- Zugriff ------------------------------------------------------------------

alter table entfernung enable row level security;

create policy entfernung_eigene on entfernung
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));


-- --- Verlauf (ADR 0265) -------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.entfernung
  for each row execute function intern.halte_vorher_fest();
