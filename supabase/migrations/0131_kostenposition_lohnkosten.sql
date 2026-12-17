-- =============================================================================
-- Die Lohnkosten einer Kostenzeile nach § 35a EStG. ADR 0379.
--
-- Nennt eine Rechnung Lohnkosten, liest das System sie, und sie gehen an die
-- Kostenzeile, zu der sie gehoeren. Der Brief an den Mieter weist daraus auf
-- einer eigenen Seite aus, welcher Teil auf ihn faellt. Nie geschaetzt (Lasse,
-- 2026-10-15): leer heisst, das Blatt nennt keine.
--
-- **`lohnkosten_cent`**: ganze Cent wie `betrag_cent` (Regel 1), ab 0. Groesser
-- als der Betrag der Zeile kann er bei einer Kostenzeile ab 0 nicht sein; bei
-- einer Gutschrift (negativer Betrag) gilt die Grenze gegen den Betrag ohne
-- Vorzeichen. Beides haelt die Bedingung unten fest, damit kein falsch
-- gelesener Betrag in den Brief kommt.
--
-- Rechtlich ungeprueft, siehe ADR 0379, Offene Punkte.
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel
-- nach Regel 6; `kostenposition_eigene` gilt je Zeile und deckt die neue
-- Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  add column lohnkosten_cent bigint,
  add constraint kp_lohnkosten_im_betrag check (
    lohnkosten_cent is null
    or (lohnkosten_cent >= 0 and lohnkosten_cent <= abs(betrag_cent))
  );
