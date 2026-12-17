---
id: 0195
titel: Wie das Schema heute aussieht, zeigt die Datenbank selbst und keine Datei, die jemand pflegt
status: entschieden
datum: 2026-09-23
bereich: betrieb
betrifft:
  - scripts/schema.mjs
  - docs/schema-README.md
  - AGENTS.md
  - .github/workflows/pruefe.yml
grundlage: []
verwandt: [0009, 0012, 0041, 0193]
ersetzt:
geprueft: entfaellt
---

## Kontext

Wer am 2026-09-23 wissen wollte, wie eine Tabelle aussieht, hatte drei Quellen,
und keine taugte:

- `docs/schema-README.md`, auf die `AGENTS.md` bei jeder Schemaänderung
  verweist, beschrieb den Stand von Migration 0010 und nannte 20 der 37
  Tabellen. Die Bankanbindung und die Mietanpassung führte sie als „bewusst
  nicht modelliert", beide stehen inzwischen im Schema.
- `lib/database.types.ts` ist aktuell, zeigt aber nur Spalten und Typen. Was
  beim Löschen passiert, welche Regel gilt, warum eine Spalte da ist, steht
  dort nicht.
- Die 56 Migrationen selbst. 2702 ihrer 5494 Zeilen sind Kommentar, und die
  Kommentare an Tabellen und Spalten (`comment on`) sind gut. Aber um den
  heutigen Stand von `mietverhaeltnis` zu kennen, muss man 16 Migrationen in der
  richtigen Reihenfolge im Kopf einspielen.

Für einen Agenten, der eine Tabelle ändern soll, heißt das: entweder er liest
eine falsche Beschreibung, oder er liest sechzehn Dateien.

## Entscheidung

Den heutigen Stand einer Tabelle zeigt `node scripts/schema.mjs <tabelle>`: aus
dem Katalog der Datenbank gelesen, mit Spalten und ihren Kommentaren, Verweisen
und dem, was beim Löschen passiert, Bedingungen, Zugriffsregeln, Indizes,
Auslösern und den Entscheidungen, die die Tabelle beim Namen nennen.

Lokal liest es mit `--linked` die Übungsdatenbank, ohne Docker. In der CI
schreibt es die Übersicht über alle Tabellen in die Zusammenfassung jedes Laufs,
so wie sie aus den Migrationen des Zweiges entsteht.

Es entsteht **keine Datei im Repository**. `docs/schema-README.md` behält die
Grundregeln und das Fachliche und verweist für den Bestand auf das Skript.

## Begründung

**Aus der Datenbank, weil nur sie nicht veralten kann.** Die von Hand geführte
Beschreibung nannte im Kopf den Stand von Migration 0010 und war an einer
einzigen Stelle bis Migration 0040 nachgezogen. Den Widerspruch in derselben
Datei hat niemand bemerkt, weil nichts sie prüfte.

**Keine erzeugte Datei im Repository**, weil sie sich mit jeder Migration
änderte und in jedem Nachziehen im Konflikt stünde. `KARTE.md` und `STAND.md`
zeigen, was das kostet: 90 der 98 Zusammenführungen mit `main`, die von Hand
gelöst werden mussten, lagen in diesen beiden Dateien. Dazu kommt, dass sich
eine solche Datei lokal nicht neu erzeugen ließe: der Stand eines Zweiges
entsteht erst in einer Datenbank, die hier ohne Docker nicht läuft.

**Je Tabelle abrufbar**, weil das die Frage ist, die gestellt wird. Wer
`mietsache_betrag` ändert, braucht diese Seite und nicht siebenunddreißig.

## Verworfene Alternativen

**Die README von Hand nachziehen.** Wäre heute richtig und in einer Woche wieder
falsch, aus demselben Grund wie zuvor.

**`docs/SCHEMA.md` erzeugen, einchecken und in der CI auf Aktualität prüfen**,
wie `KARTE.md`. Ein weiterer Konfliktherd, siehe Begründung, und lokal nicht zu
erzeugen.

**Deklarative Schemata von Supabase**: die Tabellen stehen je in einer Datei
unter `supabase/schemas/`, und die Migrationen werden daraus erzeugt. Das wäre
Übersicht und Quelle in einem. Es braucht lokal Docker, erfasst keine
Datenänderungen, und 13 der 56 Migrationen ändern Daten. Die erzeugten
Migrationen trügen außerdem nicht mehr die Begründungen, die heute die Hälfte
der Migrationszeilen ausmachen.

**Die Übersicht aus den Migrationen rechnen**, wie `typen-aktuell.mjs` es für
die Spaltennamen tut. Regeln, die dreimal umgeschrieben wurden, und Rechte, die
Supabase selbst vergibt, lassen sich so nicht verlässlich nachbauen.

## Folgen

`scripts/schema.mjs` liest den Katalog mit einer einzigen Abfrage über `supabase
db query`; dieselbe Abfrage trägt die Prüfung aus ADR 0193. In
`.github/workflows/pruefe.yml` schreibt ein Schritt die Übersicht in die
Zusammenfassung; er darf scheitern, ohne den Lauf rot zu machen.

`AGENTS.md` verweist unter „Wo Kontext liegt" für Schemaänderungen auf das
Skript. `docs/schema-README.md` verliert den Baum der Tabellen aus Migration
0001, die veraltete Einrichtung und die zwei Zeilen „bewusst nicht modelliert",
die längst modelliert sind.

## Offene Punkte

Die Übungsdatenbank trägt den Stand von `main`, sobald er eingespielt ist, nicht
den eines Zweiges. Wer lokal nachsieht, sieht, was gilt, und nicht, was er
gerade baut. Den Stand des Zweiges zeigt nur die Zusammenfassung der CI.
