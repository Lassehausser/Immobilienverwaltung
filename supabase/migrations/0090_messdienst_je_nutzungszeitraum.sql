-- =============================================================================
-- Betraege des Messdienstes je Nutzungszeitraum statt nur je Wohnung.
-- ADR 0291, Issue #668.
--
-- Bis hierher trug `kostenposition_einheit` einen Betrag je Kostenzeile und
-- Wohnung. Zieht im Jahr jemand aus, teilte der Rechenkern diesen Betrag nach
-- Tagen auf die beiden Mietverhaeltnisse. Der Messdienst weist nach einer
-- Zwischenablesung aber je Nutzer einen eigenen Betrag aus, etwa 700 Euro fuer
-- den alten und 300 Euro fuer den neuen Mieter -- nach Tagen geteilt passte
-- die Abrechnung nicht mehr zum Blatt.
--
-- **`nutzung_von`, `nutzung_bis`**: der Zeitraum, fuer den der Messdienst
-- diesen Betrag ausweist. Leer heisst: der Betrag gilt fuer die ganze Wohnung,
-- und der Rechenkern teilt ihn wie bisher nach Tagen. Beide oder keiner. Wie
-- `eigene_abrechnung.nutzung_von` aus 0086 (ADR 0272), und aus demselben
-- Grund kein Verweis auf das Mietverhaeltnis: der Zeitraum steht so auf dem
-- Blatt, und er bleibt richtig, auch wenn ein Mietverhaeltnis neu angelegt
-- oder berichtigt wird.
--
-- **Die Eindeutigkeit wird ein Ausschluss**: dieselbe Kostenzeile, dieselbe
-- Wohnung, und die Nutzungszeitraeume ueberschneiden sich. Ohne Zeitraum
-- belegt ein Betrag die ganze Zeit (`daterange(null, null)` ist unbegrenzt),
-- also ist das genau die alte Regel, gelockert um den Mieterwechsel.
-- Bestehende Zeilen tragen keinen Zeitraum und verletzen den Ausschluss nur,
-- wo sie schon die alte Eindeutigkeit verletzt haetten -- also nie.
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel
-- nach Regel 6; `kpe_eigene` (0059) bleibt, wie sie ist. `btree_gist` ist
-- seit 0001 eingeschaltet.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition_einheit
  add column nutzung_von date,
  add column nutzung_bis date;

alter table kostenposition_einheit
  add constraint kpe_nutzung_beide_oder_keiner check (
    (nutzung_von is null) = (nutzung_bis is null)
  ),
  add constraint kpe_nutzung_in_ordnung check (
    nutzung_von is null or nutzung_bis >= nutzung_von
  );

comment on column kostenposition_einheit.nutzung_von is
  'Beginn des Zeitraums, fuer den der Messdienst diesen Betrag ausweist, etwa '
  'bis zum Auszug. Leer: der Betrag gilt fuer die ganze Wohnung und wird nach '
  'Tagen auf die Mietverhaeltnisse geteilt (ADR 0291).';

comment on column kostenposition_einheit.nutzung_bis is
  'Ende des Nutzungszeitraums, wie nutzung_von.';

alter table kostenposition_einheit
  drop constraint kostenposition_einheit_kostenposition_id_einheit_id_key;

alter table kostenposition_einheit
  add constraint kpe_je_wohnung_und_nutzung_einmal exclude using gist (
    kostenposition_id with =,
    einheit_id with =,
    daterange(nutzung_von, nutzung_bis, '[]') with &&
  );
