-- =============================================================================
-- Was der Mietvertrag zur Umlage vereinbart, und die Antwort des Vermieters
-- auf eine Kostenart, die er nicht vereinbart. ADR 0433, ersetzt ADR 0102.
--
-- `mietverhaeltnis.umlagevereinbarung` sagt, wie der Vertrag die Umlage
-- vereinbart: `pauschal` (Verweis auf die Betriebskostenverordnung),
-- `einzeln` (der Vertrag zaehlt Kostenarten auf), `keine`. null heisst
-- unbekannt: kein Vertrag gelesen, oder er nannte nichts.
--
-- `mietverhaeltnis_kostenart` steht seit Migration 0001 leer im Schema. Sie
-- traegt jetzt je Mietverhaeltnis und Kostenart eine Aussage aus einer von
-- zwei Quellen:
--   quelle = 'vertrag'    der Vertrag zaehlt die Kostenart auf (`einzeln`);
--                         `umlegen` ist dann immer wahr, `wortlaut` steht
--                         vom Blatt.
--   quelle = 'vermieter'  die Antwort auf das Hindernis
--                         `umlage_nicht_vereinbart`: umlegen oder nicht.
-- Eine Zeile je Paar, wie der Primaerschluessel aus 0001 es schon will.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6: beide
-- stehen unter den Regeln, die sie seit Migration 0059 haben. Kein neuer
-- Fremdschluessel, also kein neuer Index (ADR 0192, Punkt 6).
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table mietverhaeltnis
  add column umlagevereinbarung text
    constraint mietverhaeltnis_umlagevereinbarung_art
      check (umlagevereinbarung in ('pauschal', 'einzeln', 'keine'));

comment on column mietverhaeltnis.umlagevereinbarung is
  'Wie der Mietvertrag die Umlage vereinbart: pauschal, einzeln oder keine; null ist unbekannt. ADR 0433.';

alter table mietverhaeltnis_kostenart
  add column quelle text not null default 'vertrag'
    constraint mietverhaeltnis_kostenart_quelle check (quelle in ('vertrag', 'vermieter')),
  add column umlegen boolean not null default true,
  add column wortlaut text,
  add column beantwortet_am timestamptz,
  -- Der Vertrag vereinbart nur, was umgelegt wird; „nicht umlegen“ sagt
  -- allein der Vermieter, und nur er hat einen Zeitpunkt der Antwort.
  add constraint mietverhaeltnis_kostenart_vertrag_legt_um
    check (quelle = 'vermieter' or (umlegen and beantwortet_am is null)),
  add constraint mietverhaeltnis_kostenart_antwort_mit_zeit
    check (quelle = 'vertrag' or beantwortet_am is not null);

comment on column mietverhaeltnis_kostenart.quelle is
  'vertrag: der Mietvertrag zaehlt die Kostenart auf. vermieter: Antwort auf umlage_nicht_vereinbart. ADR 0433.';
comment on column mietverhaeltnis_kostenart.umlegen is
  'Ob die Kostenart an dieses Mietverhaeltnis umgelegt wird. Nur bei quelle = vermieter je falsch. ADR 0433.';
comment on column mietverhaeltnis_kostenart.wortlaut is
  'Der Eintrag vom Blatt des Vertrags, aus dem die Kostenart zugeordnet wurde. ADR 0433.';
