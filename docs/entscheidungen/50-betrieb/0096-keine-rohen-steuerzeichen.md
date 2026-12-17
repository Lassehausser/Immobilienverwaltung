---
id: 0096
titel: Eine versionierte Textdatei trägt kein rohes Steuerzeichen
status: entschieden
datum: 2026-09-14
bereich: betrieb
betrifft:
  - scripts/pruefe-harte-regeln.mjs
  - tests/harte-regeln.test.ts
  - .githooks/pre-commit
  - .githooks/pre-push
  - .github/workflows/pruefe.yml
  - AGENTS.md
grundlage:
verwandt: [0005, 0023, 0033]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-12 um 18:59 kam mit Commit `e7ade90` ein **rohes NUL-Byte** in
`app/anbindung/mock.ts`. Es stand in einer Zeichenklasse, in der die vier
Zeichen `\x00` gemeint waren: `/[^\x00-\xFF]/` war beabsichtigt, abgelegt wurde
`/[^<NUL>-ÿ]/` mit dem Byte selbst und einem literalen `ÿ`. Vermutlich hat das
schreibende Werkzeug die Escape-Sequenzen ausgewertet statt sie abzulegen;
dafür spricht, dass beide Grenzen betroffen waren und keine andere Stelle.

Es stand **39 Stunden und 40 Minuten** auf `main`, bis PR #83 es behoben hat.
In dieser Zeit hat keine einzige Prüfung angeschlagen. Die Datei ist 1768
Zeilen lang und spielt der Oberfläche den Server vor.

Was das anrichtet, ist nicht der Absturz, sondern das Gegenteil davon. `file(1)`
meldete für die Datei `data`, und GNU `grep` behandelt eine Datei mit einem
NUL-Byte als binär: eine Textsuche über `app/` **überspringt sie still** und
meldet null Treffer statt eines Fehlers. Nachgestellt an beiden Fassungen:
`grep -c mockClient` findet in der alten Fassung nichts und gibt Exit 1, in der
neuen einen Treffer. Mit `grep -a` erzwungen, findet auch die alte den Treffer.

Drei Umstände haben dafür gesorgt, dass es niemandem auffiel:

1. **Git schlägt nicht an.** Seine Binärerkennung sieht nur die ersten 8000
   Bytes einer Datei an; das NUL lag bei Byte **33349** von 79326. `git diff`,
   `git grep` und die Ansicht auf GitHub blieben deshalb normal. Auch
   `* text=auto` aus `.gitattributes` greift aus demselben Grund nicht.
2. **Am Bildschirm ist nichts zu sehen.** Ein NUL-Byte hat keine Darstellung.
3. **Ein stiller Fehlschlag sieht aus wie ein Befund.** Wer sucht und nichts
   findet, schließt auf Abwesenheit und nicht auf eine übersprungene Datei.

Gefunden wurde es beiläufig, bei der Durchsicht einer anderen Einreichung. Ein
zweites Mal wäre es nicht gefunden worden.

`AGENTS.md` sagt über sich selbst: „Jede Regel nennt ihre maschinelle
Absicherung. Wo keine steht, ist die Regel unzuverlässig." Für diese gab es
keine, und es gab sie an keiner der vier Stellen — nicht im Werkzeug-Hook,
nicht im pre-commit, nicht im pre-push, nicht in der CI.

## Entscheidung

Eine versionierte Textdatei trägt kein rohes Steuerzeichen.

Verworfen wird jedes Byte unterhalb von `0x20` sowie `0x7F`. **Erlaubt bleiben
Tabulator (`0x09`), Zeilenumbruch (`0x0A`) und Wagenrücklauf (`0x0D`).**

Geprüft wird in `scripts/pruefe-harte-regeln.mjs`, als vierte Prüfung neben
Regel 2 und den beiden aus ADR 0045. Drei Festlegungen gehören dazu:

- **Gelesen werden Bytes, nicht Text.** Wer die Datei als `utf8` liest, bekommt
  aus dem Byte ein Zeichen und sieht genau das nicht mehr, worum es geht.
- **Der Geltungsbereich ist jede versionierte Datei**, nicht nur `app/` und
  `lib/`. Das ist die einzige Prüfung dieses Skripts, die darüber hinausreicht.
- **Binärdateien sind an ihrer Endung ausgenommen** (`.ico`, `.png`, `.pdf`,
  Schriften, Archive). Heute trägt allein `app/favicon.ico` solche Bytes, mit
  14051 Stück zu Recht.

An der Vormerkung läuft sie über jede vorgemerkte Datei, unter `--alle` über
alles, was `git ls-files` kennt. Keine Aufhebung: ein rohes Steuerzeichen in
einer Textdatei ist in keinem Fall richtig.

## Begründung

**Warum überhaupt.** Ein Fehler, der eine Datei unauffindbar macht, ohne etwas
zu melden, ist die teuerste Sorte. Er kostet nicht die Minute, die eine
Fehlermeldung kostet, sondern beliebig viel Zeit an einer falschen Annahme —
und er verfälscht jede spätere Suche, mit der jemand prüfen will, ob es ihn
noch gibt. Genau dagegen ist eine maschinelle Absicherung da.

**Warum in diesem Skript.** Es hängt bereits an vier Stellen: Werkzeug-Hook
beim Schreiben, pre-commit an der Vormerkung, pre-push und CI über den ganzen
Baum. Eine Prüfung dort ist sofort überall scharf, ohne neue Datei, ohne
Änderung an `package.json` und ohne neues Werkzeug — ABLAUF.md schließt
letzteres ausdrücklich aus, ADR 0005 die Abhängigkeit.

**Warum überall und nicht nur unter `app/` und `lib/`.** Ein solches Byte in
`scripts/`, `tests/` oder `docs/` macht dieselbe Datei genauso unauffindbar.
Die übrigen Prüfungen dieses Skripts betreffen eine Grenze im ausgelieferten
Code und haben deshalb zu Recht einen engeren Geltungsbereich; diese betrifft
die Lesbarkeit des Repositories für seine Werkzeuge.

**Warum jetzt und nicht später.** Der Baum ist heute frei davon: ein Bytescan
über alle versionierten Dateien findet NUL und andere Steuerzeichen nur in
`app/favicon.ico`. Die Prüfung ist damit vom ersten Tag an grün. Eine, die beim
ersten Lauf gegen bestehenden Code rot liefe, wird abgeschwächt statt befolgt —
dasselbe Argument, mit dem `tests/harte-regeln.test.ts` die Grenze aus ADR 0045
zu ihrem Zeitpunkt begründet hat.

**Warum Tabulator, Zeilenumbruch und Wagenrücklauf bleiben.** Sie kommen in
Textdateien rechtmäßig vor. Jedes andere Steuerzeichen ist dort ein Versehen.

## Verworfene Alternativen

**Die eslint-Regel `no-control-regex`.** Sie liegt nahe, weil der Anlass in
einer Zeichenklasse stand, und sie taugt nicht: nachgemessen verwirft sie
**auch die jetzt gewählte Schreibweise** `[^\x00-\xFF]`, denn sie sieht den
Bereich und nicht das Byte. Wer sie einschaltet, müsste die reparierte Zeile ein
zweites Mal umschreiben oder sie mit einem Ausnahmekommentar versehen. Dazu
kommt: `npm run lint` läuft weder in `npm run pruefe` noch in der CI, und die
Regel gilt nur für reguläre Ausdrücke, nicht für ein Byte irgendwo sonst in der
Datei.

**Ein eigenes Skript.** Hätte `skripte: 21` in `docs/STAND.md` verschoben, wäre
an vier Stellen einzuhängen gewesen und hinge doch nur an denselben. Die
Prüfung ist fünfzehn Zeilen groß; eine Datei dafür ist ein Werkzeug mehr und
kein Gewinn.

**Auf `app/` und `lib/` beschränken, wie die übrigen Prüfungen.** Beim Schreiben
der Testfälle zu dieser Entscheidung ist derselbe Fehler noch einmal passiert,
und zwar in `tests/harte-regeln.test.ts`. Eine auf `app/` und `lib/`
beschränkte Prüfung hätte ihn nicht gesehen. Der Beleg lag also vor, bevor die
Frage entschieden war.

**Auf Git vertrauen.** Git hat den Fall nicht erkannt und wird ihn nicht
erkennen: seine Binärerkennung sieht 8000 Bytes an, das Byte lag bei 33349.
Auch ein `.gitattributes`-Eintrag hilft nicht, er ändert die Behandlung und
nicht die Erkennung.

**Nur in der CI prüfen.** Der Verstoß wäre dann bereits committet, und ein
Commit, der eine Datei für die Suche unsichtbar macht, ist genau das, was der
pre-commit aufhalten soll. Dasselbe Argument wie in ADR 0033.

## Folgen

`scripts/pruefe-harte-regeln.mjs` liest an allen vier Aufrufwegen einen
`Buffer` statt einer Zeichenkette und reicht `toString('utf8')` erst an die
übrigen Prüfungen weiter. `inhaltImIndex` heißt deshalb jetzt `rohImIndex`; neu
ist `versioniert()` über `git ls-files -z` für den Weg `--alle`.

Die Meldung nennt Byte, Zeile, Spalte und die Stelle in der Datei, dazu die
richtige Schreibweise und den Grund. Gemessen am echten Fall:
`0x00 in Zeile 759, Spalte 45 (Byte 33349 von 79326)`.

Der Lauf über den ganzen Baum kostet **0,18 Sekunden**.

Sieben Fälle in `tests/harte-regeln.test.ts`, darunter die Zeile vom 2026-09-12
und ein Fall, der den ganzen Baum prüft. Jedes Steuerzeichen steht dort als
Escape-Sequenz: eine Testdatei, die es roh trüge, wiese diese Prüfung selbst ab.

`AGENTS.md` nennt in der Befehlsliste, was das Skript seitdem zusätzlich prüft.
**Die Liste der acht harten Regeln bleibt unberührt** — siehe Offene Punkte.

Gebaut in PR #85, zusammengeführt am 2026-09-14.

## Offene Punkte

**Die früheste Stelle ist nicht geschlossen.** `.claude/hooks/wache.mjs` reicht
nur Pfade unter `app/` und `lib/` an das Skript weiter. Beim Schreiben einer
Datei in `tests/`, `scripts/` oder `docs/` greift der Riegel also erst beim
Commit, nicht schon beim Schreiben — und der Rückfall beim Schreiben der
Testfälle lag genau dort. Die Änderung ist zwei Zeilen groß und kann nur der
Gründer vornehmen, weil `.claude/settings.json` den Ordner `.claude/hooks/` für
das Werkzeug sperrt. Dieselbe Lage wie bei ADR 0033, dort 2026-09-01 gelöst.

**Ob daraus eine harte Regel 9 wird, ist offen.** Die Prüfung gilt, unabhängig
davon. Die Liste in `AGENTS.md` beschreibt bisher fachliche und organisatorische
Zusagen; diese hier ist eine Hygieneregel für das Repository. Sie dort
aufzunehmen, wäre eine eigene Entscheidung.

**Unsichtbare Zeichen oberhalb von `0x7F` bleiben ungeprüft.** Geschützte
Leerzeichen, Zeichen ohne Breite und Zeichen, die die Leserichtung umkehren,
sind in einer Textdatei genauso wenig beabsichtigt und richten Ähnliches an,
teils Schlimmeres. Sie sind aber nicht am Byte zu erkennen, sondern erst am
dekodierten Zeichen, und eine Ausnahmeliste wäre länger als die Prüfung. Nicht
entschieden, nur benannt.

**Der Anlass selbst ist nicht aufgeklärt.** Warum das schreibende Werkzeug die
Escape-Sequenzen ausgewertet hat, lässt sich aus dem Repository nicht belegen.
Solange das offen ist, ist die Prüfung der einzige Schutz.
