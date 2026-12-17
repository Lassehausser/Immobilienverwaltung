-- =============================================================================
-- Eine nie umlagefaehige Kostenart trotzdem verteilen: die Bestaetigung je
-- Kostenzeile. ADR 0288, Issue #670.
--
-- Steht eine Kostenart, die nach dem Katalog nie umlagefaehig ist
-- (`kostenart.umlagefaehigkeit = 'nein'`, etwa Instandhaltung), auf einem
-- Schluessel, der an die Mieter verteilt, haelt die Abrechnung an. Fast immer
-- ist das ein Versehen. Ein Gewerbevertrag kann aber mehr umlegen als ein
-- Wohnraummietvertrag, und dafuer gibt es den Ausweg: der Vermieter bestaetigt
-- je Zeile ausdruecklich, dass sie trotzdem verteilt wird.
--
-- **`umlage_bestaetigt_am`**: wann er das bestaetigt hat. Leer heisst: nicht
-- bestaetigt, und die Abrechnung haelt an, solange die Zeile verteilt wird.
-- Ein Zeitpunkt und kein Wahrheitswert, wie `schluessel_durchgesehen_am` aus
-- 0078: die Bestaetigung ist eine Nutzerhandlung, und wann sie geschah, ist
-- die Spur, die sie hinterlaesst.
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel
-- nach Regel 6; die Regeln der Kostenposition bleiben, wie sie sind.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  add column umlage_bestaetigt_am timestamptz;

comment on column kostenposition.umlage_bestaetigt_am is
  'Wann der Vermieter bestaetigt hat, dass diese Zeile auf die Mieter verteilt '
  'wird, obwohl ihre Kostenart nach dem Katalog nie umlagefaehig ist. Leer: '
  'nicht bestaetigt, die Abrechnung haelt an (ADR 0288).';
