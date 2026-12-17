-- =============================================================================
-- Eine Kostenzeile ohne Kostenart, nur wenn sie nicht umgelegt wird. ADR 0495,
-- Punkt 6; Issue #1645 (Lasse, 2026-11-10, Frage 6).
--
-- Wer eine Rechnung selbst traegt, muss sie nicht einordnen: bei „nicht
-- umlagefaehig“ ist die Kostenart freiwillig. `kostenart_id` darf deshalb
-- leer sein, aber nur neben dem Schluessel `nicht_umlagefaehig`. So kann die
-- Datenbank nie etwas ohne Kostenart auf die Mieter verteilen, und eine Zeile
-- ohne Schluessel (ADR 0254) traegt weiter immer eine Kostenart.
--
-- Die Zugriffsregel `kostenposition_eigene` (Migration 0059) prueft beim
-- Schreiben, dass die Kostenart dem Systemkatalog oder dem Mandanten gehoert.
-- Mit leerer Kostenart waere `exists (…)` falsch und jedes Schreiben einer
-- solchen Zeile abgewiesen; sie prueft die Kostenart jetzt nur, wo eine
-- steht, wie `eigene_abrechnung_position` seit 0059. Sonst unveraendert, in
-- der Form aus ADR 0192. Keine neue Tabelle; der Isolationstest der Zeile
-- steht in tests/isolation.test.ts.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  alter column kostenart_id drop not null,
  add constraint kp_ohne_kostenart_nicht_umlagefaehig check (
    -- `is not distinct from`, nicht `=`: ein leerer Schluessel ergaebe mit `=`
    -- null, und eine Bedingung, die null ergibt, laesst die Zeile durch.
    kostenart_id is not null or umlageschluessel is not distinct from 'nicht_umlagefaehig'
  );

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
  );
