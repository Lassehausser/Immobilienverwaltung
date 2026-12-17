---
id: 0042
titel: Die Sicherheit des Modells wird feldweise verankert und steht neben der Gegenrechnung, nicht in ihr
status: entschieden
datum: 2026-09-02
bereich: fachlogik
betrifft:
  - lib/beleg/verankerung.ts
  - lib/beleg/rechnung-schema.json
  - scripts/messe-extraktion.mjs
  - scripts/vergleiche-laeufe.mjs
grundlage: []
verwandt: [0015, 0032, 0036, 0037, 0040]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0037 legt fest, dass `beleg.ocr_konfidenz` aus der Gegenrechnung entsteht
und nicht aus der Selbstauskunft des Modells. Diese Entscheidung gilt
unveraendert. Sie haelt aber unter "Verworfene Alternativen" ausdruecklich fest,
dass die Konfidenz des Anbieters "trotzdem mitgemessen" wird, weil sie beim
Ausschluss unlesbarer Aufnahmen hilft.

Gemessen wurde sie bisher je **Block**, und Bloecke sind zu grob. Aus 4,4
schwachen Bloecken je Beleg folgt nicht, welches Feld schwach gelesen wurde. Die
gedeuteten Felder selbst tragen keine Sicherheit: der Anbieter erzeugt sie in
einem zweiten Schritt aus dem erkannten Text, und dieser Schritt gibt nichts
ueber sich preis. Das ist an der Dokumentation bestaetigt und aendert sich
nicht.

Aus der Recherche vom 2026-09-02 kommt der Anlass, das nicht so zu lassen. In
einer Untersuchung an Rechnungsfeldern trennt die Wahrscheinlichkeit des Modells
allein schwach (Trennschaerfe 0,705 bis 0,858). Fuenf Signale nebeneinander,
darunter die Erkennungssicherheit und die Bildqualitaet, kommen auf 0,928 und
senken das Risiko um 70 Prozent. Die Begruendung dort ist der eigentliche Punkt:
die Wahrscheinlichkeit misst eine Folge, die Erkennungssicherheit misst eine
Ursache. Deshalb addieren sie sich, statt sich zu doppeln.

Der Anbieter liefert bei Koernung `word` je Wort einen Wert **samt seiner
Zeichenposition im Seitentext**. Damit ist ein gelesener Feldwert einer
Sicherheit zuzuordnen, und nur damit.

## Entscheidung

Die Extraktion laeuft mit Koernung `word` statt `block`.

`lib/beleg/verankerung.ts` sucht zu jedem gelesenen Feld den woertlichen
Ausschnitt im Seitentext und fasst die Sicherheit der Woerter zusammen, die dort
stehen. Genommen wird das **Minimum**, nicht das Mittel.

Das Ausgabeschema fragt die Fundstelle deshalb nicht mehr nur an den Positionen
ab, sondern auch an jedem Kopffeld.

Der so entstehende Wert heisst nicht `ocr_konfidenz` und fliesst nicht in ihn
ein. Es sind zwei Werte nebeneinander: die Gegenrechnung sagt, ob die Zahlen
zusammenpassen, die Verankerung sagt, wie klar die Zeichen zu lesen waren.

Ausserdem wird das Schema nach den gemessenen Regeln umgestellt: die Anmerkung
steht vor den Wertfeldern, die Wertfelder stehen in der Leserichtung des
Blattes, und die Feldbeschreibungen sind als Anweisung geschrieben.

## Begruendung

**Warum ueberhaupt.** Ohne Verankerung laesst sich heute nur sagen "irgendwo auf
dieser Seite gibt es schwache Stellen". Gebraucht wird "der Lieferant wurde
schwach gelesen", denn nur das sagt dem Vermieter, wo er hinsehen soll, und nur
das taugt spaeter als Auswahl fuer eine Gegenprobe.

**Warum getrennt von `ocr_konfidenz`.** Die beiden messen Verschiedenes, und
ein Beleg kann in beiden Hinsichten verschieden dastehen: eine falsch gelesene
Zahl, bei der die Summe trotzdem aufgeht, hat hohe Gegenrechnung und
moeglicherweise niedrige Verankerung. Genau dieser Fall ist der gefaehrliche,
und er verschwindet, sobald man beide Werte zu einem verruehrt. ADR 0037 haette
sonst ersetzt werden muessen; das soll es nicht.

**Warum das Minimum und nicht das Mittel.** Eine einzige verlesene Ziffer ist
der ganze Schaden. Ein Mittelwert ueber zwoelf klar gelesene Woerter und ein
unklares deckt das unklare zu. Dasselbe Argument wie beim Deckeln in
`konfidenzAus()`.

**Warum bei mehrfachem Vorkommen die schlechteste Stelle.** Ein Gesamtbetrag
steht auf vielen Rechnungen dreimal. Welche Stelle das Modell gemeint hat, ist
nicht zu entscheiden. Die erste zu nehmen hiesse, mehr Sicherheit zu behaupten,
als belegt ist. Dieselbe Richtung wie das Abschneiden statt Runden in
`anteil()`.

**Warum die Fundstelle an den Kopffeldern noetig ist, und nicht der Wert
genuegt.** Gemessen an den 124 abgelegten Antworten: ueber den Wert allein
lassen sich 80,7 Prozent der gelesenen Felder wiederfinden. Von den 119
Fehlschlaegen entfallen **61 auf das Rechnungsdatum** — es wird auf JJJJ-MM-TT
umgerechnet und steht danach so nicht mehr auf dem Blatt. Ohne die Fundstelle
ist es strukturell nicht zu verankern. Ohne das Datum betraegt die Quote 89,5
Prozent.

**Warum Regel 3 unberuehrt bleibt.** Zeichenvergleich und Minimumbildung sind
deterministischer Code. Das Modell liest, dieser Code rechnet.

## Verworfene Alternativen

**Bei Koernung `block` bleiben und den Beleg als Ganzes bewerten.** Kostet
nichts und ist gebaut. Ausgefallen, weil eine Aussage ueber die Seite dem
Vermieter nicht sagt, welches Feld er nachsehen soll, und weil sie fuer eine
spaetere Gegenprobe keine Auswahl liefert.

**Die Verankerung in `pruefung.ts` unterbringen.** Ein Modul weniger. Ausgefallen
an ADR 0037: `pruefung.ts` ist die Gegenrechnung, und sie ist bewusst
unabhaengig von allem, was das Modell ueber sich sagt. Beides in eine Datei zu
legen waere der erste Schritt dahin, die Werte auch zu vermischen.

**Die Kopffelder als Objekte mit Wert und Fundstelle modellieren**, statt
nebeneinanderliegender Felder. Liest sich sauberer. Ausgefallen, weil
verschachtelte Schemata in der Messung schlechter extrahiert werden als flache
und weil jeder heutige Aufrufer von `RohBeleg` sich haette aendern muessen.

**Das Modell nach der Sicherheit je Feld fragen.** Kostet nichts. Ausgefallen
aus demselben Grund wie in ADR 0037, und zusaetzlich, weil eine Untersuchung
zeigt, dass Bildmodelle falschen Lesungen hohe Sicherheit zuweisen.

## Folgen

Die Antwort des Anbieters wird groesser, weil sie jedes Wort einzeln auffuehrt.
Ein Aufpreis ist nicht dokumentiert.

2026-09-04: **Die Umstellung hat die Bloecke leer gemacht, und das ist zuerst
niemandem aufgefallen.** Bei Koernung `word` traegt ein Block keine Konfidenz
mehr — `confidenceScores` ist dort null. `scripts/ansicht-antworten.mjs` faerbt
seine Kaesten danach und fiel deshalb fuer jeden Block in die mittlere Stufe:
die Seite war durchgehend orange und zeigte gar nichts mehr. Gemeldet hat es
der Nutzer, nicht eine Pruefung.

Hergeleitet wird der Wert jetzt aus den Wortwerten: der Block traegt seinen
Text, die Woerter tragen ihre Stelle im Seitentext, `verankere()` sucht den
einen im anderen. **Die Herleitung ist nachgemessen**, an 3.943 Bloecken gegen
die Anbieterwerte desselben Materials aus dem Lauf davor: mittlere Abweichung
0,0098 beim Mittelwert und 0,0154 beim Minimum, kein Block verfehlt. Sie
ersetzt den Anbieterwert also, sie schaetzt ihn nicht.

Dabei kommt etwas hinzu, das es vorher nicht gab: das **Minimum je Block**. Ein
Block aus zwanzig klar gelesenen Woertern und einer verlesenen Ziffer hat ein
gutes Mittel und ein schlechtes Minimum, und genau der Fall ist der
gefaehrliche. Die Ansicht markiert ihn seither eigens.

**Der Seitenwert `averagePageConfidenceScore` ist zwischen den Koernungen nicht
vergleichbar.** Bei `page` und `block` wird ueber Token gemittelt, bei `word`
geometrisch ueber Teilwoerter. Wer einen Lauf von vor dem 2026-09-02 gegen einen
danach haelt, darf diese beiden Zahlen nicht gegeneinanderstellen.
`vergleiche-laeufe.mjs` fuehrt sie deshalb getrennt.

Ein Feld, das das Modell **gar nicht gelesen** hat, zaehlt nicht als
Verankerungsfehler. Zwei Strombelege aus dem eigenen Bestand tragen ueberhaupt
keinen Rechnungsbetrag; das ist eine Eigenschaft des Belegs. Die Quote
unterscheidet beides.

`RohBeleg` und `RohPosition` tragen die neuen Felder **optional**. Aeltere
abgelegte Antworten bleiben damit lesbar, und die 124 vorhandenen muessen nicht
weggeworfen werden.

Die Position traegt jetzt einen eigenen `ust_satz`. Das behebt einen
Widerspruch, der seit dem ersten Schema im Haus war: die Beschreibung am Beleg
versprach diesen Wert ("dann traegt jede Position ihren eigenen"), das Feld gab
es nicht. Gelesen wird er jetzt; **benutzt wird er noch nicht.**

## Offene Punkte

**Ab welchem Wert die Oberflaeche was tut, ist weiterhin nicht entschieden.**
Wie in ADR 0037. Die Schwelle 0,9 in den Werkzeugen ist gesetzt und nicht
gemessen, und sie ist nach dem Wechsel der Koernung neu zu bestimmen.

**Die Steuerprobe je Position ist nicht gebaut.** Der Wert wird gelesen und
liegt bereit. Die Pruefung je Steuersatz gehoert zur Vollstaendigkeitspruefung
je Dokumentart und haengt an ADR 0040.

**Ob die Verankerungsquote nach der Schemaaenderung tatsaechlich steigt**, war
vorhergesagt und nicht gemessen.

2026-09-02: **Gemessen, sie steigt.** Auf dem festen Schnitt von 46 Belegen, die
in beiden Laeufen als `rechnung` gelesen wurden, von 82,5 auf 90,5 Prozent, also
um acht Prozentpunkte. Die mehrdeutigen Felder sind von 1,34 auf 0,41 je Beleg
gefallen: eine Fundstelle ist spezifischer als ein blosser Wert. Einzelheiten in
`docs/fachwissen/belege-messstrecke.md`.

Was die Zahl nicht sagt: ob es der *richtige* Wert ist. Ein Betrag, der sauber
verankert und trotzdem aus der falschen Zeile gegriffen ist, zaehlt als Treffer.
Dafuer braucht es Sollwerte, und die gibt es weiterhin nicht.

**Die Verankerung sagt nichts ueber Belege ohne Textschicht.** Ein Betrag, den
das Modell aus einem Bildbereich gelesen hat, den die Textschicht nicht traegt,
ist nicht zu verankern und sieht aus wie ein erfundener. Wie oft das vorkommt,
zeigt erst der naechste Lauf.

2026-09-11: **Im Produkt angekommen, und zwar für alle drei Fragebögen.**
ADR 0083 hängt die Verankerung in `lib/beleg/verarbeitung.ts` ein und legt sie
je Extraktion ab. Bis dahin gab es sie nur in den Messskripten — die
Entscheidung war getroffen, gerechnet wurde sie im Belegweg nie.

2026-09-11: **Die Kopffeldliste ist dabei berichtigt worden.** Sie suchte
`ust_satz`, das seit ADR 0056 nicht mehr im Rechnungsschema steht und deshalb
bei jedem modellgelesenen Beleg „nicht gesucht" meldete; und sie ließ
`zahlbetrag` aus, dessen Fundstelle das Schema abfragt. Die Messskripte messen
seither mit dieser Liste, ältere Quoten sind damit nicht unmittelbar
vergleichbar.
