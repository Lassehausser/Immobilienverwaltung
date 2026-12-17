-- Migration 0143: was ein Angemeldeter an lib/server vorbei direkt schreibt,
-- wird an drei Stellen eingegrenzt.
--
-- Befunde 3, 7 und 13 der zweiten Sicherheitspruefung vom 2026-10-22. Alle
-- drei wirken nur im eigenen Mandanten: wer mit dem eigenen Token und dem
-- oeffentlichen Schluessel ueber PostgREST schreibt, umgeht damit Pruefungen
-- und Vermerke des Servers, erreicht aber keine fremden Daten. Haertung, kein
-- offenes Leck.
--
-- Nicht hier: Befund 6 (eine Ausgangsfassung im Entwurf austauschen und
-- direkt freigeben). Der Server gibt mit demselben Token frei wie der
-- Angreifer; die Datenbank kann die beiden nicht unterscheiden, ohne dass die
-- Freigabe in eine Funktion wandert. Das ist eine Entscheidung, keine Sperre.


-- 1. Eine Abrechnung entsteht als Entwurf (Befund 3) ---------------------------
--
-- Die Waechter aus 0015 und 0020 haengen nur an UPDATE. Ein INSERT mit
-- `status: 'versendet'` oder `'geprueft'` legte eine Abrechnung an, die nie
-- festgehalten und nie freigegeben wurde, an `gibFrei` und am Protokoll
-- vorbei. Der Server legt nur Entwuerfe an (`lib/server/schnappschuss.ts`).
--
-- Nur fuer `authenticated`: Tests und Wartung mit dem Dienstschluessel legen
-- Abrechnungen in jedem Zustand an (etwa tests/geschichte.test.ts), und der
-- Dienstschluessel steht nie im Weg der Anfragen (ADR 0045).

create function intern.abrechnung_entsteht_als_entwurf()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.status <> 'entwurf' then
    raise exception 'Eine Abrechnung entsteht als entwurf, nicht als %.', new.status
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function intern.abrechnung_entsteht_als_entwurf() from public, anon, authenticated;

create trigger abrechnung_entsteht_als_entwurf before insert on public.abrechnung
  for each row execute function intern.abrechnung_entsteht_als_entwurf();


-- 2. Ein Beleg zeigt nur in den eigenen Ordner (Befund 7) ----------------------
--
-- `beleg.datei_pfad` war frei beschreibbar. Zeigte er auf den Ordner eines
-- anderen Kontos, hing es allein an den Regeln des Buckets, ob ein Verschieben
-- (lib/server/beiseite.ts, belege.ts) die fremde Datei trifft. Dieselbe
-- Bedingung wie an `ausgangsfassung` (Migration 0072): der erste Ordner ist
-- der Mandant. Ohne Datei (null) bleibt erlaubt.
--
-- `not valid`: gilt fuer jede neue und jede geaenderte Zeile, ohne den
-- Bestand vorher zu pruefen. Ob es im gehosteten Bestand eine Zeile gibt, die
-- sie verletzt, ist aus dem Repository nicht zu sehen; eine solche Zeile
-- liesse sich danach nur mit einem gueltigen Pfad aendern.

alter table beleg
  add constraint beleg_datei_im_eigenen_ordner
  check (datei_pfad is null or split_part(datei_pfad, '/', 1) = benutzer_id::text)
  not valid;


-- 3. Das Fenster eines Entfernens beginnt jetzt (Befund 13) ---------------------
--
-- Der Ausloeser aus 0107 haelt `begonnen_am` beim UPDATE fest, beim INSERT
-- galt aber, was mitkam. Ein Entfernen mit `begonnen_am = '2000-01-01'` liess
-- `POST /api/belege/wiederherstellen` den eigenen Verlauf seit 2000 wieder
-- einspielen. Der Server gibt den Beginn nie mit (`beginneEntfernung` in
-- lib/server/entfernung.ts); die Vorgabe der Spalte ist dieselbe Uhr.

create function intern.entfernung_beginnt_jetzt()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.begonnen_am := clock_timestamp();
  new.fertig_am := null;
  new.wiederhergestellt_am := null;
  return new;
end;
$$;

revoke all on function intern.entfernung_beginnt_jetzt() from public, anon, authenticated;

create trigger entfernung_beginnt_jetzt before insert on public.entfernung
  for each row execute function intern.entfernung_beginnt_jetzt();
