-- =============================================================================
-- Die Fassungen der Dokumente, die an Mieter hinausgehen. ADR 0246.
--
-- Je Mietverhaeltnis ein Dokument, Brief und Abrechnung in einem, als PDF.
-- Eine Zeile hier ist eine Fassung davon: das gespeicherte PDF, seine
-- Pruefsumme, die Daten, aus denen es gesetzt wurde, und wo es im Weg
-- entwurf -> geprueft -> versendet steht.
--
-- **Ein Entwurf ist noch kein Dokument.** Er hat keine Fassungsnummer und wird
-- ersetzt, sooft sich Zahlen oder Texte aendern -- je Art, Mietverhaeltnis und
-- Zeitraum gibt es hoechstens einen. Die Nummer bekommt eine Fassung mit der
-- Freigabe.
--
-- **Was freigegeben ist, wird nie geaendert und nie geloescht.** Ein Ausloeser
-- haelt das durch, nicht die Anwendung: eine Anwendungsregel setzt voraus,
-- dass jeder Schreibweg sie kennt (dieselbe Begruendung wie fuer die
-- Abrechnung in 0015 und 0020). Erlaubt bleiben nur die Uebergaenge selbst:
-- entwurf -> geprueft, geprueft -> versendet, geprueft oder versendet ->
-- ersetzt. Eine Korrektur ist eine neue Zeile mit `vorgaenger_id`.
--
-- **Der Rechenstand ist ein Verweis, keine Bedingung.** `abrechnung_id` nennt
-- den Stand, aus dem die Zahlen kamen. Ein Entwurf dieses Standes wird ersetzt,
-- sobald sich das Ergebnis aendert (ADR 0205), und mit ihm verschwindet die
-- Zeile in `abrechnung`. Die Fassung bleibt trotzdem lesbar: was auf dem Blatt
-- steht, traegt sie selbst, in `inhalt` und in der Datei. Deshalb `set null`.
--
-- **Faellt ein Mietverhaeltnis weg, gehen seine Entwuerfe mit** (`cascade`).
-- Eine freigegebene Fassung haelt der Ausloeser unten fest, und dann scheitert
-- das Loeschen des Mietverhaeltnisses ganz; die Wache in
-- `lib/server/stammdaten.ts` (`geschichteAn`) sagt das vorher in einem Satz.
--
-- **Art als Text mit Bedingung, nicht als Aufzaehlung** (ADR 0196). Zunaechst
-- gibt es nur die Betriebskostenabrechnung; spaetere Arten kommen als weitere
-- Werte der Bedingung hinzu, in einer eigenen Migration.
--
-- Zugriffsregel in der Form aus ADR 0192, Isolationstest im selben Commit
-- (AGENTS.md Regel 6). Die PDF-Dateien liegen im eigenen Bucket `ausgang`.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

create table ausgangsfassung (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  art                 text not null,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  abrechnung_id       uuid references abrechnung(id) on delete set null,
  zeitraum_von        date not null,
  zeitraum_bis        date not null,
  zustand             text not null default 'entwurf',
  fassung             integer,
  vorgaenger_id       uuid references ausgangsfassung(id),
  datei_pfad          text not null,
  pruefsumme          text not null,
  groesse_bytes       integer not null,
  inhalt              jsonb not null,
  erstellt_am         timestamptz not null default now(),
  freigegeben_am      timestamptz,
  versendet_am        date,
  versandweg          text,

  constraint ausgangsfassung_art_bekannt
    check (art in ('betriebskostenabrechnung')),
  constraint ausgangsfassung_zustand_bekannt
    check (zustand in ('entwurf', 'geprueft', 'versendet', 'ersetzt')),
  constraint ausgangsfassung_zeitraum_richtig
    check (zeitraum_bis >= zeitraum_von),
  -- Eine Nummer genau dann, wenn freigegeben.
  constraint ausgangsfassung_nummer_mit_freigabe
    check ((zustand = 'entwurf') = (fassung is null) and (fassung is null or fassung >= 1)),
  constraint ausgangsfassung_freigabe_datiert
    check ((zustand = 'entwurf') = (freigegeben_am is null)),
  -- Versendet heisst: Tag und Weg stehen da. Ein ersetzter Stand kann beides
  -- tragen oder nicht, je nachdem, ob er vorher hinausging.
  constraint ausgangsfassung_versand_vollstaendig
    check ((versendet_am is null) = (versandweg is null)
      and (zustand <> 'versendet' or versendet_am is not null)
      and (zustand in ('versendet', 'ersetzt') or versendet_am is null)),
  constraint ausgangsfassung_versandweg_bekannt
    check (versandweg is null or versandweg in ('post', 'email', 'persoenlich')),
  constraint ausgangsfassung_pruefsumme_form
    check (pruefsumme ~ '^[0-9a-f]{64}$'),
  constraint ausgangsfassung_groesse_positiv
    check (groesse_bytes > 0),
  -- Die Datei liegt im Ordner ihres Mandanten, wie die Regel des Buckets es
  -- verlangt; eine Zeile kann nicht auf die Datei eines anderen zeigen.
  constraint ausgangsfassung_datei_im_eigenen_ordner
    check (split_part(datei_pfad, '/', 1) = benutzer_id::text),
  -- Eine Korrektur hat genau einen Nachfolger; die Kette verzweigt nicht.
  constraint ausgangsfassung_ein_nachfolger unique (vorgaenger_id)
);

-- Hoechstens ein Entwurf je Art, Mietverhaeltnis und Zeitraum.
create unique index ausgangsfassung_ein_entwurf
  on ausgangsfassung (art, mietverhaeltnis_id, zeitraum_von, zeitraum_bis)
  where zustand = 'entwurf';

-- Jede Fassungsnummer einer Reihe genau einmal, auch wenn zwei Freigaben
-- zugleich laufen.
create unique index ausgangsfassung_nummer_einmal
  on ausgangsfassung (art, mietverhaeltnis_id, zeitraum_von, zeitraum_bis, fassung)
  where fassung is not null;

-- Jeder Fremdschluessel hat einen Index (ADR 0192, Punkt 6). `vorgaenger_id`
-- traegt ihn schon ueber die Eindeutigkeit.
create index ausgangsfassung_benutzer_id_idx on ausgangsfassung (benutzer_id);
create index ausgangsfassung_mietverhaeltnis_id_idx on ausgangsfassung (mietverhaeltnis_id);
create index ausgangsfassung_abrechnung_id_idx on ausgangsfassung (abrechnung_id);

-- --- Zugriff, Form aus ADR 0192 ---------------------------------------------

-- Der Verweis auf die eigene Tabelle wird an der Regel vorbei geprueft, nach
-- dem Muster von `intern.abrechnung_gehoert_mir` (Migration 0059).
create or replace function intern.ausgangsfassung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from ausgangsfassung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

revoke all on function intern.ausgangsfassung_gehoert_mir(uuid) from public;
grant execute on function intern.ausgangsfassung_gehoert_mir(uuid) to authenticated;

alter table ausgangsfassung enable row level security;

create policy ausgangsfassung_eigene on ausgangsfassung
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
    and (abrechnung_id is null or intern.abrechnung_gehoert_mir(abrechnung_id))
    and (vorgaenger_id is null or intern.ausgangsfassung_gehoert_mir(vorgaenger_id))
  );

-- --- Unveraenderlich ab der Freigabe ----------------------------------------

create or replace function public.ausgangsfassung_unveraenderlich()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Eine Fassung entsteht als Entwurf. Freigegeben wird sie durch einen
  -- Uebergang, nie durch ein Anlegen an der Freigabe vorbei; ausgenommen der
  -- Dienstschluessel (Pflege und Tests).
  if tg_op = 'INSERT' then
    if new.zustand <> 'entwurf' and current_user <> 'service_role' then
      raise exception 'Eine Fassung entsteht als Entwurf und wird erst danach freigegeben (ADR 0246).'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    -- Ausgenommen wie bei der Abrechnung (`intern.abrechnung_bleibt`,
    -- Migration 0058): Entwuerfe, das Loeschen des ganzen Kontos -- dann ist
    -- das Profil schon fort -- und der Dienstschluessel.
    if old.zustand = 'entwurf'
      or not exists (select 1 from profil p where p.id = old.benutzer_id)
      or current_user = 'service_role'
    then
      return old;
    end if;
    raise exception 'Eine freigegebene Fassung wird nicht geloescht. Korrigiert wird ueber eine neue Fassung (ADR 0246).'
      using errcode = 'P0001';
  end if;

  if old.zustand = 'entwurf' then
    -- Ein Entwurf darf sich aendern und freigegeben werden, aber nicht an
    -- der Freigabe vorbei versendet oder ersetzt.
    if new.zustand not in ('entwurf', 'geprueft') then
      raise exception 'Ein Entwurf wird erst freigegeben, dann versendet (ADR 0246).'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- Ab hier ist die Fassung freigegeben. Was auf dem Blatt steht, bleibt.
  if new.id is distinct from old.id
    or new.erstellt_am is distinct from old.erstellt_am
    or new.art is distinct from old.art
    or new.benutzer_id is distinct from old.benutzer_id
    or new.mietverhaeltnis_id is distinct from old.mietverhaeltnis_id
    or new.zeitraum_von is distinct from old.zeitraum_von
    or new.zeitraum_bis is distinct from old.zeitraum_bis
    or new.fassung is distinct from old.fassung
    or new.vorgaenger_id is distinct from old.vorgaenger_id
    or new.datei_pfad is distinct from old.datei_pfad
    or new.pruefsumme is distinct from old.pruefsumme
    or new.groesse_bytes is distinct from old.groesse_bytes
    or new.inhalt is distinct from old.inhalt
    or new.freigegeben_am is distinct from old.freigegeben_am
  then
    raise exception 'Eine freigegebene Fassung wird nicht geaendert. Korrigiert wird ueber eine neue Fassung (ADR 0246).'
      using errcode = 'P0001';
  end if;

  -- Die Uebergaenge in einer Richtung.
  if not (
    new.zustand = old.zustand
    or (old.zustand = 'geprueft' and new.zustand in ('versendet', 'ersetzt'))
    or (old.zustand = 'versendet' and new.zustand = 'ersetzt')
  ) then
    raise exception 'Dieser Uebergang ist nicht vorgesehen: % nach % (ADR 0246).', old.zustand, new.zustand
      using errcode = 'P0001';
  end if;

  -- Der Versand wird genau einmal eingetragen: beim Uebergang von geprueft
  -- nach versendet. Danach bleibt er, und eine ersetzte Fassung, die nie
  -- hinausging, bekommt ihn nicht nachtraeglich.
  if (new.versendet_am is distinct from old.versendet_am or new.versandweg is distinct from old.versandweg)
    and not (old.zustand = 'geprueft' and new.zustand = 'versendet')
  then
    raise exception 'Der Versand wird nur beim Versenden eingetragen und danach nicht geaendert (ADR 0246).'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger ausgangsfassung_unveraenderlich
  before insert or update or delete on ausgangsfassung
  for each row execute function public.ausgangsfassung_unveraenderlich();

-- --- Die Dateien ---------------------------------------------------------------

-- Nur PDF, hoechstens 5 MiB: ein Dokument mit eingebetteter Schrift liegt bei
-- rund 100 KB, ein groesseres waere ein Fehler beim Setzen.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ausgang', 'ausgang', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

-- Wie bei den Belegen: der erste Ordner im Pfad ist der Mandant.
create policy "ausgang lesen nur eigene" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'ausgang'
    and (storage.foldername(name))[1] = (select intern.mandant())::text
  );

create policy "ausgang anlegen nur eigene" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'ausgang'
    and (storage.foldername(name))[1] = (select intern.mandant())::text
  );

-- Kein Aendern. Loeschen nur, solange keine freigegebene Fassung auf die Datei
-- zeigt: die Datei eines ersetzten Entwurfs darf gehen, die eines
-- freigegebenen Dokuments nie.
create policy "ausgang loeschen nur eigene entwuerfe" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'ausgang'
    and (storage.foldername(name))[1] = (select intern.mandant())::text
    and not exists (
      select 1 from public.ausgangsfassung f
      where f.datei_pfad = storage.objects.name and f.zustand <> 'entwurf'
    )
  );

comment on table ausgangsfassung is
  'Die Fassungen der Dokumente an Mieter, je Mietverhaeltnis, Art und Zeitraum. '
  'Ein Entwurf ohne Nummer, freigegebene Fassungen unveraenderlich. ADR 0246, '
  'Migration 0072. Geschrieben aus lib/server/ausgang.ts.';
comment on column ausgangsfassung.inhalt is
  'Die Daten, aus denen das PDF gesetzt wurde (Abrechnungsdokumentdaten aus '
  'lib/ausgang/). Was auf dem Blatt steht, ohne die Datei oeffnen zu muessen.';
comment on column ausgangsfassung.pruefsumme is
  'SHA-256 der Datei, klein in Hex. Die Freigabe gilt genau dieser Datei.';
