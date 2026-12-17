-- =============================================================================
-- Einheiten von einer Kostenzeile ausnehmen, und was bei „Nach Anzahl“
-- gezaehlt wird. ADR 0510, Issue #1763.
--
-- Ein Haus mit einer Werkstatt, die der Vermieter selbst nutzt: beim Muell
-- und bei den Rauchwarnmeldern zaehlt sie nicht mit. Bis hierher zaehlte jede
-- Einheit bei jedem Schluessel, eine leere mit dem Hausdurchschnitt (ADR 0026).
--
-- Zwei Spalten an `kostenposition`, keine neue Tabelle:
--
-- 1. **`ohne_einheiten`: die Einheiten, die bei dieser Zeile nicht
--    mitzaehlen.** Eine Liste und keine eigene Tabelle, weil sie mit der Zeile
--    lebt und mit ihr in den gesicherten Stand geht (Zuruecknehmen,
--    Neuuebernehmen, `ladeStand`), ohne einen weiteren Weg. Leer ist der
--    Normalfall. Nur neben den Schluesseln, die nach einer Groesse verteilen;
--    eine Direktzuordnung und der Messdienst nennen ihre Einheiten selbst.
--    Eine Liste kennt keinen Fremdschluessel: dass jede Einheit eine eigene
--    ist, prueft die Zugriffsregel beim Schreiben (ADR 0192, Punkt 4), dass
--    sie zum Objekt der Zeile gehoert, der Server. Wird eine Einheit entfernt,
--    bleibt ihre Kennung stehen und der Server laesst sie beim Lesen weg.
--
-- 2. **`anteile_bezeichnung`: was bei einer Verteilung nach Anzahl gezaehlt
--    wird**, im Plural, etwa „Rauchwarnmelder“. Nur bei einer Direktzuordnung
--    mit Anteilen (ADR 0357); die Anteile selbst stehen weiter in
--    `kostenposition_anteil`. Rechnet nichts, das Dokument nennt es.
--
-- Gemerkt fuers naechste Jahr wird beides ohne eigene Tabelle: die Vorbelegung
-- liest die juengste Zeile derselben Kostenart im Haus (ADR 0510, Punkt 4).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: keine neue Tabelle; die Zugriffsregel bekommt die
-- Pruefung der neuen Verweise in der Form aus ADR 0192, der Fall steht in
-- tests/isolation.test.ts.
-- =============================================================================

alter table kostenposition
  add column ohne_einheiten uuid[] not null default '{}',
  add column anteile_bezeichnung text;

alter table kostenposition
  add constraint kp_ohne_einheiten_nur_nach_groesse check (
    cardinality(ohne_einheiten) = 0
    or umlageschluessel in ('wohnflaeche', 'einheiten', 'miteigentumsanteile', 'verbrauch', 'personen')
  ),
  add constraint kp_anteile_bezeichnung_nur_bei_direktzuordnung check (
    anteile_bezeichnung is null
    or (umlageschluessel = 'direktzuordnung' and einheit_id is null
        and length(btrim(anteile_bezeichnung)) between 1 and 60)
  );

comment on column kostenposition.ohne_einheiten is
  'Die Einheiten, die bei dieser Zeile nicht mitzaehlen, weder mit ihrer Groesse '
  'noch als Leerstand (ADR 0510). Leer: alle. Nur bei Schluesseln nach einer Groesse.';

comment on column kostenposition.anteile_bezeichnung is
  'Bei einer Direktzuordnung mit Anteilen: was gezaehlt wird, im Plural, etwa '
  '„Rauchwarnmelder“ (ADR 0510). Nur fuer das Dokument.';

-- Die Regel aus 0160, um die neuen Verweise ergaenzt: jede Einheit in
-- `ohne_einheiten` muss eine eigene sein.
alter policy kostenposition_eigene on kostenposition
  to authenticated
  using (benutzer_id = (select intern.mandant()))
  with check (
    benutzer_id = (select intern.mandant())
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = (select intern.mandant())
    )
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = (select intern.mandant())
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
    and (
      kostenart_id is null
      or exists (
        select 1 from kostenart k
        where k.id = kostenart_id
          and (k.benutzer_id is null or k.benutzer_id = (select intern.mandant()))
      )
    )
    and not exists (
      select 1 from unnest(ohne_einheiten) as o(einheit_id)
      where not exists (
        select 1 from einheit e
        where e.id = o.einheit_id and e.benutzer_id = (select intern.mandant())
      )
    )
  );
