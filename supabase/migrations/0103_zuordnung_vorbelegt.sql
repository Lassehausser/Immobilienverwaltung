-- =============================================================================
-- Vorbelegt oder selbst genommen. ADR 0265, Issue #794.
--
-- `zuordnungsabgleich` misst seit ADR 0265 auch bei Rechnungen, ob der
-- Vermieter das vorgeschlagene Objekt genommen hat (`ausgang = 'bestaetigt'`).
-- Im Testlauf vom 2026-10-06 stand das bei vier Belegen, obwohl der Vorschlag
-- nirgends gezeigt wurde: die Rechnungsseite hatte das einzige Objekt des
-- Kontos selbst ins Feld gesetzt, und der Vermieter hat es nur stehen lassen.
-- In jedem Konto mit einem Objekt misst die Spalte `ausgang` damit „genommen“,
-- wo nur „vorbelegt“ war.
--
-- Ob ein Feld vorbelegt war, weiss nur die Seite, die es gezeigt hat. Sie sagt
-- es beim Zuordnen und beim Bestaetigen (`objekt_vorbelegt`), und der Server
-- legt es hier ab:
--
--   true   das gewaehlte Objekt stand schon im Feld, bevor der Vermieter etwas
--          tat, und er hat es so gelassen: vorbelegt.
--   false  er hat es selbst gesetzt oder mit einem Knopf genommen: gesehen und
--          genommen, wenn es das vorgeschlagene ist.
--   null   nicht gemeldet: Zeilen vor dieser Migration, und jeder Weg, der es
--          nicht sagt (Mietvertrag, Erhoehungsschreiben, eine Seite ohne die
--          Angabe).
--
-- Keine neue Tabelle und kein neuer Verweis, also keine neue Zugriffsregel und
-- kein neuer Isolationstest nach Regel 6. Die Zugriffsregeln aus Migration
-- 0060 gelten je Zeile und decken die Spalte, und der Ausloeser des Verlaufs
-- (Migration 0084) haengt schon an der Tabelle.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table zuordnungsabgleich add column vorbelegt boolean;

comment on column zuordnungsabgleich.vorbelegt is
  'Ob das gewaehlte Objekt beim Oeffnen schon im Feld stand (true: vorbelegt '
  'und belassen) oder vom Vermieter selbst gesetzt wurde (false: gesehen und '
  'genommen). Null: nicht gemeldet. Gemeldet von der Seite, abgelegt in '
  'lib/server/belege.ts (halteObjektwahlFest). ADR 0265, Issue #794.';
