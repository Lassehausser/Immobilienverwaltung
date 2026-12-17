-- Der Verbrauchsanteil darf fehlen, bis jemand ihn braucht.
--
-- Migration 0001 hat `objekt.verbrauchsanteil_heizung` und
-- `verbrauchsanteil_warmwasser` als `not null default 0.70` angelegt, und die
-- Vollstaendigkeitspruefung der Einrichtung fuehrte beide als Pflichtfeld.
-- Beides zusammen heisst: wer ein Haus mit zentraler Heizung anlegt, muss den
-- Anteil waehlen, bevor er irgendetwas anderes tun kann.
--
-- **Gebraucht wird er dabei von niemandem.** Am 2026-09-19 nachgesehen: in
-- lib/abrechnung/, lib/rechnen.ts und lib/server/abrechnung.ts steht zu diesen
-- beiden Spalten kein einziger Treffer. Die Software teilt Heizkosten heute
-- nicht in Grund- und Verbrauchsanteil auf -- die Rechenwege der
-- HeizkostenV (§§ 7 bis 9b) sind nicht gebaut, und
-- docs/fachwissen/heizkosten.md sagt das am Ende selbst. Die einzige Regel,
-- die den Anteil prueft, liest ihn von einem hochgeladenen Blatt und nicht aus
-- dieser Spalte.
--
-- Dasselbe Muster wie die Wohnflaeche vor Migration 0037: ein Pflichtfeld,
-- das die Arbeit aufhaelt, bevor es irgendetwas traegt. Die Antwort ist
-- dieselbe -- **die Pflicht wandert dorthin, wo sie wirkt** (ADR 0090).
--
-- Was diese Migration **nicht** tut: die Spanne aufheben. Steht ein Wert da,
-- muss er weiter zwischen 0,50 und 0,70 liegen (§ 7 Abs. 1, § 8 Abs. 1
-- HeizkostenV). Nur "noch nicht gewaehlt" wird darstellbar, und das ist
-- `null` -- nicht 0,70. Eine Vorgabe am oberen Ende der Spanne sah aus wie ein
-- gesetzlicher Normalfall und ist keiner.
--
-- → ADR 0128

alter table objekt
  alter column verbrauchsanteil_heizung drop not null,
  alter column verbrauchsanteil_heizung drop default;

alter table objekt
  alter column verbrauchsanteil_warmwasser drop not null,
  alter column verbrauchsanteil_warmwasser drop default;

comment on column objekt.verbrauchsanteil_heizung is
  'Anteil der Heizkosten, der nach gemessenem Verbrauch verteilt wird. '
  '0,50 bis 0,70 nach § 7 Abs. 1 HeizkostenV; null heisst "noch nicht '
  'gewaehlt" und ausdruecklich nicht 0,70. Wird heute von keinem Rechenweg '
  'gelesen. Siehe ADR 0128 und docs/fachwissen/heizkosten.md.';

comment on column objekt.verbrauchsanteil_warmwasser is
  'Anteil der Warmwasserkosten nach gemessenem Verbrauch. 0,50 bis 0,70 nach '
  '§ 8 Abs. 1 HeizkostenV, dort ohne zwingenden Satz; null heisst "noch nicht '
  'gewaehlt". Siehe ADR 0128.';

-- Keine neue Tabelle, also keine neue Zugriffsregel: `objekt` hat ihre seit
-- Migration 0001, und eine geaenderte Spalte erbt sie.
