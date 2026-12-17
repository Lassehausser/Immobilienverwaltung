---
id: 0214
titel: Die Kostenart wird auch in zusammengesetzten Wörtern erkannt, eine Sammelzeile bleibt offen, und der Vorschlag wird beim Übernehmen festgehalten
status: entschieden
datum: 2026-09-28
bereich: fachlogik
betrifft:
  - lib/beleg/zuordnung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/server/eigene-abrechnung.ts
grundlage:
verwandt: [0015, 0084, 0097, 0098, 0189]
ersetzt:
geprueft: nein
---

## Kontext

Aus einer hochgeladenen alten Betriebskostenabrechnung liest das Modell jede
Kostenzeile wörtlich ab. Welche Kostenart des Katalogs gemeint ist, deutet
danach eine Wortliste, kein Modell (Regel 3, Kommentar in
`zuordnung-worte.json`). Ein Listenwort zählt bisher nur, wenn es als ganzes
Wort im Text steht.

Gemessen am 2026-09-28 an 24 digital erzeugten Abrechnungen aus dem Bestand,
drei Häuser, vier Abrechnungszeiträume: 39 verschiedene Zeilen, davon 19 mit
einem Vorschlag. **Drei der 19 sind falsch.** „Heizung, Warm/Kaltwasser“,
„Kosten Heizung / Warmwassererzeugung / Kaltwasser“ und „Heizung, Warm- und
Kaltwasser Abrechnungsjahr lt. Minol“ werden alle zur Wasserversorgung, weil
„Kaltwasser“ das längste Wort ist, das auf sie passt. Die Regel „der längste
Treffer gewinnt“ ist für Wörter gebaut, die ineinander stecken („Wartung
Heizung“ enthält „Heizung“), und entscheidet hier zwischen Wörtern, die
nebeneinander stehen.

Die 20 Zeilen ohne Vorschlag scheitern überwiegend an zusammengesetzten
Wörtern: „Wohngebäudeversicherung“ enthält „Gebäudeversicherung“,
„Heizungskosten“ enthält „Heizung“, „Niederschlagswasser“ steht nur als
ganzes Wort nicht in der Liste. Die strenge Regel ist absichtlich: ohne sie
fände „mea“ jedes „Gemeinschaftsantenne“.

Dazu wird nicht gemerkt, was vorgeschlagen war. `eigene_abrechnung_position`
trägt nur die Kostenart, die der Vermieter am Ende gewählt hat. Ob die Liste
besser wird, lässt sich deshalb nur an Stichproben wie der obigen messen und
nie am Betrieb. → Issue #437

## Entscheidung

**1. Zusammensetzungen.** Ein Listenwort zählt außer als ganzes Wort auch

- am **Ende** eines zusammengesetzten Wortes, wenn es in der Vergleichsform
  mindestens acht Zeichen hat („wohn|gebaeudeversicherung“), und
- am **Anfang** eines zusammengesetzten Wortes, wenn der Rest ein
  **allgemeines Grundwort** ist, wahlweise mit Fugen-s davor
  („heizung|s|kosten“, „schmutzwasser|gebuehr“). Welche Grundwörter das sind,
  steht in der Wortliste, jedes mit `gesehen`.

Kürzere Wörter und andere Reste bleiben bei der strengen Regel. Die Regel
gilt für Kostenarten, nicht für Verteilerschlüssel. Die Wörter der
Sammelposition Versicherung zählen nur ganz.

**2. Sammelzeilen bleiben offen.** Treffen Wörter verschiedener Kostenarten
an **getrennten** Stellen der Zeile, ist die Zeile mehrdeutig. Der längste
Treffer gewinnt nur noch unter Treffern, die ineinander stecken.

**3. Der Vorschlag wird festgehalten.** Beim Übernehmen einer eigenen
Abrechnung schreibt der Server zu jeder Zeile, was die Wortliste zu ihrem Text
vorschlägt: eine Kostenart, keine, oder die Kandidaten einer mehrdeutigen
Zeile. Er deutet dafür den übernommenen Text selbst neu und nimmt nichts aus
dem Rumpf der Anfrage. Der festgehaltene Vorschlag wird nie gelesen, um etwas
zu entscheiden oder vorzubelegen; er dient allein der Auswertung.

**4. Woher ein neues Listenwort kommen darf.** Wie in ADR 0084 nennt jeder
Eintrag unter `gesehen`, wo er stand. Zulässig ist ein Blatt aus dem Bestand,
eine öffentlich einsehbare Abrechnung, ausgefüllt oder als Vorlage mit
vorgedruckten Zeilen, und eine Seite, auf der
jemand die Position so benennt, wie sie auf dem Blatt steht: das Gesetz oder
eine Verordnung, eine Kommune oder ein Versorger (die Sprache des Bescheids),
ein Messdienst, ein Mieterverein, eine Kanzlei oder eine Hausverwaltung — mit
Adresse und nur, wo das Wort im zitierten Satz selbst stand. Die Aufzählung
auf der Ratgeberseite eines gewerblichen Anbieters ist keine Fundstelle.
`gesehen` trägt keinen Namen eines Mieters.

Ein Wort, das nach seiner Fundstelle mehrere Kostenarten meint
(„Sielbenutzungsgebühr“ ist Schmutz- und Niederschlagswasser zusammen,
„Betriebsstrom“ gehört je nach Anlage woandershin), steht bei keiner von ihnen,
sondern in einem eigenen Abschnitt mit seinen Kandidaten und einem Satz.

**5. Eine Zeile ohne Vorschlag sagt, warum.** Der Server gibt zu jeder Zeile,
der er keine Kostenart vorschlägt, einen Satz mit, der mit „Bitte ordnen Sie
die Kostenart zu, die der Leistung entspricht.“ endet. Davor steht je nach Fall:

- bei einer unbekannten Bezeichnung: „Diese Bezeichnung kennt das System
  nicht.“
- bei einer Sammelzeile: „Diese Zeile nennt mehrere Kostenarten:“ und die
  Kostenarten beim Namen,
- bei einem bekannt mehrdeutigen Wort: der Satz aus der Wortliste, oder nichts.

Die Sätze hat Lasse am 2026-09-28 festgelegt. Wo keine Kostenart vorgeschlagen
ist, markiert die Oberfläche die Zeile und zeigt den Satz.

## Begründung

**Warum Ende ab acht Zeichen.** Im Deutschen bestimmt das letzte Glied, was
ein zusammengesetztes Wort ist: eine Wohngebäudeversicherung ist eine
Gebäudeversicherung. Die Länge hält kurze Wörter heraus, die zufällig am Ende
stehen. Acht ist gesetzt und nicht gemessen. Wo ein langes Wort trotzdem am
Ende eines fremden steht („Oberflächenentwässerung“ ist Regenwasser, nicht
Schmutzwasser), hält ein längerer Eintrag die Zeile fest, und die
Längenregel lässt ihn gewinnen.

**Warum der Anfang nur vor einem Grundwort.** Am Anfang steht das
Bestimmungswort, und das kann täuschen: eine „Heizkostenverteilermiete“ beginnt
mit „Heizkosten“ und ist die Miete eines Messgeräts, keine Heizung. Nur wenn
der Rest nichts Eigenes bezeichnet („-gebühr“, „-gebühren“, „-kosten“), sagt der
Anfang, was die Zeile ist.

**Warum eine Sammelzeile offen bleibt.** Ein falscher Vorschlag ist teurer als
keiner: er sieht aus wie eine Antwort, und wer zwanzig Zeilen durchsieht,
bestätigt ihn. Eine Zeile, die Heizung und Kaltwasser zugleich nennt, gehört zu
keiner der beiden allein. Dieselbe Linie wie bei der Sammelposition
Versicherung (ADR 0189): fragen statt behaupten.

**Warum „Versicherung“ nur ganz zählt.** Am Ende eines längeren Wortes hätte
es jede Versicherung, deren genaues Wort fehlt, zur Sammelposition gemacht.
Gemessen am 2026-09-28: „Brandversicherung“ wurde so zur Sammelposition, bevor
das Wort eingetragen war. Keine Zuordnung ist dort ehrlicher als eine, die nach
Antwort aussieht.

**Warum ein Satz statt nur einer Markierung.** Eine leere Auswahl sagt dem
Vermieter nicht, ob das System die Zeile nicht kennt oder ob sie zwei Dinge
meint. Im zweiten Fall muss er in seinen Belegen nachsehen, im ersten nur
wählen. Bis zum 2026-09-28 war eine unbekannte Zeile auf dem Prüfbildschirm
gar nicht markiert.

**Warum der Server den Vorschlag neu deutet.** Die Deutung ist eine reine
Funktion des Textes. Der Server kann sie beim Übernehmen selbst bilden, ohne
dass die Oberfläche ein Feld mitschicken muss, und ohne einem Feld zu trauen,
das sie mitschicken könnte. Das bricht nicht die Zusage aus ADR 0097, dass
jeder übernommene Wert aus dem Rumpf kommt: der Vorschlag ist kein
übernommener Wert und wirkt auf nichts.

## Verworfene Alternativen

**Ein Modell ordnet zu.** Regel 3 und die Begründung in
`zuordnung-worte.json`: die Kostenart entscheidet über Umlagefähigkeit und
Schlüssel, und das ist keine Extraktion mehr.

**Jede Teilzeichenkette zählt.** Dann fände „mea“ jedes
„Gemeinschaftsantenne“ und „wasser“ jedes Kalt-, Warm-, Ab- und Regenwasser.

**Nur das Ende zählt**, wie im Wunsch vorgeschlagen. Das hilft der
Wohngebäudeversicherung, aber nicht der Schmutzwassergebühr und nicht den
Heizungskosten, bei denen das bekannte Wort vorne steht.

**Den Anfang ab einer Länge zulassen, ohne Grundwort.** Trifft die
Heizkostenverteilermiete, siehe oben.

**Ein Wörterbuch zum Zerlegen deutscher Zusammensetzungen.** Eine neue
Abhängigkeit (ADR 0005) für ein Problem, das eine Liste von einer Handvoll
Grundwörtern löst.

**Den Vorschlag aus der Anfrage der Oberfläche übernehmen.** Braucht eine
Anbindung auf der anderen Seite, und ein Feld, das die Oberfläche weglassen
oder falsch füllen kann, misst nichts.

**Die Katalogbezeichnungen selbst als Suchwörter.** Sie sind für die Auswahl
geschrieben, nicht vom Blatt abgelesen („Messdienst: Ablesung, Berechnung,
Aufteilung“), und kämen ohne `gesehen` in die Liste.

## Folgen

`lib/beleg/zuordnung.ts` unterscheidet in der Suche verschachtelte von
getrennten Treffern und kennt die beiden Zusammensetzungsregeln.
`zuordnung-worte.json` bekommt einen Abschnitt für die Grundwörter und einen
für die bekannt mehrdeutigen Wörter.

`Vorschlagsposition` in `lib/vertrag.ts` trägt den Satz als `kostenart_warum`.
Die Anzeige auf dem Prüfbildschirm ist Sache der Oberfläche.

`eigene_abrechnung_position` bekommt in einer neuen Migration Spalten für den
Vorschlag. Bestehende Zeilen bleiben ohne; sie sind vor der Messung
entstanden.

Die Zahl der Zeilen, bei denen Vorschlag und Wahl auseinandergehen, wird damit
abfragbar. Sie ist die Messgröße, an der die Liste von jetzt an wächst.
- 2026-11-09: Nennt eine Zeile kein Gewerk, deutet dieselbe Wortliste die
  Überschrift und das Gewerk im Briefkopf des Dokuments (ADR 0475, Punkt 2).

## Offene Punkte

- Die festgehaltene Deutung ist die zum Zeitpunkt des Übernehmens. Ändert sich
  die Liste zwischen Vorschlag und Übernehmen, weicht sie von dem ab, was der
  Vermieter gesehen hat. Bei einer Liste, die sich mit Einreichungen ändert,
  ist das selten und wird hingenommen.
- Ob eine Sammelzeile „Heizung, Warm- und Kaltwasser“ im Katalog eine eigene
  Position braucht, wie die Sammelposition Versicherung, ist nicht entschieden.
  Heute bleibt sie mehrdeutig, und der Vermieter wählt.
- Eine Zeile, in der der Vermieter zwei Kostenarten zusammengerechnet hat
  („Frisch- und Abwasser“), kann er heute nur **einer** Kostenart zuordnen.
  Die Umlagepraxis entsteht damit nur für diese eine, die andere bleibt ohne
  Vorbelegung. Gewünscht am 2026-09-28 als Issue #442: mehrere Kostenarten je
  Zeile, derselbe Schlüssel für alle, nichts vorangekreuzt. Das braucht eine
  eigene Entscheidung.
