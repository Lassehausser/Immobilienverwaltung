-- =============================================================================
-- Ein Dokument merkt sich das Objekt, mit dem es hochgeladen wurde. ADR 0352,
-- Issue #1036.
--
-- Seit #1055 laedt der Vermieter eine Rechnung auch von der Seite eines
-- Objekts hoch, und sie haengt gleich an diesem Objekt. Nach dem Lesen
-- laeuft die Erkennung trotzdem; nennt das Dokument ausdruecklich die
-- Anschrift eines anderen Objekts, wird es dort zugeordnet (ADR 0352,
-- Punkte 2 und 3). Damit Hinweis und Weg zurueck wissen, wohin, steht das
-- vorbelegte Objekt hier:
--
-- - gesetzt beim Hochladen mit Objekt, sonst leer;
-- - stimmt es nicht mit `objekt_id` ueberein, ist das Dokument umgehaengt;
-- - der Weg zurueck setzt `objekt_id` darauf und leert es, danach haengt die
--   Erkennung nichts mehr um.
--
-- Wird das Objekt entfernt, bleibt das Dokument und vergisst nur die Vorgabe.
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6; die Regeln
-- an `beleg` decken die Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column objekt_vorbelegt_id uuid references objekt(id) on delete set null;

-- Jeder Fremdschluessel hat einen Index (ADR 0192, Punkt 6).
create index beleg_objekt_vorbelegt_id_idx on beleg (objekt_vorbelegt_id);

comment on column beleg.objekt_vorbelegt_id is
  'Das Objekt, mit dem das Dokument hochgeladen wurde (ADR 0352). Weicht objekt_id davon ab, '
  'hat die Erkennung es umgehaengt; leer nach dem Weg zurueck oder ohne Objekt beim Hochladen.';
