---
id: 0058
titel: Ein Stapel Aufnahmen wird an strukturellen Merkmalen zerlegt, nicht von einem Modell
status: ersetzt
datum: 2026-09-02
bereich: fachlogik
betrifft:
  - lib/beleg/gruppierung.ts
  - lib/beleg/ausrichtung.ts
grundlage: []
verwandt: [0032, 0036, 0040, 0042, 0057]
ersetzt:
geprueft: entfaellt
---

## Kontext

124 Aufnahmen aus dem eigenen Bestand sind **60 Dokumente**: 36 mehrseitige
Gruppen und 24 Einzelblaetter (`docs/fachwissen/belegarten.md`).

Wer sie einzeln durch die Extraktion schickt, bekommt aus einer dreiseitigen
Rechnung drei Rechnungen, von denen zwei keinen Gesamtbetrag haben und die
dritte keine Positionen. Die Gegenrechnung schlaegt bei allen dreien an, und der
Nutzer sieht drei Befunde statt eines Dokuments.

## Entscheidung

`lib/beleg/gruppierung.ts` fasst Aufnahmen an **strukturellen Merkmalen**
zusammen. Kein Modell wird gefragt.

Zwei Merkmale gelten als belastbar:

1. **Die Seitenangabe** — "Seite 2 von 3", "Blatt 1/4", "Page 3 of 5". Sie
   liefert Grenze, Reihenfolge und die Erkennung fehlender Seiten in einem.
   Gelesen wird nur **mit dem Wort davor**.
2. **Die wiederholte Rechnungsnummer** auf aufeinanderfolgenden Blaettern.
   Ebenfalls nur mit dem Wort davor.

Der **Aufnahmeabstand ist standardmaessig aus**. Er bleibt als Schalter
vorhanden, greift aber nur, wenn ihn jemand ausdruecklich einschaltet.

Im Zweifel wird **getrennt und nicht zusammengeklebt**.

Die Reihenfolge der Eingabe wird uebernommen und nicht umsortiert.

## Begruendung

**Warum kein Modell.** Einen Stapel von einem Sprachmodell zerlegen zu lassen,
ohne es dafuer nachzutrainieren, ist gemessen ein Reinfall: 9,4 Prozent
vollstaendig richtig getrennte Dokumente gegen 80 Prozent bei einem
nachtrainierten kleinen Modell. Nachtrainieren steht hier nicht zur Debatte, und
ein Verfahren, das jedes zehnte Dokument richtig trennt, ist schlechter als
keines.

**Warum nur mit dem Wort davor.** Ein blosses `n/m` traf im eigenen Bestand
Tabellennummern und Betraege. Von 91 vermeintlichen Treffern waren mindestens
zwei erfunden, darunter "95456/10877". Ein erfundener Treffer klebt zwei fremde
Dokumente zusammen und ist teurer als ein verpasster.

**Warum der Aufnahmeabstand nicht traegt, obwohl er sollte.** Der Gedanke ist
naheliegend: wer sechs Blaetter nacheinander fotografiert, erzeugt sechs
Zeitstempel innerhalb einer Minute. Gemessen am eigenen Bestand am 2026-09-02:

| | |
|---|---|
| Median des Abstands zwischen zwei Aufnahmen | **5 Sekunden** |
| 75 Prozent | 7 Sekunden |
| 90 Prozent | 9 Sekunden |
| groesster Abstand | 224 Sekunden |

Zwischen "naechste Seite desselben Dokuments" und "naechstes Dokument" liegt
**keine Luecke**: der Fotografierende hat gleichmaessig durchgearbeitet. Eine
Schwelle mitten in dieser Verteilung waere eine Muenze. Der erste Versuch mit 60
Sekunden hat die 124 Aufnahmen zu 35 statt zu 60 Dokumenten zusammengeklebt.

**Warum im Zweifel trennen.** Die beiden Fehlerrichtungen sind nicht gleich
teuer. Eine zerrissene Gruppe faellt auf: es fehlt ein Betrag, die
Vollstaendigkeitspruefung schlaegt an, der Nutzer sieht es. Eine zu grosse
Gruppe erzeugt Kostenzeilen aus zwei Belegen in einem und sieht dabei plausibel
aus. Das ist derselbe Grundsatz wie ueberall sonst in diesem Belegweg: der
stille Fehler wiegt schwerer als der laute.

## Verworfene Alternativen

**Den Aufnahmeabstand als Hauptmerkmal.** War der urspruengliche Plan.
Ausgefallen an der Messung, siehe oben. Er bleibt als Schalter, falls sich ein
anderer Bestand anders verhaelt; wer ihn einschaltet, misst vorher.

**Den Lieferantennamen aufeinanderfolgender Blaetter vergleichen.** Haette die
Trefferquote gehoben, weil ein mehrseitiger Beleg denselben Briefkopf traegt.
Ausgefallen, weil zwei verschiedene Rechnungen desselben Handwerkers,
nacheinander fotografiert, damit zu einer wuerden — und das ist genau die
gefaehrliche Fehlerrichtung.

**Auf die Gruppierung verzichten und den Nutzer die Blaetter zusammenlegen
lassen.** Ehrlich und sicher. Ausgefallen, weil es die Arbeit ist, die ihm
abgenommen werden soll, und weil ein Vorschlag mit Bestaetigung nach ADR 0002
ohnehin das Muster dieses Produkts ist.

## Folgen

`ausrichtung.ts` liest den Aufnahmezeitpunkt aus EXIF, auch wenn er als Merkmal
ausgeschaltet ist. Er wird angezeigt und kann eingeschaltet werden.

Was die Gruppierung liefert, ist ein **Vorschlag**. Sie ist nicht automatisch,
und aus ihr entsteht keine Kostenzeile ohne Bestaetigung.

Ein Dokument, das mehr Seiten ankuendigt, als erfasst sind, bekommt einen
Befund im Klartext. Das ist eine Zurueckweisung an den Nutzer und kein
Extraktionsfehler: fehlende Seiten sind an der Quelle billiger zu beheben.

2026-10-05: **Ersetzt durch ADR 0278.** Ist jedes Blatt einer Station gelesen,
fuegt ein Sprachmodell den Stapel zusammen, mit dem Vorschlag der Regeln als
Zeichen fuer das Zusammengehoeren. Die Seitenangabe und die Kennung nur mit
dem Wort davor, der ausgeschaltete Aufnahmeabstand, "im Zweifel trennen" und
"die Gruppierung ist ein Vorschlag" gelten dort weiter.

## Offene Punkte

**Es gibt keinen Sollwert, und die 60 sind keiner.** Das ist der wichtigste
offene Punkt, und er ist am 2026-09-04 aufgefallen, nachdem hier zuvor "81
Gruppen statt 60" stand, als waere die zweite Zahl die Wirklichkeit.

Sie ist es nicht. `testdaten/belege/_auswertung.md` sagt es woertlich: "124
Aufnahmen ergeben **laut der Mehrseitigkeits-Durchsicht** 60 Dokumente". Das war
eine Auswertung derselben Modellantworten, keine Zaehlung am Papier, und sie
stuetzte sich auf dieselben zwei Merkmale wie dieser Code — dort mit "68 von 124
Aufnahmen" beziffert, hier mit 49 plus 28. Zwei Schaetzungen aus derselben
Quelle sagen nichts uebereinander. Welche naeher dran ist, ist offen.

Was gemessen ist: die beiden Merkmale ergeben **81 Gruppen**, davon 24 ueber die
Seitenangabe, 16 mehrseitig, der Rest Einzelblaetter. 49 der 124 Aufnahmen
tragen eine Seitenangabe, 28 eine Rechnungsnummer.

**Ein benannter Fehltreffer liegt bereits vor.** Dieselbe Durchsicht warnt:
IMG_9496 traegt den Vermerk "KOPIE" und ist dieselbe Rechnung wie IMG_9495,
direkt daneben fotografiert — "jede Regel, die aus Nachbarschaft plus gleicher
Rechnungsnummer auf Mehrseitigkeit schliesst, macht daraus faelschlich eine
zweiseitige Rechnung." Dieser Code macht es schlimmer: er legt IMG_9494 bis
IMG_9497 in **eine** Gruppe, und zwar ueber eine Seitenangabe, nicht ueber die
Rechnungsnummer. Ein Duplikatmerkmal fehlt.

Ausserdem faellt die Messdienstabrechnung auseinander: IMG_9441 steht als
Einzelblatt da, obwohl das Paket nach `belegarten.md` zehn Aufnahmen umfasst.

Was fehlt, ist eine **Zuordnung von Hand**. Sie kann nur machen, wer die
Blaetter kennt. `node scripts/ansicht-gruppen.mjs` erzeugt dafuer eine lokale
Seite mit jeder vorgeschlagenen Gruppe, ihren Aufnahmen und der Begruendung.

**Der wiederholte Briefkopf ist nicht ausgewertet.** Er waere das naechste
Merkmal und braucht einen Vergleich der Kopfbereiche zweier Aufnahmen, nicht nur
ihres Textes.

**Ein Duplikatmerkmal fehlt.** Eine Aufnahme mit dem Vermerk "KOPIE" ist kein
zweites Blatt, sondern dasselbe noch einmal. Die Durchsicht vom 2026-09-01 hat
das bereits als eigenes Merkmal vorgeschlagen; gebaut ist es nicht.

2026-09-11: **Eingehaengt, und zwar in der anderen Richtung.** `gruppiere()`
bekommt einen ganzen Stapel; der Server hat ihn nie und liest ein Blatt je
Anfrage. ADR 0088 fuehrt `gehoertDazu()` ein: dieselbe Frage fuer ein einzelnes
Blatt gegen das Dokument davor, mit vier Merkmalen mehr — wiederholte
Fusszeile, fortlaufende Gliederung, abgebrochener Satz, Briefschluss ohne
eigene Anrede. Der Aufnahmeabstand bleibt aus. Das Duplikat, das hier als
offener Punkt steht, ist dort ein Trenngrund.
