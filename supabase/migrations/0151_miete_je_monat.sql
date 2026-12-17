-- =============================================================================
-- Ob die Miete eines Monats bezahlt ist, je Mietverhaeltnis und Monat.
-- ADR 0458, ADR 0466, Issue #1539.
--
-- Das Fenster „Mieteingaenge“ bestaetigt die Miete je Monat mit einem Klick
-- auf „bezahlt“, ein zweiter nimmt ihn zurueck (ADR 0458, Punkt 4). Bisher
-- kannte der Server nur die Bestaetigung je Abrechnungsjahr an `zahlung`
-- (Migration 0140).
--
-- **Eine Zeile je Mietverhaeltnis und Monat**, mit `bezahlt` wahr oder falsch.
-- Das Zuruecknehmen schreibt falsch und loescht nicht: die Jahresbestaetigung
-- aus 0140 bleibt stehen und wird beim Lesen als Monate gelesen; eine Zeile
-- hier geht ihr vor (ADR 0466, Punkte 4 und 5). Ohne Zeile lebte sie unter
-- einem zurueckgenommenen Monat wieder auf.
--
-- **`monat` ist der Erste des Monats.** Ein Datum statt Text, damit die
-- Datenbank den Monat prueft und sortiert.
--
-- **`geaendert_am`** ist der Klick. Die Kachel nennt den spaetesten als
-- „bestätigt am“ (ADR 0466, Punkt 6). Der Server setzt ihn bei jedem
-- Schreiben.
--
-- Keine Spalte fuer einen Betrag: einen Teil- oder Mehrbetrag je Monat gibt es
-- nicht (ADR 0466, Punkt 2).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit, die Faelle
-- unter "Miete je Monat" in tests/isolation.test.ts.
-- =============================================================================

create table miete_monat (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  monat               date not null,
  bezahlt             boolean not null,
  geaendert_am        timestamptz not null default now(),

  constraint miete_monat_am_ersten check (extract(day from monat) = 1),
  constraint miete_monat_einmal unique (mietverhaeltnis_id, monat)
);

comment on table miete_monat is
  'Ob die Miete eines Monats bezahlt ist, vom Vermieter im Fenster Mieteingaenge gesetzt. Geht einer '
  'Jahresbestaetigung an zahlung (umfang = miete) vor. ADR 0458, ADR 0466.';
comment on column miete_monat.monat is 'Der Erste des Monats.';
comment on column miete_monat.bezahlt is
  'Wahr: die Gesamtmiete des Monats ist eingegangen. Falsch: zurueckgenommen, nicht bezahlt.';
comment on column miete_monat.geaendert_am is 'Der letzte Klick. ADR 0466, Punkt 6.';

-- Je Fremdschluessel ein Index (ADR 0192, Punkt 6). Den zum Mietverhaeltnis
-- traegt der eindeutige Schluessel, dessen erste Spalte es ist.
create index miete_monat_benutzer_id_idx on miete_monat (benutzer_id);


-- Row Level Security ------------------------------------------------------------
--
-- Der Verweis auf das Mietverhaeltnis wird beim Schreiben geprueft (ADR 0192,
-- Punkt 4), wie bei `zahlung` (Migration 0059).

alter table miete_monat enable row level security;

create policy miete_monat_eigene on miete_monat
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
    )
  );


-- Verlauf (ADR 0265) -----------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.miete_monat
  for each row execute function intern.halte_vorher_fest();
