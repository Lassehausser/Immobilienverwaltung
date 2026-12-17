-- =============================================================================
-- Datenmodell Hausverwaltung fuer Kleinvermieter
-- Fokus: Betriebs- und Heizkostenabrechnung
-- Ziel-Plattform: Postgres / Supabase
--
-- Grundregeln, die das ganze Schema tragen:
--   1. Alle Geldbetraege als BIGINT in Cent. Nie float, nie numeric-Mischung.
--   2. Alles was sich ueber die Zeit aendert, ist ein Zeitraum, kein Feld.
--   3. Beleg und Kostenposition sind getrennt.
--   4. Der Leistungszeitraum steuert die Abgrenzung. Das Rechnungsdatum ist Metadatum.
--   5. Eine fertige Abrechnung ist ein unveraenderlicher Snapshot.
-- =============================================================================

create extension if not exists btree_gist;


-- =============================================================================
-- 1. MANDANT
-- Supabase auth.users traegt die Identitaet. profil haengt Fachdaten daran.
-- Jede fachliche Tabelle fuehrt benutzer_id direkt mit, damit RLS ohne
-- mehrstufige Joins auskommt. Redundanz ist hier bewusst.
-- =============================================================================

create table profil (
  id                uuid primary key references auth.users(id) on delete cascade,
  anzeigename       text not null,
  ist_unternehmer   boolean not null default false,  -- steuert Vorsteuer-Logik
  erstellt_am       timestamptz not null default now()
);


-- =============================================================================
-- 2. OBJEKT (Liegenschaft / Gebaeude)
-- =============================================================================

create type heizungsart as enum (
  'zentral_gas', 'zentral_oel', 'fernwaerme', 'waermepumpe',
  'pellets', 'dezentral_etagenheizung', 'keine'
);

-- Abflussprinzip: es zaehlt, wann der Vermieter gezahlt hat.
-- Leistungsprinzip: es zaehlt, wann die Leistung erbracht wurde.
-- Der Vermieter darf waehlen, muss aber konsistent bleiben.
-- Ausnahme: Heizkosten muessen immer verbrauchsbezogen abgegrenzt werden.
create type abrechnungsprinzip as enum ('abfluss', 'leistung');

create table objekt (
  id                        uuid primary key default gen_random_uuid(),
  benutzer_id               uuid not null references profil(id) on delete cascade,
  bezeichnung               text not null,
  strasse                   text not null,
  hausnummer                text not null,
  plz                       text not null,
  ort                       text not null,

  -- Gesamtflaeche fuer die Umlage. Nicht zwingend die Summe der Einheiten:
  -- gewerbliche Teilflaechen oder nicht vermietete Bereiche koennen abweichen.
  -- Wird beim Speichern gegen die Summe der Einheiten geprueft und der
  -- Nutzer muss eine Abweichung bestaetigen.
  gesamtflaeche_m2          numeric(10,2) not null,

  heizungsart               heizungsart not null,
  -- verbundene Anlage = Heizung und Warmwasser aus derselben Quelle.
  -- Dann muss Warmwasser nach § 9 HeizkostenV herausgerechnet werden.
  warmwasser_verbunden      boolean not null default true,

  -- HeizkostenV § 7/8: 50 bis 70 Prozent verbrauchsabhaengig.
  verbrauchsanteil_heizung      numeric(3,2) not null default 0.70
    check (verbrauchsanteil_heizung between 0.50 and 0.70),
  verbrauchsanteil_warmwasser   numeric(3,2) not null default 0.70
    check (verbrauchsanteil_warmwasser between 0.50 and 0.70),

  -- Fuer die CO2-Kostenaufteilung (CO2KostAufG, seit 2023):
  ist_wohngebaeude          boolean not null default true,
  baujahr                   integer,

  -- Nenner der Miteigentumsanteile aus der Teilungserklaerung (1000, 10000).
  -- Nur gesetzt, wenn das Objekt in einer WEG liegt.
  miteigentumsanteile_gesamt    numeric(12,4),
  ist_weg                       boolean not null default false,

  abrechnungsprinzip        abrechnungsprinzip not null default 'abfluss',
  -- Wirtschaftsjahr. Meist 01-01, kann aber abweichen.
  wirtschaftsjahr_beginn_monat  integer not null default 1 check (wirtschaftsjahr_beginn_monat between 1 and 12),
  wirtschaftsjahr_beginn_tag    integer not null default 1 check (wirtschaftsjahr_beginn_tag between 1 and 31),

  erstellt_am               timestamptz not null default now()
);


-- =============================================================================
-- 3. EINHEIT
--
-- Bewusste Vereinfachung: die Flaeche haengt direkt an der Einheit, ohne
-- Historie. Flaechenaenderungen durch Umbau sind selten. Wenn sie kommen,
-- ist der Migrationspfad eine Tabelle einheit_flaeche_zeitraum mit
-- (einheit_id, gueltigkeit daterange, flaeche_m2) und ein View, der die
-- aktuelle Zeile liefert. Nicht vorbauen, aber wissen wo es hingeht.
-- =============================================================================

create type nutzungsart as enum ('wohnen', 'gewerbe', 'gemischt');

create table einheit (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  objekt_id         uuid not null references objekt(id) on delete cascade,
  bezeichnung       text not null,               -- "EG links", "WE 3"
  etage             text,
  wohnflaeche_m2    numeric(10,2) not null,
  -- Zaehler der Miteigentumsanteile. Faellt fast nie mit der Wohnflaeche
  -- zusammen, weil Keller, Stellplaetze und Balkone anders gewichtet werden.
  miteigentumsanteil numeric(12,4),
  zimmer            numeric(3,1),
  nutzungsart       nutzungsart not null default 'wohnen',
  -- false z.B. fuer eine selbstgenutzte Wohnung des Eigentuemers:
  -- zaehlt bei der Umlage mit, erhaelt aber keine Abrechnung.
  wird_vermietet    boolean not null default true,
  erstellt_am       timestamptz not null default now()
);


-- =============================================================================
-- 4. MIETVERHAELTNIS
-- Die zentrale zeitbezogene Entitaet. Fast jede Berechnung haengt hier.
--
-- Leerstand ist keine eigene Tabelle. Leerstand ist die Luecke zwischen zwei
-- Mietverhaeltnissen auf derselben Einheit. Genau deshalb muss die
-- Ueberlappungsfreiheit von der Datenbank garantiert werden und nicht von
-- der Anwendungslogik.
-- =============================================================================

create table mietverhaeltnis (
  id                      uuid primary key default gen_random_uuid(),
  benutzer_id             uuid not null references profil(id) on delete cascade,
  einheit_id              uuid not null references einheit(id) on delete cascade,

  beginn                  date not null,
  ende                    date,                  -- null = laufend

  kaltmiete_cent                    bigint not null default 0,
  -- Viele Vertraege trennen Betriebs- und Heizkostenvorauszahlung, viele nicht.
  -- Getrennt fuehren und bei Bedarf summieren ist der robustere Weg.
  vorauszahlung_betriebskosten_cent bigint not null default 0,
  vorauszahlung_heizkosten_cent     bigint not null default 0,
  kaution_cent                      bigint not null default 0,

  -- Generierte daterange-Spalte fuer den Exclusion-Constraint.
  gueltigkeit             daterange generated always as (
                            daterange(beginn, ende, '[]')
                          ) stored,

  erstellt_am             timestamptz not null default now(),

  constraint mv_ende_nach_beginn check (ende is null or ende >= beginn),

  -- Kein Doppelbelegung derselben Einheit im selben Zeitraum.
  constraint mv_keine_ueberlappung exclude using gist (
    einheit_id with =,
    gueltigkeit with &&
  )
);


-- =============================================================================
-- 5. MIETER
-- Getrennt vom Mietverhaeltnis, weil:
--   - eine Person mehrere Mietverhaeltnisse haben kann (Umzug im Haus)
--   - ein Mietverhaeltnis mehrere Personen hat (Ehepaar, WG)
-- =============================================================================

create table mieter (
  id            uuid primary key default gen_random_uuid(),
  benutzer_id   uuid not null references profil(id) on delete cascade,
  vorname       text not null,
  nachname      text not null,
  email         text,
  telefon       text,
  -- Zustelladresse nach Auszug, fuer die Nachforderung
  adresse_nach_auszug text,
  erstellt_am   timestamptz not null default now()
);

create type mieter_rolle as enum ('hauptmieter', 'mitmieter');

create table mietverhaeltnis_mieter (
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  mieter_id           uuid not null references mieter(id) on delete cascade,
  rolle               mieter_rolle not null default 'hauptmieter',
  primary key (mietverhaeltnis_id, mieter_id)
);


-- =============================================================================
-- 6. PERSONENZAHL ALS ZEITREIHE
-- Der Umlageschluessel "Personen" rechnet in Personenmonaten. Ein Kind, das
-- im Juni geboren wird, aendert den Schluessel ab Juni. Ein einzelnes Feld
-- "anzahl_personen" am Mietverhaeltnis macht die Abrechnung falsch.
-- =============================================================================

create table personenzahl_zeitraum (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  gueltig_ab          date not null,
  gueltig_bis         date,
  anzahl_personen     integer not null check (anzahl_personen >= 0),

  gueltigkeit         daterange generated always as (
                        daterange(gueltig_ab, gueltig_bis, '[]')
                      ) stored,

  constraint pz_keine_ueberlappung exclude using gist (
    mietverhaeltnis_id with =,
    gueltigkeit with &&
  )
);


-- =============================================================================
-- 7. KOSTENART (Referenzkatalog)
-- Wird ausgeliefert, nicht vom Nutzer erfunden. Orientiert an § 2 BetrKV.
-- Eigene Positionen sind moeglich, dann mit benutzer_id gesetzt.
-- =============================================================================

create type umlageschluessel as enum (
  'wohnflaeche',
  'personen',
  'einheiten',
  'verbrauch',
  'miteigentumsanteile',  -- WEG-Regelschluessel nach § 16 Abs. 2 WEG
  'externe_abrechnung',   -- Betrag kommt fertig verteilt vom Messdienst
  'direktzuordnung',      -- Kosten treffen genau eine Einheit
  'nicht_umlagefaehig'
);

-- Dritter Zustand neben ja und nein. Mehrdeutige Kontonamen wie
-- "Abrechnungsdienst" (Messdienst oder Verwalter?) muessen den Nutzer
-- fragen, statt still entschieden zu werden. Default ist Klaerung.
create type umlagefaehigkeit as enum ('ja', 'nein', 'klaerung_erforderlich');

create table kostenart (
  id                    uuid primary key default gen_random_uuid(),
  benutzer_id           uuid references profil(id) on delete cascade,  -- null = Systemkatalog
  code                  text not null,
  bezeichnung           text not null,
  betrkv_ziffer         text,          -- "§ 2 Nr. 2"

  umlagefaehigkeit      umlagefaehigkeit not null default 'klaerung_erforderlich',
  rechtsgrundlage       text,          -- "§ 7 Abs. 2 HeizkostenV"
  -- Frage, die der Nutzer beantworten muss, wenn umlagefaehigkeit
  -- auf klaerung_erforderlich steht. Das ist das eigentliche Produkt.
  klaerungshinweis      text,

  ist_heizkosten        boolean not null default false,  -- routet in HeizkostenV-Logik
  ist_warmwasser        boolean not null default false,
  -- Position kommt typischerweise nicht aus der WEG-Abrechnung, sondern
  -- aus einem separaten Bescheid. Steuert die Vollstaendigkeitspruefung.
  quelle_ausserhalb_weg boolean not null default false,

  standard_schluessel   umlageschluessel not null default 'wohnflaeche',
  unique (benutzer_id, code)
);


-- =============================================================================
-- 7b. UMLAGEVEREINBARUNG
-- Umgelegt werden darf nur, was im Mietvertrag vereinbart ist. Die
-- Umlagefaehigkeit nach BetrKV ist die notwendige, nicht die hinreichende
-- Bedingung. Fehlt hier ein Eintrag, faellt die Position aus der
-- Mieterabrechnung heraus, auch wenn sie umlagefaehig waere.
-- =============================================================================

create table mietverhaeltnis_kostenart (
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  kostenart_id        uuid not null references kostenart(id),
  primary key (mietverhaeltnis_id, kostenart_id)
);


-- =============================================================================
-- 8. BELEG (Dokument) und KOSTENPOSITION (abrechenbare Zeile)
--
-- Die Trennung ist der wichtigste Teil des Schemas. Eine Stadtwerke-Rechnung
-- enthaelt Wasser, Entwaesserung und Grundgebuehr. Eine Hausmeisterrechnung
-- enthaelt umlagefaehige Pflege und nicht umlagefaehige Reparatur. Ein
-- Beleg mit einem Betrag und einer Kostenart kann das nicht abbilden.
-- =============================================================================

create type erfassungsquelle as enum ('manuell', 'ocr', 'import');

create table beleg (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  objekt_id           uuid not null references objekt(id) on delete cascade,

  datei_pfad          text,            -- Supabase Storage
  original_dateiname  text,

  lieferant           text,
  rechnungsnummer     text,
  rechnungsdatum      date,
  zahlungsdatum       date,            -- relevant beim Abflussprinzip
  bruttobetrag_cent   bigint not null,
  nettobetrag_cent    bigint,
  ust_satz            numeric(4,2),

  erfassungsquelle    erfassungsquelle not null default 'manuell',
  ocr_konfidenz       numeric(3,2),
  -- Pflicht-Gate: nichts fliesst in eine Abrechnung, was der Nutzer nicht
  -- bestaetigt hat. Das ist die Haftungsgrenze des Produkts.
  vom_nutzer_geprueft boolean not null default false,

  notiz               text,
  erstellt_am         timestamptz not null default now()
);

create table kostenposition (
  id                    uuid primary key default gen_random_uuid(),
  benutzer_id           uuid not null references profil(id) on delete cascade,
  beleg_id              uuid not null references beleg(id) on delete cascade,
  objekt_id             uuid not null references objekt(id) on delete cascade,
  kostenart_id          uuid not null references kostenart(id),

  betrag_cent           bigint not null,

  -- Steuert die zeitliche Abgrenzung. Bei einer Rechnung vom Januar 2026 fuer
  -- Leistungen aus 2025 entscheidet dieses Feld, in welche Abrechnung sie faellt.
  leistungszeitraum_von date not null,
  leistungszeitraum_bis date not null,

  umlageschluessel      umlageschluessel not null,
  -- nur gesetzt bei 'direktzuordnung'
  einheit_id            uuid references einheit(id) on delete cascade,

  -- Fuer Brennstoffrechnungen: die Rechnung muss CO2-Menge und CO2-Kosten
  -- ausweisen. Grundlage der Aufteilung nach dem Zehn-Stufen-Modell.
  co2_menge_kg          numeric(12,3),
  co2_kosten_cent       bigint,

  -- Menge fuer Brennstoffe (Liter, m3, kWh), fuer die Verbrauchsabgrenzung
  brennstoffmenge       numeric(12,3),
  brennstoffeinheit     text,

  constraint kp_zeitraum_gueltig check (leistungszeitraum_bis >= leistungszeitraum_von),
  constraint kp_direktzuordnung_hat_einheit check (
    (umlageschluessel = 'direktzuordnung') = (einheit_id is not null)
  )
);


-- =============================================================================
-- 9. ZAEHLER UND ZAEHLERSTAENDE
-- Basis fuer jede verbrauchsabhaengige Umlage und fuer die Zwischenablesung
-- beim Mieterwechsel.
-- =============================================================================

create type zaehlerart as enum ('waerme', 'warmwasser', 'kaltwasser', 'strom', 'gas');
create type ablesungsart as enum ('jahresablesung', 'zwischenablesung', 'schaetzung', 'einbau', 'ausbau');

create table zaehler (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  objekt_id         uuid not null references objekt(id) on delete cascade,
  -- null = Hauptzaehler des Objekts
  einheit_id        uuid references einheit(id) on delete cascade,
  art               zaehlerart not null,
  nummer            text,
  messeinheit       text not null,     -- 'kWh', 'm3', 'Einheiten' (HKV)
  ist_hauptzaehler  boolean not null default false
);

create table zaehlerstand (
  id            uuid primary key default gen_random_uuid(),
  benutzer_id   uuid not null references profil(id) on delete cascade,
  zaehler_id    uuid not null references zaehler(id) on delete cascade,
  datum         date not null,
  wert          numeric(14,3) not null,
  art           ablesungsart not null default 'jahresablesung',
  unique (zaehler_id, datum)
);


-- =============================================================================
-- 10. ABRECHNUNG als unveraenderlicher Snapshot
--
-- Sobald eine Abrechnung an den Mieter geht, duerfen sich ihre Zahlen nie
-- wieder aendern, auch wenn spaeter ein Beleg korrigiert wird. Deshalb wird
-- das vollstaendige Rechenergebnis eingefroren. Eine Korrektur erzeugt eine
-- neue Abrechnung mit Verweis auf die ersetzte.
-- =============================================================================

create type abrechnungsstatus as enum ('entwurf', 'final', 'versendet', 'ersetzt');

create table abrechnung (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  objekt_id         uuid not null references objekt(id) on delete cascade,
  zeitraum_von      date not null,
  zeitraum_bis      date not null,
  status            abrechnungsstatus not null default 'entwurf',

  -- Vollstaendiges Rechenergebnis inklusive aller Zwischenschritte,
  -- Schluesselwerte und verwendeter Belege. Das ist die Revisionssicherheit.
  ergebnis_snapshot jsonb,
  -- Version der Rechenlogik, mit der der Snapshot erzeugt wurde.
  engine_version    text not null,

  -- Abrechnungsfrist nach § 556 Abs. 3 S. 2 BGB: zwoelf Monate nach Ende
  -- des Abrechnungszeitraums. Danach ist die Nachforderung grundsaetzlich
  -- ausgeschlossen. Verspaetung des WEG-Verwalters entschuldigt in der
  -- Regel nicht.
  versandt_am       date,
  frist_ende        date generated always as (
                      (zeitraum_bis + interval '1 year')::date
                    ) stored,

  ersetzt_id        uuid references abrechnung(id),
  erstellt_am       timestamptz not null default now(),
  finalisiert_am    timestamptz,

  unique (objekt_id, zeitraum_von, zeitraum_bis, status)
    deferrable initially deferred
);

create table abrechnung_position (
  id                        uuid primary key default gen_random_uuid(),
  benutzer_id               uuid not null references profil(id) on delete cascade,
  abrechnung_id             uuid not null references abrechnung(id) on delete cascade,
  mietverhaeltnis_id        uuid not null references mietverhaeltnis(id),

  -- Der abgerechnete Zeitraum kann kuerzer sein als der der Abrechnung,
  -- wenn der Mieter unterjaehrig ein- oder ausgezogen ist.
  anteil_zeitraum_von       date not null,
  anteil_zeitraum_bis       date not null,

  summe_betriebskosten_cent bigint not null,
  summe_heizkosten_cent     bigint not null,
  vorauszahlungen_cent      bigint not null,
  saldo_cent                bigint not null,   -- positiv = Nachforderung

  detail_snapshot           jsonb              -- Aufschluesselung pro Kostenart
);


-- =============================================================================
-- 11. ZAHLUNGEN (fuer Phase 2, Soll-Ist-Abgleich)
-- =============================================================================

create type zahlungsart as enum ('miete', 'nebenkosten', 'kaution', 'nachzahlung', 'guthaben', 'sonstige');

create table zahlung (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,
  datum               date not null,
  betrag_cent         bigint not null,
  art                 zahlungsart not null default 'miete',
  verwendungszweck    text
);


-- =============================================================================
-- 12. ROW LEVEL SECURITY
-- Ab der ersten Tabelle. Nachtraeglich einzufuehren ist deutlich teurer,
-- und Mieterdaten sind personenbezogene Daten.
-- =============================================================================

do $$
declare t text;
begin
  foreach t in array array[
    'profil','objekt','einheit','mietverhaeltnis','mieter',
    'personenzahl_zeitraum','beleg','kostenposition','zaehler',
    'zaehlerstand','abrechnung','abrechnung_position','zahlung',
    'mietverhaeltnis_kostenart','kostenart'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Beispielpolicy, analog fuer alle Tabellen mit benutzer_id:
create policy objekt_eigene on objekt
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());

-- profil und Join-Tabellen brauchen eigene Formulierungen:
create policy profil_eigenes on profil
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy mvm_eigene on mietverhaeltnis_mieter
  for all using (
    exists (select 1 from mietverhaeltnis m
            where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid())
  );

create policy mvk_eigene on mietverhaeltnis_kostenart
  for all using (
    exists (select 1 from mietverhaeltnis m
            where m.id = mietverhaeltnis_id and m.benutzer_id = auth.uid())
  );

-- kostenart: Systemkatalog lesbar fuer alle, eigene Eintraege nur fuer sich
create policy kostenart_lesen on kostenart
  for select using (benutzer_id is null or benutzer_id = auth.uid());
create policy kostenart_schreiben on kostenart
  for insert with check (benutzer_id = auth.uid());


-- =============================================================================
-- 13. INDIZES
-- =============================================================================

create index on einheit (objekt_id);
create index on mietverhaeltnis (einheit_id);
create index on mietverhaeltnis using gist (gueltigkeit);
create index on personenzahl_zeitraum (mietverhaeltnis_id);
create index on beleg (objekt_id, rechnungsdatum);
create index on kostenposition (objekt_id, leistungszeitraum_von, leistungszeitraum_bis);
create index on kostenposition (beleg_id);
create index on zaehlerstand (zaehler_id, datum);
create index on abrechnung (objekt_id, zeitraum_von);
create index on zahlung (mietverhaeltnis_id, datum);
