-- =============================================================================
-- Was Geld oder Geschichte traegt, wird nicht mitgeloescht. ADR 0191.
--
-- 71 von 88 Fremdschluesseln im Schema stehen auf `on delete cascade`. Das ist
-- fuer Zeilen richtig, die nur als Teil ihres Elternteils Sinn haben, und
-- falsch fuer Zeilen, die fuer sich etwas festhalten. Drei davon hat die
-- Durchsicht vom 2026-09-23 gefunden, und alle drei gingen still verloren:
--
--   zahlung           Speichern der Mietverhaeltnisse einer Wohnung loeschte
--   mietanpassung     sie und legte sie neu an; die Kaskade nahm beide mit.
--   mietsache_betrag  Jede Mietanpassung schrieb die Kaltmietenstufen neu;
--                     die Kaskade nahm die Betraege fuer Garage und Keller mit.
--
-- Dazu die Abrechnung selbst: ab `geprueft` war sie gegen jede Aenderung
-- gesperrt (Migration 0015), gegen das Loeschen nicht.
--
-- Der Code loescht seither nicht mehr, sondern gleicht ab (lib/server/reihe.ts,
-- `ersetzeMietverhaeltnisse`). Diese Migration ist die zweite Linie: sie macht
-- aus dem naechsten Schreibweg, der es doch tut, einen lauten Fehler statt
-- eines stillen Verlusts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0001, 0015, 0042 oder 0056.
-- =============================================================================


-- 0. Ein Schema fuer das, was nicht nach aussen gehoert --------------------------
--
-- Funktionen im Schema `public` sind ueber die Schnittstelle als
-- `/rest/v1/rpc/<name>` aufrufbar. Ausloeser und Hilfsfunktionen der
-- Zugriffsregeln gehoeren nicht dorthin. `intern` steht nicht unter den
-- freigegebenen Schemata (supabase/config.toml, [api] schemas) und ist damit
-- von aussen nicht zu erreichen. Migration 0059 legt die Hilfsfunktionen der
-- Zugriffsregeln hierher. ADR 0192.

create schema if not exists intern;

revoke all on schema intern from public;
grant usage on schema intern to authenticated;

comment on schema intern is
  'Ausloeser und Hilfsfunktionen der Zugriffsregeln. Nicht ueber die '
  'Schnittstelle freigegeben. ADR 0191, ADR 0192.';


-- 1. Zahlung und Mietanpassung halten ihr Mietverhaeltnis fest -----------------
--
-- Ohne Aktion beim Loeschen und aufgeschoben bis zum Ende der Transaktion.
-- Aufgeschoben, weil ein Konto, das geloescht wird, alles auf einmal mitnimmt:
-- das Mietverhaeltnis und die Zahlungen fallen dann in derselben Transaktion,
-- nur in einer Reihenfolge, die niemand festlegt. Am Ende steht nichts mehr,
-- und die Pruefung ist zufrieden. Faellt dagegen nur das Mietverhaeltnis,
-- steht die Zahlung am Ende noch da, und die Transaktion scheitert.

alter table zahlung
  drop constraint zahlung_mietverhaeltnis_id_fkey,
  add constraint zahlung_mietverhaeltnis_id_fkey
    foreign key (mietverhaeltnis_id) references mietverhaeltnis(id)
    deferrable initially deferred;

comment on constraint zahlung_mietverhaeltnis_id_fkey on zahlung is
  'Ohne Kaskade seit Migration 0058: ein Mietverhaeltnis mit erfassten '
  'Zahlungen wird nicht geloescht. Aufgeschoben, damit ein Konto trotzdem '
  'als Ganzes geloescht werden kann. ADR 0191.';

alter table mietanpassung
  drop constraint mietanpassung_mietverhaeltnis_id_fkey,
  add constraint mietanpassung_mietverhaeltnis_id_fkey
    foreign key (mietverhaeltnis_id) references mietverhaeltnis(id)
    deferrable initially deferred;

comment on constraint mietanpassung_mietverhaeltnis_id_fkey on mietanpassung is
  'Ohne Kaskade seit Migration 0058: ein Mietverhaeltnis mit Mietanpassungen '
  'wird nicht geloescht. ADR 0191.';


-- 2. Der Betrag einer Sache haelt seine Mietstufe fest -------------------------
--
-- Faellt die Stufe, muss der Schreibweg ihre Betraege ausdruecklich mit
-- loeschen (lib/server/reihe.ts tut das). Faellt das ganze Mietverhaeltnis,
-- gehen die Betraege ueber `mietsache` mit, und die aufgeschobene Pruefung
-- sieht am Ende nichts mehr. Sofort geprueft scheiterte genau dieser Fall: die
-- Kaskade ueber die Stufe kommt vor der ueber die Sache an.

alter table mietsache_betrag
  drop constraint mietsache_betrag_stufe_id_fkey,
  add constraint mietsache_betrag_stufe_id_fkey
    foreign key (stufe_id) references kaltmiete_zeitraum(id)
    deferrable initially deferred;

comment on constraint mietsache_betrag_stufe_id_fkey on mietsache_betrag is
  'Ohne Kaskade seit Migration 0058: eine Mietstufe wird nicht geloescht, '
  'solange Betraege fuer Garage oder Keller an ihr haengen. Wer die Stufe '
  'loescht, loescht ihre Betraege ausdruecklich mit. ADR 0191.';


-- 3. Eine freigegebene Abrechnung wird nicht geloescht -------------------------
--
-- Drei Ausnahmen, und jede hat ihren Grund:
--
--   entwurf       Ein Entwurf ist nichts, was jemand freigegeben hat. Ein
--                 neuer Lauf ersetzt ihn (ADR 0054).
--   Konto weg     Wird das Konto geloescht, ist `profil` zu diesem Zeitpunkt
--                 schon fort, und alles geht mit. Das Recht auf Loeschung
--                 steht ueber der Aufbewahrung in dieser Anwendung.
--   service_role  Der Dienstschluessel steht nie im Server (ADR 0045,
--                 Pruefung 1), sondern nur in Tests und Skripten, die
--                 aufraeumen. Eine Kaskade laeuft dagegen als Eigentuemer der
--                 Tabelle und nicht als service_role: das Loeschen eines
--                 Objekts mit freigegebener Abrechnung scheitert auch dann.

create or replace function intern.abrechnung_bleibt()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'entwurf' then
    return old;
  end if;

  if not exists (select 1 from profil p where p.id = old.benutzer_id) then
    return old;
  end if;

  if current_user = 'service_role' then
    return old;
  end if;

  raise exception
    'Die Abrechnung ist im Zustand % und wird nicht geloescht. Ein zugegangenes '
    'Dokument wird ersetzt, nicht entfernt.', old.status;
end;
$$;

revoke all on function intern.abrechnung_bleibt() from public;

comment on function intern.abrechnung_bleibt() is
  'Verweigert das Loeschen einer Abrechnung ab geprueft. Ausgenommen: '
  'Entwuerfe, das Loeschen des ganzen Kontos und der Dienstschluessel. '
  'ADR 0191, ADR 0054.';

drop trigger if exists abrechnung_loeschen_verweigert on abrechnung;

create trigger abrechnung_loeschen_verweigert
  before delete on abrechnung
  for each row
  execute function intern.abrechnung_bleibt();

comment on trigger abrechnung_loeschen_verweigert on abrechnung is
  'Die Loeschhaelfte von Regel 8: 0015 sperrt das Aendern eines freigegebenen '
  'Stands, dieser Ausloeser das Loeschen. ADR 0191.';
