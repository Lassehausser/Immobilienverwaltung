-- =============================================================================
-- Kaufbewertung: ein Objekt bewerten, bevor es gekauft ist. ADR 0349.
--
-- Eine Zeile je Bewertung, je Konto, ohne Bezug zu einem Objekt: ein
-- Kaufkandidat ist kein Objekt und legt keine Einheiten an (ADR 0349,
-- Verworfene Alternativen).
--
-- Gespeichert werden nur die Eingaben, als ein Dokument in `eingaben`. Rund
-- fuenfzig Angaben -- Flaechen, Mieten und Kosten je Nutzungsart, Kaufpreis,
-- Nebenkosten, Finanzierung, Steuer --, die immer zusammen gelesen und
-- zusammen geschrieben werden und an denen nichts anderes haengt. Ihre Form
-- prueft lib/server/kaufbewertung.ts vor dem Schreiben; die Form selbst steht
-- in lib/finanzen/kaufbewertung-vorgaben.ts.
--
-- Was ausdruecklich NICHT hier steht: ein Ergebnis. Cashflow, Rendite und
-- Vorschau rechnet lib/finanzen/kaufbewertung.ts bei jedem Abruf neu, aus
-- demselben Grund wie in Migration 0040: ein gespeichertes Ergebnis waere nach
-- der naechsten Korrektur am Rechenweg falsch und saehe richtig aus.
--
-- AGENTS.md Regel 1: alle Betraege im Dokument sind ganze Cent.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit
-- (tests/isolation.test.ts, Abschnitt kaufbewertung).
-- =============================================================================

create table kaufbewertung (
  id            uuid primary key default gen_random_uuid(),
  benutzer_id   uuid not null references profil(id) on delete cascade,

  bezeichnung   text not null,
  eingaben      jsonb not null,

  erstellt_am   timestamptz not null default now(),
  geaendert_am  timestamptz not null default now(),

  constraint kb_bezeichnung_nicht_leer check (btrim(bezeichnung) <> ''),
  constraint kb_eingaben_ist_objekt check (jsonb_typeof(eingaben) = 'object')
);

create index kaufbewertung_benutzer_id_idx on kaufbewertung (benutzer_id, erstellt_am);

comment on table kaufbewertung is
  'Die Annahmen des Vermieters zu einem Objekt, das er kaufen will. Das '
  'Ergebnis rechnet lib/finanzen/kaufbewertung.ts beim Lesen (ADR 0349).';

comment on column kaufbewertung.eingaben is
  'Die Eingaben als Dokument in der Form Kaufbewertungseingabe '
  '(lib/finanzen/kaufbewertung-vorgaben.ts). Betraege in Cent, Saetze in '
  'Hundertstel Prozent, Flaechen in Zehntel m².';


-- Row Level Security ------------------------------------------------------------
--
-- Kein Verweis mit Eigentuemer ausser dem Konto, also genuegt die eine
-- Bedingung in beide Richtungen, wie bei `entfernung` (Migration 0107).

alter table kaufbewertung enable row level security;

create policy kaufbewertung_eigene on kaufbewertung
  for all
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (benutzer_id = (select intern.mandant()));


-- Verlauf (ADR 0265) -----------------------------------------------------------

create trigger verlauf_haelt_fest before update or delete on public.kaufbewertung
  for each row execute function intern.halte_vorher_fest();
