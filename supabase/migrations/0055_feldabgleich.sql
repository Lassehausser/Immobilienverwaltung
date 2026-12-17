-- =============================================================================
-- Der Feldabgleich: was gelesen wurde, was der Vermieter daraus gemacht hat
--
-- Nach ADR 0173. Bis heute verschwand beim Uebernehmen eines gelesenen
-- Blattes die Auskunft, die am meisten wert ist: ob der Vermieter einen
-- gelesenen Wert stehen liess, berichtigte, ein leeres Feld ausfuellte oder
-- einen gelesenen Wert loeschte. Uebrig blieb allein das Ergebnis in
-- `mietverhaeltnis`, `eigene_abrechnung` oder `beleg` -- und dem sieht
-- niemand mehr an, was das Modell vorher gesagt hatte.
--
-- Diese Tabelle haelt je Feld beides nebeneinander, dazu die Sicherheit, mit
-- der das Feld gelesen wurde, und die Stelle auf dem Blatt. Damit laesst sich
-- spaeter nachsehen, wo das Modell falsch lag, wie sicher es sich dabei war,
-- und ab welcher Sicherheit ein Wert dem Vermieter ueberhaupt vorgelegt
-- werden sollte. Die Schwelle `SCHWELLE_KLAR` in lib/vertrag.ts ist gesetzt
-- und nicht gemessen (ADR 0037, 0042, 0091); hier entsteht das Material, an
-- dem sie gemessen werden kann.
--
-- **Eine Zeile je Feld und Uebernahme, auch fuer unveraenderte Felder.** Ein
-- stehengelassener Wert ist ein Messpunkt: das Modell hatte mit dieser
-- Sicherheit recht. Nur Berichtigungen aufzuschreiben hiesse, die halbe
-- Verteilung wegzuwerfen.
--
-- **Getrennt von `protokoll`.** Das Protokoll traegt Handlungen und ein freies
-- JSON; hier sind es Messwerte mit festen Spalten, die sich mit einer
-- Abfrage auswerten lassen sollen -- "alle Felder unter 0,9, die stehen
-- blieben". Ein Feld im JSON des Protokolls waere dafuer der falsche Ort.
--
-- **Getrennt von `beleg_extraktion`.** Die Extraktion sagt, was gelesen wurde,
-- und aendert sich nicht mehr. Der Abgleich entsteht spaeter, bei der
-- Uebernahme, und kann je Extraktion mehrfach entstehen: Bestaetigung
-- zurueckgenommen, erneut uebernommen. `extraktion_id` haelt die Verbindung.
--
-- Wie beim Protokoll gibt es nur `select` und `insert`: ein Messwert, der sich
-- nachtraeglich aendern laesst, ist keiner.
--
-- AGENTS.md Regel 6: Zugriffsregel unten, Isolationstest in
-- tests/isolation.test.ts, Abschnitt "Feldabgleich", im selben Commit.
-- =============================================================================

create table feldabgleich (
  id              uuid primary key default gen_random_uuid(),
  benutzer_id     uuid not null references profil(id) on delete cascade,

  -- Der Kopf des Dokuments (ADR 0088), nicht die einzelne Seite.
  beleg_id        uuid not null references beleg(id) on delete cascade,

  -- Die Lesung, gegen die verglichen wurde. Freiwillig: faellt die
  -- Extraktion, bleibt der Abgleich als Messwert stehen.
  extraktion_id   uuid references beleg_extraktion(id) on delete set null,

  -- Welcher Fragebogen gelesen hat: mietvertrag, eigene_abrechnung,
  -- rechnung. Die Liste fuehrt lib/beleg/weiche.ts als Typ Lesebogen und
  -- wird hier bewusst nicht als Bedingung wiederholt (wie `herkunft` in
  -- 0013): zwei Listen an zwei Orten laufen auseinander.
  bogen           text not null,

  -- Das Feld, so benannt, wie der Vermieter es gesehen hat: der Name im
  -- Vorschlag (`kaltmiete_cent`, `objekt_plz`, `zeitraum_von`).
  feld            text not null,

  -- Drei Werte als Text, weil ein Feld Betrag, Datum oder Name sein kann.
  -- Betraege stehen in Cent, Flaechen in Hundertstel, Daten als JJJJ-MM-TT:
  -- dieselbe Form wie im Vorschlag, damit ein Vergleich ein Zeichenvergleich
  -- ist.
  --
  --   gelesen        was das Modell zu diesem Feld gesagt hat. Null: nichts.
  --   vorgeschlagen  was dem Vermieter vorgelegt wurde. Heute stets gleich
  --                  `gelesen`; die Spalte steht fuer den Tag, an dem ein
  --                  schwach gelesener Wert zurueckgehalten wird.
  --   eingegeben     was der Vermieter uebernommen hat. Null: leer gelassen.
  gelesen         text,
  vorgeschlagen   text,
  eingegeben      text,

  -- Was daraus geworden ist, gemessen an `vorgeschlagen`:
  --   bestaetigt   stehen gelassen
  --   korrigiert   durch einen anderen Wert ersetzt
  --   ergaenzt     war leer und wurde ausgefuellt
  --   geleert      war gefuellt und wurde geloescht
  ausgang         text not null,

  -- Die kleinste Wortsicherheit an der Fundstelle des Feldes, 0 bis 1
  -- (lib/beleg/verankerung.ts). Null heisst keine Aussage: nicht gelesen,
  -- nicht wiedergefunden, oder ein Blatt ohne Textschicht.
  sicherheit      numeric(4,3),

  -- Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde.
  verankert       boolean not null default false,

  -- Wo der Wert auf dem Blatt steht: Fundstelle aus lib/beleg/bloecke.ts
  -- (Seite, Kasten in Prozent, Sicherheit des ganzen Blockes, Blocktext).
  -- Null, wenn kein Rahmen zu bilden war.
  fundstelle      jsonb,

  erstellt_am     timestamptz not null default now(),

  constraint feldabgleich_ausgang_bekannt check (ausgang in (
    'bestaetigt', 'korrigiert', 'ergaenzt', 'geleert'
  )),
  constraint feldabgleich_sicherheit_im_bereich check (
    sicherheit is null or (sicherheit >= 0 and sicherheit <= 1)
  )
);

-- Gelesen wird je Dokument ("was habe ich an diesem Blatt berichtigt") und
-- quer ueber alle ("alle Felder unter einer Sicherheit"). Der erste Weg
-- braucht den Index, der zweite ist eine Auswertung und darf laufen.
create index feldabgleich_je_beleg on feldabgleich (beleg_id, erstellt_am);

alter table feldabgleich enable row level security;

-- Nur lesen und einfuegen, nie aendern oder loeschen -- wie beim Protokoll
-- (0026). `with check` prueft zusaetzlich den Elternschluessel, aus demselben
-- Grund wie in 0013: Postgres prueft Fremdschluessel mit umgangener
-- Zugriffsregel, und ohne die Unterabfrage koennte B einen Abgleich an den
-- Beleg von A haengen.
create policy feldabgleich_eigene_lesen on feldabgleich
  for select
  using (benutzer_id = auth.uid());

create policy feldabgleich_eigene_schreiben on feldabgleich
  for insert
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = auth.uid()
    )
  );

comment on table feldabgleich is
  'Je gelesenem Feld und Uebernahme: was das Modell gelesen hat, was dem '
  'Vermieter vorgelegt wurde, was er uebernommen hat, wie sicher das Feld '
  'gelesen war und wo es auf dem Blatt steht. Auch unveraenderte Felder, '
  'als Messpunkt. Nur einfuegen und lesen. Geschrieben aus lib/server/'
  'feldabgleich.ts bei jeder Uebernahme. ADR 0173.';

comment on column feldabgleich.ausgang is
  'bestaetigt, korrigiert, ergaenzt oder geleert -- gemessen an vorgeschlagen.';

comment on column feldabgleich.sicherheit is
  'Kleinste Wortsicherheit an der Fundstelle des Feldes, 0 bis 1. Null: keine '
  'Aussage. Steht NEBEN beleg_extraktion.konfidenz und misst etwas anderes '
  '(ADR 0042).';
