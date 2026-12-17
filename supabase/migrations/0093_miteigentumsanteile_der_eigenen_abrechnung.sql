-- =============================================================================
-- Die Miteigentumsanteile, wie die eigene Abrechnung sie nennt. ADR 0300,
-- Issue #735.
--
-- Eine alte Betriebskostenabrechnung, die nach Miteigentumsanteilen verteilt,
-- nennt sie fuer das Haus ("Gesamteinheiten 1.000,00 MEA") und fuer die
-- Wohnung ("Ihre Miteigentumsanteile 207,00"). Bis hierher gab es dafuer keine
-- Spalte, und die beiden Zahlen landeten in `einheiten_gesamt` und
-- `bezugsgroesse_einheit_m2`: ein Haus mit 1 Einheit und eine Wohnung mit
-- 207 m2.
--
-- **Eine Lesung, kein Stammdatum.** An Haus und Wohnung stehen die Anteile in
-- `objekt.miteigentumsanteile_gesamt` und `einheit.miteigentumsanteil` (0001).
-- Was hier steht, ist dort nur ein Vorschlag, und eingetragen wird er erst vom
-- Vermieter (ADR 0300, Punkt 4).
--
-- `numeric(12,4)` wie an Haus und Wohnung: vier Nachkommastellen (ADR 0230).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: die Spalten gehoeren
-- zu `eigene_abrechnung` und stehen unter deren Regel aus 0039.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table eigene_abrechnung
  add column miteigentumsanteile_gesamt numeric(12,4),
  add column miteigentumsanteil_einheit numeric(12,4),
  add constraint ea_mea_gesamt_positiv check (
    miteigentumsanteile_gesamt is null or miteigentumsanteile_gesamt > 0
  ),
  add constraint ea_mea_einheit_positiv check (
    miteigentumsanteil_einheit is null or miteigentumsanteil_einheit > 0
  );

comment on column eigene_abrechnung.miteigentumsanteile_gesamt is
  'Die Miteigentumsanteile des ganzen Hauses, wie die Abrechnung sie nennt. Ein Vorschlag fuer objekt.miteigentumsanteile_gesamt, kein Stammdatum. ADR 0300.';
comment on column eigene_abrechnung.miteigentumsanteil_einheit is
  'Der Miteigentumsanteil der abgerechneten Wohnung, wie die Abrechnung ihn nennt. Ein Vorschlag fuer einheit.miteigentumsanteil, kein Stammdatum. ADR 0300.';
