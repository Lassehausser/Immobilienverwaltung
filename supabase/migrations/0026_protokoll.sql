-- =============================================================================
-- Das Protokoll: wer hat wann was getan.
--
-- Bis hierher fuehrte keine der zwanzig Tabellen eine Aenderungsgeschichte.
-- `erstellt_am` sagt, wann eine Zeile entstand, und `benutzer_id`, wem sie
-- gehoert — aber nicht, dass jemand sie geaendert, freigegeben oder geloescht
-- hat. Eine geloeschte Zeile hinterliess gar nichts.
--
-- Mit der Anmeldung je Person (ADR 0067) wird das zum ersten Mal auswertbar:
-- vorher war `benutzer_id` bei gemeinsamer Arbeit fuer beide dieselbe, und ein
-- Protokoll haette den Bestand gezeigt, nicht den Menschen. Genau das steht
-- seit dem 2026-09-05 unter den Folgen von ADR 0046. Es faellt jetzt weg.
--
-- =============================================================================
-- Warum kein Trigger auf jeder Tabelle.
--
-- Der andere Weg waere ein `after insert or update or delete` je Tabelle, das
-- jede Zeilenaenderung mitschreibt. Er faengt mehr — auch was an der Anwendung
-- vorbei geschieht — und sagt weniger: aus zwanzig Zeilenaenderungen geht
-- nicht hervor, dass der Vermieter *eine Abrechnung freigegeben* hat. Das
-- Protokoll soll die Handlung tragen und nicht ihren Abdruck im Schema.
--
-- Der Preis steht in ADR 0068: was nicht durch app/api/ laeuft, taucht hier
-- nicht auf. Ein Eingriff ueber das Dashboard bleibt unsichtbar.
--
-- =============================================================================
-- Warum es kein `update` und kein `delete` gibt.
--
-- Ein Protokoll, das sich aendern laesst, ist kein Protokoll. Die Regel unten
-- erlaubt deshalb nur `select` und `insert` — beides auf die eigenen Zeilen
-- beschraenkt wie ueberall sonst. Wer eine Zeile loswerden will, kann es
-- ueber die Anwendung nicht.
--
-- Was das **nicht** leistet: es hindert niemanden daran, unter eigener Kennung
-- eine unzutreffende Zeile einzufuegen. Gegen den eigenen Nutzer schuetzt ein
-- Protokoll nie; es haelt fest, was die Anwendung getan hat, und ist keine
-- Beweisurkunde gegen den, dem es gehoert.
--
-- =============================================================================
-- Warum `handlung` frei ist und nicht geprueft wird.
--
-- Ein Check mit einer Wortliste waere die zweite Haelfte der Absicherung, und
-- er waere hier falsch: jede neue Route braeuchte dann eine Migration, bevor
-- sie ueberhaupt etwas vermerken darf, und die naheliegende Abkuerzung waere,
-- das Vermerken wegzulassen. Das Verzeichnis der Handlungen fuehrt deshalb
-- `lib/server/protokoll.ts` als Vereinigungstyp; falsch schreiben faengt der
-- Uebersetzer, nicht die Datenbank. Das ist schwaecher, und es steht so in
-- ADR 0068 unter Folgen.
-- =============================================================================

create table protokoll (
  id             uuid primary key default gen_random_uuid(),
  benutzer_id    uuid not null references profil(id) on delete cascade,
  zeitpunkt      timestamptz not null default now(),

  -- Was getan wurde, in Punktschreibweise: 'anmeldung.angenommen',
  -- 'objekt.angelegt', 'abrechnung.freigegeben'. Verzeichnis in
  -- lib/server/protokoll.ts.
  handlung       text not null,

  -- Woran. Der Tabellenname und die Kennung der Zeile, beide freiwillig:
  -- eine Anmeldung hat keinen Gegenstand.
  gegenstand     text,
  gegenstand_id  uuid,

  -- Alles Weitere, was die Handlung verstaendlich macht: die Bezeichnung des
  -- Objekts, die Zahl der betroffenen Zeilen, der Dateiname eines Belegs.
  -- Nie ein Passwort und nie ein Token — siehe lib/server/anmeldung.ts.
  einzelheiten   jsonb not null default '{}'::jsonb
);

-- Gelesen wird das Protokoll immer als "meine letzten Handlungen", also nach
-- Nutzer gefiltert und nach Zeit sortiert. Ohne diesen Index waere das ein
-- vollstaendiger Durchlauf, sobald die Tabelle waechst.
create index protokoll_nach_zeit on protokoll (benutzer_id, zeitpunkt desc);

alter table protokoll enable row level security;

-- AGENTS.md Regel 6: Policy und Isolationstest im selben Commit.
-- Der Test steht in tests/isolation.test.ts, Abschnitt "Protokoll".
create policy protokoll_eigene_lesen on protokoll
  for select
  using (benutzer_id = auth.uid());

create policy protokoll_eigene_schreiben on protokoll
  for insert
  with check (benutzer_id = auth.uid());

comment on table protokoll is
  'Wer hat wann was getan. Nur einfuegen und lesen, nie aendern oder loeschen '
  '— das ist der Sinn. Geschrieben wird ausschliesslich aus app/api/ ueber '
  'lib/server/protokoll.ts; was an der Anwendung vorbeigeht, etwa ein Eingriff '
  'ueber das Supabase-Dashboard, steht hier nicht. Siehe ADR 0068.';

comment on column protokoll.handlung is
  'Punktschreibweise, etwa objekt.angelegt oder abrechnung.freigegeben. Das '
  'Verzeichnis fuehrt lib/server/protokoll.ts als Typ; die Datenbank prueft '
  'den Wert absichtlich nicht, damit eine neue Route keine Migration braucht.';

comment on column protokoll.einzelheiten is
  'Zusatzangaben zur Handlung. Enthaelt nie ein Passwort und nie ein Token.';
