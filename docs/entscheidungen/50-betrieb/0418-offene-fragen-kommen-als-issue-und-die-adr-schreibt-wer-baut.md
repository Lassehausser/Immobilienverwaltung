---
id: 0418
titel: Offene Fragen und Wünsche an den Server kommen als Issue und nicht als offene ADR, und die ADR schreibt, wer baut, beim Bauen
status: entschieden
datum: 2026-10-24
bereich: betrieb
betrifft:
  - AGENTS.md
  - docs/entscheidungen/README.md
grundlage: []
verwandt: [0053, 0059, 0387]
ersetzt:
geprueft: nein
---

## Kontext

AGENTS.md sagte bis heute: „Nicht entscheidbare Fragen kommen als ADR mit
Status `offen` in die Ablage.“ Daran hat sich Nico am 2026-10-23 gehalten
(#1338, #1339). Die offenen ADRs legten Lösungen für Dinge fest, die Lasse
später am Server baut. Sie warteten in der Reihe der Einreichungen auf seine
Freigabe und kollidierten untereinander in `KARTE.md` und `STAND.md`. Bei den
Fristen wurde vor der Entscheidung gebaut (#1341). #1338 ist auf Nicos Wunsch
geschlossen worden; die Fragen stehen seitdem als Issues (#1345 bis #1348,
#1350).

Lasse am 2026-10-24 (Durchsicht der Einreichungen, Issue #1351): offene
Fragen und Wünsche an den Server kommen als Issue; die ADR schreibt, wer baut,
beim Bauen; große Serverthemen bespricht Lasse vor dem Bauen mit Nico; kleine
laufen über die Freigabe im Voraus (ADR 0387). Zu ändern: AGENTS.md, dazu eine
kurze ADR. Am 2026-10-26: die bestehenden offenen ADRs bleiben.

Geschrieben von Claude am 2026-10-26 nach den Festlegungen in #1351.

## Entscheidung

**Eine offene Frage ist ein Issue, keine ADR.**

1. Offene Fragen und Wünsche an den Server kommen als Issue nach
   `aenderungswunsch.md`: das Problem, was der Vermieter davon merkt, was
   recherchiert ist, und ein Vorschlag. Keine ADR mit Status `offen`.
2. Die ADR schreibt, wer baut, und zwar beim Bauen, mit dem Status
   `entschieden`.
3. Große Serverthemen bespricht Lasse mit Nico, bevor gebaut wird. Kleine
   Serversachen laufen über die Freigabe im Voraus (ADR 0387).
4. Die offenen ADRs, die es heute gibt, bleiben, wie sie sind. Sie werden
   entschieden, ersetzt oder verworfen wie bisher.

## Begründung

Eine offene ADR ist ein Dokument mit einer Vorentscheidung, und sie braucht
eine Freigabe, bevor sie gilt. Wer den Server nicht baut, legt damit fest, wie
er gebaut wird, und die Einreichung wartet. Ein Issue trägt dieselbe
Recherche, ohne etwas festzulegen, und kollidiert in keiner gemeinsamen
Datei.

Wer baut, kennt beim Bauen die Folgen. Die Entscheidung dort zu schreiben,
heißt, sie mit dem Code zu prüfen.

## Verworfene Alternativen

**Offene ADRs behalten, nur schneller freigeben.** Die Kollisionen in
`KARTE.md` und `STAND.md` bleiben, und die Vorentscheidung auch.

**Die bestehenden offenen ADRs in Issues umwandeln.** Kostet Arbeit ohne
Nutzen; sie sind gelesen und verlinkt. Lasse am 2026-10-26: sie bleiben.

## Folgen

- AGENTS.md, Abschnitt „Entscheidungen festhalten“, ist geändert; der Hinweis
  in `docs/entscheidungen/README.md` verweist hierher.
- Der Status `offen` bleibt in der Vorlage, für die ADRs, die ihn schon
  tragen.
- 2026-10-27: Schreibt Nico beim Bauen am Server eine ADR, bleibt seine
  Einreichung bei Lasse zur Freigabe. `docs/` steht auf der Nie-Liste von
  ADR 0387 (`NIE_IM_VORAUS` in `scripts/pruefe-geschuetzte-pfade.mjs`), und
  so bleibt es (Lasse, 2026-10-27): eine Entscheidung liest Lasse ohnehin.
  Erster Fall: #1372 mit ADR 0424.

## Offene Punkte

- Keine.
