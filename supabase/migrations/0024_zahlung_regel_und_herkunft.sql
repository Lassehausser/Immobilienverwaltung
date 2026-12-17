-- =============================================================================
-- zahlung bekommt ihre Zugriffsregel und sagt, woher ein Betrag stammt
--
-- ADR 0007 legt die Reihenfolge fest: eine Regel entsteht "nicht vorab,
-- sondern beim ersten echten Zugriffspfad, dann jeweils mit Isolationstest im
-- selben Commit". Fuer `zahlung` ist dieser Pfad jetzt da. Die Oberflaeche
-- traegt die Zahlungen je Einheit bis heute von Hand ein; mit den Umsaetzen aus
-- Migration 0023 entsteht der zweite Weg, und beide schreiben hierher.
--
-- Damit bleiben nach dieser Migration drei Tabellen ohne Regel: mieter,
-- zaehler und zaehlerstand. Sie liefern weiter null Zeilen und bekommen ihre
-- Regel, wenn ihr eigener Zugriffspfad entsteht.
--
-- AGENTS.md Regel 4: neue Datei. Regel 6: Regel und Isolationstest im selben
-- Commit.
-- =============================================================================


-- 1. Woher ein Betrag stammt --------------------------------------------------
--
-- Die Oberflaeche fuehrt in ihrem Datenvertrag ein Feld `quelle` mit den Werten
-- "vermieter" und "bank" und zeigt es dem Vermieter an. Bis heute hat es keine
-- Spalte; die Angabe war eine Zusage der Oberflaeche an sich selbst.
--
-- Der Wert heisst hier `kontoumsatz` und nicht `bank`. Der Unterschied ist
-- keine Wortwahl: ein Betrag aus einem hochgeladenen Auszug und einer aus einem
-- spaeteren Abruf ueber die Schnittstelle sind beide "aus der Bank", und beide
-- sind derselbe Fall — sie stammen aus einer Umsatzzeile statt aus einer
-- Eingabe. Ob diese Zeile aus einer Datei oder aus einer Schnittstelle kam,
-- steht an `kontoumsatz.herkunft` und wird hier nicht ein zweites Mal gefuehrt.

create type zahlungsherkunft as enum ('vermieter', 'kontoumsatz');

-- Vorbelegung "vermieter": alles, was heute in der Tabelle steht oder ohne
-- Angabe hineingeschrieben wird, ist eine Eingabe des Vermieters. Das ist der
-- Zustand vor dieser Migration und bleibt richtig.
alter table zahlung add column herkunft zahlungsherkunft not null default 'vermieter';

-- Die Umsatzzeile, aus der der Betrag stammt. Null bei einer Eingabe.
--
-- Ein Fremdschluessel und nicht nur das Merkmal oben, weil ADR 0061 C6 die
-- Nachweisfuehrung verlangt: bei einem Streit ueber eine Zahlung muss sich die
-- Zeile zuruekverfolgen lassen, aus der sie entstanden ist.
--
-- `on delete set null` und nicht `cascade`: verschwindet der Umsatz, war die
-- Zahlung trotzdem da. Sie zu loeschen, weil ihre Herkunft geloescht wurde,
-- waere Datenverlust an der falschen Stelle.
alter table zahlung add column kontoumsatz_id uuid references kontoumsatz(id) on delete set null;

-- Die beiden Angaben duerfen sich nicht widersprechen. Ohne diese Bedingung
-- stuende irgendwann eine Zahlung mit herkunft "kontoumsatz" und ohne Umsatz
-- da, und niemand koennte sagen, ob der Umsatz fehlt oder das Merkmal falsch
-- gesetzt wurde.
alter table zahlung add constraint zahlung_herkunft_passt_zum_umsatz check (
  (herkunft = 'kontoumsatz' and kontoumsatz_id is not null)
  or (herkunft = 'vermieter' and kontoumsatz_id is null)
);


-- 2. Zugriffsregel ------------------------------------------------------------
--
-- Row Level Security ist seit 0001 eingeschaltet, die Regel fehlte. Die Tabelle
-- lieferte damit null Zeilen — der sichere Ausgangszustand aus ADR 0007.
--
-- Der Schreibfall prueft die Elternzeilen nach ADR 0035. `mietverhaeltnis` hat
-- seit 0001 eine eigene Regel, die Unterabfrage laeuft also nicht ins Leere;
-- bei `einheit` war das in Migration 0011 noch anders und der Grund, warum sie
-- dort ausgelassen wurde.
--
-- kontoumsatz wird mitgeprueft, wenn eine Kennung drinsteht. Sonst liesse sich
-- die eigene Zahlung an einen fremden Umsatz haengen.

drop policy if exists zahlung_eigene on zahlung;

create policy zahlung_eigene on zahlung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis m
      where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid()
    )
    and (
      kontoumsatz_id is null
      or exists (
        select 1 from kontoumsatz u
        where u.id = kontoumsatz_id and u.benutzer_id = auth.uid()
      )
    )
  );
