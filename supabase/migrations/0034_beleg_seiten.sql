-- =============================================================================
-- Mehrere Aufnahmen, ein Dokument
--
-- Nach ADR 0088. Ein Vermieter fotografiert einen elfseitigen Mietvertrag als
-- elf Bilder, und bis heute sind das elf Belege. Gemessen am 2026-09-11: zehn
-- davon bekamen "kein Mieter mit Nachnamen" als schweren Befund und Konfidenz
-- null — an Blaettern, mit denen alles in Ordnung war. Auf keinem einzelnen
-- Blatt steht alles, was ein Mietverhaeltnis braucht.
--
-- Diese Migration gibt dem Beleg die Spalten, mit denen sich Blaetter zu einem
-- Dokument verbinden lassen: `teil_von` zeigt auf den Kopf, `seite` sagt, das
-- wievielte Blatt es ist, und `anschluss_grund` haelt fest, **woran** der
-- Anschluss erkannt wurde.
--
-- Der letzte Punkt ist der Grund, warum das hier und nicht nur im Code steht.
-- Es gibt keinen Sollwert dafuer, welche Blaetter zusammengehoeren; ADR 0058
-- sagt ausdruecklich, dass die 60 Dokumente aus 124 Aufnahmen eine Schaetzung
-- sind und keine Zaehlung am Papier. Was hier entsteht, ist die Grundlage, um
-- das spaeter je Dokumentart nachzumessen: wieviele Seiten hat ein Mietvertrag
-- im Schnitt, wieviele eine Rechnung, welches Merkmal traegt wie oft, und wie
-- oft weicht die erfasste Seitenzahl von der angekuendigten ab.
--
-- Keine neue Tabelle. Die Zugriffsregel von `beleg` wird ersetzt, weil sie um
-- eine Elternpruefung waechst (ADR 0035): sonst koennte B ein eigenes Blatt an
-- den Kopf von A haengen und saehe damit sein Dokument von innen. Ersetzt und
-- nicht ergaenzt, weil zwei Regeln nebeneinander beide gelten muessten und die
-- alte den neuen Fall nicht kennt.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 und 0019 nicht, sie traegt nach.
-- =============================================================================

alter table beleg add column teil_von uuid references beleg(id) on delete cascade;
alter table beleg add column seite integer;
alter table beleg add column seitenzahl integer;
alter table beleg add column seiten_erwartet integer;
alter table beleg add column anschluss_grund text;
alter table beleg add column aufgenommen_am timestamptz;

create index on beleg (teil_von);

-- Ein Blatt zaehlt ab eins.
alter table beleg add constraint beleg_seite_ab_eins
  check (seite is null or seite >= 1);

-- Der Kopf ist Seite eins oder sagt nichts; jedes angeschlossene Blatt ist
-- Seite zwei oder spaeter. Damit ist aus der Zeile allein zu lesen, ob sie ein
-- Dokument anfaengt.
alter table beleg add constraint beleg_kopf_ist_seite_eins
  check (
    (teil_von is null and (seite is null or seite = 1))
    or (teil_von is not null and seite is not null and seite >= 2)
  );

-- Wieviele Seiten das Dokument hat und wieviele es ankuendigt, steht am Kopf
-- und nirgends sonst. Zwei Orte fuer dieselbe Zahl laufen auseinander.
alter table beleg add constraint beleg_seitenzahl_nur_am_kopf
  check (teil_von is null or (seitenzahl is null and seiten_erwartet is null));

-- Ein Kopf ist nie sein eigenes Blatt.
alter table beleg add constraint beleg_teil_von_nicht_selbst
  check (teil_von is null or teil_von <> id);

comment on column beleg.teil_von is
  'Der Kopf des Dokuments, zu dem dieses Blatt gehoert. Null heisst: dieser '
  'Beleg ist selbst der Kopf. Eine Kette ueber mehr als eine Stufe gibt es '
  'nicht — ein Blatt zeigt immer auf den Kopf und nie auf ein anderes Blatt. '
  'ADR 0088.';

comment on column beleg.seite is
  'Das wievielte Blatt des Dokuments. Eins am Kopf, dann fortlaufend in der '
  'Reihenfolge, in der die Blaetter gelesen wurden. Null bei einem Beleg, der '
  'nie Teil eines Dokuments war.';

comment on column beleg.seitenzahl is
  'Wieviele Blaetter dieses Dokument tatsaechlich hat. Nur am Kopf. Sie ist '
  'der Zaehlwert fuer die spaetere Messung je Dokumentart und deshalb eine '
  'Spalte und keine Ableitung.';

comment on column beleg.seiten_erwartet is
  'Wieviele Seiten das Dokument selbst ankuendigt, aus "Seite 3 von 11". Nur '
  'am Kopf, null wo keine Angabe auf dem Blatt steht. Weicht sie von '
  'seitenzahl ab, fehlen Blaetter — das ist die eine Probe, die dieser Weg '
  'ohne Sollwert zulaesst.';

comment on column beleg.anschluss_grund is
  'Woran erkannt wurde, dass dieses Blatt zum Kopf gehoert: seitenangabe, '
  'kennung, fusszeile, gliederung, satzabbruch oder briefschluss. Die gueltige '
  'Liste steht in lib/beleg/gruppierung.ts als Typ Anschlussgrund und wird '
  'hier bewusst NICHT als Bedingung wiederholt — zwei Listen an zwei Orten '
  'laufen auseinander, und die Abweichung faellt genau dann auf, wenn sie '
  'schadet. Dieselbe Ueberlegung wie bei beleg_extraktion.herkunft.';

comment on column beleg.aufgenommen_am is
  'Wann das Foto gemacht wurde, aus EXIF. Null bei Dateien ohne Angabe, etwa '
  'einem PDF. Sie gibt den Blaettern ihre Reihenfolge, wenn sie nicht in der '
  'Reihenfolge der Aufnahme hochgeladen wurden. Als Trennmerkmal taugt der '
  'Abstand zwischen zwei Aufnahmen nicht, siehe ADR 0058.';

-- Die Zugriffsregel waechst um die Elternpruefung fuer teil_von (ADR 0035).
-- `using` bleibt unveraendert und fragt `beleg` nicht ab; nur deshalb ist die
-- Unterabfrage in `with check` auf dieselbe Tabelle unbedenklich.
drop policy if exists beleg_eigene on beleg;

create policy beleg_eigene on beleg
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and (
      objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_id and o.benutzer_id = auth.uid()
      )
    )
    and (
      teil_von is null
      or exists (
        select 1 from beleg k
        where k.id = teil_von and k.benutzer_id = auth.uid()
      )
    )
  );
