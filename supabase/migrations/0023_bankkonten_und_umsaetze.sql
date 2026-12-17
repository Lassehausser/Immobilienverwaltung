-- =============================================================================
-- Bankkonten, ihre Abdeckung und die Umsaetze
--
-- Nach ADR 0061. Die Tabellen tragen bewusst NICHTS vom Aggregator: keine
-- Zustimmungskennung, keinen Ablauf, keinen Status "verbunden". Der Anbieter
-- ist nicht gewaehlt, und diese Felder waeren heute erfunden und morgen anders
-- geschnitten. Sie kommen in einer eigenen Migration, wenn die Wahl gefallen
-- ist; nach Regel 4 ist das ohnehin der Weg.
--
-- Was hier steht, gilt fuer beide Herkuenfte. Ein hochgeladener Kontoauszug
-- erzeugt dieselben Zeilen wie ein spaeterer Abruf ueber die Schnittstelle —
-- nur `herkunft` unterscheidet sie. Deshalb ist dieser Teil ohne Nacharbeit
-- vorziehbar, und deshalb steht er hier vor der Anbieterwahl.
--
-- Die Felder sind aus CAMT.053 abgeleitet und nicht erfunden. Das ist der
-- ISO-20022-Auszug, den die Institute ausliefern und auf den die Aggregatoren
-- ihre eigenen Antworten abbilden. Wer dagegen baut, baut gegen dieselbe Norm,
-- die der Anbieter spaeter auch benutzt.
--
-- AGENTS.md Regel 1: Betraege sind Integer in Cent.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit. Der Test steht
-- in tests/isolation.test.ts und deckt alle drei Tabellen ab.
-- =============================================================================


-- 1. Das Konto ----------------------------------------------------------------
--
-- Die IBAN steht nur maskiert da. ADR 0061 B6 verlangt, dass die vollstaendige
-- IBAN die Oberflaeche nie erreicht; sie hier gar nicht erst zu speichern ist
-- die schaerfere und die einfachere Fassung. Fuer die Zuordnung eines Umsatzes
-- zu einem Konto wird sie nicht gebraucht — dafuer gibt es den Fremdschluessel.
--
-- `bezeichnung` ist die Beschriftung des Vermieters, nicht die der Bank:
-- "Mietkonto", nicht "Girokonto 3".

create table bankkonto (
  id            uuid primary key default gen_random_uuid(),
  benutzer_id   uuid not null references profil(id) on delete cascade,

  bezeichnung   text not null,
  iban_maskiert text not null,

  erstellt_am   timestamptz not null default now()
);


-- 2. Welcher Zeitraum abgedeckt ist -------------------------------------------
--
-- Eine eigene Tabelle und nicht zwei Datumsspalten am Konto. Der Unterschied
-- ist kein Schoenheitsfehler, sondern die Richtigkeit einer Abrechnung.
--
-- Der Vermieter laedt einen Auszug fuer Januar bis Maerz hoch und spaeter einen
-- fuer Juli bis September. Zwei Spalten am Konto haetten danach den 01.01. und
-- den 30.09. stehen — und die Software haette April bis Juni fuer abgedeckt
-- gehalten, obwohl fuer diese Monate nichts vorliegt. Die Abrechnung waere
-- durchgelaufen, mit fehlenden Zahlungen und ohne Hinweis. Genau das schliesst
-- ADR 0061 C9 aus: eine Abrechnung, deren Zeitraum eine Luecke enthaelt,
-- rechnet nicht still weiter.
--
-- Abdeckung ist damit eine Menge von Zeitraeumen und keine Spanne. Je Import
-- eine Zeile, und die Luecke ist, was zwischen ihnen fehlt.
--
-- Keine Ueberlappungspruefung: zwei Auszuege duerfen sich ueberlappen, das ist
-- beim Nachreichen der Normalfall. Doppelte Umsaetze faengt die Eindeutigkeit
-- unten ab, nicht diese Tabelle.

create table kontoabdeckung (
  id           uuid primary key default gen_random_uuid(),
  benutzer_id  uuid not null references profil(id) on delete cascade,
  bankkonto_id uuid not null references bankkonto(id) on delete cascade,

  von          date not null,
  bis          date not null,

  -- Der Beleg, aus dem dieser Zeitraum stammt, wenn er aus einer Datei kam.
  -- Null bei einem Abruf ueber die Schnittstelle, den es noch nicht gibt.
  beleg_id     uuid references beleg(id) on delete set null,

  erstellt_am  timestamptz not null default now(),

  constraint abdeckung_bis_nach_von check (bis >= von)
);


-- 3. Der einzelne Umsatz ------------------------------------------------------
--
-- `betrag_cent` ist vorzeichenbehaftet: Eingaenge positiv, Ausgaenge negativ.
-- Kein check auf "groesser null" — ein Kontoauszug fuehrt beides, und eine
-- Mietzahlung ist nicht die einzige Zeile darauf.
--
-- `buchungstag` und `wertstellung` sind in CAMT.053 zwei verschiedene Angaben
-- (BookgDt und ValDt) und werden hier auch getrennt gefuehrt. Welcher von
-- beiden fuer die Abrechnung zaehlt, entscheidet die Fachlogik und nicht das
-- Schema; die Frage haengt am Abfluss- oder Leistungsprinzip.
--
-- `waehrung` steht da, obwohl bei dieser Zielgruppe immer EUR drinsteht. Der
-- Auszug liefert das Feld, und eine Angabe beim Einlesen wegzuwerfen ist
-- schlechter als eine Spalte, die selten etwas anderes traegt.
--
-- `quelle_kennung` ist die Kennung, die die Quelle vergibt: in CAMT.053 die
-- AcctSvcrRef oder die EndToEndId, bei einem Aggregator dessen eigene. Sie ist
-- der Grund fuer die Eindeutigkeit unten: Institute schreiben eine vorgemerkte
-- Buchung spaeter um, und derselbe Umsatz kommt beim naechsten Auszug erneut.
-- Ohne diese Bedingung stuende er zweimal da und die Summe waere doppelt.
--
-- not null und nicht optional: ein Umsatz ohne stabile Kennung laesst sich
-- nicht wiedererkennen. Liefert eine Quelle keine, bildet der Einleser eine
-- aus den Feldern der Zeile — das ist seine Aufgabe und nicht die des Schemas,
-- aber die Spalte zwingt ihn dazu, sich das zu ueberlegen.

create type umsatzherkunft as enum ('datei', 'schnittstelle');

create table kontoumsatz (
  id               uuid primary key default gen_random_uuid(),
  benutzer_id      uuid not null references profil(id) on delete cascade,
  bankkonto_id     uuid not null references bankkonto(id) on delete cascade,

  buchungstag      date not null,
  wertstellung     date,

  betrag_cent      bigint not null,
  waehrung         text not null default 'EUR',

  verwendungszweck text,
  gegenpartei_name text,
  gegenpartei_iban text,

  herkunft         umsatzherkunft not null,
  quelle_kennung   text not null,

  erstellt_am      timestamptz not null default now(),

  constraint umsatz_kennung_je_konto unique (bankkonto_id, quelle_kennung)
);


-- 4. Zugriffsschutz -----------------------------------------------------------
--
-- AGENTS.md Regel 6. Ohne diese Zeilen liegen die Tabellen offen, und
-- scripts/pruefe-rls.mjs bricht ab.

alter table bankkonto     enable row level security;
alter table kontoabdeckung enable row level security;
alter table kontoumsatz   enable row level security;


-- 5. Zugriffsregeln -----------------------------------------------------------
--
-- Alle drei fuehren benutzer_id direkt mit, wie ADR 0010 es verlangt. Der
-- Lesefall ist damit derselbe wie bei objekt_eigene aus 0001, ohne Join.
--
-- Der Schreibfall prueft zusaetzlich die Elternzeile, nach ADR 0035 und dem
-- Befund aus Migration 0011: Postgres prueft Fremdschluessel mit umgangener
-- Zugriffsregel, ein Fremdschluessel schuetzt hier also nichts. Ohne die
-- Unterabfrage koennte Nutzer B eine eigene Umsatzzeile an das Konto von
-- Nutzer A haengen — mit korrekt gefuellter benutzer_id, und die Regel saehe
-- nichts Falsches.
--
-- "for all" wie ueberall sonst. Die Aufteilung nach Operation ist Punkt 2 aus
-- ADR 0007 und dort weiterhin offen.

drop policy if exists bankkonto_eigenes on bankkonto;

create policy bankkonto_eigenes on bankkonto
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

drop policy if exists kontoabdeckung_eigene on kontoabdeckung;

create policy kontoabdeckung_eigene on kontoabdeckung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from bankkonto k
      where k.id = bankkonto_id and k.benutzer_id = auth.uid()
    )
    -- beleg_id ist optional. Steht eine drin, muss sie dem Nutzer gehoeren:
    -- sonst liesse sich die eigene Abdeckung an einen fremden Beleg haengen
    -- und verriete ueber dessen Existenz mehr, als sie soll.
    and (
      beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = beleg_id and b.benutzer_id = auth.uid()
      )
    )
  );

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
  );
