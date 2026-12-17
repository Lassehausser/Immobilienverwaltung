-- =============================================================================
-- Eine automatische Uebernahme bleibt ungeprueft, bis ein Mensch sie bestaetigt
--
-- Nach ADR 0206, Punkte 1 und 2. Bis heute kannte die Ablage nur Uebernahmen
-- durch einen Menschen: jede Uebernahme eines gelesenen Mietvertrags oder
-- einer eigenen Abrechnung setzte `beleg.vom_nutzer_geprueft`, und jede Zeile
-- im Feldabgleich, deren Wert stehen blieb, hiess `bestaetigt`. Nach ADR 0203
-- und ADR 0216 uebernimmt die Software ein durchweg klar gelesenes Blatt
-- selbst -- und beide Stellen behaupteten dann eine Pruefung, die es nicht
-- gab (Issue #390).
--
-- **Am Blatt ein eigener Vermerk mit Zeitpunkt.** `vom_nutzer_geprueft`
-- bleibt bei einer automatischen Uebernahme falsch und behaelt seine
-- Bedeutung. Ein gelesenes Blatt hat damit drei Zustaende: nicht uebernommen
-- (Vermerk leer, Haken falsch); uebernommen und ungeprueft (Vermerk gesetzt,
-- Haken falsch); geprueft (Haken wahr). Der Vermerk bleibt nach der
-- Bestaetigung stehen: er sagt dann, wie das Blatt uebernommen wurde.
--
-- **Am Feldabgleich die Spalte `angesehen`.** Der Ausgang sagt weiter, was aus
-- dem Wert wurde; `angesehen` sagt, ob ein Mensch dabei war. Alle bestehenden
-- Zeilen stammen vom Pruefbildschirm und gelten als angesehen.
--
-- **Kein dauerhafter Vorgabewert.** Die Spalte bekommt `true` nur fuer den
-- Bestand und verliert den Vorgabewert gleich danach. Eine neue Zeile muss
-- den Wert ausdruecklich setzen, sonst weist die Datenbank sie ab: eine
-- vergessene Angabe darf nicht als "angesehen" durchgehen (ADR 0206, Punkt 3).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: die bestehenden Regeln
-- auf `beleg` (Migration 0059) und `feldabgleich` (Migration 0055) gelten je
-- Zeile und decken die neuen Spalten.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table beleg
  add column automatisch_uebernommen_am timestamptz;

comment on column beleg.automatisch_uebernommen_am is
  'Wann die Software dieses gelesene Blatt ohne Pruefbildschirm uebernommen '
  'hat, weil jedes Pflichtfeld klar gelesen war (ADR 0203, 0216). Null: nie '
  'automatisch uebernommen. Solange vom_nutzer_geprueft falsch ist, ist die '
  'Uebernahme ungeprueft; die Bestaetigung setzt den Haken und laesst diesen '
  'Vermerk stehen. ADR 0206.';

alter table feldabgleich
  add column angesehen boolean not null default true;

alter table feldabgleich
  alter column angesehen drop default;

comment on column feldabgleich.angesehen is
  'Ob ein Mensch die Werte gesehen hat, als diese Zeile entstand. Falsch bei '
  'einer automatischen Uebernahme; die spaetere Bestaetigung schreibt einen '
  'zweiten Abgleich mit wahr. Ohne Vorgabewert: wer einfuegt, sagt es. ADR 0206.';
