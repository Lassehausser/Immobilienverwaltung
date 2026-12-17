---
id: 0034
titel: Der Pruefstatus einer Rechtsgrundlage steht an der Fachaussage, nicht als Marker im Code
status: entschieden
datum: 2026-09-01
bereich: fachlogik
betrifft:
  - AGENTS.md
  - docs/fachwissen/README.md
  - docs/entscheidungen/KARTE.md
grundlage: []
verwandt: [0015, 0018, 0026]
ersetzt:
geprueft: entfaellt
---

## Kontext

AGENTS.md verlangte im Abschnitt "Rechtliche Grundlagen": Rechenlogik, die auf
einer ungeprueften Grundlage aufsetzt, wird im Code mit `// PRUEFEN: ADR NNNN`
markiert. `docs/fachwissen/README.md` wiederholte das und nannte
`grep -rn "PRUEFEN:" lib/ app/` als Weg zur Liste aller offenen Pruefungen.

Bei der Gedaechtnispruefung am 2026-09-01 nachgemessen: es gibt keinen einzigen
solchen Marker im Repository. Gleichzeitig stehen vierundzwanzig Fachaussagen in
`docs/fachwissen/umlage.md` auf `ungeprueft`, und `umlage.ts`, `zeit.ts` und
`abrechnung.ts` setzen auf ihnen auf. Die Regel war seit dem 2026-08-06
unbefolgt, und keine Pruefung hat das bemerkt.

Der Gruender hat daraufhin entschieden, die Pflicht zu streichen statt die
Marker nachzutragen. Seine Begruendung: er prueft eine Rechtsgrundlage an der
Fachaussage, nicht im Code, und dort steht der Status ohnehin.

## Entscheidung

Der Pruefstatus einer Rechtsgrundlage wird an zwei Stellen gefuehrt und im Code
nicht wiederholt:

1. **An der Fachaussage.** `docs/fachwissen/` fuehrt je Aussage Grundlage,
   Pruefstatus und Datum der letzten Pruefung. Das bleibt Pflicht.
2. **An der Entscheidung.** Eine ADR fuehrt `grundlage` und `geprueft` im
   Frontmatter und `betrifft` als Zeiger auf den abhaengigen Code.
   `scripts/karte.mjs` erzeugt daraus den Abschnitt "Rechtlich ungeprueft" in
   `KARTE.md`.

Die Markerpflicht entfaellt aus AGENTS.md und aus `docs/fachwissen/README.md`.
Unveraendert bleibt der Satz davor: nie einen Paragraphen aus dem eigenen
Gedaechtnis als geprueft eintragen.

## Begruendung

Die Kette vom Recht ueber die Entscheidung zum Code besteht bereits, und sie ist
erzeugt statt handgepflegt. `grundlage` nennt den Paragraphen, `geprueft` seinen
Status, `betrifft` den Code, und `KARTE.md` fasst zusammen, was ungeprueft ist.
Wer wissen will, worauf ungepruefte Rechtsgrundlagen wirken, liest acht Zeilen
in `KARTE.md` und folgt den Pfaden.

Ein handgesetzter Kommentar im Code waere eine dritte Fassung derselben Aussage.
Die dritte Fassung war die einzige ohne maschinelle Absicherung, und genau sie
war als einzige leer. Das ist kein Zufall: eine Regel ohne Pruefung wird
zuverlaessig nicht befolgt, und dieses Repository sagt das in AGENTS.md selbst
ueber sich.

Der Gruender liest keinen Code. Ein Hinweis, den nur jemand findet, der eine
`.ts`-Datei aufmacht, erreicht die Person nicht, die die Rechtsfrage klaeren
muss.

Eine Regel, die dasteht und niemanden bindet, kostet mehr als sie nuetzt: sie
senkt die Erwartung an die anderen sieben.

## Verworfene Alternativen

**Die Marker nachtragen.** Waere eine Stunde Arbeit und schafft eine dritte, von
Hand gepflegte Kopie, die beim naechsten Wechsel eines Pruefstatus wieder
auseinanderlaeuft. Nichts wuerde das bemerken.

**Die Marker maschinell erzwingen.** Verlangt eine Zuordnung von einzelner
Fachaussage zu einzelner Codezeile. Die gibt es nicht, und sie waere aufwaendiger
zu pflegen als der Nutzen betraegt. Eine Pruefung "jede Datei in
`lib/abrechnung/` traegt mindestens einen Marker" waere eine Formalie, die man
mit einem Kommentar erfuellt.

**Die Regel stehen lassen und weiter nicht befolgen.** Der Zustand vor dieser
Entscheidung. Er beschaedigt die Glaubwuerdigkeit der uebrigen Regeln.

## Folgen

AGENTS.md, Abschnitt "Rechtliche Grundlagen", und `docs/fachwissen/README.md`
sind entsprechend gekuerzt.

Was verloren geht, ausdruecklich benannt: von einer Codezeile fuehrt kein
direkter Weg mehr zur offenen Rechtsfrage. Der Weg fuehrt ab jetzt ueber die
Entscheidung, und er setzt voraus, dass `betrifft` stimmt.

`docs/fachwissen/umlage.md` bleibt die Stelle, an der ein Pruefstatus geaendert
wird. Wird eine Aussage anwaltlich geprueft, aendert sich dort der Status, und in
der zugehoerigen ADR das Feld `geprueft`.

## Offene Punkte

Die `betrifft`-Pfade werden von keiner Pruefung gegen das Dateisystem gehalten.
Ein falscher Pfad faellt nur bei einer Durchsicht auf, so geschehen bei ADR 0007
und ADR 0010, wo der Pfad des Isolationstests fast vier Wochen falsch stand.
Mit dieser Entscheidung traegt `betrifft` mehr Gewicht als vorher. Eine Pruefung
darauf ist erwaegenswert.

Es gibt keinen maschinellen Abgleich zwischen den Positionen in `umlage.md` und
dem Kostenart-Katalog in den Migrationen. Das ist die Luecke, die ADR 0015 selbst
benennt, und sie besteht unabhaengig von dieser Entscheidung fort.
