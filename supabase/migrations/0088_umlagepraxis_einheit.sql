-- =============================================================================
-- Die Umlagepraxis eines Hauses kann eine Kostenart einer Wohnung zuordnen.
-- ADR 0280, Issue #657; beantwortet die offene Frage aus ADR 0099.
--
-- Auf alten Abrechnungen steht bei manchen Kostenarten "Direktzuord.": die
-- Grundsteuer, die Miete der Rauchwarnmelder. Gemeint ist eine Gewohnheit des
-- Hauses: diese Kosten traegt eine Wohnung allein. Festlegung von Lasse am
-- 2026-10-05: sie wird als Praxis des Hauses gespeichert, bei Heizung,
-- Warmwasser und Kaltwasser als `externe_abrechnung` (der Messdienst hat fuer
-- die Wohnung abgerechnet), bei allen anderen Kostenarten als
-- `direktzuordnung` an die Wohnung des Blattes; eine Sammelzeile je Kostenart.
--
-- Bis hierher fuehrte `umlagepraxis` nur den Schluessel, und eine
-- Direktzuordnung ohne Wohnung verteilt nichts. Dafuer braucht die Zeile die
-- Einheit:
--
-- - **Leer bei jedem anderen Schluessel.** Eine Wohnung neben "nach Flaeche"
--   haette keine Bedeutung, und zwei Angaben, von denen eine nichts sagt,
--   widersprechen sich irgendwann. Die Pruefregel haelt das fest.
-- - **Die Datenbank verlangt sie bei `direktzuordnung` nicht.** Bestehende
--   Zeilen mit diesem Schluessel (es sollte keine geben, ausgeschlossen hat sie
--   bisher niemand) bleiben gueltig. Neue schreibt der Server nur mit
--   Wohnung (lib/server/eigene-abrechnung.ts, `praxismaengel`).
-- - **Wird die Einheit geloescht, bleibt die Zeile, ohne Wohnung** (`on
--   delete set null`), wie beim Vorwegabzug (0085). Eine Praxis, die still
--   verschwindet, ist der Fall, gegen den ADR 0263 `umlagepraxis_wegfall`
--   angelegt hat. Ohne Wohnung belegt die Zeile vor wie vor dieser
--   Migration: nur bei genau einer vermieteten Einheit (ADR 0254, Punkt 2);
--   sonst wird der Schluessel bei der Rechnung gewaehlt.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6. Der neue
-- Verweis wird beim Schreiben geprueft, wie ADR 0192 Punkt 4 verlangt, und
-- bekommt seinen Index nach Punkt 6. Der Fall steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table umlagepraxis
  add column einheit_id uuid references einheit(id) on delete set null;

alter table umlagepraxis
  add constraint up_einheit_nur_bei_direktzuordnung check (
    einheit_id is null or schluessel = 'direktzuordnung'
  );

comment on column umlagepraxis.einheit_id is
  'Nur bei schluessel = direktzuordnung: die Wohnung, die diese Kostenart allein '
  'traegt (ADR 0280). Sonst leer.';

create index if not exists umlagepraxis_einheit_id_idx on umlagepraxis (einheit_id);

-- Die Regel aus 0059, um den Verweis auf die Einheit ergaenzt. Die Einheit
-- muss eine eigene sein; dass sie zum selben Haus gehoert, prueft der Server
-- beim Schreiben, wie beim Vorwegabzug (0085).
alter policy umlagepraxis_eigene on umlagepraxis
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
    )
    and (
      quelle_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = quelle_beleg_id and b.benutzer_id = (select intern.mandant())
      )
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
  );
