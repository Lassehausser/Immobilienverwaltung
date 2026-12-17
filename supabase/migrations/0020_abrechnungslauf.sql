-- =============================================================================
-- Der Abrechnungslauf bekommt seine Aktenvermerke.
--
-- Der Lauf fuehrt den Vermieter in vier Schritten: Pruefen, Kosten,
-- Bestaetigen, Abschluss. Drei Dinge entstehen dabei, und sie sind
-- verschieden viel wert.
--
-- **Der erreichte Schritt ist ein Notizzettel.** Geht er verloren, faengt der
-- Vermieter bei Schritt eins an, und alles ist vorbelegt. Er bekommt deshalb
-- keine Spalte und bleibt im Browser.
--
-- **Die Bestaetigungen im Schritt Pruefen sind Aktenvermerke.** "In dieser
-- Kostenart gab es dieses Jahr keine Kosten" ist eine Aussage des Vermieters
-- und kein Rechenergebnis; sie traegt seine Verantwortung und gehoert datiert
-- in die Datenbank. Dasselbe gilt fuer "die Angaben dieser Wohnung stimmen".
--
-- **Die eingegangene Summe ist ein Aktenvermerk.** Ohne Bankanbindung traegt
-- der Vermieter sie ein und bestaetigt sie damit.
--
-- =============================================================================
-- Warum die Bestaetigungen an Objekt und Jahr haengen und nicht an einer
-- Abrechnung.
--
-- Der Schritt Pruefen kommt **vor** dem Rechnen. Eine Zeile in `abrechnung`
-- entsteht erst, wenn ein Rechenstand festgehalten wird (ADR 0054) — zu dem
-- Zeitpunkt, an dem der Vermieter bestaetigt, gibt es sie also noch nicht.
-- Der Schluessel ist deshalb das, was es zu dem Zeitpunkt gibt: das Objekt und
-- das Jahr. Der Zeitraum entsteht daraus ueber das Wirtschaftsjahr
-- (lib/rechnen.ts).
--
-- =============================================================================
-- Die Freigabe je Mietverhaeltnis.
--
-- ADR 0054 fuehrt die Freigabe je Abrechnung: entwurf, geprueft, versendet.
-- Die Oberflaeche laesst den Vermieter jedes Ergebnis einzeln als "geprueft
-- und gelesen" abhaken — jeder Mieter bekommt einen eigenen Brief, und gelesen
-- wird einer nach dem anderen.
--
-- Entschieden am 2026-09-08: **jedes Haekchen bekommt seinen Zeitstempel.**
-- `abrechnung_position.freigegeben_am`. Die Abrechnung als Ganzes geht erst
-- nach `geprueft`, wenn keine Position mehr offen ist; das haelt ein Ausloeser
-- und nicht die Anwendung, aus demselben Grund wie in 0015: der naechste
-- Schreibweg ist immer der, an den niemand gedacht hat.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: eine neue Tabelle, deshalb Zugriffsregel und
-- Isolationstest im selben Commit.
-- =============================================================================

-- --- 1. Freigabe je Mietverhaeltnis ------------------------------------------

alter table abrechnung_position add column freigegeben_am timestamptz;

comment on column abrechnung_position.freigegeben_am is
  'Wann der Vermieter dieses Ergebnis als geprueft und gelesen bestaetigt hat. '
  'Null heisst: noch offen. Die Abrechnung geht erst nach geprueft, wenn keine '
  'Position mehr offen ist.';

-- Der Uebergang entwurf -> geprueft nur bei vollstaendiger Freigabe.
--
-- Ein eigener Ausloeser neben dem aus 0015/0016: jener greift erst, wenn der
-- alte Zustand geprueft oder versendet ist, und laesst entwurf unberuehrt
-- durch. Zwei Ausloeser mit je einer Aussage sind leichter zu lesen als einer
-- mit zwei; die Meldung sagt dann auch, welche Regel gegriffen hat.
create or replace function abrechnung_freigabe_vollstaendig()
returns trigger
language plpgsql
as $$
declare
  offen int;
begin
  if old.status <> 'entwurf' or new.status <> 'geprueft' then
    return new;
  end if;

  select count(*) into offen
  from abrechnung_position
  where abrechnung_id = new.id and freigegeben_am is null;

  if offen > 0 then
    raise exception
      'Es sind noch % Ergebnisse nicht freigegeben. Eine Abrechnung wird geprueft, '
      'wenn jedes einzelne gelesen ist.', offen;
  end if;

  return new;
end;
$$;

create trigger abrechnung_freigabe_ist_vollstaendig
  before update on abrechnung
  for each row
  execute function abrechnung_freigabe_vollstaendig();

-- Ab geprueft ist auch die Position unveraenderlich.
--
-- 0015 haelt den Stand an der Abrechnung fest. Die Zahlen stehen aber in
-- `abrechnung_position`, und ohne diesen Ausloeser liesse sich ein Saldo
-- aendern, waehrend die Abrechnung unberuehrt bleibt: das Dokument beim Mieter
-- und die Zeile in der Datenbank saehen dann verschieden aus.
create or replace function abrechnung_position_unveraenderlich()
returns trigger
language plpgsql
as $$
declare
  zustand abrechnungsstatus;
begin
  select status into zustand from abrechnung
   where id = coalesce(new.abrechnung_id, old.abrechnung_id);

  if zustand is null or zustand = 'entwurf' then
    return coalesce(new, old);
  end if;

  -- Die Freigabe selbst zurueckzunehmen bleibt erlaubt, solange die
  -- Abrechnung Entwurf ist; danach nicht mehr. Hier ist sie es nicht mehr.
  raise exception
    'Die Abrechnung ist im Zustand %. Ihre Ergebnisse sind unveraenderlich; '
    'ersetze den Stand und rechne neu.', zustand;
end;
$$;

create trigger abrechnung_position_bleibt
  before insert or update or delete on abrechnung_position
  for each row
  execute function abrechnung_position_unveraenderlich();

-- --- 2. Die Bestaetigungen des Schrittes Pruefen ------------------------------

create table abrechnung_pruefung (
  id             uuid primary key default gen_random_uuid(),
  benutzer_id    uuid not null references profil(id) on delete cascade,
  objekt_id      uuid not null references objekt(id) on delete cascade,
  -- Das Abrechnungsjahr. Der Zeitraum entsteht daraus ueber das
  -- Wirtschaftsjahr des Objekts und wird deshalb nicht mitgefuehrt: zwei Orte
  -- fuer dieselbe Angabe laufen auseinander.
  jahr           int not null,

  -- Was bestaetigt wurde. `luecke`: eine Kostenart, in der es dieses Jahr
  -- keine Kosten gab. `mietverhaeltnis`: die vorbelegten Angaben stimmen.
  art            text not null check (art in ('luecke', 'mietverhaeltnis')),
  -- Bei `luecke` der Code der Kostenart, bei `mietverhaeltnis` ihre Kennung.
  schluessel     text not null,

  -- Datiert, weil eine Aussage des Vermieters einen Zeitpunkt hat. Wer sie
  -- zurueckzieht, loescht die Zeile; eine zurueckgezogene Bestaetigung ist
  -- keine Bestaetigung mit Enddatum.
  bestaetigt_am  timestamptz not null default now(),

  unique (objekt_id, jahr, art, schluessel)
);

alter table abrechnung_pruefung enable row level security;

-- Muster wie in 0011, 0012, 0014 und 0018: using prueft die eigene Spalte,
-- with check zusaetzlich den Elternschluessel.
create policy abrechnung_pruefung_eigene on abrechnung_pruefung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
  );

comment on table abrechnung_pruefung is
  'Was der Vermieter im Schritt Pruefen bestaetigt hat. Aussagen von ihm, keine '
  'Rechenergebnisse: "keine Kosten in dieser Kostenart" und "die Angaben dieser '
  'Wohnung stimmen". Haengt an Objekt und Jahr, weil es die Abrechnung zu dem '
  'Zeitpunkt noch nicht gibt.';

-- --- 3. Die eingegangene Summe ------------------------------------------------

-- Eine eigene Art, damit sich eine vom Vermieter bestaetigte Summe von einer
-- spaeter aus dem Kontoauszug gelesenen Einzelzahlung unterscheiden laesst.
-- Ohne diesen Unterschied waere mit der Bankanbindung nicht mehr zu sagen,
-- welche Zeile eine Messung ist und welche eine Aussage.
alter type zahlungsart add value if not exists 'vermieter_bestaetigt';

-- Die Tabelle stand seit 0001 mit Row Level Security und ohne Regel da und
-- lieferte damit jede Abfrage als null Zeilen — der sichere Ausgangszustand
-- nach ADR 0007. Sie ist die dritte der verbliebenen vier, die eine bekommt.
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
  );

-- Der eindeutige Index, der eine doppelte Summe verhindert, steht in 0021 und
-- nicht hier. Postgres laesst einen neu angelegten Enum-Wert in derselben
-- Transaktion nicht **benutzen** — und die Bedingung des Index benutzt ihn:
--
--   ERROR: unsafe use of new value "vermieter_bestaetigt" of enum type
--   zahlungsart (SQLSTATE 55P04)
--
-- Angelegt werden darf er hier, benutzt erst in der naechsten Migration. Die
-- Trennung ist deshalb keine Ordnungsfrage, sondern die Bedingung dafuer, dass
-- beides ueberhaupt laeuft.

comment on column zahlung.art is
  'vermieter_bestaetigt ist eine Aussage des Vermieters ueber die im Zeitraum '
  'eingegangene Summe, datiert auf das Ende des Zeitraums. Die uebrigen Arten '
  'sind Einzelzahlungen. Mit der Bankanbindung kommt der Unterschied zum '
  'Tragen: gemessen oder behauptet.';
