-- =============================================================================
-- Der Vermieter bestaetigt seine Einnahmen
--
-- Anlass: Entscheidung des Gruenders am 2026-09-09. Am Ende einer
-- Betriebskostenabrechnung soll er abhaken koennen: "Ja, ich habe alle meine
-- Mieteinnahmen wie erwartet erhalten."
--
-- Warum das eine Angabe des Vermieters ist und keine Rechnung: es gibt keine
-- Bankanbindung (ADR 0002), und solange es sie nicht gibt, weiss nur er, was
-- auf seinem Konto angekommen ist. ADR 0070 hat dasselbe fuer die
-- Rechnungsseite entschieden -- der Zahlungsstand einer Rechnung ist seine
-- Angabe, Bankdaten fuellen sie spaeter von selbst. Diese Spalte ist das
-- Gegenstueck auf der Einnahmenseite, und sie folgt bewusst demselben Muster
-- statt einem zweiten.
--
-- Zwei Spalten und nicht eine. Ein blosser Zeitstempel sagte "er hat
-- bestaetigt" und nicht, WAS er bestaetigt hat. Aendert danach jemand eine
-- Mietstufe, stuende die Bestaetigung unveraendert da und deckte eine Zahl,
-- die es nicht mehr gibt. Der mitgeschriebene Sollbetrag macht das
-- nachpruefbar: weicht er vom heute gerechneten ab, ist die Bestaetigung
-- ueberholt.
--
-- Dieselbe Ueberlegung wie bei `abrechnung_position.freigegeben_am` aus
-- Migration 0020 ("jedes Haekchen bekommt seinen Zeitstempel"), einen Schritt
-- weiter gedacht.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: keine neue Tabelle, `abrechnung` traegt ihre
-- Zugriffsregel seit Migration 0001.
-- =============================================================================

alter table abrechnung
  add column einnahmen_bestaetigt_am   timestamptz,
  add column einnahmen_bestaetigt_soll_cent bigint;

comment on column abrechnung.einnahmen_bestaetigt_am is
  'Wann der Vermieter bestaetigt hat, seine Mieteinnahmen fuer diesen Zeitraum '
  'wie erwartet erhalten zu haben. Null heisst: noch nicht bestaetigt. Ohne '
  'Bankanbindung ist das seine Angabe und keine Messung -- dasselbe Muster wie '
  'der Zahlungsstand einer Rechnung nach ADR 0070.';

comment on column abrechnung.einnahmen_bestaetigt_soll_cent is
  'Der Sollbetrag, den die Software beim Bestaetigen genannt hat: Kaltmiete '
  'und beide Vorauszahlungen ueber alle Mietverhaeltnisse des Zeitraums, '
  'anteilig ueber die Stufen. Steht hier etwas anderes als heute gerechnet '
  'herauskommt, hat sich seither eine Stufe geaendert und die Bestaetigung '
  'ist ueberholt.';

-- Beide zusammen oder keines. Ein Zeitstempel ohne Betrag waere die
-- Bestaetigung ohne das, was bestaetigt wurde -- und genau die zu vermeiden
-- ist der Zweck der zweiten Spalte.
alter table abrechnung
  add constraint einnahmen_bestaetigung_vollstaendig
  check (
    (einnahmen_bestaetigt_am is null and einnahmen_bestaetigt_soll_cent is null)
    or (einnahmen_bestaetigt_am is not null and einnahmen_bestaetigt_soll_cent is not null)
  );
