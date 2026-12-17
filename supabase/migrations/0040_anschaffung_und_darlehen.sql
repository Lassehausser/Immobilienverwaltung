-- =============================================================================
-- Anschaffung und Darlehen: die Finanzierungsseite eines Hauses
--
-- Nach ADR 0109. Der Bereich "Finanzen" zeigt je Haus und ueber alle Haeuser,
-- was hereinkommt, was der Vermieter selbst traegt und was davon uebrig bleibt.
-- Einnahmen und Kosten stehen laengst im Schema (kaltmiete_zeitraum,
-- vorauszahlung_zeitraum, zahlung, kostenposition). Was fehlte, sind die zwei
-- Angaben, ohne die keine Rendite zu rechnen ist: was das Haus gekostet hat
-- und womit es bezahlt wurde.
--
-- Zwei Tabellen und keine Spalten an `objekt`:
--
--   `objekt` traegt heute ausschliesslich, was die Betriebskostenabrechnung
--   braucht, und ihr Eingabeformular ist Schritt 4 der Einrichtung. Kaufpreis
--   und Darlehen sind fuer die Abrechnung ohne Bedeutung und gehoeren nicht in
--   jenes Formular; sie werden im Bereich Finanzen erfasst, wo sie gebraucht
--   werden. Eine eigene Tabelle je Sache haelt die beiden Wege auseinander.
--
-- Was hier ausdruecklich NICHT steht: eine Rendite, ein Cashflow, ein
-- Zinsanteil. Alles Gerechnete entsteht beim Lesen aus lib/finanzen/ und wird
-- nicht gespeichert — dieselbe Wahl wie bei der Abrechnung vor dem Festhalten
-- (ADR 0047). Eine gespeicherte Kennzahl veraltet mit der naechsten Mietstufe,
-- ohne dass jemand es merkt.
--
-- AGENTS.md Regel 1: Betraege sind Integer in Cent. Auch der Zinssatz ist eine
-- ganze Zahl, in Hundertstel Prozent: 3,25 % stehen als 325.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit. Der Test steht
-- in tests/isolation.test.ts und deckt beide Tabellen ab.
-- =============================================================================


-- 1. Die Anschaffung ------------------------------------------------------------
--
-- Eine Zeile je Haus, oder keine. `unique (objekt_id)` und nicht eine Spalte
-- an `objekt`: siehe oben. Ein Haus wird einmal gekauft; wer es verkauft und
-- neu kauft, hat ein neues Objekt.
--
-- `nebenkosten_cent` sind die Erwerbsnebenkosten — Grunderwerbsteuer, Notar,
-- Grundbuch, Makler — als eine Summe. Getrennt gefuehrt wuerden sie in vier
-- Feldern abgefragt, die der Vermieter aus vier Rechnungen zusammensuchen
-- muesste; fuer die Nettomietrendite zaehlt allein die Summe.
--
-- `gekauft_am` darf fehlen: wer das Haus geerbt hat oder das Datum nicht zur
-- Hand hat, soll trotzdem eine Rendite sehen. Der Kaufpreis dagegen ist
-- Pflicht, weil ohne ihn nichts zu rechnen ist — eine Zeile ohne Kaufpreis
-- waere dieselbe Auskunft wie keine Zeile.

create table anschaffung (
  id              uuid primary key default gen_random_uuid(),
  benutzer_id     uuid not null references profil(id) on delete cascade,
  objekt_id       uuid not null references objekt(id) on delete cascade,

  kaufpreis_cent  bigint not null,
  nebenkosten_cent bigint not null default 0,
  gekauft_am      date,

  erstellt_am     timestamptz not null default now(),

  constraint an_je_objekt_einmal unique (objekt_id),
  constraint an_kaufpreis_positiv check (kaufpreis_cent > 0),
  constraint an_nebenkosten_nicht_negativ check (nebenkosten_cent >= 0)
);

comment on table anschaffung is
  'Was ein Haus gekostet hat: Kaufpreis und Erwerbsnebenkosten in Cent. '
  'Eine Zeile je Haus. Grundlage fuer Brutto- und Nettomietrendite (ADR 0109).';

comment on column anschaffung.nebenkosten_cent is
  'Grunderwerbsteuer, Notar, Grundbuch und Makler als eine Summe.';


-- 2. Die Darlehen ---------------------------------------------------------------
--
-- Beliebig viele je Haus; zwei Darlehen bei zwei Banken sind der Normalfall
-- bei einer Finanzierung mit KfW-Anteil.
--
-- Welche Angaben, und warum genau diese: Der Vermieter hat den Darlehensvertrag
-- und die letzte Jahresmitteilung der Bank. Darauf stehen Darlehenssumme,
-- Auszahlungstag, Sollzins, monatliche Rate, Ende der Zinsbindung — und die
-- Restschuld zu einem Stichtag. Genau diese sechs werden erfasst, in der Form,
-- in der sie auf dem Blatt stehen.
--
-- Die Restschuld mit Stichtag ist der Anker der Rechnung. Aus Summe, Zins und
-- Rate liesse sie sich zwar hochrechnen, aber jede Sondertilgung und jede
-- Ratenaenderung der Vergangenheit liefe daran vorbei. Die Bank kennt den
-- wahren Stand; der Vermieter traegt ihn ein, und lib/finanzen/ rechnet von
-- diesem Tag aus vorwaerts und rueckwaerts. Ein neuer Stichtag jedes Jahr ist
-- die einzige Pflege, die ein Darlehen braucht.
--
-- Kein Tilgungssatz: er ist eine Angabe zum ersten Jahr und aendert sich mit
-- jeder Rate. Was die Bank abbucht, ist die Rate, und aus Rate und Zins folgt
-- die Tilgung. Wer nur den Tilgungssatz kennt, rechnet die Rate einmal aus.
--
-- Der Zins steht in Hundertstel Prozent als ganze Zahl (Regel 1). 3,25 % sind
-- 325; die Grenze 10000 sind 100 %.

create table darlehen (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  objekt_id           uuid not null references objekt(id) on delete cascade,

  bezeichnung         text not null,
  darlehenssumme_cent bigint not null,
  auszahlung_am       date not null,
  zins_hundertstel    integer not null,
  rate_monat_cent     bigint not null,

  restschuld_cent     bigint not null,
  restschuld_am       date not null,

  zinsbindung_bis     date,

  erstellt_am         timestamptz not null default now(),

  constraint da_bezeichnung_nicht_leer check (btrim(bezeichnung) <> ''),
  constraint da_summe_positiv check (darlehenssumme_cent > 0),
  constraint da_zins_in_spanne check (zins_hundertstel between 0 and 10000),
  constraint da_rate_nicht_negativ check (rate_monat_cent >= 0),
  constraint da_restschuld_in_spanne check (
    restschuld_cent >= 0 and restschuld_cent <= darlehenssumme_cent
  ),
  constraint da_stichtag_nach_auszahlung check (restschuld_am >= auszahlung_am)
);

comment on table darlehen is
  'Ein Darlehen auf ein Haus, wie es im Vertrag und auf der Jahresmitteilung '
  'der Bank steht. Zins und Tilgung je Jahr rechnet lib/finanzen/ aus der '
  'Restschuld zum Stichtag; gespeichert wird keine Kennzahl (ADR 0109).';

comment on column darlehen.zins_hundertstel is
  'Sollzins in Hundertstel Prozent: 3,25 % stehen als 325.';

comment on column darlehen.restschuld_am is
  'Der Tag, fuer den restschuld_cent gilt, meist der 31.12. der letzten '
  'Jahresmitteilung. Von hier aus wird vorwaerts und rueckwaerts gerechnet.';

create index on darlehen (objekt_id);


-- 3. Row Level Security -------------------------------------------------------
--
-- AGENTS.md Regel 6. Ohne diese Zeilen liegen die Tabellen offen, und
-- scripts/pruefe-rls.mjs bricht ab.

alter table anschaffung enable row level security;
alter table darlehen    enable row level security;


-- 4. Zugriffsregeln -----------------------------------------------------------
--
-- Beide fuehren benutzer_id direkt mit (ADR 0010). Der Schreibfall prueft den
-- Elternteil ausdruecklich, nach ADR 0035: Postgres wertet Fremdschluessel mit
-- umgangener Zugriffsregel aus, und "with check (benutzer_id = auth.uid())"
-- allein hinderte Nutzer B nicht daran, seinen Kaufpreis an das Haus von A zu
-- haengen — er saehe das Haus nicht, aber die Zeile stuende da.
--
-- "for all" wie ueberall sonst; die Aufteilung nach Operation ist Punkt 2 aus
-- ADR 0007 und dort weiterhin offen.

drop policy if exists anschaffung_eigene on anschaffung;

create policy anschaffung_eigene on anschaffung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );

drop policy if exists darlehen_eigene on darlehen;

create policy darlehen_eigene on darlehen
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );
