-- =============================================================================
-- Das Profil traegt, wer die Abrechnung verschickt.
--
-- `profil` hatte seit 0001 drei Spalten: anzeigename, ist_unternehmer und die
-- Kennung aus auth.users. Das reichte, solange niemand ein Dokument erzeugte.
--
-- Auf einer Betriebskostenabrechnung steht ein Absender: Name, Anschrift, bei
-- einer Gesellschaft deren Firma und Registernummer. Ohne diese Angaben laesst
-- sich das Dokument nicht erzeugen, und mit erfundenen waere es formal
-- angreifbar. Die Einrichtung erhebt sie deshalb im Schritt Profil.
--
-- Zwei Dinge werden **abgeleitet und nicht erhoben**, weil sie sonst geraten
-- werden muessten:
--
--   anzeigename      bei einer Gesellschaft deren Name, sonst Vor- und
--                    Nachname. Eine Abrechnung im Namen der falschen Partei
--                    ist angreifbar, und der Name der anmeldenden Person ist
--                    nicht zwingend der des Vermieters.
--   ist_unternehmer  wahr allein fuer Formkaufleute: GmbH, GmbH & Co. KG, UG,
--                    AG. Die Vermietung von Wohnraum ist nach § 4 Nr. 12a UStG
--                    umsatzsteuerfrei; eine wohnwirtschaftlich vermietende GbR
--                    ist also kein Unternehmer im umsatzsteuerlichen Sinn, und
--                    eine WEG erst recht nicht. Der Paragraphenverweis ist
--                    anwaltlich ungeprueft, wie alle im Projekt.
--
-- Beides setzt lib/server/profil.ts beim Schreiben. Es steht bewusst nicht als
-- generierte Spalte in der Datenbank: die Regel fuer ist_unternehmer ist eine
-- Naeherung, die sich aendern wird, sobald jemand nach § 9 UStG zur
-- Umsatzsteuer optiert. Eine generierte Spalte waere schwerer zu berichtigen
-- als eine Funktion.
--
-- **Was hier bewusst fehlt: die Steuernummer.** Eine Betriebskostenabrechnung
-- an einen Wohnraummieter weist keine Umsatzsteuer aus und braucht sie nicht.
-- Sie erst zu erheben, wenn eine gewerbliche Einheit mit Option zur
-- Umsatzsteuer entsteht, folgt der Datenminimierung aus Art. 5 Abs. 1 lit. c
-- DSGVO, die ADR 0016 selbst als Grundlage fuehrt.
--
-- Keine neue Tabelle, also nach Regel 6 keine neue Zugriffsregel: `profil`
-- traegt seit 0001 die Regel profil_eigenes (id = auth.uid()). Der
-- Isolationstest deckt die neuen Spalten mit ab.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

-- Zwei Aufzaehlungen. Sie stehen als Enum und nicht als Text mit Check, damit
-- ein neuer Wert eine Migration braucht und nicht eine Zeichenkette irgendwo.
create type rechtsform as enum ('privatperson', 'gesellschaft');

-- Die Formen, die einem selbstverwaltenden Kleinvermieter begegnen.
-- Erbengemeinschaft: ein geerbtes Mehrfamilienhaus unter Geschwistern ist
-- keine GbR. GmbH & Co. KG: die uebliche Form der Immobilienhaltung.
create type gesellschaftsform as enum (
  'gbr',                -- kein Registereintrag
  'egbr',               -- Gesellschaftsregister, seit dem MoPeG freiwillig
  'erbengemeinschaft',  -- kein Registereintrag
  'gmbh',               -- Handelsregister, Formkaufmann
  'gmbh_co_kg',         -- Handelsregister, Formkaufmann
  'ug',                 -- Handelsregister, Formkaufmann
  'ag',                 -- Handelsregister, Formkaufmann
  'weg',                -- kein Registereintrag, kein Formkaufmann
  'sonstige'
);

alter table profil
  -- Die natuerliche Person hinter dem Konto. Auch bei einer Gesellschaft
  -- erhoben: jemand unterschreibt.
  add column vorname   text,
  add column nachname  text,
  add column telefon   text,

  -- Eine zweite Adresse, ueber die die Verwaltung laufen kann: Hausverwaltung,
  -- Angehoerige, Steuerberater. Freiwillig.
  add column email_weitere text,

  add column rechtsform rechtsform not null default 'privatperson',

  -- Nur bei rechtsform = 'gesellschaft'. Die Registernummer ist auch dann
  -- null, wenn die Form keinen Eintrag fuehrt — ausdruecklich null und nicht
  -- die leere Zeichenkette, damit "nicht vorhanden" nicht aussieht wie
  -- "erfasst, aber leer".
  add column gesellschaft_name           text,
  add column gesellschaft_form           gesellschaftsform,
  add column gesellschaft_registernummer text,

  -- Die Anschrift des Absenders. Getrennte Spalten und kein zusammengesetztes
  -- Feld, weil die Hausnummer auf dem Dokument eigen steht und sich aus einer
  -- Zeile nicht zuverlaessig zurueckgewinnen laesst.
  add column rechnung_strasse    text,
  add column rechnung_hausnummer text,
  add column rechnung_plz        text,
  add column rechnung_ort        text,

  -- Wann der Nutzer die Einrichtung ausdruecklich abgeschlossen hat. Die
  -- Startseite entscheidet daran zwischen Einrichtung und Anwendung.
  --
  -- Es ist eine Nutzerhandlung nach Regel 8 und kein Zaehler: null heisst
  -- nicht "noch keine Objekte", sondern "noch nicht bestaetigt". Wer sein
  -- Objekt angelegt und nicht bestaetigt hat, bleibt in der Einrichtung.
  add column einrichtung_abgeschlossen_am timestamptz;

-- Was zusammengehoert, wird zusammen geprueft. Eine Privatperson traegt keine
-- Gesellschaftsangaben, eine Gesellschaft traegt Name und Form.
--
-- Die Pruefung steht hier und nicht nur in der Anwendung, weil der naechste
-- Schreibweg immer der ist, an den niemand gedacht hat — dasselbe Argument
-- wie in ADR 0054 fuer den Freigabe-Ausloeser.
alter table profil
  add constraint profil_gesellschaft_vollstaendig check (
    (rechtsform = 'privatperson'
      and gesellschaft_name is null
      and gesellschaft_form is null
      and gesellschaft_registernummer is null)
    or
    (rechtsform = 'gesellschaft'
      and gesellschaft_name is not null
      and gesellschaft_form is not null)
  );

comment on column profil.anzeigename is
  'Abgeleitet: bei einer Gesellschaft deren Name, sonst Vor- und Nachname. '
  'Gesetzt von lib/server/profil.ts, nicht von der Oberflaeche.';

comment on column profil.ist_unternehmer is
  'Abgeleitet: wahr allein fuer Formkaufleute (gmbh, gmbh_co_kg, ug, ag). '
  'Naeherung; die Option nach § 9 UStG gehoert an die gewerbliche Einheit, '
  'nicht an das Profil. Anwaltlich ungeprueft.';

comment on column profil.einrichtung_abgeschlossen_am is
  'Nutzerhandlung nach Regel 8, kein Zaehler. null heisst nicht "keine Daten", '
  'sondern "noch nicht bestaetigt".';
