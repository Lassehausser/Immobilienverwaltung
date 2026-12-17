-- =============================================================================
-- Belegablage: Zugriffsregeln fuer beleg und kostenposition, privater Bucket
--
-- Anlass: der Belegweg wird gebaut. Eine hochgeladene Datei wird nach ADR 0032
-- in Supabase Storage abgelegt und bleibt ueber beleg.datei_pfad am Beleg. Vor
-- der ersten Datei verlangt ADR 0007 Punkt 4 woertlich "privater Bucket, Policy
-- je Nutzer, Isolationstest im selben Commit. Ohne diese drei wird keine Datei
-- geschrieben." Punkt 4 wurde am 2026-08-31 ausdruecklich vorgezogen und ist
-- damit die Vorbedingung des gesamten Dokumentenbereichs.
--
-- Zugleich ist das der erste echte Zugriffspfad der Anwendung ueberhaupt. Bis
-- heute liest sie gar keine Datenbank (ADR 0019, localStorage). ADR 0007 legt
-- die Reihenfolge fest: eine Regel "nicht vorab, sondern beim ersten echten
-- Zugriffspfad, dann jeweils mit Isolationstest im selben Commit".
--
-- Deshalb genau zwei Tabellen und nicht mehr. Der Belegweg liest und schreibt
-- beleg und kostenposition. einheit, mietverhaeltnis, mieter und die uebrigen
-- bleiben bewusst ohne Regel, bis ihr eigener Zugriffspfad entsteht; sie
-- liefern bis dahin null Zeilen. Das ist der sichere Zustand aus ADR 0007 und
-- kein Versaeumnis dieser Migration.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 nicht, sie traegt nach.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit. Der Test steht
-- in tests/isolation.test.ts und deckt beide Tabellen sowie den Bucket ab.
-- =============================================================================


-- 1. Zugriffsregeln fuer die beiden Tabellen des Belegwegs -------------------
--
-- Beide fuehren benutzer_id direkt mit, so wie ADR 0010 es fuer jede fachliche
-- Tabelle verlangt. Der Lesefall ist damit derselbe wie bei objekt_eigene aus
-- 0001, ohne Join.
--
-- Der Schreibfall ist es NICHT, und das ist der Kern dieser Migration.
--
-- Die erste Fassung stand auf "with check (benutzer_id = auth.uid())", wie alle
-- bisherigen Regeln im Schema. Der Isolationstest hat sie widerlegt: Nutzer B
-- konnte einen eigenen Beleg an das Objekt von Nutzer A haengen, und eine
-- eigene Kostenposition an den Beleg von Nutzer A. Beides ging durch, weil die
-- Regel nur benutzer_id ansieht und diese Spalte korrekt gefuellt war.
--
-- Die Annahme, der Fremdschluessel fange den Fall ab, weil die fremde Zeile
-- fuer B nicht sichtbar ist, ist falsch: Postgres prueft Fremdschluessel intern
-- mit umgangener Zugriffsregel. Sichtbarkeit spielt dabei keine Rolle. Derselbe
-- irrige Satz steht seit dem 2026-08-24 als Kommentar am Test zu
-- kostenposition_einheit; jener Test ist gruen, aber wegen der unique-Bedingung
-- auf (kostenposition_id, einheit_id), nicht wegen der Zugriffsregel.
--
-- Deshalb prueft with check hier zusaetzlich die Elternzeile. Die
-- Unterabfragen laufen selbst unter Row Level Security, sehen also nur, was der
-- Nutzer sehen darf: gehoert das Objekt einem anderen, liefern sie nichts und
-- der Einfuegeversuch scheitert.
--
-- "for all" bleibt, wie ueberall sonst. Die Aufteilung nach Operation ist
-- Punkt 2 aus ADR 0007 und dort noch offen.
--
-- drop policy if exists steht davor, damit die Datei auf einer Datenbank, auf
-- der eine fruehere Fassung schon lief, ohne Handarbeit wieder durchlaeuft.

drop policy if exists beleg_eigene on beleg;

create policy beleg_eigene on beleg
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );

-- kostenposition haengt an drei Eltern. Geprueft werden beleg und objekt.
--
-- kostenart bewusst nicht: der Systemkatalog traegt benutzer_id is null und
-- gehoert niemandem, seine Leseregel aus 0001 laesst ihn fuer alle zu. Eine
-- Eigentumspruefung waere hier schlicht falsch.
--
-- einheit ebenfalls nicht, und das ist eine Luecke mit Datum. einheit hat nach
-- ADR 0007 heute Row Level Security ohne Regel und liefert damit null Zeilen.
-- Eine Unterabfrage darauf waere immer leer und wuerde jede Direktzuordnung
-- blockieren, auch die eigene. Der Belegweg braucht sie noch nicht; die Zeile
-- gehoert nachgetragen, sobald einheit ihre eigene Regel bekommt. Vermerkt in
-- den Offenen Punkten von ADR 0007.
--
-- Die verbleibende Angriffsflaeche ist damit klein: wer objekt_id nicht faelschen
-- kann, kommt auch ueber einheit_id nicht an fremden Bestand, weil die Einheit
-- zum selben Objekt gehoert.

drop policy if exists kostenposition_eigene on kostenposition;

create policy kostenposition_eigene on kostenposition
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );


-- 2. Privater Bucket fuer Belegdateien ---------------------------------------
--
-- Storage hat ein eigenes Regelsystem, unabhaengig von dem der Tabellen.
-- ADR 0007 Punkt 4: "Ohne Policy ist ein Bucket entweder gesperrt oder offen,
-- und offen waere ein Datenleck mit Mietvertraegen und Rechnungen."
--
-- public = false ist der Kern: ohne dieses Flag ist jede Datei ueber eine
-- rateBare URL abrufbar, ganz ohne Anmeldung. Der Zugriff laeuft ausschliesslich
-- ueber signierte, kurzlebige URLs.
--
-- Die erlaubten Dateitypen decken die drei Eingangswege aus der Planung ab:
-- Handyfoto (jpeg, heic), Druckerscan (jpeg, png, tiff, pdf), digital
-- uebermittelt (pdf, und xml fuer XRechnung). Was nicht in der Liste steht,
-- weist Storage ab, bevor es im Bucket liegt.
--
-- 25 MiB je Datei. Ein Handyfoto liegt bei 3 bis 8 MB, ein mehrseitiger Scan
-- darueber. Die Grenze ist bewusst kleiner als die 50 MiB aus
-- supabase/config.toml, weil ein groesserer Beleg ein Bedienfehler ist und
-- nicht stillschweigend abgelegt werden soll.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'belege',
  'belege',
  false,
  26214400,
  array[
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
)
on conflict (id) do nothing;


-- 3. Regeln auf dem Bucket ----------------------------------------------------
--
-- Der Dateipfad traegt die Trennung: {benutzer_id}/{objekt_id}/{beleg_id}.{ext}
-- storage.foldername(name) zerlegt den Pfad in seine Abschnitte, [1] ist der
-- erste. Damit vergleicht die Regel eine Zeichenkette und braucht keinen Join,
-- aus demselben Grund, aus dem benutzer_id an jeder Tabelle mitlaeuft.
--
-- Vier getrennte Regeln statt "for all", weil Storage bei update beide Seiten
-- braucht: using entscheidet, welche Zeile getroffen wird, with check, wohin sie
-- danach zeigen darf. Ohne die zweite Haelfte koennte ein Nutzer die eigene
-- Datei in einen fremden Ordner umhaengen.
--
-- "to authenticated" schliesst den nicht angemeldeten Zugriff aus. Bei anon ist
-- auth.uid() null, der Vergleich waere null und damit nicht wahr; die Rolle
-- ausdruecklich zu nennen sagt dieselbe Absicht laut, statt sie einer
-- Null-Logik zu ueberlassen.

drop policy if exists "belege lesen nur eigene" on storage.objects;

create policy "belege lesen nur eigene" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'belege'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "belege anlegen nur eigene" on storage.objects;

create policy "belege anlegen nur eigene" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'belege'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "belege aendern nur eigene" on storage.objects;

create policy "belege aendern nur eigene" on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'belege'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'belege'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "belege loeschen nur eigene" on storage.objects;

create policy "belege loeschen nur eigene" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'belege'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
