-- =============================================================================
-- Ein Dokument ohne Wirkung kann beim Mietverhaeltnis liegen. ADR 0480,
-- Punkt 6, Issue #1609.
--
-- Ein Mietantrag, eine Selbstauskunft, ein Schreiben zum Mietverhaeltnis:
-- daraus wird nichts uebernommen, aber der Vermieter will es bei seinem
-- Mieter wiederfinden. Bis hierher kannte ein Dokument nur sein Objekt
-- (`objekt_id`), und im Testlauf vom 2026-11-09 war der einzige Weg, einen
-- Mietantrag loszuwerden, ihn zu entfernen.
--
-- Gesetzt nur ueber `PUT /api/belege/[id]/ablage` (lib/server/ablage.ts), und
-- nur fuer ein Dokument, aus dem nichts uebernommen ist und dessen geltende
-- Art nichts uebernimmt. Wird das Mietverhaeltnis entfernt, bleibt das
-- Dokument und vergisst nur, wo es lag.
--
-- Keine neue Tabelle. Die Zugriffsregel an `beleg` prueft den neuen Verweis
-- beim Schreiben wie die anderen (ADR 0192, Punkt 4); sie ist die aus 0123,
-- um diese eine Pruefung laenger, in derselben Form.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column mietverhaeltnis_id uuid references mietverhaeltnis(id) on delete set null;

-- Jeder Fremdschluessel hat einen Index (ADR 0192, Punkt 6).
create index beleg_mietverhaeltnis_id_idx on beleg (mietverhaeltnis_id);

comment on column beleg.mietverhaeltnis_id is
  'Das Mietverhaeltnis, bei dem ein Dokument ohne Wirkung abgelegt ist (ADR 0480, Punkt 6), etwa ein '
  'Mietantrag. Kein Mietvertrag: aus welchem Vertrag ein Mietverhaeltnis entstand, steht an mietverhaeltnis.beleg_id.';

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
    and (
      mietverhaeltnis_id is null
      or exists (
        select 1 from mietverhaeltnis m
        where m.id = mietverhaeltnis_id and m.benutzer_id = (select intern.mandant())
      )
    )
    and (teil_von is null or intern.beleg_kopf_gehoert_mir(teil_von))
  );
