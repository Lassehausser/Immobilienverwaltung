-- =============================================================================
-- Die Zugriffsregeln bekommen eine Form. ADR 0192.
--
-- 39 Regeln auf 37 Tabellen sind in 56 Migrationen von Hand entstanden, jede
-- nach dem Muster der vorigen abgeschrieben. Die Durchsicht vom 2026-09-23 und
-- die Pruefung von Supabase selbst (`supabase db advisors`) haben dasselbe
-- gefunden:
--
--   38 Regeln fragen die Anmeldung fuer jede Zeile neu ab statt einmal je
--      Abfrage (`auth.uid()` statt `(select auth.uid())`).
--   49 Fremdschluessel haben keinen Index, darunter 30 von 33 `benutzer_id`,
--      also genau die Spalte, nach der jede Regel filtert.
--   Keine Regel nennt ihre Rolle; alle gelten auch fuer Unangemeldete und
--      werden fuer sie ausgewertet, um dann nichts durchzulassen.
--   Sechs Fremdschluessel auf eigenen Bestand werden beim Schreiben nicht
--      geprueft, obwohl ADR 0035 es fuer jeden verlangt.
--   Die Hilfsfunktion `beleg_kopf_gehoert_mir` ist ohne Anmeldung ueber
--      `/rest/v1/rpc` aufrufbar, obwohl Migration 0035 das Gegenteil sagt:
--      `revoke ... from public` trifft das Recht nicht, das Supabase `anon`
--      einzeln vergibt.
--
-- Was diese Migration tut, ohne eine Regel inhaltlich zu aendern:
--
--   1. `intern.mandant()` ist die eine Stelle, die sagt, wessen Bestand eine
--      Anfrage sieht. Heute ist das die angemeldete Person, wie seit ADR 0010.
--      Jede Regel fragt sie ueber `(select intern.mandant())` ab, also einmal
--      je Abfrage.
--   2. Jede Regel gilt `to authenticated`.
--   3. Die sechs fehlenden Elternpruefungen kommen dazu.
--   4. Hilfsfunktionen liegen in `intern`, das nicht nach aussen geht.
--   5. Jeder Fremdschluessel bekommt einen Index.
--
-- `alter policy` statt `drop` und `create`: Name, Vorgang und Art jeder Regel
-- bleiben, wie sie sind, und zwischen zwei Anweisungen steht keine Tabelle
-- ohne Regel da.
--
-- Wer eine neue Tabelle anlegt, schreibt ihre Regel in dieser Form. Ob er es
-- getan hat, prueft `scripts/pruefe-schema.mjs` in der CI gegen die
-- eingespielte Datenbank. ADR 0193.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer frueheren.
-- AGENTS.md Regel 6: keine neue Tabelle; die Isolationstests in
-- tests/isolation.test.ts decken jede der geaenderten Regeln schon ab.
-- =============================================================================


-- 1. Wessen Bestand eine Anfrage sieht -----------------------------------------
--
-- Ohne `security definer`: `auth.uid()` liest nur die Anmeldung der Anfrage,
-- und die darf jeder Angemeldete lesen. Mit festem Suchpfad, weil der Rumpf
-- vollstaendig benannt ist und nichts nachschlagen muss.

create or replace function intern.mandant()
returns uuid
language sql
stable
set search_path = ''
as $$
  select auth.uid()
$$;

revoke all on function intern.mandant() from public;
grant execute on function intern.mandant() to authenticated;

comment on function intern.mandant() is
  'Wessen Bestand die Anfrage sieht. Heute die angemeldete Person (ADR 0010). '
  'Jede Zugriffsregel fragt hier und nicht bei auth.uid(), immer als '
  '(select intern.mandant()), damit die Abfrage sie einmal auswertet und '
  'nicht je Zeile. ADR 0192.';


-- 2. Hilfsfunktionen fuer Verweise auf dieselbe Tabelle ------------------------
--
-- Eine Regel kann nicht in ihrer eigenen Tabelle nachsehen: die Unterabfrage
-- loest dieselbe Regel erneut aus und rekursiert. Migration 0035 hat das fuer
-- `beleg.teil_von` mit einer Funktion geloest, die an der Regel vorbei liest
-- und nur Ja oder Nein sagt. Dieselbe Bauart jetzt fuer die beiden anderen
-- Verweise dieser Art, und alle drei in `intern`.

create or replace function intern.beleg_kopf_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from beleg
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.abrechnung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from abrechnung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

create or replace function intern.mietanpassung_gehoert_mir(kandidat uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from mietanpassung
    where id = kandidat and benutzer_id = (select intern.mandant())
  );
$$;

revoke all on function intern.beleg_kopf_gehoert_mir(uuid) from public;
revoke all on function intern.abrechnung_gehoert_mir(uuid) from public;
revoke all on function intern.mietanpassung_gehoert_mir(uuid) from public;
grant execute on function intern.beleg_kopf_gehoert_mir(uuid) to authenticated;
grant execute on function intern.abrechnung_gehoert_mir(uuid) to authenticated;
grant execute on function intern.mietanpassung_gehoert_mir(uuid) to authenticated;

comment on function intern.beleg_kopf_gehoert_mir(uuid) is
  'Gehoert dieser Beleg dem Mandanten? Nur fuer die Zugriffsregel von beleg '
  'selbst, gegen die Rekursion. Gibt ausschliesslich einen Wahrheitswert '
  'zurueck. Seit Migration 0059 in intern statt public. ADR 0088, ADR 0192.';

comment on function intern.abrechnung_gehoert_mir(uuid) is
  'Gehoert diese Abrechnung dem Mandanten? Fuer abrechnung.ersetzt_id, gegen '
  'die Rekursion. Gibt ausschliesslich einen Wahrheitswert zurueck. ADR 0192.';

comment on function intern.mietanpassung_gehoert_mir(uuid) is
  'Gehoert diese Mietanpassung dem Mandanten? Fuer mietanpassung.ersetzt_durch, '
  'gegen die Rekursion. Gibt ausschliesslich einen Wahrheitswert zurueck. '
  'ADR 0192.';


-- 3. Die Regeln ----------------------------------------------------------------
--
-- Alphabetisch nach Tabelle. Jede sagt dasselbe wie vorher, bis auf die sechs
-- neuen Elternpruefungen, die jeweils darueber stehen.

-- Neu: ersetzt_id zeigt auf eine eigene Abrechnung.
alter policy abrechnung_eigene on abrechnung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and (ersetzt_id is null or intern.abrechnung_gehoert_mir(ersetzt_id))
  );

alter policy abrechnung_position_eigene on abrechnung_position
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from abrechnung a
      where a.id = abrechnung_id and a.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  );

alter policy abrechnung_pruefung_eigene on abrechnung_pruefung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
  );

alter policy anschaffung_eigene on anschaffung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
  );

alter policy bankkonto_eigenes on bankkonto
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));

alter policy beleg_eigene on beleg
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and (
      objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
      )
    )
    and (teil_von is null or intern.beleg_kopf_gehoert_mir(teil_von))
  );

alter policy beleg_extraktion_eigene on beleg_extraktion
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
  );

alter policy darlehen_eigene on darlehen
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
  );

alter policy eigene_abrechnung_eigene on eigene_abrechnung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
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
  );

alter policy eigene_abrechnung_position_eigene on eigene_abrechnung_position
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from eigene_abrechnung a
      where a.id = eigene_abrechnung_id and a.benutzer_id = (select intern.mandant())
    )
    and (
      kostenart_id is null
      or exists (
        select 1 from kostenart k
        where k.id = kostenart_id
          and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
      )
    )
  );

alter policy einheit_eigene on einheit
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
  );

alter policy feldabgleich_eigene_lesen on feldabgleich
  to authenticated
  using (benutzer_id = (select intern.mandant()));

-- Neu: extraktion_id zeigt auf eine eigene Extraktion.
alter policy feldabgleich_eigene_schreiben on feldabgleich
  to authenticated
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
    and (
      extraktion_id is null
      or exists (
        select 1 from beleg_extraktion e
        where e.id = extraktion_id and e.benutzer_id = (select intern.mandant())
      )
    )
  );

alter policy km_eigene on kaltmiete_zeitraum
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  );

alter policy kontoabdeckung_eigene on kontoabdeckung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from bankkonto k
      where k.id = bankkonto_id and k.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );

alter policy kontoumsatz_eigener on kontoumsatz
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from bankkonto k
      where k.id = bankkonto_id and k.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
  );

alter policy kostenart_lesen on kostenart
  to authenticated
  using (benutzer_id is null or benutzer_id = (select intern.mandant()));

alter policy kostenart_schreiben on kostenart
  to authenticated
  with check (benutzer_id = (select intern.mandant()));

-- Neu: kostenart_id zeigt auf den Systemkatalog oder eine eigene Kostenart.
alter policy kostenposition_eigene on kostenposition
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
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

alter policy kpe_eigene on kostenposition_einheit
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

-- Neu: beleg_id zeigt auf einen eigenen Beleg, ersetzt_durch auf eine eigene
-- Mietanpassung.
alter policy mietanpassung_eigene on mietanpassung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis mv
      where mv.id = mietverhaeltnis_id and mv.benutzer_id = (select intern.mandant())
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (ersetzt_durch is null or intern.mietanpassung_gehoert_mir(ersetzt_durch))
  );

alter policy mieter_eigene on mieter
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));

alter policy mietsache_eigene on mietsache
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis mv
      where mv.id = mietverhaeltnis_id and mv.benutzer_id = (select intern.mandant())
    )
  );

alter policy mietsache_art_lesbar on mietsache_art
  to authenticated
  using (true);

alter policy mietsache_betrag_eigene on mietsache_betrag
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietsache ms
      where ms.id = mietsache_id and ms.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kaltmiete_zeitraum kz
      where kz.id = stufe_id and kz.benutzer_id = (select intern.mandant())
    )
  );

alter policy mietverhaeltnis_eigenes on mietverhaeltnis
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

-- Neu: kostenart_id zeigt auf den Systemkatalog oder eine eigene Kostenart.
-- Die Tabelle wird von keiner Stelle beschrieben (ADR 0102); die Regel soll
-- trotzdem stimmen, solange es sie gibt.
alter policy mvk_eigene on mietverhaeltnis_kostenart
  to authenticated
  using (
    exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  )
  with check (
    exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
  );

alter policy mvm_eigene on mietverhaeltnis_mieter
  to authenticated
  using (
    exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  )
  with check (
    exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from mieter p
      where p.id = mieter_id and p.benutzer_id = (select intern.mandant())
    )
  );

alter policy objekt_eigene on objekt
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));

alter policy personenzahl_eigene on personenzahl_zeitraum
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  );

alter policy profil_eigenes on profil
  to authenticated
  using (id = (select intern.mandant()))
  with check (id = (select intern.mandant()));

alter policy protokoll_eigene_lesen on protokoll
  to authenticated
  using (benutzer_id = (select intern.mandant()));

alter policy protokoll_eigene_schreiben on protokoll
  to authenticated
  with check (benutzer_id = (select intern.mandant()));

alter policy umlagepraxis_eigene on umlagepraxis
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
  );

alter policy upload_abschluss_eigene_lesen on upload_abschluss
  to authenticated
  using (benutzer_id = (select intern.mandant()));

alter policy upload_abschluss_eigene_schreiben on upload_abschluss
  to authenticated
  with check (benutzer_id = (select intern.mandant()));

alter policy vz_eigene on vorauszahlung_zeitraum
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  );

alter policy vorwegabzug_eigene on vorwegabzug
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
  );

alter policy zahlung_eigene on zahlung
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
    and (
      kontoumsatz_id is null
      or exists (
        select 1 from kontoumsatz u
        where u.id = kontoumsatz_id and u.benutzer_id = (select intern.mandant())
      )
    )
  );

-- Die alte Hilfsfunktion haengt an keiner Regel mehr.
drop function if exists public.beleg_kopf_gehoert_mir(uuid);


-- 4. Ein Index je Fremdschluessel ----------------------------------------------
--
-- Die Liste ist die der Supabase-Pruefung vom 2026-09-23 (0001_unindexed_
-- foreign_keys), 49 Eintraege. `benutzer_id` ist darunter dreissigmal: die
-- Spalte, nach der jede Regel filtert. Supabase misst den Unterschied an einer
-- grossen Tabelle mit 171 ms gegen weniger als 0,1 ms. Bei einem
-- Kleinvermieter ist heute keine Tabelle gross; der Index kostet dafuer auch
-- fast nichts.

create index if not exists abrechnung_benutzer_id_idx on abrechnung (benutzer_id);
create index if not exists abrechnung_ersetzt_id_idx on abrechnung (ersetzt_id);
create index if not exists abrechnung_position_abrechnung_id_idx on abrechnung_position (abrechnung_id);
create index if not exists abrechnung_position_benutzer_id_idx on abrechnung_position (benutzer_id);
create index if not exists abrechnung_position_mietverhaeltnis_id_idx on abrechnung_position (mietverhaeltnis_id);
create index if not exists abrechnung_pruefung_benutzer_id_idx on abrechnung_pruefung (benutzer_id);
create index if not exists anschaffung_benutzer_id_idx on anschaffung (benutzer_id);
create index if not exists bankkonto_benutzer_id_idx on bankkonto (benutzer_id);
create index if not exists beleg_benutzer_id_idx on beleg (benutzer_id);
create index if not exists beleg_extraktion_benutzer_id_idx on beleg_extraktion (benutzer_id);
create index if not exists darlehen_benutzer_id_idx on darlehen (benutzer_id);
create index if not exists eigene_abrechnung_benutzer_id_idx on eigene_abrechnung (benutzer_id);
create index if not exists eigene_abrechnung_position_benutzer_id_idx on eigene_abrechnung_position (benutzer_id);
create index if not exists einheit_benutzer_id_idx on einheit (benutzer_id);
create index if not exists feldabgleich_benutzer_id_idx on feldabgleich (benutzer_id);
create index if not exists feldabgleich_extraktion_id_idx on feldabgleich (extraktion_id);
create index if not exists kaltmiete_zeitraum_benutzer_id_idx on kaltmiete_zeitraum (benutzer_id);
create index if not exists kontoabdeckung_bankkonto_id_idx on kontoabdeckung (bankkonto_id);
create index if not exists kontoabdeckung_beleg_id_idx on kontoabdeckung (beleg_id);
create index if not exists kontoabdeckung_benutzer_id_idx on kontoabdeckung (benutzer_id);
create index if not exists kontoumsatz_beleg_id_idx on kontoumsatz (beleg_id);
create index if not exists kontoumsatz_benutzer_id_idx on kontoumsatz (benutzer_id);
create index if not exists kostenposition_benutzer_id_idx on kostenposition (benutzer_id);
create index if not exists kostenposition_einheit_id_idx on kostenposition (einheit_id);
create index if not exists kostenposition_kostenart_id_idx on kostenposition (kostenart_id);
create index if not exists kostenposition_einheit_benutzer_id_idx on kostenposition_einheit (benutzer_id);
create index if not exists kostenposition_einheit_einheit_id_idx on kostenposition_einheit (einheit_id);
create index if not exists mietanpassung_beleg_id_idx on mietanpassung (beleg_id);
create index if not exists mietanpassung_ersetzt_durch_idx on mietanpassung (ersetzt_durch);
create index if not exists mieter_benutzer_id_idx on mieter (benutzer_id);
create index if not exists mietsache_art_code_idx on mietsache (art_code);
create index if not exists mietsache_benutzer_id_idx on mietsache (benutzer_id);
create index if not exists mietsache_betrag_benutzer_id_idx on mietsache_betrag (benutzer_id);
create index if not exists mietverhaeltnis_benutzer_id_idx on mietverhaeltnis (benutzer_id);
create index if not exists mietverhaeltnis_kostenart_kostenart_id_idx on mietverhaeltnis_kostenart (kostenart_id);
create index if not exists mietverhaeltnis_mieter_mieter_id_idx on mietverhaeltnis_mieter (mieter_id);
create index if not exists objekt_benutzer_id_idx on objekt (benutzer_id);
create index if not exists personenzahl_zeitraum_benutzer_id_idx on personenzahl_zeitraum (benutzer_id);
create index if not exists umlagepraxis_benutzer_id_idx on umlagepraxis (benutzer_id);
create index if not exists umlagepraxis_kostenart_id_idx on umlagepraxis (kostenart_id);
create index if not exists vorauszahlung_zeitraum_benutzer_id_idx on vorauszahlung_zeitraum (benutzer_id);
create index if not exists vorwegabzug_benutzer_id_idx on vorwegabzug (benutzer_id);
create index if not exists vorwegabzug_kostenart_id_idx on vorwegabzug (kostenart_id);
create index if not exists zaehler_benutzer_id_idx on zaehler (benutzer_id);
create index if not exists zaehler_einheit_id_idx on zaehler (einheit_id);
create index if not exists zaehler_objekt_id_idx on zaehler (objekt_id);
create index if not exists zaehlerstand_benutzer_id_idx on zaehlerstand (benutzer_id);
create index if not exists zahlung_benutzer_id_idx on zahlung (benutzer_id);
create index if not exists zahlung_kontoumsatz_id_idx on zahlung (kontoumsatz_id);


-- 5. Ausloeser mit festem Suchpfad ---------------------------------------------
--
-- Die drei Ausloeser aus 0015, 0016 und 0020 nennen `abrechnung` ohne Schema.
-- Ohne festen Suchpfad entscheidet die Sitzung, welche Tabelle das ist
-- (0011_function_search_path_mutable). `public` und nicht leer, damit der
-- Rumpf so bleiben kann, wie er ist.

alter function public.abrechnung_freigegeben_unveraenderlich() set search_path = public;
alter function public.abrechnung_freigabe_vollstaendig() set search_path = public;
alter function public.abrechnung_position_unveraenderlich() set search_path = public;


-- 6. Was Supabase selbst angelegt hat ------------------------------------------
--
-- In der gehosteten Datenbank steht `public.rls_auto_enable()`, ein Ausloeser
-- fuer neue Tabellen, den Supabase anlegt, wenn man im Dashboard "Row Level
-- Security automatisch einschalten" waehlt. Er steht in keiner Migration und
-- deshalb auch in keiner lokalen oder wegwerfbaren Datenbank. Die Funktion ist
-- `security definer` und fuer jeden aufrufbar, auch ohne Anmeldung.
--
-- Sie bleibt, wo sie ist, und der Ausloeser wirkt weiter: ein Ausloeser
-- braucht das Aufrufrecht nicht, um zu feuern. Entzogen wird nur das Recht, sie
-- ueber die Schnittstelle aufzurufen. Wo es sie nicht gibt, tut dieser Teil
-- nichts.

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
