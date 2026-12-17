-- =============================================================================
-- Tippfehler im Systemkatalog: verwaltervverguetung -> verwalterverguetung
--
-- Der Code traegt seit Migration 0002 ein doppeltes v. Die Bezeichnung war
-- immer richtig, nur der Code nicht.
--
-- ADR 0015 legt fest: kein code aus dem Systemkatalog wird umbenannt, sobald
-- echte Belege darauf verweisen. Heute verweist nichts darauf, also ist die
-- Korrektur billig. Nach dem ersten echten Beleg waere sie es nicht mehr,
-- deshalb jetzt.
--
-- Als neue Migration, nicht als Aenderung an 0002 (AGENTS.md Regel 4).
--
-- Die where-Bedingung auf benutzer_id is null begrenzt die Aenderung auf den
-- ausgelieferten Systemkatalog. Ein Nutzer, der sich selbst einen Eintrag mit
-- diesem Code angelegt hat, bleibt unberuehrt.
-- =============================================================================

update kostenart
   set code = 'verwalterverguetung'
 where code = 'verwaltervverguetung'
   and benutzer_id is null;
