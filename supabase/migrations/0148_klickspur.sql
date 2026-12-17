-- =============================================================================
-- Die Klickspur: jede Handlung eines Kontos im System, je Sitzung. ADR 0441,
-- Issue #1428.
--
-- Die Tester des Testnutzer-Starts arbeiten allein weiter (ADR 0438). Was sie
-- dabei speichern, steht in `protokoll`; wo sie warten, suchen, zoegern oder
-- zurueckklicken, stand bis hierher nirgends. Lasse, 2026-10-29: jede
-- Handlung, auch jedes getippte und geloeschte Zeichen, nie der Inhalt eines
-- Passwortfelds.
--
-- **Eine Zeile je Paket, nicht je Ereignis.** Der Browser schickt alle paar
-- Sekunden, was sich gesammelt hat, und die Zeile traegt es als Liste. Mit
-- einer Zeile je Ereignis -- bis zu zehn Mausereignisse je Sekunde -- kaemen
-- in einer Stunde Zehntausende Zeilen zusammen, jede mit eigenem Kopf und
-- Indexeintrag, und die Datenbank der Tester hat 500 MB (ADR 0440). Eine Liste
-- in einer Zeile wird von Postgres am Stueck gespeichert und gepackt.
-- Ausgewertet wird mit `jsonb_array_elements`.
--
-- **Zwei Uhren.** `geraet_beginn` und `geraet_ende` kommen vom Geraet, auf dem
-- getippt wurde, und passen zu einer Aufnahme vom selben Geraet.
-- `empfangen_am` setzt die Datenbank. Der Abstand zwischen beiden ist, was die
-- Uhr des Geraets falsch geht, zuzueglich der Zeit auf dem Weg.
--
-- **Zwei Arten.** `browser`: was die Seite festhaelt. `ladezeit`: was der
-- Server je Anfrage misst (lib/server/messung.ts), geschrieben nach der
-- Antwort, ausserhalb von `next dev`.
--
-- **Schreiben ja, lesen nie.** Ein Konto legt nur eigene Zeilen an. Es gibt
-- keine Regel zum Lesen, zum Aendern oder zum Loeschen: gelesen wird mit dem
-- Dienstschluessel, von uns, am eigenen Rechner. Was in einem Passwortfeld
-- stand, haelt schon der Server fern (lib/server/klickspur.ts); die Datenbank
-- kann es nicht erkennen.
--
-- **Der Verlauf.** Der Ausloeser `verlauf_haelt_fest` ist Pflicht (ADR 0265).
-- Ein Konto kann hier nichts aendern oder loeschen, also schreibt er nur, wenn
-- wir mit dem Dienstschluessel loeschen -- nach einem Jahr mit Lasses
-- Zustimmung oder ueber das Loeschskript (#1427). Wer das tut, raeumt die
-- Eintraege zu `klickspur` im Verlauf mit ab, sonst laege die Spur dort weiter.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit, die Faelle
-- unter "Klickspur" in tests/isolation.test.ts.
-- =============================================================================

create table klickspur (
  id             uuid primary key default gen_random_uuid(),
  benutzer_id    uuid not null references profil(id) on delete cascade,

  -- Eine Kennung je Sitzung im Browser, dort erzeugt. Fuer `ladezeit` die
  -- Kennung, die der Browser mitschickt, sonst eine eigene.
  sitzung        uuid not null,
  -- Die laufende Nummer des Pakets in seiner Sitzung, ab 0. Eine Luecke heisst:
  -- ein Paket ist unterwegs verloren gegangen.
  folge          integer not null,

  art            text not null,

  -- Die Ereignisse, je eines ein Objekt mit mindestens `t` (Uhr des Geraets,
  -- Millisekunden seit 1970) und `art`. Der Aufbau im Einzelnen gehoert der
  -- Seite, die festhaelt, und steht in lib/server/klickspur.ts.
  ereignisse     jsonb not null,

  -- Erstes und letztes Ereignis nach der Uhr des Geraets.
  geraet_beginn  timestamptz,
  geraet_ende    timestamptz,

  empfangen_am   timestamptz not null default now(),

  constraint klickspur_art_bekannt check (art in ('browser', 'ladezeit')),
  constraint klickspur_folge_nicht_negativ check (folge >= 0),
  constraint klickspur_ereignisse_liste check (jsonb_typeof(ereignisse) = 'array'),
  -- Ein Riegel, kein Kontingent: der Server nimmt hoechstens 2000 Ereignisse
  -- und 256 KiB je Paket an.
  constraint klickspur_paket_begrenzt check (
    jsonb_array_length(ereignisse) <= 2000 and pg_column_size(ereignisse) <= 262144
  )
);

create index klickspur_je_konto on klickspur (benutzer_id, empfangen_am);
create index klickspur_je_sitzung on klickspur (sitzung, folge);

alter table klickspur enable row level security;

create policy klickspur_eigene_anlegen on klickspur
  for insert
  to authenticated
  with check (benutzer_id = (select intern.mandant()));

-- Die Rechte, die Supabase in public jeder neuen Tabelle gibt: lesen, aendern
-- und loeschen haelt Row Level Security ohnehin auf, TRUNCATE nicht.
revoke select, update, delete, truncate, trigger, references on klickspur from anon, authenticated;
revoke insert on klickspur from anon;

create trigger verlauf_haelt_fest
  before update or delete on public.klickspur
  for each row execute function intern.halte_vorher_fest();

comment on table klickspur is
  'Jede Handlung eines Kontos im System, je Sitzung und Paket: Seiten, Klicks, '
  'Maus, Scrollen, jedes getippte und geloeschte Zeichen, nie der Inhalt eines '
  'Passwortfelds; dazu die Ladezeiten am Server. Ein Konto legt nur eigene '
  'Zeilen an und liest keine. Bis zu einem Jahr aufbewahrt, geloescht nur mit '
  'Zustimmung des Betreibers. ADR 0441, Issue #1428.';

comment on column klickspur.empfangen_am is
  'Uhr der Datenbank beim Empfang. Neben geraet_beginn/geraet_ende die zweite '
  'Uhr (ADR 0441, Punkt 2).';
