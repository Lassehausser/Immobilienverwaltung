-- =============================================================================
-- Das Blatt zum Ansehen, und woher ein Mietverhaeltnis kommt
--
-- Nach ADR 0092. Stufe 2 des Pruefbildschirms aus Issue #40 braucht zwei
-- Auskuenfte, die heute nirgends stehen.
--
-- **Die Ausrichtung des Blattes.** Der Anbieter meldet seine Kaesten in
-- Bildpunkten der **gespeicherten** Datei. Ein iPhone speichert ein
-- Hochformatfoto quer und legt die Drehung nur als EXIF-Angabe dazu; der
-- Browser dreht beim Anzeigen, der Leser hat nicht gedreht. Bei **113 von 124**
-- Aufnahmen aus dem Bestand ist das der Fall (ADR 0042, scripts/ansicht-
-- antworten.mjs). Ohne die Ausrichtung laegen alle Rahmen um 90 Grad verdreht
-- und zusammengedrueckt ueber dem Bild — sichtbar falsch, und zwar bei fast
-- jeder Aufnahme.
--
-- Gelesen werden kann sie nur aus den Bytes der Datei, und die hat allein
-- `nimmBelegAn` in der Hand. Sie dort zu holen kostet nichts: derselbe
-- TIFF-Kopf, aus dem schon `aufgenommen_am` kommt. Sie spaeter zu holen hiesse,
-- eine bis zu 25 MiB grosse Datei herunterzuladen, um zwei Bytes zu lesen.
--
-- **Woher ein Mietverhaeltnis kommt.** Seit ADR 0089 entsteht aus einem
-- gelesenen Vertrag ein Vorschlag, und seit ADR 0092 entsteht aus dem
-- bestaetigten Vorschlag ein Mietverhaeltnis. Welches Blatt dahinterstand, war
-- danach nicht mehr zu sagen. `beleg_id` sagt es.
--
-- Die Richtung ist bewusst diese und nicht die umgekehrte: an einem Beleg
-- koennen mehrere Mietverhaeltnisse haengen — ein Vertrag ueber zwei Wohnungen,
-- oder ein Blatt, das der Vermieter zweimal uebernimmt. Ein Verweis am Beleg
-- koennte nur eines davon halten.
--
-- Keine neue Tabelle. Die Zugriffsregel von `mietverhaeltnis` wird ersetzt,
-- weil sie um die Elternpruefung fuer `beleg_id` waechst (ADR 0035): sonst
-- koennte B sein Mietverhaeltnis auf den Beleg von A zeigen lassen und damit
-- aussagen, dieser fremde Vertrag gehoere ihm.
--
-- Anders als bei `teil_von` in Migration 0034 ist hier **keine Rekursion**
-- moeglich: die Unterabfrage geht auf `beleg`, die Regel sitzt auf
-- `mietverhaeltnis`. Zwei verschiedene Tabellen, wie schon bei
-- `kostenposition` in 0011.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001, 0012 und 0034 nicht, sie traegt
-- nach.
-- AGENTS.md Regel 6: die geaenderte Regel bekommt ihren Isolationstest im
-- selben Commit, in tests/isolation.test.ts.
-- =============================================================================


-- 1. Die Ausrichtung der Aufnahme ---------------------------------------------

alter table beleg add column ausrichtung smallint;

-- Die acht EXIF-Werte, die aus Kameras kommen. Null heisst: nicht gelesen —
-- entweder ist die Datei kein Bild mit EXIF, oder sie wurde vor dieser
-- Migration abgelegt. Beide Faelle werden als "nicht gedreht" behandelt, und
-- das ist die sichere Annahme: ohne Angabe wird nichts gedreht.
alter table beleg add constraint beleg_ausrichtung_exif
  check (ausrichtung is null or (ausrichtung >= 1 and ausrichtung <= 8));

comment on column beleg.ausrichtung is
  'Die EXIF-Ausrichtung der abgelegten Datei, 1 bis 8. Null heisst: keine '
  'Angabe, also nicht drehen. Sie wird beim Annehmen aus den Bytes gelesen '
  '(lib/beleg/ausrichtung.ts) und beim Anzeigen gebraucht: der Anbieter meldet '
  'seine Kaesten im gespeicherten Rahmen, der Browser dreht das Bild. Ohne sie '
  'liegen die Rahmen bei fast jeder Handyaufnahme um 90 Grad verdreht. '
  'ADR 0092.';


-- 2. Woher ein Mietverhaeltnis kommt ------------------------------------------

alter table mietverhaeltnis
  add column beleg_id uuid references beleg(id) on delete set null;

create index on mietverhaeltnis (beleg_id);

-- `on delete set null` und nicht `cascade`: wer den eingescannten Vertrag
-- wegwirft, wirft nicht das Mietverhaeltnis weg. Der Papiervertrag gilt
-- weiter, und an dem Mietverhaeltnis haengen Abrechnungen.
comment on column mietverhaeltnis.beleg_id is
  'Das gelesene Blatt, aus dessen bestaetigtem Vorschlag dieses '
  'Mietverhaeltnis entstanden ist. Null bei jedem von Hand eingetragenen — das '
  'ist der Normalfall fuer alles, was vor ADR 0092 angelegt wurde. Zeigt immer '
  'auf den Kopf eines Dokuments und nie auf eine Folgeseite (ADR 0088).';


-- 3. Die Zugriffsregel waechst um die Elternpruefung ---------------------------
--
-- Ersetzt `mietverhaeltnis_eigenes` aus 0012. `using` bleibt Wort fuer Wort
-- gleich; nur `with check` bekommt die zweite Elternpruefung.

drop policy if exists mietverhaeltnis_eigenes on mietverhaeltnis;

create policy mietverhaeltnis_eigenes on mietverhaeltnis
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = auth.uid()
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = auth.uid()
      )
    )
  );
