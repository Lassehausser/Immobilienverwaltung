---
id: 0453
titel: Im Betrieb gibt es keinen Nachbau; die Anwendung auf Fly läuft nur in der Stellung „http“, und was es nur im Nachbau gibt, ist dort gesperrt und ausgeblendet, angebunden wird erst, was die Generalprobe vermisst
status: entschieden
datum: 2026-10-30
bereich: betrieb
betrifft:
  - app/anbindung/index.ts
  - Dockerfile
  - .github/workflows/
verwandt: [0045, 0439, 0438]
grundlage: []
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Oberfläche kennt drei Stellungen (`app/anbindung/index.ts`): `mock` (alles
aus dem Browser), `gemischt` (was angebunden ist vom Server, der Rest aus dem
Browser) und `http` (alles vom Server). Ohne Angabe gilt bis heute `mock`.
ADR 0439, Punkt 5, hat entschieden, dass die Anwendung im Betrieb ohne
gesetzte Stellung abbricht.

Offen blieb dort (ADR 0439, Offene Punkte): sieben Aufrufe gibt es nur im
Nachbau, darunter das Laden und Speichern der Einstellungen. Am 2026-10-30
nachgesehen: in der Stellung `http` rufen sie Adressen, für die es keine
Route gibt, und scheitern. In der Stellung `gemischt` landen sie still im
Browser.

Lasse am 2026-10-30, Antwort 5: sperren und unsichtbar machen; angebunden
wird nur, was in der Generalprobe fehlt.

## Entscheidung

**Die Anwendung auf Fly läuft nur in der Stellung `http`. Was es nur im
Nachbau gibt, ist dort gesperrt und ausgeblendet.**

1. **Nur `http`.** Ein Bau für den Betrieb ohne Stellung oder mit `mock` oder
   `gemischt` bricht ab, statt zu starten.
2. **Gesperrt.** Ein Aufruf ohne Route scheitert, wie heute; er fällt nie
   still in den Browser zurück.
3. **Ausgeblendet.** Die Oberfläche zeigt keinen Knopf und keine Seite, die
   nur an einem solchen Aufruf hängt (Nico).
4. **Angebunden wird, was die Generalprobe vermisst** (#1431). Jeder solche
   Fall wird ein eigenes Issue am Meilenstein.

## Begründung

Ein Tester, dessen Einstellung nur im Browser liegt, verliert sie beim
Gerätewechsel und weiß nicht warum. Ein Knopf, der scheitert, ist besser als
einer, der still etwas Falsches tut; ein Knopf, den es gar nicht gibt, ist
besser als beides. Was davon wirklich fehlt, zeigt die Generalprobe billiger
als jede Vermutung vorher.

## Verworfene Alternativen

**Alle sieben vor dem Start anbinden.** Bindet Zeit an Aufrufe, von denen
nicht feststeht, dass ein Tester sie braucht.

**`gemischt` im Betrieb erlauben.** Genau der stille Fall aus #705.

## Folgen

Der Bau für Fly setzt die Stellung `http` fest, als Angabe beim Bauen.

Die Liste der sieben steht in `node scripts/angebunden.mjs`; sie ist auch die
Liste dessen, was auszublenden ist.

## Offene Punkte

Keine.
