-- =============================================================================
-- Die Zugriffsregel an `beleg` prueft auch das vorbelegte Objekt. ADR 0192,
-- Punkt 4; ADR 0352, Issue #1036.
--
-- Migration 0122 hat `beleg.objekt_vorbelegt_id` angelegt, einen Verweis auf
-- `objekt`, und die Regel `beleg_eigene` nicht mitgezogen. Jeder Verweis auf
-- eine Zeile mit Eigentuemer wird beim Schreiben geprueft (ADR 0035, ADR 0192
-- Punkt 4): sonst liesse sich ein Dokument mit dem Objekt eines anderen
-- Kontos als Vorgabe speichern, und der Weg zurueck haengte es dorthin.
-- Gefunden hat es `scripts/schema.mjs --pruefe` in der CI von #1073.
--
-- Die Regel ist die aus 0059, um diese eine Pruefung laenger, in derselben
-- Form. Neue Datei statt Aenderung an 0122 (AGENTS.md Regel 4); 0122 ist
-- schon eingespielt.
-- =============================================================================

alter policy beleg_eigene on beleg
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and (
      objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
      )
    )
    and (
      objekt_vorbelegt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_vorbelegt_id and o.benutzer_id = (select intern.mandant())
      )
    )
    and (teil_von is null or intern.beleg_kopf_gehoert_mir(teil_von))
  );
