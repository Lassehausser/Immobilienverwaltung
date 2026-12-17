-- =============================================================================
-- „Eingetragene behalten“ haelt: eine dritte Art in abrechnung_pruefung
--
-- Anlass: Issue #1626. Im Schritt „Kosten“ der Abrechnung fragt der Durchgang
-- bei jedem Mietverhaeltnis, dessen eingetragene Vorauszahlung von der eigenen
-- alten Abrechnung abweicht, „Stimmt die eingetragene Vorauszahlung?“. Die
-- Antwort „Eingetragene behalten“ konnte der Server nicht speichern; der
-- Vergleich entsteht bei jedem Laden der Pruefung neu, und die Frage kam nach
-- jedem Neuladen wieder.
--
-- Entscheidung von Lasse am 2026-11-11 (Issue #1626, ADR 0488): die Antwort
-- wird je Abrechnung und Mietverhaeltnis gespeichert, mit den beiden
-- verglichenen Betraegen. Solange sich keiner der beiden aendert, fragt die
-- Pruefung nicht; aendert sich einer, kommt die Frage wieder.
--
-- Abgelegt wird sie in abrechnung_pruefung (0020), die an Objekt und Jahr
-- haengt wie die Abrechnung vor dem Festhalten, mit der neuen Art
-- `vorauszahlung_behalten`. Der Schluessel ist
-- `<Mietverhaeltnis>|<eingetragen in Cent>|<alte Abrechnung in Cent>` und
-- wird am Server aus dem Vergleich gebildet, nie vom Browser geschickt
-- (lib/vorauszahlungsvergleich.ts, `behaltenSchluessel`).
--
-- Nur die Bedingung an `art` waechst; die beiden alten Werte bleiben erlaubt,
-- und keine Zeile aendert sich. Keine neue Tabelle, keine neue Spalte, keine
-- neue Zugriffsregel: abrechnung_pruefung_eigene (0020, Form aus 0059) gilt
-- fuer jede Art. Als neue Migration, nicht als Aenderung an 0020 (AGENTS.md
-- Regel 4).
-- =============================================================================

-- Der Name ist der, den Postgres der Bedingung an der Spalte in 0020 gegeben
-- hat. Ohne `if exists`: hiesse sie anders, bricht die Migration ab, statt die
-- alte Bedingung still stehen zu lassen, die die neue Art weiter abwiese.
alter table abrechnung_pruefung
  drop constraint abrechnung_pruefung_art_check;

alter table abrechnung_pruefung
  add constraint abrechnung_pruefung_art_check
  check (art in ('luecke', 'mietverhaeltnis', 'vorauszahlung_behalten'));

comment on column abrechnung_pruefung.art is
  'Was bestaetigt wurde. luecke: eine Kostenart ohne Kosten in diesem Jahr '
  '(schluessel: ihr Code). mietverhaeltnis: seit ADR 0369 nicht mehr gelesen. '
  'vorauszahlung_behalten: die eingetragene Vorauszahlung bleibt, obwohl die '
  'alte Abrechnung eine andere nennt (schluessel: Mietverhaeltnis|eingetragen|'
  'alte Abrechnung, in Cent; ADR 0488).';

-- =============================================================================
-- Heizkosten direkt an den Versorger: zwei Angaben an der Einheit, eine Antwort
-- am Mietverhaeltnis
--
-- Anlass: Issue #1651. Im Reihenhaus des Testlaufs vom 2026-11-10 zahlen die
-- Mieter die Heizung direkt an den Versorger; im Mietvertrag stehen
-- Heizkosten 0 €. Festhalten liess sich das nirgends, und in einem Objekt mit
-- mehreren Einheiten zahlte eine Einheit ohne Anschluss an die Zentralheizung
-- Wartung, Schornsteinfeger und Messdienst der Anlage mit.
--
-- Entscheidung von Lasse am 2026-11-10 und 2026-11-11 (Issue #1651, ADR 0487),
-- nach zwei Recherchen, nicht anwaltlich geprueft:
-- - Ob eine Einheit an der Zentralheizung haengt und ob ihr Warmwasser aus
--   der zentralen Anlage kommt, ist eine Eigenschaft der **Einheit** und gilt
--   auch fuer den naechsten Mieter. Beide standardmaessig ja, damit sich fuer
--   jedes bestehende Objekt nichts aendert. Ohne Datum: ein Wechsel im Lauf
--   des Jahres ist nicht gebaut (ADR 0487, Offene Punkte).
-- - Ob die Mieter Wartung und Schornsteinfeger ihrer eigenen Therme selbst
--   tragen, ist eine Antwort je **Mietverhaeltnis**: bei jedem neuen Mieter
--   fragt das System neu. Leer heisst: noch nicht gefragt oder nicht
--   beantwortet.
--
-- Keine neue Tabelle und keine neue Zugriffsregel: einheit_eigene und
-- mietverhaeltnis_eigenes (Form aus 0059) gelten fuer jede Spalte. Die beiden
-- Angaben an der Einheit sind `not null` mit Vorgabe; bestehende Zeilen
-- bekommen beim Anlegen der Spalte `true`.
-- =============================================================================

alter table einheit
  add column an_zentralheizung boolean not null default true,
  add column warmwasser_zentral boolean not null default true;

comment on column einheit.an_zentralheizung is
  'Haengt die Einheit an der Zentralheizung des Objekts? Gefragt nach dem '
  'Anschluss, nicht danach, ob der Mieter heizt. Nein: die Kosten der '
  'Zentralanlage (Heizung, Messgeraete, Wartung, Schornsteinfeger, Messdienst) '
  'tragen die Einheiten an der Anlage (ADR 0487). Vorgabe ja.';

comment on column einheit.warmwasser_zentral is
  'Kommt das Warmwasser der Einheit aus der zentralen Anlage? Nein: die '
  'Warmwasserkosten tragen die Einheiten mit zentralem Warmwasser (ADR 0487). '
  'Vorgabe ja.';

alter table mietverhaeltnis
  add column wartung_eigene_therme text
    check (wartung_eigene_therme in ('mieter_selbst', 'vermieter_legt_um'));

comment on column mietverhaeltnis.wartung_eigene_therme is
  'Nur bei einer Einheit, die nicht an der Zentralheizung haengt: ob die Mieter '
  'Wartung und Schornsteinfeger ihrer eigenen Therme selbst tragen '
  '(mieter_selbst) oder der Vermieter sie bezahlt und umlegt '
  '(vermieter_legt_um). Gilt fuer Rechnungen, die der Einheit direkt '
  'zugeordnet sind. Leer: nicht beantwortet; dann haelt die Abrechnung an, '
  'sobald eine solche Rechnung zaehlt (ADR 0487).';
