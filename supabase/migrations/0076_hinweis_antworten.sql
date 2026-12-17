-- =============================================================================
-- Die Antwort des Vermieters auf einen Hinweis liegt am Dokument. ADR 0256,
-- Issue #589.
--
-- Der Vorschlag zu einem Mietvertrag stellt Fragen, auf die es eine Antwort
-- gibt, die nichts aendert: "Ja, das ist ein frueherer Eigentuemer, der Mieter
-- wohnt noch dort", "Ja, die Person hat zwei Vertraege", "Nein, das ist eine
-- andere Einheit", und seit ADR 0257 "Diese Zeile gehoert (nicht) zur
-- monatlichen Miete". Bis hierher hatte keine davon einen Ort am Server; die
-- Oberflaeche merkte sich die erste im Browser, und auf jedem neuen Geraet kam
-- dieselbe Frage wieder.
--
-- **Ein Objekt, je beantwortetem Hinweis ein Eintrag.** Der Schluessel ist
-- Art und Bezug des Hinweises (`vertrag_anderer_vermieter|erika mustermann gbr`),
-- der Wert die Antwort und ihr Zeitpunkt (`{"antwort": "...", "am": "..."}`).
-- Welche Antworten je Art gelten und dass nur eine gestellte Frage beantwortet
-- wird, prueft der Server (lib/beleg/hinweisantworten.ts,
-- lib/server/hinweisantworten.ts); die Spalte haelt nur fest, dass sie ein
-- Objekt ist.
--
-- Nur am Kopf gesetzt, wie der Vorschlag dort steht (ADR 0088). Nie leer: ein
-- Dokument ohne Antwort traegt `{}`.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `beleg_eigene` (Migration 0059) gilt je Zeile und deckt die
-- neue Spalte, wie bei `zurueckgeholt_am` (Migration 0069). Regel 6 ist damit
-- erfuellt, ohne dass etwas dazukommt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column hinweis_antworten jsonb not null default '{}'::jsonb
    constraint beleg_hinweis_antworten_ist_objekt check (jsonb_typeof(hinweis_antworten) = 'object');

comment on column beleg.hinweis_antworten is
  'Was der Vermieter auf Hinweise geantwortet hat, je Hinweis ein Eintrag: '
  'Schluessel ist Art und Bezug, Wert ist {antwort, am}. Eine Antwort gilt nur '
  'fuer genau diesen Widerspruch. Nur am Kopf gesetzt. Siehe ADR 0256.';
