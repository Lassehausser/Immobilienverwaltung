-- =============================================================================
-- Kaltmiete als Zeitreihe, Bankverbindung am Mieter
--
-- Anlass: der Mietvertrag wird gelesen (ADR 0072), und dabei sind zwei
-- Abweichungen zwischen Schema und Wirklichkeit aufgefallen.
--
-- 1. kaltmiete_zeitraum
--    mietverhaeltnis traegt genau einen Mietbetrag. Eine Mieterhoehung nach
--    § 558 BGB waehrend eines laufenden Mietverhaeltnisses gilt damit
--    rueckwirkend fuer die ganze Zeit. Genau dieselbe Ueberlegung hat in
--    Migration 0010 die Vorauszahlung zur Zeitreihe gemacht, und dort steht
--    der Satz, um den es geht: "Die Abrechnung waere still falsch."
--
--    Bei der Kaltmiete ist der Schaden ein anderer als bei der Vorauszahlung.
--    Sie geht in keine Betriebskostenabrechnung ein -- Miete ist keine
--    Betriebskosten. Sie traegt den Abgleich der Zahlungseingaenge: wer
--    wissen will, ob ein Mieter im Rueckstand ist, braucht die Miete, die im
--    fraglichen Monat galt, und nicht die von heute.
--
-- 2. mieter.iban
--    Ein Zahlungseingang traegt einen Betrag, ein Datum und die IBAN des
--    Absenders. Ohne sie ist er keiner Wohnung zuzuordnen; der
--    Verwendungszweck taugt dafuer nicht, weil ihn der Mieter schreibt.
--    Steht auf vielen Mietvertraegen und wird seit ADR 0072 mitgelesen.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 und 0010 nicht, sie traegt nach.
-- AGENTS.md Regel 6: neue Tabelle heisst Policy und Isolationstest im selben
-- Commit. Beides ist enthalten, der Test in tests/isolation.test.ts.
-- =============================================================================

-- 1 ---------------------------------------------------------------------------
-- Aufbau wie vorauszahlung_zeitraum aus Migration 0010, bis auf den Betrag.
-- Zwei Tabellen und nicht eine, obwohl eine Mieterhoehung oft beides zugleich
-- aendert: die Anlaesse sind verschieden. Die Miete steigt nach § 558 BGB oder
-- einer Staffel, die Vorauszahlung nach einer Abrechnung. Sie in eine Tabelle
-- zu legen hiesse, bei jeder Aenderung des einen den anderen Wert mitschreiben
-- zu muessen.
--
-- benutzer_id wird nach ADR 0010 direkt mitgefuehrt, obwohl sie ueber
-- mietverhaeltnis herleitbar waere. Das erlaubt eine Policy ohne Join.
create table kaltmiete_zeitraum (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,

  gueltig_ab          date not null,
  gueltig_bis         date,          -- null = bis zum Ende des Mietverhaeltnisses

  betrag_cent         bigint not null default 0,

  gueltigkeit         daterange generated always as (
                        daterange(gueltig_ab, gueltig_bis, '[]')
                      ) stored,

  erstellt_am         timestamptz not null default now(),

  constraint km_bis_nach_ab check (gueltig_bis is null or gueltig_bis >= gueltig_ab),
  constraint km_nicht_negativ check (betrag_cent >= 0),

  -- Zwei Mieten fuer denselben Tag waeren nicht aufloesbar.
  constraint km_keine_ueberlappung exclude using gist (
    mietverhaeltnis_id with =,
    gueltigkeit with &&
  )
);

comment on table kaltmiete_zeitraum is
  'Kaltmiete ab einem Stichtag. Zeitreihe, weil die Miete waehrend eines '
  'laufenden Mietverhaeltnisses erhoeht werden kann und der neue Betrag dann '
  'nicht rueckwirkend gilt. Geht in keine Betriebskostenabrechnung ein, '
  'sondern in den Abgleich der Zahlungseingaenge.';

create index on kaltmiete_zeitraum (mietverhaeltnis_id);

alter table kaltmiete_zeitraum enable row level security;

create policy km_eigene on kaltmiete_zeitraum
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

-- 2 ---------------------------------------------------------------------------
-- Erst die vorhandenen Werte retten, dann die Spalte entfernen. Wie in
-- Migration 0010: zwei Orte fuer dieselbe Tatsache laufen auseinander.
--
-- Eine Miete von null ist keine Angabe, sondern ein unausgefuelltes Feld. Sie
-- erzeugt keine Zeile; sonst stuende in der Zeitreihe eine Behauptung, die
-- niemand aufgestellt hat.
insert into kaltmiete_zeitraum
  (benutzer_id, mietverhaeltnis_id, gueltig_ab, gueltig_bis, betrag_cent)
select mv.benutzer_id, mv.id, mv.beginn, mv.ende, mv.kaltmiete_cent
from mietverhaeltnis mv
where mv.kaltmiete_cent <> 0;

alter table mietverhaeltnis
  drop column kaltmiete_cent;

-- kaution_cent bleibt, wo sie ist. Sie wird bei Vertragsschluss vereinbart und
-- aendert sich danach nicht: eine Zeitreihe daraus zu machen waere Aufwand fuer
-- einen Fall, den es nicht gibt. Steigt die Miete, steigt die Kaution nicht mit
-- (§ 551 BGB begrenzt sie auf drei Monatsmieten bei Vertragsschluss).

-- 3 ---------------------------------------------------------------------------
-- Die Bankverbindung des Mieters.
--
-- Nur die IBAN, keine BIC: im SEPA-Raum ist sie seit 2016 entbehrlich, und was
-- nicht gebraucht wird, wird nicht erhoben (Art. 5 Abs. 1 lit. c DSGVO).
--
-- Das Konto des MIETERS, von dem die Miete kommt, nicht das des Vermieters, auf
-- das sie geht. Auf einem Mietvertrag steht haeufiger das zweite; das
-- Ausgabeschema sagt das Modell ausdruecklich dazu.
alter table mieter
  add column iban text;

comment on column mieter.iban is
  'Konto des Mieters, von dem die Miete kommt -- nicht das des Vermieters. '
  'Dient allein dazu, einen Zahlungseingang einem Mietverhaeltnis zuzuordnen; '
  'der Verwendungszweck taugt dafuer nicht, weil ihn der Mieter schreibt. '
  'Nicht formal geprueft in der Datenbank: die Pruefziffer nach ISO 7064 '
  'prueft lib/beleg/pruefung.ts, und ein von Hand nachgetragener Wert soll '
  'nicht an einer Regel scheitern, die der Nutzer nicht sieht.';

-- Kein unique auf die IBAN. Zwei Mieter koennen dasselbe Konto benutzen -- ein
-- Ehepaar mit Gemeinschaftskonto, das zwei Wohnungen mietet, ist der Normalfall
-- und kein Fehler.
