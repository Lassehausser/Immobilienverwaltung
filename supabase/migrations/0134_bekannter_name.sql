-- =============================================================================
-- Bekannte Namen: wer ein Name auf einem Dokument ist, einmal je Account.
-- ADR 0389, Issues #910, #945, #918.
--
-- Ein Vertrag oder eine Abrechnung nennt einen Namen, der nicht zu den
-- Profildaten passt, und die Pruefseite fragt, wer das ist. Bis hierher lag
-- die Antwort am Dokument (`beleg.hinweis_antworten`, Migration 0076,
-- ADR 0256), und dieselbe Frage kam je Dokument wieder: im Lauf vom
-- 2026-10-08 vierzehnmal fuer denselben Vermieter (#910), viermal fuer
-- denselben Absender (#918). Seit ADR 0389 gilt die Antwort je Name ueber alle
-- Dokumente des Accounts.
--
-- Eine Zeile je Name. `name` ist der Name, wie er zuerst gelesen wurde, ohne
-- Vertreter und ohne Anschrift: bei „X, vertreten durch Y“ steht X hier, in
-- dessen Namen der Vertrag geschlossen ist, und Y nie; `schluessel` seine Namenswoerter,
-- ausgeschrieben und sortiert (`namensschluessel`, lib/beleg/personen.ts).
-- Er ist je Account eindeutig: "Anna und Bernd Beispiel GbR" und "Bernd &
-- Anna Beispiel" sind ein Eintrag. Lesefehler gleicht der Server beim Lesen
-- aus (lib/beleg/bekannte-namen.ts), nicht die Datenbank.
--
-- Die Rolle:
--   bin_ich          das bin ich oder meine Gesellschaft, nur anders
--                    geschrieben; die Profildaten bleiben, wie sie sind
--   vertrete_ich     ein Vermieter, den ich vertrete
--   hausverwaltung   meine Hausverwaltung
--   frueherer_eigentuemer
--                    ein frueherer Eigentuemer; der Vertrag gilt weiter, und
--                    Vermieter ist heute, wer in den Profildaten steht
--   fremd            jemand anderes, nicht mein Vertrag, nicht meine
--                    Abrechnung; das Dokument steht im Archiv, und es
--                    entsteht nichts daraus
--
-- Kein Verweis auf das Dokument, an dem zuerst gefragt wurde: die Antwort
-- gilt fuer den Namen, nicht fuer das Dokument, und ein entferntes Dokument
-- soll sie nicht mitnehmen.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit
-- (tests/isolation.test.ts, Abschnitt bekannter_name).
-- =============================================================================

create table bekannter_name (
  id            uuid primary key default gen_random_uuid(),
  benutzer_id   uuid not null references profil(id) on delete cascade,

  name          text not null,
  schluessel    text not null,
  rolle         text not null,

  erstellt_am   timestamptz not null default now(),
  geaendert_am  timestamptz not null default now(),

  constraint bn_name_nicht_leer check (btrim(name) <> ''),
  constraint bn_schluessel_nicht_leer check (btrim(schluessel) <> ''),
  constraint bn_rolle_bekannt check (rolle in ('bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd')),
  -- Je Account ein Eintrag je Name. Dient zugleich als Index des
  -- Fremdschluessels `benutzer_id` (ADR 0192, Punkt 6).
  constraint bn_schluessel_je_account unique (benutzer_id, schluessel)
);

comment on table bekannter_name is
  'Wer ein Name auf einem Dokument ist, gemerkt je Account und gueltig fuer '
  'alle Dokumente: Vertraege wie Abrechnungen (ADR 0389). Aendert die '
  'Profildaten nie.';

comment on column bekannter_name.schluessel is
  'Die Namenswoerter des Namens, ausgeschrieben und sortiert '
  '(namensschluessel in lib/beleg/personen.ts).';


-- Row Level Security ------------------------------------------------------------
--
-- Kein Verweis mit Eigentuemer ausser dem Konto, also genuegt die eine
-- Bedingung in beide Richtungen, wie bei `kaufbewertung` (Migration 0119).

alter table bekannter_name enable row level security;

create policy bekannter_name_eigene on bekannter_name
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));


-- Uhr ----------------------------------------------------------------------------
--
-- Die Datenbank setzt `geaendert_am` und haelt `erstellt_am` fest, wie bei
-- `kaufbewertung` (Migration 0120): eine Uhr je Zeile.

create function intern.bekannter_name_geaendert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.geaendert_am := clock_timestamp();
  new.erstellt_am := old.erstellt_am;
  return new;
end;
$$;

revoke all on function intern.bekannter_name_geaendert() from public, anon, authenticated;

create trigger bekannter_name_geaendert before update on public.bekannter_name
  for each row execute function intern.bekannter_name_geaendert();


-- Verlauf (ADR 0265) -----------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.bekannter_name
  for each row execute function intern.halte_vorher_fest();
