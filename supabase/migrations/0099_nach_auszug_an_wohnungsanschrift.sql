-- =============================================================================
-- Nach dem Auszug an die bisherige Anschrift der Wohnung. ADR 0316, Punkt 3,
-- Issue #797.
--
-- Endet ein Mietverhaeltnis vor dem Tag, an dem die Abrechnung an die Mieter
-- entsteht, geht sie an die Anschrift nach dem Auszug
-- (`mieter.adresse_nach_auszug`, ADR 0246). Fehlt die, entsteht kein
-- Dokument. Lasse am 2026-10-07: kennt der Vermieter die neue Anschrift
-- nicht, soll er die Abrechnung an die bisherige Anschrift der Wohnung
-- richten koennen, damit er nicht blockiert ist.
--
-- **Je Mietverhaeltnis, nicht je Mieter.** Ein Dokument geht je
-- Mietverhaeltnis hinaus (ADR 0246), und die Wahl gilt deshalb fuer alle
-- seine Mieter, wie die Anschrift nach dem Auszug, die der Server ohnehin fuer
-- alle zugleich setzt.
--
-- **Eine eigene Spalte, kein Wert im Feld der Anschrift.** Die Anschrift der
-- Wohnung als Text dort hineinzuschreiben haette dieselbe Wirkung, aber nur bis
-- zur naechsten Berichtigung der Anschrift am Objekt, und sie saehe aus wie
-- eine Angabe ueber den Wohnort des Mieters. Ein Merkzeichen im Freitext waere
-- eine Zeichenkette mit Sonderbedeutung. Die Spalte sagt, was gewaehlt ist,
-- und das Dokument liest die Anschrift der Wohnung beim Erzeugen.
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel und
-- kein neuer Isolationstest nach Regel 6. Die Zugriffsregel der Tabelle gilt
-- je Zeile und deckt die Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table mietverhaeltnis
  add column nach_auszug_an_wohnungsanschrift boolean not null default false;

comment on column mietverhaeltnis.nach_auszug_an_wohnungsanschrift is
  'Wahr: der Vermieter hat gewaehlt, dass die Abrechnung nach dem Auszug an die '
  'bisherige Anschrift der Wohnung geht. Gilt nur, solange keine Anschrift nach '
  'dem Auszug eingetragen ist; beide zugleich setzt der Server nicht. ADR 0316.';
