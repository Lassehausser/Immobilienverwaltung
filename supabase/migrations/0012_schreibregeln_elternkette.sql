-- =============================================================================
-- Die Schreibluecke schliessen: Elternpruefung fuer die bestehenden Regeln
--
-- Anlass: ADR 0035. Beim Bau der Belegablage hat der Isolationstest gezeigt,
-- dass "with check (benutzer_id = auth.uid())" nicht verhindert, dass ein
-- Nutzer eine eigene Zeile an fremden Bestand haengt. Fremdschluessel werden
-- von Postgres intern mit umgangener Zugriffsregel geprueft; die Unsichtbarkeit
-- der fremden Zeile hilft dabei nicht.
--
-- Migration 0011 hat das fuer beleg und kostenposition berichtigt. Zwei
-- bestehende Tabellen tragen die Luecke weiter:
--
--   kostenposition_einheit  (0008)  haengt an kostenposition und einheit
--   vorauszahlung_zeitraum  (0010)  haengt an mietverhaeltnis
--
-- Beide Tests dazu sind heute gruen, aber nicht wegen der Zugriffsregel. Sie
-- treffen vorher eine andere Bedingung: bei kostenposition_einheit die
-- unique-Bedingung auf (kostenposition_id, einheit_id), bei
-- vorauszahlung_zeitraum den Exclusion-Constraint auf
-- (mietverhaeltnis_id, gueltigkeit). Beide waeren auch bei "with check (true)"
-- gruen und konnten nie rot werden. Diese Migration kommt deshalb zusammen mit
-- umgebauten Tests, die die Bedingungen nicht mehr auf dem Weg treffen.
--
-- Der Umfang ist groesser als die zwei Tabellen, und das ist keine Ausweitung,
-- sondern die Bedingung. Eine Unterabfrage laeuft selbst unter Row Level
-- Security: sie sieht nur, was der Nutzer sehen darf. Auf einer Tabelle mit
-- Security ohne Regel liefert sie deshalb immer null Zeilen und wuerde auch den
-- eigenen Schreibzugriff blockieren. Die Kette ueber
--
--   objekt -> einheit -> mietverhaeltnis -> vorauszahlung_zeitraum
--
-- traegt heute nur an ihrem Anfang eine Regel. Ohne einheit und
-- mietverhaeltnis ist vorauszahlung_zeitraum nicht zu berichtigen.
--
-- Das ist zugleich Punkt 1 aus ADR 0007 fuer diesen Zweig, dort als
-- "mechanisch" bezeichnet: beide Tabellen fuehren benutzer_id direkt mit und
-- folgen damit demselben Muster wie objekt_eigene aus 0001. Es ist nichts zu
-- erfinden.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0008 und 0010 nicht, sie traegt nach.
-- AGENTS.md Regel 6: jede Regel mit Isolationstest im selben Commit. Die Tests
-- stehen in tests/isolation.test.ts.
-- =============================================================================


-- 1. einheit ------------------------------------------------------------------
-- Erstes Glied ohne Regel. Elternteil ist objekt, das seit 0001 eine hat.

create policy einheit_eigene on einheit
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );


-- 2. mietverhaeltnis ----------------------------------------------------------
-- Elternteil ist einheit, das seine Regel eine Zeile weiter oben bekommt.
--
-- Diese Tabelle traegt Kaltmiete und Kaution. Nach ADR 0010 ist ein Leck
-- zwischen Vermietern ein meldepflichtiger Vorfall; hier haengt daran zusaetzlich,
-- was ein fremder Mieter monatlich zahlt.

create policy mietverhaeltnis_eigenes on mietverhaeltnis
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = auth.uid()
    )
  );


-- 3. vorauszahlung_zeitraum ---------------------------------------------------
-- Ersetzt vz_eigene aus 0010. using bleibt unveraendert, nur with check
-- bekommt die Elternpruefung.

drop policy if exists vz_eigene on vorauszahlung_zeitraum;

create policy vz_eigene on vorauszahlung_zeitraum
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid()
    )
  );


-- 4. kostenposition_einheit ---------------------------------------------------
-- Ersetzt kpe_eigene aus 0008. Zwei Eltern, beide werden geprueft:
-- kostenposition hat seit 0011 eine Regel, einheit seit dieser Migration.

drop policy if exists kpe_eigene on kostenposition_einheit;

create policy kpe_eigene on kostenposition_einheit
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from kostenposition kp
      where kp.id = kostenposition_id and kp.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from einheit e
      where e.id = einheit_id and e.benutzer_id = auth.uid()
    )
  );


-- 5. kostenposition, Nachtrag zu 0011 -----------------------------------------
-- 0011 hat den Verweis auf einheit ausdruecklich ungeprueft gelassen und den
-- Grund vermerkt: einheit hatte damals keine Regel. Seit Punkt 1 dieser
-- Migration hat es eine, damit ist die Luecke schliessbar.
--
-- einheit_id ist nur bei umlageschluessel = 'direktzuordnung' gesetzt und sonst
-- null; die Pruefung laesst null deshalb ausdruecklich durch.

drop policy if exists kostenposition_eigene on kostenposition;

create policy kostenposition_eigene on kostenposition
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = auth.uid()
      )
    )
  );
