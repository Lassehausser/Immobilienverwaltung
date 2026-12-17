---
id: 0131
titel: Der 3px-Strich links entfällt überall, wo er nichts trägt
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - components/schale.tsx
  - components/feld.tsx
  - components/hauptnavigation.tsx
  - components/upload.tsx
  - app/erfassung/erfassung.css
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0108]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein 3px-Strich links lief durch die ganze Oberfläche: am Hinweiskasten in der
Statusfarbe, am Erklärtext unter einem Feld in Beige, am aktiven
Navigationspunkt in Textfarbe, an jeder Zeile der Dateiliste im Upload in Grün,
an Tabellenzeilen in der Statusfarbe, und in der alten Erfassungsmaske an jeder
Position. Er stammt aus den Spezimen vom 2026-09-03 und ist seither mitgewachsen.

Der Projektinhaber hat ihn am 2026-09-19 abgelehnt, mit einer Begründung, die
nichts mit Lesbarkeit zu tun hat: der Balken sieht nach einem fremden Produkt
aus. Eine Gestaltung, die den Nutzer an eine andere Software erinnert, arbeitet
gegen das eigene Produkt, auch wenn sie für sich genommen funktioniert.

## Entscheidung

Der 3px-Strich links entfällt am Hinweiskasten, am Erklärtext unter einem Feld,
am Navigationspunkt, an der Dateiliste des Uploads und in der alten
Erfassungsmaske.

**In Tabellenzeilen bleibt er vorerst.** Dort ist er nicht Zierde, sondern der
einzige Träger einer Aussage.

## Begründung

**Der Hinweiskasten verliert nichts.** Er trägt drei Merkmale: Zeichen, getönte
Fläche und Strich. Die Regel des Designsystems verlangt, dass Warnung und Fehler
sich nicht allein über die Farbe unterscheiden — das leistet schon das Zeichen,
Dreieck gegen Kreuz. Nach dem Wegfall bleiben zwei Träger statt dreier, und der
tragende ist geblieben.

**Der Navigationspunkt verliert nichts.** Das Designsystem nennt für den aktiven
Punkt drei Merkmale: Strich, Fläche `--color-beige-08` und Schriftschnitt 500.
Zwei davon bleiben, dazu `aria-current="page"` für Vorlesegeräte — das war
ohnehin der einzige Träger, den eine Sehhilfe je gelesen hat.

**Die Dateiliste verliert nichts.** Ihr Strich stand an jeder Zeile in
demselben Grün. Was überall gleich ist, unterscheidet nichts.

**Der Erklärtext am Feld folgt dem Hinweiskasten.** ADR 0108 hat beide
ausdrücklich auf dieselbe Form gelegt, weil beide Erklärflächen sind. Nur eine
von beiden zu ändern hieße, diese Entscheidung ohne Anlass aufzugeben.

**In der Tabelle trägt er etwas.** In der Positionstabelle markiert er die
umlagefähigen Zeilen, in den Finanzen das, was beim Vermieter bleibt — und dort
steht die Erklärung als Satz unter der Tabelle: „Der Strich markiert, was beim
Vermieter bleibt." Ein Strich, auf den ein Satz zeigt, lässt sich nicht
wortlos entfernen. Bei den Statuszeilen wäre der Wegfall harmlos, weil die
Statusmarke in der Zelle daneben dasselbe sagt; eine Tabelle, in der manche
Zeilen einen Strich tragen und andere nicht mehr, wäre aber schlechter als
beides.

## Verworfene Alternativen

**Auch in der Tabelle entfernen, ohne Ersatz.** Die wörtlichste Lesart des
Auftrags. Verworfen, weil dabei eine Angabe verschwände, auf die die Oberfläche
selbst im Fließtext verweist. Das ist kein Gestaltungsdetail mehr.

**Den Strich dünner oder blasser machen.** Hätte den Einwand nicht getroffen:
beanstandet ist das Merkmal, nicht seine Stärke.

**Nur auf der Startseite und an den Hinweiskästen entfernen**, also genau dort,
wo der Projektinhaber ihn benannt hat. Verworfen, weil er ausdrücklich „überall"
gesagt hat und weil ein Merkmal, das an vier von sechs Stellen verschwindet, an
den übrigen zwei wie ein Versehen aussieht.

## Folgen

- `components/schale.tsx`: der Schlüssel `strich` fällt aus `nachArt` heraus,
  der Kasten trägt nur noch Fläche und Zeichen.
- `components/feld.tsx`: der Erklärtext trägt nur noch Fläche und Radius.
- `components/hauptnavigation.tsx`: der aktive Punkt trägt Fläche und
  Schriftschnitt. Der linke Innenabstand rechnet die 3px nicht mehr heraus —
  aus `a3 - a2 - 3px` wird `a3 - a2`, damit Icon und Wortmarke weiter 16px vom
  Rand der Leiste stehen.
- `components/upload.tsx`: die Zeilen verlieren Strich und den Ausgleich
  `-ml-[3px]`.
- `app/erfassung/erfassung.css`: `.position` verliert `border-left`.
- Das Designsystem ist an sechs Stellen nachgezogen, darunter die
  Zustandstabelle und die Rechnung für den Innenabstand.
- Unberührt bleiben die Haarlinien (1px): der Einzug der Liste im
  Einrichtungsabschluss und die Nulllinie in den Diagrammen. Sie sind Struktur,
  nicht Status.

## Offene Punkte

- 2026-09-19: Der Strich in Tabellenzeilen steht noch. Er braucht entweder
  einen Ersatz für „umlagefähig" und „was beim Vermieter bleibt" — eine eigene
  Spalte, ein Zeichen, ein Schriftschnitt — oder die ausdrückliche Entscheidung,
  dass er dort bleibt. Solange er bleibt, ist er die letzte Stelle mit diesem
  Merkmal.
