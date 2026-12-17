-- =============================================================================
-- Der Vermieter bestaetigt die Art eines Dokuments. ADR 0234, Issue #431.
--
-- Ein Dokument trug bisher zwei Angaben ueber seine Art, und keine
-- ueberschreibt die andere (Migration 0027, ADR 0074): `erklaerte_art`, die
-- Uploadstufe, und `dokumentart`, was die Einordnung gelesen hat. Liest die
-- Einordnung falsch, war das eine Sackgasse: der Vermieter weiss, dass das
-- Blatt ein Mietvertrag ist, und konnte es der Software nicht sagen.
--
-- **1. Die dritte Angabe.** `bestaetigte_art` und `art_bestaetigt_am`: gesetzt
-- nach dem Lesen, ausdruecklich, vom Vermieter, mit Zeitpunkt. Sie
-- ueberschreibt keine der beiden anderen. `dokumentart` bleibt, was gelesen
-- wurde, auch nach der Bestaetigung: an ihr wird gemessen, wie gut die
-- Einordnung liest, und ihre Fehler sind genau die Faelle, die bestaetigt
-- werden.
--
-- Beide Spalten stehen zusammen oder gar nicht. Eine Art ohne Zeitpunkt waere
-- eine Behauptung ohne Handlung, ein Zeitpunkt ohne Art eine Handlung ohne
-- Inhalt.
--
-- Die Liste der Arten wird hier wiederholt, aus demselben Grund wie bei
-- `erklaerte_art` (Migration 0027): an ihr haengt eine Sperre. Die bestaetigte
-- Art entscheidet, welcher Fragebogen liest und ob aus dem Blatt eine
-- Kostenzeile entstehen darf (ADR 0040, 0078). Ein unbekannter Wert soll hier
-- scheitern und nicht durchlaufen. `unlesbar` fehlt mit Absicht: es sagt etwas
-- ueber die Aufnahme und nicht ueber die Art, und der Weg dafuer bleibt "neu
-- aufnehmen" (ADR 0234, Festlegung).
--
-- **Die bestaetigte Art steht am Kopf** des Dokuments, wie das Haekchen der
-- Pruefung; eine Folgeseite traegt sie nicht (ADR 0234, Festlegung, ADR 0088).
--
-- **2. Die geltende Art.** Die bestaetigte, wo sie gesetzt ist, sonst die
-- gelesene. Als generierte Spalte, damit jede Abfrage, die nach der Art eines
-- Dokuments fragt, auf eine Spalte umzieht, statt die Regel "bestaetigt vor
-- gelesen" je Stelle nachzubauen. Dasselbe Muster wie `abrechnung.frist_ende`
-- (Migration 0001).
--
-- **3. Die Mehrheit im Zuordnungsabgleich.** ADR 0235 schlaegt fuer eine
-- verlesene Strasse die Schreibweise vor, die die Mehrheit der Dokumente
-- desselben Hauses liest, und haelt fest, ob der Vermieter sie genommen hat
-- (ADR 0235, Festlegung; ADR 0213, Punkt 6). Dafuer bekommt
-- `zuordnungsabgleich.art` einen dritten Wert, `mehrheit`. ADR 0235 sagte
-- beim Festhalten "keine Migration"; die Gruppen entstehen weiter bei jedem
-- Aufruf, nur der Messwert braucht diesen Wert.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `beleg_eigene` (Migration 0059) gilt je Zeile und deckt die
-- neuen Spalten, wie bei `erklaerte_art`; die Regeln von `zuordnungsabgleich`
-- (Migration 0060) bleiben unveraendert. Kein neuer Fremdschluessel. Regel 6
-- ist damit erfuellt, ohne dass etwas dazukommt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column bestaetigte_art text,
  add column art_bestaetigt_am timestamptz;

-- Die Arten aus lib/beleg/feldverzeichnis.ts in derselben Reihenfolge wie in
-- `beleg_dokumentart_bekannt` (Migration 0033), ohne `unlesbar`.
alter table beleg add constraint beleg_bestaetigte_art_bekannt
  check (bestaetigte_art is null or bestaetigte_art in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'leistungsnachweis', 'lieferschein',
    'informationsblatt', 'eigene_notiz', 'eigene_abrechnung', 'mietvertrag',
    'mietanpassung', 'angebot', 'kontoauszug', 'sonstiges'
  ));

alter table beleg add constraint beleg_bestaetigte_art_mit_zeitpunkt
  check ((bestaetigte_art is null) = (art_bestaetigt_am is null));

alter table beleg add constraint beleg_bestaetigte_art_am_kopf
  check (bestaetigte_art is null or teil_von is null);

alter table beleg
  add column geltende_art text generated always as (coalesce(bestaetigte_art, dokumentart)) stored;

comment on column beleg.bestaetigte_art is
  'Die Art, die der Vermieter nach dem Lesen fuer dieses Dokument bestaetigt '
  'hat. Ueberschreibt weder erklaerte_art noch dokumentart. Nur am Kopf. '
  'Siehe ADR 0234.';

comment on column beleg.art_bestaetigt_am is
  'Wann die Art bestaetigt wurde. Gesetzt genau dann, wenn bestaetigte_art '
  'gesetzt ist. Siehe ADR 0234.';

comment on column beleg.geltende_art is
  'Die bestaetigte Art, wo sie gesetzt ist, sonst die gelesene. Entscheidet '
  'Station, kostenbeleg und Vorschlag; gemessen wird weiter an dokumentart. '
  'Siehe ADR 0234.';

alter table zuordnungsabgleich drop constraint zuordnungsabgleich_art_bekannt;

alter table zuordnungsabgleich add constraint zuordnungsabgleich_art_bekannt
  check (art in ('haus', 'wohnung', 'mehrheit'));

comment on column zuordnungsabgleich.art is
  'haus, wohnung oder mehrheit. mehrheit: die Schreibweise der Strasse, die '
  'die Mehrheit der Dokumente desselben Hauses liest, als Vorschlag gegen die '
  'eigene Lesung (ADR 0235).';
