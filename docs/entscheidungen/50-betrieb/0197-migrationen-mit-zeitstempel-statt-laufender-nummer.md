---
id: 0197
titel: Ob neue Migrationen einen Zeitstempel statt einer laufenden Nummer tragen, ist nicht entschieden
status: offen
datum: 2026-09-23
bereich: betrieb
betrifft:
  - supabase/migrations/
  - scripts/nummern.mjs
  - scripts/ablauf-wache.mjs
grundlage: []
verwandt: [0012, 0041, 0193]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Migrationen tragen vierstellige laufende Nummern, `0001` bis `0059`. Zwei
Zweige, die am selben Tag eine Migration anlegen, nehmen dieselbe Nummer, und
Git bemerkt es nicht: zwei Dateien mit verschiedenem Namen führen ohne Konflikt
zusammen. Supabase merkt sich die Nummer und nicht den Dateinamen, hält den
fremden Schritt für erledigt und überspringt ihn still (Issue #21, ABLAUF.md).

Dagegen steht heute Handwerk: `scripts/nummern.mjs --naechste` fragt den Server,
`scripts/ablauf-wache.mjs` hält das Anlegen auf, `nummern.mjs --pruefe` läuft im
pre-commit- und pre-push-Hook, und ABLAUF.md verlangt, einen Zweig nach dem
Nehmen einer Nummer sofort zu schieben. Am 2026-09-23 lagen Migration 0057 und
die Entscheidungen 0189 und 0190 auf Zweigen, die noch nicht zusammengeführt
waren.

Supabase selbst benennt Migrationen mit einem Zeitstempel auf die Sekunde,
`YYYYMMDDHHMMSS_name.sql` (`supabase migration new`). Zwei Zweige kollidieren
damit praktisch nie.

Die Frage kam bei der Durchsicht der Datenbank vom 2026-09-23 auf, als eine der
Empfehlungen von Supabase, die zu prüfen sind.

## Warum offen

Der Wechsel nähme den stillen Fehler aus Issue #21 für Migrationen fast ganz
weg. Aber er kostet:

- Zwei Schreibweisen nebeneinander, `0059_...` und `20260924...`, für immer; die
  alten Dateien sind nach Regel 4 unveränderlich.
- `nummern.mjs` und `ablauf-wache.mjs` erkennen eine Migration an vier
  Ziffern vor dem Unterstrich, zusammen an vier Stellen. Eine Datei nach dem
  neuen Muster sähen beide heute gar nicht.
- Die Entscheidungen brauchen ihre laufende Nummer weiter, als Verweis in Text
  und Code. Für sie bleibt das Handwerk ohnehin.
- Dass Supabase eine Datei `2026...` hinter `0059` einsortiert, ist nach dem
  Vergleich der Namen als Text zu erwarten und nicht ausprobiert. Ein Irrtum
  hier ist genau der Fehler, den der Wechsel vermeiden soll.

Und es fehlt die Zahl, die den Nutzen trägt: wie oft ist eine Nummer tatsächlich
doppelt vergeben worden, und was hat es jedes Mal gekostet?

## Kandidaten

**Bei vier Ziffern bleiben.** Die Werkzeuge stehen und fangen den Fall ab,
solange jeder seinen Zweig sofort schiebt.

**Neue Migrationen mit Zeitstempel.** Die alten bleiben, wie sie sind. Die
Werkzeuge lernen beide Schreibweisen; `nummern.mjs` braucht für Migrationen dann
keine Vergabe mehr.

## Blockiert

Nichts.

## Nächster Schritt

In der Geschichte zählen, wie oft eine Migrationsnummer doppelt vergeben und
umnummeriert wurde und was es jedes Mal gekostet hat. Mit dieser Zahl ist die
Frage entscheidbar. Vor einem Wechsel einmal `npx supabase db push --dry-run`
mit einer Datei nach dem neuen Muster gegen die Übungsdatenbank laufen lassen.
