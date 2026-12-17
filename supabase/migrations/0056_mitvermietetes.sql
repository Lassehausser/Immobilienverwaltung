-- =============================================================================
-- Die mitvermietete Sache wird zur Liste. ADR 0181, ersetzt ADR 0126.
--
-- Bis heute traegt ein Mietverhaeltnis **eine** sonstige Miete: einen Betrag je
-- Mietstufe (0044) und eine Bezeichnung als Freitext. Wer Garage und Keller und
-- Moeblierungszuschlag hat, kann nur eins davon eintragen -- der Fragebogen
-- weist ausdruecklich an, die groesste zu nehmen und den Rest in die Anmerkung
-- zu schreiben. Dann stimmt die Summenprobe des Mietvertrags nicht mehr, und
-- das ist die einzige maschinelle Pruefung, die einen falsch gelesenen Vertrag
-- faengt.
--
-- Drei Tabellen statt zwei Spalten:
--
--   mietsache_art     der ausgelieferte Katalog, wie kostenart seit 0002
--   mietsache         eine Zeile je Sache, beliebig viele je Mietverhaeltnis
--   mietsache_betrag  was sie je Mietstufe kostet
--
-- **Art und Bezeichnung sind zwei Angaben, nicht eine.** Was auf echten
-- Blaettern in dieser Zeile steht, ist teils eine Art ("Garage"), teils eine
-- Lage ("zweiter Stellplatz von rechts", "vierte Garage von links"). Ein
-- Modell, das beides in ein Feld schreiben soll, weiss nicht, ob es einordnen
-- oder abschreiben soll. Getrennt kann es beides.
--
-- **Der Betrag haengt an der Mietstufe und nicht an einer eigenen Zeitreihe.**
-- Aendert sich die Garagenmiete, aendert sich die Miete, und das ist eine
-- Stufe. Damit gilt die Uebernahmeregel aus ADR 0126 unveraendert weiter: eine
-- neue Stufe erbt, was sie nicht selbst nennt.
--
-- **Die beiden Spalten aus 0044 bleiben stehen und werden stillgelegt.** Der
-- dritte Teil unten fuehrt ihren Inhalt herueber; gelesen werden sie danach von
-- keiner Stelle mehr. Geloescht werden sie nicht: eine leere Spalte laesst sich
-- ansehen, eine fehlende nicht.
--
-- AGENTS.md Regel 1: Betraege sind Integer in Cent.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0044.
-- AGENTS.md Regel 6: Zugriffsregel und Isolationstest im selben Commit. Die
-- Faelle stehen in tests/isolation.test.ts.
-- =============================================================================


-- 1. Der Katalog ---------------------------------------------------------------
--
-- Kein `benutzer_id`: anders als bei `kostenart` gibt es hier keinen eigenen
-- Katalog je Vermieter. Die Liste waechst ueber eine Migration, weil jeder neue
-- Wert eine Messung voraussetzt und keine Eingabe.
--
-- Kein Enum, und das ist der Kern der Entscheidung: ein Enum braeche bei einem
-- unbekannten Wert ab, und genau daran ist die Garage schon einmal gescheitert
-- (Issue #96). Eine Tabelle laesst sich gegen den Katalog pruefen, bevor
-- geschrieben wird, und der Uebernahmeweg macht aus Unbekanntem `sonstiges`.

create table mietsache_art (
  code          text primary key,
  bezeichnung   text not null,
  -- Wofuer die Gruppe da ist: die Auswahl in der Maske wird sonst eine Liste
  -- aus vierzehn Woertern ohne Ordnung.
  gruppe        text not null,
  sortierung    integer not null,

  constraint msa_gruppe_bekannt check (
    gruppe in ('fahrzeug', 'raum', 'aussen', 'einrichtung', 'zuschlag', 'rest')
  )
);

comment on table mietsache_art is
  'Ausgelieferter Katalog der Arten, die neben der Kaltmiete vereinbart sein '
  'koennen. Waechst ueber eine Migration, nicht ueber eine Eingabe. Die Werte '
  'stehen auf openImmo 1.2.7d, den Objektarten von ImmobilienScout24, '
  'Paragraph 2 Absatz 3 WoFlV, den Flaechenarten von iX-Haus und neun '
  'Mietvertragsvordrucken. Siehe docs/fachwissen/mitvermietetes.md und '
  'ADR 0181.';

comment on column mietsache_art.sortierung is
  'Reihenfolge in der Auswahl, nicht alphabetisch: haeufig zuerst, sonstiges '
  'zuletzt.';

insert into mietsache_art (code, bezeichnung, gruppe, sortierung) values
  ('garage',                 'Garage',                 'fahrzeug',    10),
  ('tiefgaragenstellplatz',  'Tiefgaragenstellplatz',  'fahrzeug',    20),
  ('stellplatz',             'Stellplatz',             'fahrzeug',    30),
  ('carport',                'Carport',                'fahrzeug',    40),
  ('duplexparker',           'Duplexparker',           'fahrzeug',    50),

  ('keller',                 'Keller',                 'raum',        60),
  ('dachboden',              'Dachboden',              'raum',        70),
  ('abstellraum',            'Abstellraum',            'raum',        80),

  ('garten',                 'Garten',                 'aussen',      90),

  ('einbaukueche',           'Einbauküche',            'einrichtung',100),
  ('moeblierung',            'Möblierung',             'einrichtung',110),

  ('untermietzuschlag',      'Untermietzuschlag',      'zuschlag',   120),
  ('gewerbeanteil',          'Gewerbeanteil',          'zuschlag',   130),

  ('sonstiges',              'Sonstiges',              'rest',       999);


-- 2. Die Sache und ihr Betrag ---------------------------------------------------

create table mietsache (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,

  art_code            text not null references mietsache_art(code),

  -- Die Lage im Wortlaut vom Blatt: "Nr. 4", "hinten links", "Kellerabteil 7".
  -- Ausdruecklich nicht die Art -- die steht nebenan. Null heisst: das Blatt
  -- nennt keine.
  bezeichnung         text,

  erstellt_am         timestamptz not null default now(),

  constraint ms_bezeichnung_kurz
    check (bezeichnung is null or length(bezeichnung) <= 120)
);

comment on table mietsache is
  'Was neben der Kaltmiete vereinbart ist -- Garage, Keller, Einbaukueche, '
  'Moeblierungszuschlag. Beliebig viele je Mietverhaeltnis. Geht in den '
  'Abgleich der Zahlungseingaenge und in keine Betriebskostenabrechnung '
  '(ADR 0181, achte Festlegung).';

comment on column mietsache.bezeichnung is
  'Die Lage im Wortlaut des Vertrags, hoechstens 120 Zeichen. Nicht die Art -- '
  'die steht in art_code. Null ist der Normalfall.';

create index on mietsache (mietverhaeltnis_id);


create table mietsache_betrag (
  benutzer_id   uuid not null references profil(id) on delete cascade,
  mietsache_id  uuid not null references mietsache(id) on delete cascade,
  -- Dieselbe Stufe wie die Kaltmiete. Keine zweite Zeitachse: zwei Achsen
  -- nebeneinander laufen auseinander, und niemand wuesste, welche gilt.
  stufe_id      uuid not null references kaltmiete_zeitraum(id) on delete cascade,

  betrag_cent   bigint not null,

  primary key (mietsache_id, stufe_id),

  -- Null ist erlaubt und heisst etwas: in dieser Stufe kostet die Sache
  -- nichts. Fehlt die Zeile dagegen, ist fuer diese Stufe nichts vereinbart.
  constraint msb_nicht_negativ check (betrag_cent >= 0)
);

comment on table mietsache_betrag is
  'Was eine mitvermietete Sache in einer Mietstufe kostet. Fehlt die Zeile, '
  'ist fuer diese Stufe nichts vereinbart; steht dort 0, kostet sie nichts. '
  'Der Unterschied ist eine Aussage und keine Annahme.';

create index on mietsache_betrag (stufe_id);


-- 3. Der Inhalt der beiden alten Spalten wandert herueber ----------------------
--
-- Je Mietverhaeltnis mit mindestens einem Betrag ungleich null entsteht genau
-- eine Sache -- mehr gab es vorher nicht. Ihre Art ist `sonstiges`, weil die
-- alte Bezeichnung Freitext war und hier niemand deutet (Regel 3). Die
-- Bezeichnung wandert unveraendert mit; wo keine stand, bleibt sie null.
--
-- Die Betraege kommen je Stufe herueber, auch die Nullen: eine Stufe, die
-- 0 fuehrte, hat das gesagt und nicht geschwiegen.

with betroffen as (
  select distinct mietverhaeltnis_id
  from kaltmiete_zeitraum
  where sonstige_miete_cent <> 0
),
angelegt as (
  insert into mietsache (benutzer_id, mietverhaeltnis_id, art_code, bezeichnung)
  select mv.benutzer_id, mv.id, 'sonstiges', mv.sonstige_miete_bezeichnung
  from mietverhaeltnis mv
  join betroffen b on b.mietverhaeltnis_id = mv.id
  returning id, mietverhaeltnis_id, benutzer_id
)
insert into mietsache_betrag (benutzer_id, mietsache_id, stufe_id, betrag_cent)
select a.benutzer_id, a.id, kz.id, kz.sonstige_miete_cent
from angelegt a
join kaltmiete_zeitraum kz on kz.mietverhaeltnis_id = a.mietverhaeltnis_id;


comment on column kaltmiete_zeitraum.sonstige_miete_cent is
  'STILLGELEGT seit ADR 0181. Der Inhalt steht in mietsache_betrag; gelesen '
  'wird diese Spalte von keiner Stelle mehr. Sie bleibt stehen, weil eine '
  'leere Spalte sich ansehen laesst und eine fehlende nicht.';

comment on column mietverhaeltnis.sonstige_miete_bezeichnung is
  'STILLGELEGT seit ADR 0181. Der Inhalt steht in mietsache.bezeichnung, die '
  'Art daneben in mietsache.art_code. Gelesen wird diese Spalte von keiner '
  'Stelle mehr.';


-- 4. Zugriff --------------------------------------------------------------------
--
-- Der Katalog ist fuer alle lesbar und fuer niemanden schreibbar: es gibt
-- keine Regel fuer insert, update oder delete, und ohne Regel laesst Row Level
-- Security nichts durch. Er waechst ueber eine Migration, und die laeuft an
-- der Regel vorbei.
--
-- Die beiden anderen wortgleich mit vorwegabzug aus 0048: eigene Zeilen, und
-- nur an eigenen Eltern. "for all" wie ueberall sonst; die Aufteilung nach
-- Operation ist Punkt 2 aus ADR 0007 und dort weiterhin offen.

alter table mietsache_art enable row level security;

drop policy if exists mietsache_art_lesbar on mietsache_art;

create policy mietsache_art_lesbar on mietsache_art
  for select
  using (true);


alter table mietsache enable row level security;

drop policy if exists mietsache_eigene on mietsache;

create policy mietsache_eigene on mietsache
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis mv
      where mv.id = mietverhaeltnis_id and mv.benutzer_id = auth.uid()
    )
  );


alter table mietsache_betrag enable row level security;

drop policy if exists mietsache_betrag_eigene on mietsache_betrag;

create policy mietsache_betrag_eigene on mietsache_betrag
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietsache ms
      where ms.id = mietsache_id and ms.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from kaltmiete_zeitraum kz
      where kz.id = stufe_id and kz.benutzer_id = auth.uid()
    )
  );
