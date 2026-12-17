---
id: 0045
titel: Servercode wohnt unter lib/server/, und drei Pruefungen halten die Grenze
status: entschieden
datum: 2026-09-05
bereich: sicherheit
betrifft:
  - lib/server/README.md
  - scripts/pruefe-harte-regeln.mjs
  - tests/harte-regeln.test.ts
  - .claude/hooks/wache.mjs
grundlage: []
verwandt: [0006, 0033, 0043]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Weg vom Browser in die Datenbank braucht erstmals Servercode: eine Sitzung,
eine Route zum Hochladen, spaeter das Rechnen. Damit entsteht auch erstmals die
Moeglichkeit, einen Schluessel in eine Datei zu schreiben, die im Browser landet.

Next.js legt Oberflaeche und Servercode im selben Baum ab. Was wo laeuft,
entscheidet eine Zeile am Dateikopf oder die Stellung im Verzeichnis. Eine Zeile
ist keine Grenze: sie faellt beim Verschieben weg, beim Kopieren mit, und
niemandem faellt es auf.

Dazu kommt ADR 0043. Der Zuschnitt in `.github/CODEOWNERS` folgt Ordnern.
Solange Servercode ueber `app/` verstreut liegt, laesst sich Besitz nicht an
Ordnern festmachen — und `app/` ist der Ordner, der spaeter der Oberflaeche
gehoeren soll.

Zum Zeitpunkt dieser Entscheidung gibt es weder `lib/server/` noch `app/api/`
noch ein einziges `process.env` unter `app/` oder `lib/`. Die Pruefungen sind
also trivial gruen.

## Entscheidung

**`lib/server/` ist der Schluesselraum.** Dort liegt Code, der einen Schluessel
oder einen Datenbank- beziehungsweise Storage-Client haelt.

**`app/api/` enthaelt Durchreichen.** Sie nehmen die Anfrage entgegen, rufen
genau eine Funktion aus `lib/server/` und geben deren Antwort zurueck.

Drei Pruefungen in `scripts/pruefe-harte-regeln.mjs`, im pre-commit-Hook, im
PostToolUse-Hook und in der CI mit `--alle`:

1. `process.env` ist unter `app/` und `lib/` nur im Schluesselraum zulaessig.
2. Nichts unter `app/` importiert unmittelbar aus `lib/server/`, `lib/beleg/`
   oder `lib/abrechnung/`. Durchreichen sind ausgenommen, fuer sie gilt 3.
3. Dateien unter `app/api/` importieren ausschliesslich aus `lib/server/` und
   `next/`.

Gebaut **bevor** es Servercode gibt, nicht danach.

## Begruendung

Die Definition lautet „haelt einen Schluessel oder einen Client" und nicht
„laeuft auf dem Server". Nach der zweiten muesste `lib/beleg/` umziehen — 1179
Zeilen, vier Testdateien, alle Importe —, obwohl es kein Geheimnis kennt und nur
deshalb serverseitig ist, weil `sortierung.ts` `node:zlib` braucht. Die erste
Definition trennt nach dem, worauf es ankommt: wer ein Geheimnis sieht.

**Jetzt und nicht spaeter**, weil eine Pruefung, die beim ersten Lauf gegen
bestehenden Code rot wird, abgeschwaecht statt befolgt wird. Heute kostet sie
nichts, weil nichts sie verletzt. In drei Monaten waere sie eine Aufraeumaktion
mit Termindruck. Dasselbe Argument steht in ADR 0033 ueber die zweite Schicht.

Pruefung 1 ist die wichtigste. Ein Schluessel in einer Datei, die ausgeliefert
wird, ist oeffentlich, und zwar sofort und rueckwirkend. Die uebrigen beiden
schuetzen die Ordnung, diese schuetzt vor einem Schaden, der sich nicht
zuruecknehmen laesst.

Pruefung 2 prueft den **unmittelbaren** Import. Der Weg
`app/ -> lib/rechnen.ts -> lib/abrechnung/` bleibt offen, sonst waere
`lib/rechnen.ts` als Vertrag wertlos: es ist genau dafuer da, den Rechenkern
erreichbar zu machen, ohne ihn offenzulegen.

Pruefung 3 wird am ehesten weggelassen und traegt am meisten. Ohne sie wandert
Logik in die Durchreichen, und die liegen in dem Ordner, der der Oberflaeche
gehoeren soll. Die Grenze waere nach kurzer Zeit unscharf, ohne dass jemand eine
Entscheidung getroffen haette.

## Verworfene Alternativen

**Die Grenze am Dateikopf.** `'use client'` und `'use server'` sind das Mittel,
das Next.js selbst anbietet. Eine Zeile am Dateianfang ist aber kein Ort: sie
laesst sich nicht besitzen, nicht in `CODEOWNERS` eintragen und nicht in einem
Diff ueberblicken.

**`lib/beleg/` mitverschieben**, weil es serverseitig laeuft. Grosser Umbau ohne
Gewinn: es kennt kein Geheimnis, und die Pruefungen sichern nichts, was dort zu
sichern waere.

**Eine Zeilenzahlgrenze fuer Durchreichen.** Naheliegend und misst das Falsche.
Eine Route mit Groessenpruefung, MIME-Pruefung und Multipart-Verarbeitung hat
schnell fuenfzig Zeilen und entscheidet trotzdem nichts. Umgekehrt entscheidet
eine dreizeilige Route mit einer Bedingung darin sehr wohl etwas. Die
Importliste sagt, woher die Bausteine kommen; die Zeilenzahl sagt nichts.

**Erst bauen, dann pruefen.** Haette die Pruefungen an echtem Code entwickelt
statt an gedachtem. Faellt aus dem oben genannten Grund aus.

**Nur in der CI pruefen, nicht im Werkzeug-Hook.** Waere billiger. Der
Werkzeug-Hook meldet den Verstoss aber in dem Moment, in dem er entsteht, und
nicht drei Commits spaeter. Dasselbe Argument steht in ADR 0033.

## Folgen

`scripts/pruefe-harte-regeln.mjs` kennt einen neuen Aufrufweg `--text <pfad>`,
der den Inhalt von stdin liest. Er ist ausschliesslich fuer
`tests/harte-regeln.test.ts` da: eine echte Verstossdatei im Baum abzulegen ginge
nicht, weil `app/verstoss.tsx` selbst ein Verstoss waere und jeden anderen Lauf
rot machte.

`--alle` laeuft nicht mehr nur ueber `lib/abrechnung/`, sondern ueber `lib/` und
`app/`. Der PostToolUse-Hook ruft das Skript jetzt fuer jede Quelldatei unter
`app/` und `lib/`, nicht nur fuer den Rechenkern.

`app/api/` ist damit ein eigener Besitzbereich und kann in `CODEOWNERS` von
`app/` abgetrennt werden. Das schliesst die Luecke aus ADR 0043, wonach der
erste echte Datenbankzugriff auf der Seite der Oberflaeche entstanden waere.

Fuenfzehn Testfaelle in `tests/harte-regeln.test.ts`. Sie pruefen das Skript,
nicht den Baum; der letzte prueft zusaetzlich, dass der Baum die Grenze heute
einhaelt.

## Offene Punkte

**Testdateien unter `lib/` sind nicht ausgenommen.** `lib/beleg/__tests__/` liest
heute kein `process.env`; braucht ein Test dort spaeter einen Schluessel, wird
Pruefung 1 rot. Dann ist zu entscheiden, ob die Ausnahme kommt oder der Zugang
ueber den Schluesselraum laeuft. Bewusst nicht vorweggenommen.

**Server Actions ausserhalb von `app/api/` sind nicht erfasst.** Eine Datei unter
`app/` mit `'use server'` waere serverseitig und faellt unter Pruefung 2, nicht
unter Pruefung 3. Solange keine gebaut wird, ist das folgenlos; sie zu bauen ist
eine Entscheidung, die hier nicht getroffen ist.

**Die Pruefungen lesen Text, nicht das Modulnetz.** Ein Import, der ueber eine
Variable oder einen erzeugten Pfad laeuft, faellt durch. Dasselbe gilt fuer
Regel 2 seit ADR 0033 und ist dort in Kauf genommen.
