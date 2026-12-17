-- Die Personenzahl bekommt ihre Zugriffsregel.
--
-- Sie stand seit 0001 mit Row Level Security und ohne Regel da und lieferte
-- damit jede Abfrage als null Zeilen — der sichere Ausgangszustand nach
-- ADR 0007. Solange nur der Browser rechnete, ist das niemandem aufgefallen:
-- die Zahlen lagen im localStorage.
--
-- Mit ADR 0047 rechnet der Server aus Datenbankzeilen, und dort fehlt der
-- Umlageschluessel "personen" vollstaendig, ohne dass irgendetwas kaputtgeht.
-- Die Abrechnung waere einfach ohne Personenzahl gelaufen. Aufgefallen ist es
-- erst, weil tests/abrechnung-server.test.ts Referenzfall 1 gegen den Golden
-- Test haelt und dabei keine_personenzahl gemeldet hat.
--
-- Muster wie in 0011 und 0012: using prueft die eigene Spalte, with check
-- zusaetzlich den Elternschluessel. Postgres prueft Fremdschluessel intern mit
-- umgangener Zugriffsregel.
--
-- Das ist Punkt 2 aus ADR 0007, fuer diese eine Tabelle. Die uebrigen sechs
-- ohne Regel bleiben, wie sie sind.

drop policy if exists personenzahl_eigene on personenzahl_zeitraum;

create policy personenzahl_eigene on personenzahl_zeitraum
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid()
    )
  );
