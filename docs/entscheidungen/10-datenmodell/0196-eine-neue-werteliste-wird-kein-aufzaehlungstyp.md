---
id: 0196
titel: Eine neue feste Werteliste wird Prüfbedingung oder Katalogtabelle, kein Aufzählungstyp
status: entschieden
datum: 2026-09-23
bereich: datenmodell
betrifft:
  - supabase/migrations/
  - scripts/schema.mjs
grundlage: []
verwandt: [0014, 0101, 0181, 0193]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Schema führt feste Wertelisten auf vier Arten, und die Begründungen in den
Migrationen widersprechen sich (0017, 0019, 0056):

- 15 Aufzählungstypen (`create type ... as enum`), von `heizungsart` bis
  `zahlungsherkunft`.
- 11 Textspalten mit einer Prüfbedingung `check (spalte in (...))`; eine Liste
  mit vier Werten steht zweimal (0027 und 0031).
- Katalogtabellen: `kostenart` seit 0002 und `mietsache_art` seit 0056.
- 4 Listen, die nur im TypeScript stehen.

Die Aufzählungstypen haben dabei zweimal etwas gekostet. Einen Wert hinzufügen
lässt sich in Postgres nicht in derselben Transaktion benutzen, in der er
entsteht; Migration 0020 musste deshalb in 0020 und 0021 geteilt werden. Und ein
unbekannter Wert bricht beim Schreiben ab, statt geprüft zu werden: so ist die
Garage aus einem richtig gelesenen Vertrag gescheitert (Issue #96), was ADR 0181
zur Katalogtabelle geführt hat. ADR 0101 hat für die Verteilerschlüssel
entschieden, dass ihr Aufzählungstyp nicht bei jedem neuen Fall wächst.

Die Dokumentation von Supabase sagt dasselbe von der anderen Seite: ein
Aufzählungstyp nur für kleine, feste Listen, die sich selten ändern, und einen
Wert daraus zu entfernen ist nicht sicher.

## Entscheidung

Eine neue feste Werteliste wird

- eine **Katalogtabelle**, wenn ihre Einträge Eigenschaften tragen, sortiert oder
  angezeigt werden oder erwartbar wachsen, nach dem Muster von `mietsache_art`;
- sonst eine **Prüfbedingung** `check (spalte in (...))` an einer Textspalte.

Ein neuer Aufzählungstyp entsteht nicht. Die 15 bestehenden bleiben: sie
umzubauen kostete je eine Migration und bräche die erzeugten Typen, ohne dass
einer von ihnen heute stört.

Eine Liste, die nur im TypeScript steht und gespeichert wird, bekommt beim
nächsten Anfassen ihre Prüfbedingung.

## Begründung

**Die Prüfbedingung** lässt sich in einer Migration ändern, in der auch der neue
Wert gleich benutzt wird, und ein Wert lässt sich entfernen, wenn keine Zeile
ihn mehr trägt. Die Katalogtabelle kann zusätzlich wachsen, ohne dass sich das
Schema ändert, und trägt, was zu einem Wert gehört, statt es im Code zu
verteilen.

**Keinen neuen Aufzählungstyp**, weil beide Kosten aus seiner Bauart kommen und
sich nicht umgehen lassen: ein neuer Wert ist in derselben Transaktion nicht
benutzbar, und ein unbekannter bricht ab, statt geprüft zu werden.

**Die bestehenden bleiben**, weil eine Regel für Neues billig ist und ein Umbau
von fünfzehn Typen nicht. Der Nutzen eines Umbaus entsteht erst, wenn einer von
ihnen wachsen muss, und dann ist die Migration ohnehin fällig.

## Verworfene Alternativen

**Alles auf Katalogtabellen umstellen.** Einheitlich, aber für eine Liste aus
drei Zuständen, die sich nie ändern, eine Tabelle, eine Zugriffsregel, ein
Isolationstest und ein Verweis mehr.

**Aufzählungstypen weiter erlauben, wo die Liste „wirklich fest" ist.** So
wurden die fünfzehn begründet, und zwei davon mussten trotzdem geändert werden:
`zahlungsart` bekam einen Wert (0020), `abrechnungsstatus` einen neuen Namen für
einen (0009). Ob eine Liste fest ist, weiß man vorher nicht.

**Nichts festlegen.** Dann entsteht die fünfte Art.

## Folgen

`scripts/schema.mjs --pruefe` kennt die 15 Aufzählungstypen vom 2026-09-23 beim
Namen und meldet jeden weiteren (ADR 0193). Die Prüfung läuft in der CI gegen
die eingespielte Datenbank.

## Offene Punkte

Die zweimal geführte Liste aus 0027 und 0031 und die vier Listen, die nur im
TypeScript stehen, sind nicht angefasst. Sie folgen der Regel, wenn ihre Stelle
ohnehin geändert wird.
