---
id: 0190
titel: Die Liste der angebundenen Aufrufe wird erzeugt, und ihre Datei gehoert beiden
status: entschieden
datum: 2026-09-23
bereich: betrieb
betrifft:
  - app/anbindung/index.ts
  - app/anbindung/http.ts
  - lib/vertrag.ts
  - scripts/angebunden.mjs
  - .github/CODEOWNERS
verwandt: [0045, 0053, 0059, 0063, 0064]
ersetzt:
geprueft: nein
---

## Kontext

In der Stellung `gemischt` kommt ein Teil der Aufrufe vom Server und der Rest
aus dem Mock. Welche, sagt `ANGEBUNDEN` in `app/anbindung/index.ts` — eine
Aufzählung von Namen, von Hand geführt.

**Die Liste ist eine Aussage über fremden Code.** Was sie behauptet, entsteht
nicht in der Datei, in der sie steht: dass ein Aufruf am Server hängt, hängt an
einer Route unter `app/api/` und damit an der Arbeit dessen, dem der Kern
gehört. Geführt wird sie aber in der Oberfläche. Wer sie pflegt, muss wissen,
was der andere gebaut hat, und wer baut, muss daran denken, dass der andere es
einträgt.

**Das Vergessen ist still.** Fehlt der Eintrag, geht der Aufruf an den Mock.
Kein Fehler, keine Meldung, keine Konsolenausgabe. Die Funktion erscheint
einfach nicht — oder schlimmer: der Mock verlangt in fast jeder Methode eine
eigene Sitzung, die es in `gemischt` nicht gibt, und dann steht statt der
Funktion eine Fehlermeldung auf der Seite, die mit der Lage des Vermieters
nichts zu tun hat.

Zweimal belegt, beide Male erst nach Tagen bemerkt:

- `abrechnungPositionAendern` → Issue #110. Der Knopf ging an den Mock, fand
  die Abrechnung des Servers im Browserbestand nicht und brach ab mit „Diese
  Position gibt es nicht."
- `feldabgleich` → Issue #336. Tabelle, Server, Route und Baustein waren
  gebaut, der Eintrag fehlte. Steht bei der Aufnahme dieser Entscheidung noch
  offen.

**Geprüft hat das nichts.** `git grep -l ANGEBUNDEN` über `tests`, `scripts`,
`app` und `components` findet nur die beiden Dateien, die die Liste selbst
führen und benutzen. Nach `AGENTS.md` heißt das: die Regel ist unzuverlässig.
Gestellt als Issue #341, und dort mit der einzigen Angabe „Was es blockiert",
die unter den offenen Wünschen nicht „Nichts" lautet, sondern „Die Arbeit
jetzt": was auf dem eigenen Rechner nicht erscheint, kann der Eigentümer der
Oberfläche nicht abnehmen.

**Der Baustein für die Ableitung liegt bereits da.** `ZUGANG` in
`lib/vertrag.ts` führt einen Eintrag je Route, und `tests/vertrag.test.ts` hält
ihn gegen den Dateibaum unter `app/api/` — in beide Richtungen, eine Route ohne
Eintrag macht rot und ein Eintrag ohne Route auch. Was am Server hängt, steht
damit schon heute an einer Stelle, die nicht vergessen werden kann. Nur die
letzte Verbindung fehlte: dass die Liste sie benutzt statt einer Erinnerung.

## Entscheidung

**`ANGEBUNDEN` wird erzeugt und nicht mehr von Hand geschrieben.**
`scripts/angebunden.mjs` leitet die Liste aus dem Repository ab und schreibt
den Block in `app/anbindung/index.ts` zwischen zwei Markierungen. Dasselbe
Verfahren wie bei `KARTE.md`: der Hook vor dem Commit erzeugt sie neu und
bricht ab, wenn sich dabei etwas ändert.

**Angebunden ist ein Aufruf genau dann, wenn er über `ZUGANG` geht.** Entweder
unmittelbar, oder über einen Helfer derselben Datei, oder über einen Aufruf
einer anderen angebundenen Methode am eigenen Objekt. Die dritte Form ist
keine Bequemlichkeit: `zusammenfassungLaden` ruft `this.objekteLaden()`, und
weil an das Ursprungsobjekt gebunden wird, liefe sie aus dem Mock gegen die
Mock-Objekte.

**Ein Literalpfad bindet nicht an.** `kontoAnlegen` ruft `/auth/registrierung`
im Wortlaut, und diese Route gibt es nicht. Die Ausnahme braucht damit keinen
Eintrag in einer Ausnahmeliste — sie ergibt sich aus der Sache. Eine
Ausnahmeliste gibt es nicht und soll es nicht geben.

**`app/anbindung/index.ts` bekommt zwei Eigentümer**, wie `docs/STAND.md` und
`docs/entscheidungen/KARTE.md` sie heute schon haben. Ohne das würde jede neue
Route eine fremde Datei mitändern und damit eine Freigabe nach ADR 0059
auslösen — der Handgriff wäre weg und stattdessen eine Wartezeit da.

**Die Begründungen aus der Liste ziehen in den Kopfkommentar der Datei.** Sie
stehen heute zwischen den Namen und würden beim Erzeugen verloren gehen. Sie
sind das Wertvollste an der Liste und nicht die Namen.

## Begründung

Eine Prüfung meldet, dass jemand etwas vergessen hat. Eine erzeugte Liste kann
nicht vergessen werden. Beide schließen dieselbe Lücke, aber die zweite
schließt auch den Weg dorthin.

Der Ausschlag gab die Messung. Die Ableitung trifft die heutige Handliste
**deckungsgleich** — 48 von 57 Methoden, keine Abweichung in beide Richtungen —
und die neun, die draußen bleiben, haben nachweislich keine Route unter
`app/api/`. Die Liste behauptet damit nach der Umstellung genau dasselbe wie
vorher; was sich ändert, ist allein, wer sie schreibt.

Das gemeinsame Eigentum folgt demselben Gedanken, aus dem `docs/STAND.md` ihn
schon trägt: eine Datei, die sich durch die Arbeit beider von selbst bewegt,
kann nicht einem gehören, ohne den anderen an seiner täglichen Arbeit zu
hindern. Der Unterschied zu ADR 0059 ist keiner — die Freigabe bleibt an der
Besitzgrenze, die Grenze verläuft hier nur anders.

## Verworfene Alternativen

**Eine Prüfung, die das Vergessen meldet.** Der ursprüngliche Zuschnitt aus
Issue #341, und bis zur Durchsicht der bevorzugte. Sie hätte gehalten, aber
den Handgriff gelassen — und mit ihm die Lage, in der einer eine Aussage über
den Code des anderen pflegt. Dazu hätte sie eine Ausnahmeliste gebraucht, damit
`kontoAnlegen` sie nicht vom ersten Tag an rot färbt, und eine Prüfung, die
immer rot ist, wird abgeschaltet.

**Die Liste nach `lib/` verlegen, wo sie dem Kern gehört.** Sauberer im
Eigentum, aber ein Eingriff in den Aufbau der Anbindungsschicht, die nach
ADR 0045 dem gehört, der die Oberfläche baut. Entscheidung des
Projektinhabers vom 2026-09-23, den kleineren Eingriff zu nehmen: „das wird
schon so für ihn passen, wenn nicht können wir es immer noch zurückdrehen."
Der Weg bleibt offen — die Erzeugung ist dieselbe, nur das Ziel wäre ein
anderes.

**Aus `http.ts` ableiten, was eine Serveranbindung hat.** Der naheliegende
Weg, und er wäre falsch. Jede Methode dort hat eine Anbindung, auch
`kontoAnlegen` — die Route dazu fehlt trotzdem. Abgeleitet würde sie
angebunden, und der Vermieter bekäme beim Registrieren einen Fehler ins Leere
statt der Attrappe. Aus einem stillen Fehler wäre ein lauter geworden.

**Den Modus `gemischt` abschaffen.** Löst das Problem an der Wurzel und geht
nicht: die Oberfläche ist fertig, der Server ist es nicht. Ein Schalter mit
zwei Stellungen ließe nur die Wahl zwischen „nichts echt" und „das meiste
kaputt". Steht so schon im Kopfkommentar der Datei und gilt weiter.

## Folgen

- 2026-09-23: `ANGEBUNDEN` darf nicht mehr von Hand geändert werden. Wer es
  versucht, bekommt beim Commit den Abbruch mit dem Befehl zum Neuerzeugen,
  wie bei `KARTE.md`.
- 2026-09-23: Eine neue Route unter `app/api/` erscheint in der Oberfläche,
  sobald ein Aufruf in `http.ts` sie über `ZUGANG` benutzt. Niemand muss eine
  Liste nachführen.
- 2026-09-23: Wer in `http.ts` einen Pfad im Wortlaut schreibt statt über
  `ZUGANG`, bindet nicht an — und erfährt es daran, dass die erzeugte Liste
  seinen Aufruf nicht enthält. Das ist die gewollte Richtung: `ZUGANG` ist die
  einzige Stelle, an der ein Pfad steht.
- 2026-09-23: `app/anbindung/index.ts` steht ab jetzt in `.github/CODEOWNERS`
  mit zwei Eigentümern. Die Zeile muss **nach** `/app/` stehen, sonst gewinnt
  die allgemeinere.
- 2026-09-23: Die drei mittelbar angebundenen Aufrufe (`zusammenfassungLaden`,
  `belegePruefbedarf`, `abrechnungLaden`) hängen daran, dass die Ableitung
  `this`-Aufrufe verfolgt. Wer die Ableitung vereinfacht, wirft sie aus der
  Liste, und sie fallen still in den Mock zurück — derselbe Fehler, den diese
  Entscheidung beseitigt.

## Offene Punkte

- 2026-09-23: Die neun Aufrufe ohne Route bleiben ohne Route. Diese
  Entscheidung bindet nichts an, sie sagt nur die Wahrheit darüber. `kontoAnlegen`
  hängt zusätzlich an Issue #297 — die Registrierungsroute soll nicht gebaut
  werden, bevor `datenschutz_akzeptiert` geklärt ist.
- 2026-09-23: Ob die Liste langfristig in der Oberfläche richtig liegt, ist
  nicht entschieden, sondern vertagt. Fällt der Modus `gemischt` weg, fällt sie
  mit ihm.
