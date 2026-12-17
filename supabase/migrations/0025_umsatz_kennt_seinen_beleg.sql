-- =============================================================================
-- Ein Umsatz aus einer Datei kennt die Datei, aus der er stammt
--
-- Nach ADR 0071. Migration 0023 hat `kontoumsatz` unter der Annahme angelegt,
-- dass eine Auszugsdatei deterministisch ausgelesen wird — CAMT.053 oder ein
-- Datenexport. Fuer einen als PDF gedruckten Auszug stimmt das nicht: er wird
-- im schlechtesten Fall von einem Modell gedeutet.
--
-- Eine gedeutete Zeile ist ein Vorschlag und keine Tatsache, und aus
-- Umsatzzeilen entsteht am Ende der Ist-Betrag einer Abrechnung. Der
-- Unterschied darf deshalb nicht verlorengehen.
--
-- Er wird hier NICHT als zweites Herkunftsmerkmal an `kontoumsatz` gefuehrt.
-- Wie eine Zeile gelesen wurde, steht bereits an `beleg_extraktion.herkunft` —
-- mit den Werten aus lib/beleg/verarbeitung.ts, geschrieben bei jedem Upload.
-- Migration 0013 sagt zu genau dieser Spalte, warum ihre gueltige Liste nicht
-- in der Datenbank wiederholt wird: "zwei Listen an zwei Orten laufen
-- auseinander, und die Abweichung faellt genau dann auf, wenn sie schadet."
--
-- Stattdessen eine Kennung auf den Beleg. Ueber sie haengt jede Umsatzzeile an
-- ihrer Extraktion, und die Herkunft ist nachvollziehbar, ohne sie zweimal zu
-- pflegen. `kontoumsatz.herkunft` bleibt damit die grobe Frage — Datei oder
-- Schnittstelle —, `beleg_extraktion.herkunft` die feine: ausgelesen oder
-- gedeutet. Dieselbe Arbeitsteilung wie `erfassungsquelle` gegen
-- `vom_nutzer_geprueft` am Beleg.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0023 nicht, sie traegt nach.
-- =============================================================================


-- 1. Die Kennung --------------------------------------------------------------
--
-- Optional, und das ist kein Versehen. Ein Umsatz aus einem spaeteren Abruf
-- ueber die Schnittstelle hat keinen Beleg; er entsteht ohne Datei. Eine
-- Bedingung "bei herkunft = datei muss ein Beleg stehen" waere die naechste
-- naheliegende Zeile und steht bewusst nicht da: den Weg ueber eine Datei gibt
-- es noch nicht, und eine Bedingung, die heute niemand erfuellen muss, ist
-- eine Behauptung ueber morgen. Sie gehoert in die Migration, die den Einleser
-- begleitet.
--
-- `on delete set null` und nicht `cascade`: verschwindet der Beleg, war der
-- Umsatz trotzdem da. Ihn mitzuloeschen, weil seine Herkunft geloescht wurde,
-- waere Datenverlust an der falschen Stelle. Dieselbe Wahl wie bei
-- `zahlung.kontoumsatz_id` in Migration 0024.

alter table kontoumsatz
  add column beleg_id uuid references beleg(id) on delete set null;


-- 2. Die Zugriffsregel traegt die neue Elternzeile mit -------------------------
--
-- Ohne diese Ergaenzung koennte Nutzer B seine eigene Umsatzzeile an den Beleg
-- von Nutzer A haengen. Der Fremdschluessel faengt das nicht ab: Postgres
-- prueft ihn mit umgangener Zugriffsregel, Sichtbarkeit spielt dabei keine
-- Rolle. Das ist derselbe Befund, den der Isolationstest in Migration 0011 an
-- `beleg` und `kostenposition` erbracht hat, und die Regel dazu ist ADR 0035.
--
-- Aufgebaut wie `kontoabdeckung_eigene` in Migration 0023, die dasselbe Feld
-- schon fuehrt: null ist erlaubt, ein Wert muss dem Nutzer gehoeren.
--
-- Die uebrigen Bedingungen sind unveraendert aus 0023 uebernommen. Eine Policy
-- laesst sich nicht ergaenzen, nur ersetzen; deshalb steht sie hier vollstaendig.

drop policy if exists kontoumsatz_eigener on kontoumsatz;

create policy kontoumsatz_eigener on kontoumsatz
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from bankkonto k
      where k.id = bankkonto_id and k.benutzer_id = auth.uid()
    )
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = auth.uid()
      )
    )
  );
