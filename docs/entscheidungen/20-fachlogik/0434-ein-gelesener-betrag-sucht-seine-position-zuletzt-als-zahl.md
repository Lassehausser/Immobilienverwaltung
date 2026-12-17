---
id: 0434
titel: Ein gelesener Betrag sucht seine Position zuletzt als Zahl, mit Punkt oder Komma; fehlt sie, sagt der Vorschlag das, und jede Lesung hält fest, auf welchem Weg die Position gefunden wurde
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/beleg/verankerung.ts
  - lib/server/vertragsvorschlag.ts
  - scripts/positionen.mjs
grundlage: []
verwandt: [0042, 0219, 0363, 0422]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1390. Auf der Prüfseite eines Mietvertrags zeigten Kaltmiete (730,00 €)
und Kaution (1.560,00 €) beim Darüberfahren keinen Rahmen. Bei der
Vorauszahlung auf derselben Seite kam er. Es ist ein wiederkehrender Befund
aus den Testläufen, zuletzt am 16.10., 27.10. und 28.10.

Nachgesehen am Datensatz vom 2026-10-28 (Datei `FILE_6896.pdf`, drei
Lesungen). Die Beträge stehen im erkannten Text sauber da: `730.00` in der
Tabelle zu § 3 und `§ 20 Kaution 1.560.00` als Überschrift. Gefehlt hat
nicht die Texterkennung. Die Position wird in zwei Schritten gefunden:

1. Der Ausschnitt, den das Modell zum Feld liefert, wird im Seitentext
   gesucht. Das Modell hat ihn umformuliert: „a) Wohnung 730.00“, wo
   Beschriftung und Betrag in zwei Spalten stehen, und „Kaution in Höhe von
   EURO 1.560.00 an den Vermieter“, wo es den Betrag aus der Überschrift in
   den gedruckten Satz gesetzt hat. So steht der Ausschnitt nirgends.
2. Danach wird der Wert selbst gesucht, `730,00`. Auf dem Blatt steht
   `730.00`. Der Vergleich lässt den Punkt zwischen zwei Ziffern als
   Tausendertrenner weg und behält das Komma, also stehen sich `73000` und
   `730,00` gegenüber. Kein Treffer.

Der Ort eines Wertes kommt nicht von der Texterkennung. Sie liefert zu jedem
Wort seinen Platz, weiß aber nicht, welches Wort die Kaltmiete ist. Das sagt
erst das Modell, und das liefert keinen Ort, nur den Ausschnitt.

Lasse am 2026-10-28: so bauen, und nachhalten, ob und in welchen
Konstellationen das vorkommt.

## Entscheidung

1. **Ein Betragsfeld sucht als letzten Rückfall den Betrag als Zahl.** Das
   gilt, wenn weder Ausschnitt noch Wert wörtlich gefunden sind. Gesucht wird
   der Euro-Betrag mit oder ohne Tausendertrenner (Punkt, Hochkomma,
   Leerzeichen) und mit Punkt oder Komma vor zwei Nachkommastellen. Bei einem
   glatten Betrag zusätzlich `730,-`, `730,--`, `730.-` und `730` direkt vor
   oder nach `€`, `EUR`, `Euro` oder `DM`. Ein Betrag in Mark sucht sich wie
   einer in Euro. Gezählt wird nur ein Treffer an einer Zahlgrenze, wie bei
   jeder Fundstelle.
2. **Betragsfelder** sind beim Mietvertrag Kaltmiete, beide Vorauszahlungen,
   Gesamtmiete und Kaution, bei der Mietanpassung die alten und neuen Beträge
   von Kaltmiete, Vorauszahlungen und Gesamtmiete sowie der Betrag der
   Erhöhung. Die Liste steht am Feld (`Kopffeld.betrag`) und wächst dort.
3. **Steht die Zahl mehrmals da,** gilt dasselbe wie für jeden mehrdeutigen
   Ausschnitt: die Sicherheit des schwächsten Vorkommens, der Ort nach ADR
   0422.
4. **Fehlt die Position, sagt der Vorschlag das.** Ein Feld mit gelesenem
   Wert, dessen Suche nichts gefunden hat, trägt
   `fundstelle_fehlt: 'nicht_gefunden'`. Ein Feld, für das es nichts zu
   suchen gab (ADR 0219), trägt es nicht. Die Oberfläche zeigt dazu „Position
   nicht erkannt“ (Lasse, 2026-10-28).
5. **Jede Verankerung hält ihren Weg fest:** `ausschnitt`, `wert`, `betrag`,
   `datum`, `zeile`, `selbst` oder `folgezeile`. Ohne Treffer gibt es keinen
   Weg. Gespeichert wird das wie bisher mit der Lesung
   (`beleg_extraktion.verankerung`), also ohne neue Spalte.
6. **`scripts/positionen.mjs` zählt.** Es läuft über die Lesungen der
   Datenbank und die gesicherten Testläufe. Je Fragebogen, Feld und Weg nennt
   es, wie oft eine Position gefunden wurde, wie oft keine und wie oft
   mehrdeutig. Dazu die Konstellation jedes Falls ohne Position: Fragebogen,
   Feld, ob der Ausschnitt mit Satzteilen umformuliert war und die kleinste
   Wortsicherheit der Seite. Beträge, Namen und Ausschnitte gibt es nicht
   aus. Mit `--neu` liest es die gespeicherte Antwort mit dem heutigen Code
   noch einmal und stellt beides nebeneinander.

Punkte 2, 5 und 6 im Einzelnen hat Claude festgelegt, zur Bestätigung.

## Begründung

**Warum als Zahl und nicht als Text.** Ein Betrag hat eine Bedeutung
unabhängig von seiner Schreibweise, ein Name nicht. `730.00` und `730,00` sind
derselbe Betrag. Den Vergleich für alle Felder so zu lockern, hieße aber, aus
`1.560` und `1,560` dasselbe zu machen. Deshalb gilt die Lockerung nur dort,
wo der Wert ein Geldbetrag mit zwei Nachkommastellen ist.

**Warum zuletzt.** Der Ausschnitt trägt mehr als die Zahl: seine Zeile, seine
Beschriftung. Wo er steht, ist die Stelle sicherer bestimmt. Die nackte Zahl
kann an einer zweiten Stelle stehen, etwa als Summe.

**Warum die Lesung den Weg trägt.** Die Frage „wie oft und in welcher Lage“
ist nur zu beantworten, wenn jede Lesung den Ausgang festhält, auch die
künftigen. Ein eigener Protokolleintrag wäre eine zweite Buchführung über
dasselbe. Die Verankerung wird ohnehin mit jeder Lesung gespeichert.

**Warum ein Satz statt nichts.** Ohne Rahmen sieht der Vermieter nicht, ob
die Seite noch lädt, ob er falsch zeigt oder ob es keine Stelle gibt. Gerade
an einem „prüfen“ muss er wissen, dass er selbst suchen muss.

## Verworfene Alternativen

**Rahmen an die Beschriftung, wenn der Betrag fehlt.** Lasse am 2026-10-28:
nein. Der Rahmen heißt „hier steht der Wert“. Auf Nicos Blatt stand die
Kaltmiete am Rand, neben zwei durchgestrichenen Beträgen.

**Das Modell um den Ort bitten.** Es liefert keinen, nur Text. Einen Ort
abzufragen hieße, ihm eine Antwort abzuverlangen, die es nicht prüfen kann.

**Ein Protokolleintrag je fehlender Position.** Siehe Begründung.

## Folgen

- 2026-10-28: Die Oberfläche zeigt bei `fundstelle_fehlt` den Satz „Position
  nicht erkannt“. Das ist Nicos Hälfte (#1390).
- 2026-10-28: Erste Zählung mit `scripts/positionen.mjs --neu` über 265
  Lesungen (165 in der Datenbank, 100 aus gesicherten Läufen). Ohne Position
  vorher und mit dieser Entscheidung: Kaltmiete 10 → 1 von 92, Gesamtmiete
  9 → 5 von 90, Kaution 1 → 0 von 86, Vorauszahlung Betriebskosten 2 → 1 von
  90, Vorauszahlung Heizkosten 2 → 0 von 24, Erhöhungsbetrag der
  Mietanpassung 10 → 8 von 10. Fünf der zehn Kaltmieten waren Beträge in
  Mark. Über alle Felder 292 → 265 von 4262.
- 2026-10-28: Die übrigen 15 Beträge ohne Position einzeln nachgesehen. Keiner
  steht als Betrag im erkannten Text. Zwölf hat das Modell nachweislich selbst
  gerechnet: Jeder der acht Erhöhungsbeträge ist genau neue minus alte
  Kaltmiete, drei Gesamtmieten sind genau die Summe der Teile, und eine
  Vorauszahlung von 90 € ist die Gesamtmiete minus die Kaltmiete, während die
  Zeile dafür leer erkannt ist. Bei den übrigen zwei Gesamtmieten und einer
  Kaltmiete ist der Scan schwach (kleinste Wortsicherheit 0,1 bis 0,4), und
  die Texterkennung hat die Zahl nicht erfasst. „Position nicht erkannt“ ist
  in allen 15 Fällen die richtige Auskunft.
- 2026-10-29: Berichtigung zur Zeile davor. Auch die zwei Gesamtmieten und
  die Kaltmiete bei schwachem Scan sind gerechnet: die Kaltmiete ist Wohnung
  plus Garage, die Gesamtmieten sind genau die Summe ihrer Teile. Alle 15
  Beträge ohne Position hat das Modell gerechnet; dazu eine sechzehnte
  Gesamtmiete, deren Ausschnitt gefunden wird. Ein gerechneter Betrag gilt
  seit ADR 0437 nie als gelesen und trägt kein „Position nicht erkannt“.

## Offene Punkte

- [ ] Rechnung und eigene Abrechnung tragen ebenfalls Beträge. Ob sie
      `Kopffeld.betrag` brauchen, zeigt die erste Zählung.
