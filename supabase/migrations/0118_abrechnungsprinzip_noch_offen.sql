-- =============================================================================
-- Das Abrechnungsprinzip kennt „noch offen“. ADR 0353, Issue #1044.
--
-- `objekt.abrechnungsprinzip` war `not null default 'abfluss'`. Ein Haus, das
-- aus einem Mietvertrag entsteht, setzt das Prinzip nicht, und so stand es
-- still auf „Wann bezahlt wurde“: die Vorwahl, die Lasse am 2026-10-13
-- abgeschafft hat. Seit ADR 0353 heisst leer „noch offen“:
--
-- - die Spalte darf leer sein und hat keinen Vorgabewert mehr;
-- - der Bestand bleibt, wie er ist (ADR 0353, Punkt 5): ein bewusst gewaehltes
--   Prinzip laesst sich vom alten Vorgabewert nicht unterscheiden.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6; die
-- bestehenden Regeln an `objekt` decken die Spalte.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table objekt
  alter column abrechnungsprinzip drop not null,
  alter column abrechnungsprinzip drop default;

comment on column objekt.abrechnungsprinzip is
  'Was fuer das Abrechnungsjahr zaehlt: abfluss (wann bezahlt wurde) oder '
  'leistung (wann geleistet wurde). Leer heisst noch offen, nie abfluss '
  '(ADR 0353). Die erste Abrechnung des Hauses fragt danach und haelt bis dahin an.';
