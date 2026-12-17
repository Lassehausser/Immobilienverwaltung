-- Die Heizungsart darf fehlen, bis jemand sie braucht.
--
-- Migration 0001 hat `objekt.heizungsart` als `not null` angelegt. Zusammen
-- mit der Vollstaendigkeitspruefung heisst das: wer beim Hochladen eines
-- Mietvertrags ein neues Haus anlegt, muss die Heizungsart waehlen, bevor er
-- weiterkommt. Sie steht in keinem Mietvertrag -- ADR 0089 fuehrt sie selbst
-- als eine der drei Angaben auf, die ein Vertrag nicht nennt. Der Vermieter
-- sitzt also vor einem fremden Dokument und wird nach etwas gefragt, das
-- darin nicht steht.
--
-- **Gebraucht wird sie dabei von keinem Rechenweg.** Am 2026-09-21
-- nachgesehen: in lib/abrechnung/ steht zu `heizungsart` kein einziger
-- Treffer. Ihre einzige Wirkung ist, dass `hatZentraleHeizung()` in
-- lib/modell.ts an ihr die Frage nach dem Verbrauchsanteil an- und
-- ausschaltet -- und der ist seit Migration 0045 selbst keine Pflicht mehr,
-- aus demselben Grund.
--
-- Dasselbe Muster wie die Wohnflaeche vor Migration 0037, die Gesamtflaeche
-- vor 0043 und der Verbrauchsanteil vor 0045: ein Pflichtfeld, das die Arbeit
-- aufhaelt, bevor es etwas traegt. Die Antwort ist dieselbe -- **die Pflicht
-- wandert dorthin, wo sie wirkt** (ADR 0090).
--
-- Was diese Migration **nicht** tut: den Aufzaehlungstyp antasten. `keine`
-- bleibt, was es ist -- eine Aussage des Vermieters, dass es keine gemeinsame
-- Heizung gibt. `null` heisst "noch nicht gewaehlt" und ausdruecklich nicht
-- `keine`. Die beiden zu vermischen hiesse, im Namen des Vermieters die
-- Heizkostenabrechnung fuer dieses Haus lautlos abzuschalten.
--
-- Eine Vorgabe bekommt die Spalte deshalb auch nicht. Eine Vorbelegung sieht
-- aus wie eine getroffene Wahl; bis heute stand in der Maske
-- "Zentralheizung, Gas", und wer durchgeklickt hat, hatte eine Gasheizung im
-- Bestand, die er nie gewaehlt hat.
--
-- → ADR 0149

alter table objekt
  alter column heizungsart drop not null;

comment on column objekt.heizungsart is
  'Womit das Gebaeude beheizt wird. Entscheidet nach § 1 Abs. 1 HeizkostenV, '
  'ob die Verordnung ueberhaupt greift: sie gilt fuer Zentralheizungen und '
  'zentrale Warmwasseranlagen. null heisst "noch nicht gewaehlt" und '
  'ausdruecklich nicht ''keine'' -- jenes ist eine Aussage des Vermieters. '
  'Wird heute von keinem Rechenweg gelesen. Siehe ADR 0149.';

-- Keine neue Tabelle, also keine neue Zugriffsregel: `objekt` hat ihre seit
-- Migration 0001, und eine geaenderte Spalte erbt sie.
