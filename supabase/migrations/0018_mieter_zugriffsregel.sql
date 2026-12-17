-- =============================================================================
-- Der Mieter bekommt seine Zugriffsregel.
--
-- `mieter` stand seit 0001 mit Row Level Security und ohne Regel da und
-- lieferte damit jede Abfrage als null Zeilen — der sichere Ausgangszustand
-- nach ADR 0007. Eine von vier verbliebenen; die uebrigen drei (`zaehler`,
-- `zaehlerstand`, `zahlung`) bleiben, wie sie sind.
--
-- Anlass: die Einrichtung fragt seit dem 2026-09-07 Vor- und Nachname des
-- Hauptmieters als Pflichtfeld ab, getrennt gefuehrt, weil diese Tabelle es so
-- fuehrt. Beim Verbinden laeuft das in genau diese Tabelle, und ohne Regel
-- scheitert jeder Schreibversuch.
--
-- **Die Regel ist nicht die Erlaubnis, echte Namen einzutragen.** ADR 0016
-- fuehrt drei Stufen, und Stufe B verlangt vor echten Personennamen zwei
-- Dinge: die Storage-Policies (stehen seit 0011) und eine automatische
-- Sicherung mit einem einmal tatsaechlich durchgefuehrten Ruecksprung (steht
-- nicht). Bis dahin stehen in der Uebungsdatenbank erfundene Namen. Das ist
-- eine Verhaltensregel und keine, die eine Migration durchsetzen koennte:
-- ob "Maria Schulz" erfunden ist, sieht die Datenbank nicht.
--
-- Muster wie in 0011, 0012 und 0014: `using` prueft die eigene Spalte,
-- `with check` zusaetzlich den Elternschluessel. `mieter` hat keinen Elternteil
-- ausser `profil`, deshalb bleibt es bei der eigenen Spalte — wie bei `objekt`.
--
-- **Die Verknuepfungstabelle bekommt eine zweite Haelfte.** `mvm_eigene` steht
-- seit 0001 und prueft nur das Mietverhaeltnis. Bei `for all` ohne eigenes
-- `with check` nimmt Postgres den `using`-Ausdruck auch fuer das Schreiben —
-- die Seite des Mieters wird also nirgends geprueft.
--
-- Solange niemand in diese Tabelle schrieb, war das folgenlos. Mit dem
-- Anlegen eines Mietverhaeltnisses ueber den Server wird daraus zweierlei:
-- B koennte den Mieter von A an sein eigenes Mietverhaeltnis haengen, und B
-- koennte durch Ausprobieren feststellen, ob eine Kennung ein Mieter ist —
-- der Fremdschluessel wird intern mit umgangener Zugriffsregel geprueft, also
-- unterscheidet sich "gibt es nicht" von "gehoert einem anderen".
--
-- Dieselbe Klasse wie in 0011 und 0012, dort schon einmal gefunden und
-- begruendet. Hier fehlte sie, weil die Tabelle bis heute leer war.
--
-- AGENTS.md Regel 6: Zugriffsregel und Isolationstest im selben Commit. Der
-- Test steht in tests/isolation.test.ts.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

drop policy if exists mieter_eigene on mieter;

create policy mieter_eigene on mieter
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

drop policy if exists mvm_eigene on mietverhaeltnis_mieter;

create policy mvm_eigene on mietverhaeltnis_mieter
  for all
  using (
    exists (select 1 from mietverhaeltnis m
            where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid())
  )
  with check (
    exists (select 1 from mietverhaeltnis m
            where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid())
    and exists (select 1 from mieter p
                where p.id = mieter_id and p.benutzer_id = auth.uid())
  );

comment on table mieter is
  'Personenbezogene Daten. Bis Stufe B aus ADR 0016 stehen hier ausschliesslich '
  'erfundene Namen: die Bedingung ist eine automatische Sicherung mit einmal '
  'geuebtem Ruecksprung, und die steht noch aus.';
