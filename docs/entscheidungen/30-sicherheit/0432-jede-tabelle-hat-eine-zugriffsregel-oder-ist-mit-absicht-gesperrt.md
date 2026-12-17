---
id: 0432
titel: Jede Tabelle hat eine Zugriffsregel oder ist mit Absicht gesperrt, und vor dem ersten fremden Vermieter prüft jemand von außen
status: entschieden
datum: 2026-10-28
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - scripts/pruefe-rls.mjs
  - scripts/schema.mjs
  - tests/isolation.test.ts
grundlage:
  - "Art. 32 DSGVO"
verwandt: [0010, 0016, 0035, 0192, 0264]
ersetzt: 0007
geprueft: nein
---

## Kontext

ADR 0007 vom 2026-08-06 hat festgehalten, dass Row Level Security auf allen
Tabellen an war, aber fast keine Tabelle eine Regel hatte. Sie zählte fünf
Punkte auf, die zu entwickeln waren, und sperrte die Aufnahme echter Daten,
bis alle fünf erledigt und von außen geprüft sind. Ihr letzter Stand vom
2026-09-08 nannte vier Tabellen ohne Regel.

Lasse am 2026-10-28, auf die Frage, ob 0007 auf den heutigen Stand gebracht
und geschlossen werden soll: „ja“.

Nachgesehen am 2026-10-28 auf `main` (b071928f):

1. **Eine Regel je Tabelle.** `scripts/pruefe-rls.mjs` zählt 54 Tabellen, alle
   mit Row Level Security, 50 mit mindestens einer Regel. Ohne Regel bleiben
   vier:
   - `laeufe.lauf` und `laeufe.zeile`, das Archiv der Testläufe (ADR 0264).
     Sie liegen im eigenen Schema `laeufe`. Migration 0083 entzieht dort
     `public`, `anon` und `authenticated` jedes Recht, und gelesen wird nur
     mit dem Dienstschlüssel aus `scripts/laeufe.mjs`.
   - `zaehler` und `zaehlerstand` aus Migration 0001. Sie werden nirgends
     gelesen oder geschrieben. Den Verbrauch führt seit Migration 0092 eine
     andere Tabelle.
2. **Getrennte Rechte je Vorgang.** ADR 0192 hat bewusst eine Regel je Tabelle
   statt je Vorgang gewählt. Der konkrete Fall aus 0007, dass eine
   freigegebene Abrechnung nicht mehr geändert werden darf, steht als Auslöser
   in der Datenbank (Migration 0015 gegen das Ändern und 0058 gegen das
   Löschen einer `abrechnung`, 0072 für `ausgangsfassung`).
3. **Rollen.** Migration 0136 entzieht `anon` die Rechte auf `public`, auch
   für künftige Tabellen. `scripts/schema.mjs --pruefe` meldet in der CI jede
   Tabelle, auf der `anon` wieder ein Recht hat.
4. **Storage.** Seit Migration 0011 erledigt, für `ausgang` mit Migration 0072
   ebenso.
5. **Isolationstest.** `tests/isolation.test.ts` hält 293 Fälle, in der CI
   gegen eine wegwerfbare Datenbank (ADR 0024).

Offen ist allein die externe Prüfung, die 0007 vor dem ersten
Kundendatensatz verlangt hat. Die beiden Durchsichten vom 2026-10-15 und
2026-10-20/22 waren interne, keine von außen.

## Entscheidung

**Jede Tabelle hat eine Zugriffsregel in der Form aus ADR 0192, oder sie ist
mit Absicht für jede angemeldete Person gesperrt. Ein Fehlen ist nur mit
Grund erlaubt, der in einer Entscheidung steht. Bevor der erste fremde
Vermieter echte Daten einträgt (ADR 0072), prüft jemand von außen Regeln,
Storage und Migrationskette.**

Heute mit Grund ohne Regel: `laeufe.lauf`, `laeufe.zeile` (Archiv, nur
Dienstschlüssel) und `zaehler`, `zaehlerstand` (unbenutzt, ohne
Zugriffsweg).

## Begründung

0007 war eine offene Frage mit einer Arbeitsliste. Die Liste ist bis auf die
externe Prüfung abgearbeitet, und die Regeln sind seitdem maschinell gesichert
(`pruefe-rls.mjs`, `schema.mjs --pruefe`, Isolationstest). Eine offene
Entscheidung, deren Zustandsbeschreibung vier Wochen hinter dem Code liegt,
liest sich wie eine geltende Warnung. Sie wird deshalb durch den heutigen Stand
ersetzt.

Die Bedingung der externen Prüfung bleibt und steht jetzt hier. Sie war in 0007
der wichtigste Satz, und er darf mit dem Schließen nicht verschwinden.

## Verworfene Alternativen

**0007 auf `entschieden` setzen und fortschreiben.** 0007 hat keine
Entscheidung, nur eine Liste. Ein Status `entschieden` ohne Entscheidung
widerspräche der Vorlage.

**`zaehler` und `zaehlerstand` jetzt löschen.** Das wäre die ehrliche Antwort,
wie bei ADR 0102. Es braucht aber eine Migration, und die gehört nicht in eine
Einreichung, die nur Entscheidungen enthält.

## Folgen

2026-10-28: ADR 0007 steht auf `ersetzt`.

## Offene Punkte

- 2026-10-28: Externe Prüfung vor dem ersten fremden Vermieter. Ein bis zwei
  Tage, gezielt auf Regeln, Storage und Migrationskette, wie 0007 es
  vorgeschlagen hat.
- 2026-10-28: `zaehler` und `zaehlerstand` löschen, mit eigener Migration.
