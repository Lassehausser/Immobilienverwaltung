-- Migration 0142: authenticated verliert TRUNCATE, TRIGGER und REFERENCES;
-- die Ablage `belege` nimmt kein CSV mehr an.
--
-- Zwei Befunde der Sicherheitspruefung vom 2026-10-20, beide Haertung und
-- kein offenes Leck.
--
-- 1. Rechte von authenticated (Befund N6) -------------------------------------
--
-- Supabase vergibt `authenticated` auf jeder Tabelle in `public` alle Rechte,
-- auch TRUNCATE, TRIGGER und REFERENCES. Row Level Security greift bei
-- TRUNCATE nicht: wer es ausfuehren kann, leert die Tabelle fuer alle
-- Mandanten. Heute kommt kein Angemeldeter daran, weil PostgREST kein TRUNCATE
-- anbietet und keine Funktion es fuer ihn ausfuehrt. Eine kuenftige Funktion
-- mit dynamischem SQL (wie die aus Migration 0139) waere aber genau der Weg.
-- TRIGGER und REFERENCES braucht ein Angemeldeter ebenso wenig: Ausloeser legt
-- nur die Migration an, Verweise ebenso.
--
-- Bisher nur fuer `leseverbrauch` entzogen (Migration 0138). Hier fuer alle
-- Tabellen, die es gibt, und als Voreinstellung fuer kuenftige, wie es
-- Migration 0136 fuer `anon` getan hat. Die Voreinstellung gilt fuer die
-- Rolle, die diese Migration ausfuehrt; das ist dieselbe, die jede weitere
-- Migration und damit jede kuenftige Tabelle anlegt.
--
-- SELECT, INSERT, UPDATE und DELETE bleiben: die braucht PostgREST, und die
-- Zugriffsregeln entscheiden, welche Zeilen sie treffen.
--
-- Geprueft von `scripts/schema.mjs --pruefe` gegen die eingespielte
-- Datenbank.

revoke truncate, trigger, references on all tables in schema public from authenticated;

alter default privileges in schema public
  revoke truncate, trigger, references on tables from authenticated;


-- 2. Kein CSV in der Ablage `belege` (Befund N16, Teil) -------------------------
--
-- Migration 0022 hat `text/csv` fuer Kontoauszuege aufgenommen. Der Server
-- nimmt heute kein CSV an (`ERLAUBT` in lib/server/belege.ts kennt es nicht),
-- und die Oberflaeche bietet es nicht an. Der Eintrag liess also nur noch zu,
-- dass jemand mit dem eigenen Token an `lib/server` vorbei eine Datei dieses
-- Typs in den eigenen Ordner legt. Schaden fuer andere Mandanten entsteht
-- daraus nicht; es ist eine Tuer, die niemand braucht.
--
-- Was schon abgelegt ist, bleibt liegen: die Liste gilt nur beim Ablegen.
--
-- Vollstaendige Liste statt Entfernen eines Eintrags, aus demselben Grund wie
-- in 0022: wer die Datei liest, sieht, was gilt. Die Liste ist die aus
-- `ERLAUBT`, dazu `image/webp` fuer die Anzeigefassungen (lib/server/anzeige.ts),
-- das dort schon steht.

update storage.buckets
   set allowed_mime_types = array[
     'image/jpeg',
     'image/png',
     'image/webp',
     'image/heic',
     'image/heif',
     'image/tiff',
     'application/pdf',
     'application/xml',
     'text/xml'
   ]
 where id = 'belege';
