---
id: 0105
titel: Der Pruefstatus im Fachwissen ist belegt, sekundaer oder ungeprueft
status: entschieden
datum: 2026-09-15
bereich: fachlogik
betrifft:
  - docs/fachwissen/README.md
  - docs/fachwissen/umlage.md
  - docs/fachwissen/verteilerschluessel.md
grundlage: []
verwandt: [0034, 0015, 0100]
ersetzt:
geprueft: entfaellt
---

## Kontext

`docs/fachwissen/README.md` verlangte je Fachaussage einen Pruefstatus aus drei
Werten: `ungeprueft`, `am Gesetzestext gelesen`, `anwaltlich geprueft`. Wo der
Status gefuehrt wird, regelt ADR 0034; welche Woerter dafuer gelten, stand
allein im README.

Mit `docs/fachwissen/verteilerschluessel.md` kam am 2026-09-15 eine Datei dazu,
die eine eigene Skala mitbrachte: `belegt`, `sekundaer`, `ungeprueft`. Der
mittlere Wert bezeichnet eine Aussage, die nur ueber eine Fachquelle belegt ist
und deren Primaerquelle niemand gelesen hat. In der Datei tragen ihn
vierundzwanzig Tabellenzellen und drei Saetze in der Prosa, darunter das gesamte
Zehnstufenmodell des CO2KostAufG und alle Angaben zu den §§ 5a bis 5d, deren
Primaerquelle automatisierten Zugriff sperrt.

Die alte Skala hatte dafuer keinen Platz. Der Fall faellt dort auf `ungeprueft`
oder auf `am Gesetzestext gelesen`, und beides ist falsch: das eine verschweigt,
dass eine Quelle vorliegt, das andere behauptet einen Blick in den Gesetzestext,
den es nicht gab.

## Entscheidung

Der Pruefstatus einer Fachaussage in `docs/fachwissen/` hat genau drei Werte:

| Wert | Bedeutung |
|---|---|
| `belegt` | Gesetzestext im Wortlaut gelesen oder Entscheidung in einer Rechtsprechungsdatenbank beziehungsweise im Volltext nachgewiesen |
| `sekundaer` | nur ueber eine Fachquelle belegt, Primaerquelle nicht gelesen |
| `ungeprueft` | aus Kommentarliteratur oder verbreiteter Praxis uebernommen, keine Fundstelle geprueft |

Die Begriffsbestimmung steht **allein** in `docs/fachwissen/README.md`. Keine
Datei wiederholt sie.

Die anwaltliche Pruefung ist kein Wert dieser Skala. Sie steht als eigener Satz
im Kopf jeder Datei und im Feld `geprueft` einer Entscheidung.

## Begruendung

Die Skala beantwortet genau eine Frage: woher stammt diese Aussage. Drei
Herkuenfte kommen vor, und die alte Skala kannte nur zwei davon.

`am Gesetzestext gelesen` war ausserdem zu eng benannt. Der haeufigste Beleg in
diesem Bestand ist kein Gesetzestext, sondern ein Aktenzeichen des BGH im
Volltext. `belegt` deckt beides ab, ohne die Herkunft zu verschweigen — sie
steht in derselben Zeile unter Grundlage.

`anwaltlich geprueft` gehoerte nie in dieselbe Skala. Es beantwortet eine andere
Frage, naemlich wer geprueft hat und nicht woher die Aussage kommt, und es steht
heute im ganzen Repository auf nein. Ein Wert, der nirgends vergeben ist,
verdeckt in einer dreiwertigen Skala den Unterschied zwischen den beiden, die
tatsaechlich vorkommen.

Die Wahl faellt auf die feinere Skala und nicht auf die aeltere, weil sie mehr
unterscheidet. Eine Skala nachtraeglich zu vergroebern loescht Information, die
niemand wiederherstellen kann; sie zu verfeinern kostet eine Umschreibung.

## Verworfene Alternativen

**Die alte Skala behalten und `verteilerschluessel.md` umschreiben.** Haette
einundzwanzig Zeilen auf `ungeprueft` oder auf `am Gesetzestext gelesen`
gezogen. Die Information, dass eine Fachquelle vorliegt, waere weg, und der
Grund fuer jede dieser Zeilen — die Primaerquelle nachlesen — mit ihr.

**Beide Skalen nebeneinander stehen lassen, mit Uebersetzungstabelle.** War der
Zustand des vorangegangenen Commits, und er war als Zwischenstand gedacht. Zwei
Vokabulare in einem Ordner heisst: wer eine Statuszelle liest, muss erst wissen,
in welcher Datei er ist. Die Uebersetzung selbst ist eine Aussage, die veraltet.

**Einen vierten Wert `anwaltlich_geprueft` aufnehmen.** Mischt die Frage nach der
Herkunft mit der Frage nach dem Pruefer. Eine anwaltlich gepruefte Aussage waere
dann nicht mehr `belegt`, obwohl sie es bleibt.

## Folgen

`docs/fachwissen/README.md` fuehrt die Begriffsbestimmung und ist die einzige
Stelle, an der sie steht. Abschnitt 1 von `verteilerschluessel.md` trug bis zur
Aufnahme dieselbe Tabelle und zeigt jetzt nur noch hierher.

`docs/fachwissen/umlage.md` behaelt vorerst die alte Schreibweise `ungeprüft`
mit Umlaut. Der Grund steht unter Offene Punkte. Die uebrigen Dateien im Ordner
fuehren keine Statusspalte.

Das Feld `geprueft` im Kopf einer Entscheidung ist unberuehrt. Es bleibt bei ja,
nein und entfaellt, und `scripts/karte.mjs` erzeugt daraus weiterhin den
Abschnitt "Rechtlich ungeprueft" in `KARTE.md`. ADR 0034 gilt unveraendert: es
regelt den Ort des Status, diese Entscheidung nur seine Woerter.

2026-09-17: **Der Code traegt die Skala, und die Schwelle liegt bei `belegt`.**
`lib/umlagepruefung.ts` fuehrt `Pruefstatus` jetzt als
`'ungeprueft' | 'sekundaer' | 'belegt'`. Aus `am_gesetzestext_gelesen` wird
`belegt`; `anwaltlich_geprueft` faellt weg, weil es nach den Verworfenen
Alternativen kein Wert dieser Skala ist.

Scharf ist **allein `belegt`**. Der Filter in `beanstande()` fragt seitdem
`istScharf(status)` statt `status !== 'ungeprueft'` — eine Verneinung haette
`sekundaer` stillschweigend mit scharf geschaltet und damit die Schwelle
verschoben, die unter der alten Skala bei `am_gesetzestext_gelesen` lag. Das
war die Stelle, an der diese Umstellung eine Entscheidung enthielt, und sie
faellt hier zugunsten des bisherigen Standes: eine Aussage, deren Primaerquelle
niemand gelesen hat, sagt dem Vermieter nicht, er habe etwas nicht umlegen
duerfen. `istScharf()` steht als eigene Funktion, damit ein Test die Schwelle
gegen alle drei Werte halten kann, ohne `REGELN` zu verbiegen.

Am Verhalten aendert das heute nichts: alle fuenf Regeln stehen auf
`ungeprueft` und schweigen wie zuvor. → Issue #87

## Offene Punkte

2026-09-15: **`umlage.md` traegt die Skala noch nicht.** Beim Zusammenfuehren
mit `main` am 2026-09-15 kam ADR 0100 herein, und mit ihr `lib/umlagepruefung.ts`.
Dort spiegelt

    export type Pruefstatus = 'ungeprueft' | 'am_gesetzestext_gelesen' | 'anwaltlich_geprueft';

die alte Skala als Schalter, und `tests/umlagepruefung.test.ts` haelt die in
`REGELN` genannten Zeilen von `umlage.md` gegen den Wortlaut `ungeprüft` mit
Umlaut. Der Test "haette Zaehne, wenn jemand scharf schaltete" wird rot, sobald
die Zellen umgeschrieben sind; einmal ausprobiert und wieder zurueckgenommen.

Die achtundzwanzig Zellen bleiben deshalb vorerst stehen. Das Nachziehen
beruehrt Code und gehoert nach ABLAUF.md nicht in dieselbe Einreichung wie eine
Entscheidung. Es sind drei Stellen: der Typ und die fuenf `status`-Felder in
`lib/umlagepruefung.ts`, die beiden Zeichenketten in
`tests/umlagepruefung.test.ts`, und die Zellen in `umlage.md`.

Zu klaeren ist dabei, was aus `am_gesetzestext_gelesen` wird. Es entspricht
`belegt`, ist aber enger benannt, und ADR 0100 hat den Schalter bewusst nach
dem Wortlaut des README gebaut. Solange keine Regel scharf steht -- am
2026-09-15 stehen alle fuenf auf `ungeprueft` --, aendert die Umbenennung am
Verhalten nichts.

2026-09-15: **Nicht maschinell geprueft.** Nichts haelt eine Statuszelle gegen
die drei Werte. Ein vierter Wert oder eine vierte Schreibweise faellt nur bei
einer Durchsicht auf — genau die Lage, die ADR 0034 fuer die Codemarker
beschreibt und aus der es dort die Konsequenz gezogen hat. Eine Pruefung waere
hier billiger als dort, weil die Zellen in Tabellen stehen und ihre Spalte
ueberschrieben ist.

2026-09-15: **Berichtigung einer Zahl im Abschnitt Verworfene Alternativen.**
Dort steht "einundzwanzig Zeilen". Richtig sind vierundzwanzig Tabellenzellen
und drei Saetze in der Prosa, wie der Kontext sie nennt. Der Abschnitt ist
unveraenderlich, deshalb steht die Berichtigung hier und nicht dort.

2026-09-15: `docs/fachwissen/referenzfaelle.md` und `belegarten.md` treffen
Fachaussagen in Prosa und ohne Statusspalte. Ob die Pflicht auch dort gilt, ist
mit dieser Entscheidung nicht geklaert.

2026-09-17: **Der erste Punkt oben ist erledigt.**
`docs/fachwissen/umlage.md` traegt die Skala an
allen zweiunddreissig Stellen: einunddreissig Statuszellen und eine Erwaehnung
im Fliesstext, `ungeprüft` mit Umlaut zu `ungeprueft`. Die beiden Zeichenketten
in `tests/umlagepruefung.test.ts` sind mitgezogen, der Waechtertest fragt
seitdem `istScharf()` statt `status === 'ungeprueft'` und weist eine scharfe
Regel auch dann ab, wenn ihre Fachaussage nur auf `sekundaer` steht. Ein neuer
Fall haelt die Schwelle gegen alle drei Werte. `docs/fachwissen/README.md`
nennt statt der Ausnahme jetzt den Schalter und seine Schwelle.
