---
id: 0363
titel: Eine Rechnung wird eng am Blatt gelesen — was nicht dasteht, wird nicht erfunden, eine Aufstellung mehrerer Rechnungen trägt weder Nummer noch Datum, und eine Jahresangabe oder ein Leistungsdatum im Kopf stützt den Zeitraum jeder Zeile
status: entschieden
datum: 2026-10-14
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/verankerung.ts
  - lib/beleg/bloecke.ts
  - lib/beleg/zuordnung-worte.json
  - lib/beleg/pruefung.ts
  - lib/belegvorbelegung.ts
  - lib/lesezustand.ts
  - lib/server/belegentwurf.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0015, 0084, 0091, 0130, 0214, 0253, 0285, 0306, 0315, 0353, 0355, 0358]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-12 hat Lasse acht echte Rechnungen eines Hauses hochgeladen und in
der Rechnungsmaske geprüft (Issue #1038). Neun Dinge gingen beim **Lesen**
schief, nicht in der Maske:

1. Eine **Aufstellung** des Hausmeisterdienstes mit neun Zeilen, sechs
   Rechnungsnummern und sieben Rechnungsdaten bekam die oberste Nummer und das
   oberste Datum, ohne Hinweis. Die Bezeichnung jeder Zeile hat das Modell
   gebildet, das Blatt hat keine.
2. Das **Rechnungsdatum** hatte bei drei von sieben Rechnungen keinen Rahmen:
   das Modell setzt Beschriftung und Wert zu einer Fundstelle zusammen, die so
   nicht auf dem Blatt steht, und der Rückfall sucht das Datum in der
   Schreibweise JJJJ-MM-TT, die auf keinem Papier steht.
3. **„Für Jahr 2025“** am Bescheid der Stadt blieb an allen drei Zeilen
   „prüfen“. 01.01. und 31.12. stehen nicht auf dem Blatt, und ohne beide
   Daten gibt es keine Fundstelle. ADR 0306 hat diesen Fall ausdrücklich offen
   gelassen (Folgen vom 2026-10-07).
4. **„im Dezember 2025“** wurde zum 01.12.2025 und galt als klar gelesen. Der
   Tag steht nirgends.
5. **„Miete Warmwasserzähler (Warmwasser)“** und dasselbe für Kaltwasser
   blieben mehrdeutig: der Klammerzusatz trifft eine zweite Kostenart.
6. **„Leistung erbracht am 06.09.2025“** wurde nicht gelesen; der Zeitraum
   blieb leer. Auch gelesen hätte er keine Fundstelle an der Zeile gehabt,
   denn er steht im Kopf.
7. Bei fünf von zehn Dateien wurde das **Haus** nicht erkannt; dazu
   ADR 0364.
8. Auf einem Blatt ohne jede Steuerangabe hat das Modell eine **Steuer** von
   19 % gebildet; an einer anderen Rechnung Netto und Steuer, die beide
   nirgends stehen.
9. Der **Lieferant** hieß „Stadt (über Stadtkämmerei)“, „Versicherer (über
   Maklerfirma)“ und beim Schornsteinfeger samt Web-Adresse aus dem Logo. So
   stand es im Abrechnungsdokument des Mieters.

Lasse hat am 2026-10-13 entschieden (Fragen 16, 20 und 22 der Auswertung):

- Aufstellung: „Rechnungsnummer und Datum bleiben leer, wenn das Blatt mehrere
  nennt, dazu ein Hinweis ‚Aufstellung, keine einzelne Rechnung‘.“ Einen
  Pflichtklick auf den Hinweis gibt es nicht: „Nein, Hinweis reicht“.
- Jahresangabe: „Steht als Zeitraum nur ‚für Jahr 2025‘ da und ist die Zahl
  sicher gelesen, gilt 01.01. bis 31.12. als klar, den Tag setzt der Rechner.“
- Monat ohne Tag: „den 01.12. vorschlagen, aber als ‚prüfen‘ und nicht als
  klar gelesen.“
- Lieferanten ohne „(über …)“ und ohne Web-Adresse.

Am 2026-10-14, auf die offenen Teilfragen:

- **Kostenart der Aufstellung.** Vorgeschlagen war, die Kostenart zu nehmen,
  die der Vermieter früher für denselben Lieferanten gewählt hat. Lasse: „ja
  aber Dienstleistungen bestimmter Dienstleister können sich ändern.
  Messdienstabrechnung vs Rauchmelderwartung etc. … Ich tendiere sogar zu gar
  nicht vorschlagen.“
- **Zeitraum der Aufstellung:** kein eigenes Feld („ja“).
- **Sicherheit der Jahreszahl:** klar, wenn sie an der Zeile ab der Schwelle
  gelesen ist oder dieselbe Zahl an anderer Stelle der Seite ebenso sicher
  steht („ja“).
- **Datum im Kopf als Stütze:** „ja aber hier müssen wir glaube ich zwischen
  Leistungs- und Abflussprinzip unterscheiden“. Auf die Rückfrage: „der
  Leistungszeitraum kann da stehen bleiben bei prüfen, aber er sollte nicht
  blockieren oder überprüft werden müssen.“
- **Rahmen enger als der Block:** „Das unsauber rauszurechnen ist zu risky“;
  der Rahmen bleibt um den Block, der das Datum trägt („ja“).
- **Zählermiete:** die Fassungen mit Klammer in die Wortliste („ja“); im
  Abrechnungsdokument ohne den Klammerzusatz („b“). Die beiden Mieten
  zusammenzulegen hat Lasse nach dem Einwand verworfen: sie gehören zu
  verschiedenen Kostenarten mit verschiedenen Schlüsseln („ja getrennt
  lassen“).
- **Steuer:** leer, wenn das Blatt keine nennt, und eine Zahl, die nirgends auf
  dem Blatt steht, gilt nicht als gelesen („ja“). Den Rabatt je Zeile nimmt ein
  eigener Wunsch auf („ja“).

## Entscheidung

**Eine Rechnung wird so eng am Blatt gelesen, wie es steht. Was nicht dasteht,
wird nicht erfunden: kein Tag, keine Steuer, keine Bezeichnung, keine Nummer,
wo es mehrere gibt. Was dasteht, wird auch gefunden, wenn Beschriftung und Wert
getrennt stehen.** Das Modell liest und nennt Fundstellen; ob ein Wert auf dem
Blatt steht und ob er klar ist, entscheidet der Code (Regel 3).

1. **Aufstellung mehrerer Rechnungen.**
   - Der Fragebogen fragt alle Rechnungsnummern und alle Rechnungsdaten ab, die
     das Blatt nennt. Nennt es mehr als eine verschiedene Nummer oder mehr als
     ein verschiedenes Datum, und steht jede davon auf dem Blatt, ist es eine
     Aufstellung. Das entscheidet der Code, nicht das Modell.
   - An einer Aufstellung bleiben Rechnungsnummer und Rechnungsdatum leer. Die
     Vorbelegung trägt ein Kennzeichen `aufstellung`, und die Maske zeigt den
     Hinweis „Aufstellung mehrerer Rechnungen, keine einzelne Rechnung“. Kein
     Pflichtklick.
   - Hat eine Zeile auf dem Blatt keine Bezeichnung, bleibt sie leer. Das
     Modell bildet keine.
   - Einen eigenen Zeitraum für die ganze Aufstellung gibt es nicht. Jede Zeile
     trägt ihr Datum; „Zeilen zusammenfassen“ ergibt vom ersten bis zum letzten.
2. **Kein Vorschlag aus dem Lieferanten.** Die Kostenart schlägt allein die
   Wortliste aus der Bezeichnung der Zeile vor (ADR 0214), nie die frühere Wahl
   des Vermieters beim selben Lieferanten. Eine Aufstellung ohne Bezeichnungen
   hat deshalb keinen Vorschlag.
3. **Das Rechnungsdatum wird in der Schreibweise des Blattes gesucht.** Findet
   sich die Fundstelle des Modells nicht, sucht der Code das Datum in jeder
   Schreibweise, die auf Papier vorkommt („06.09.2025“, „6.9.25“, „31. Juli
   2026“), nicht in JJJJ-MM-TT. Der Rahmen ist der Block, der das gefundene
   Datum trägt; die Lupe zeigt die Stelle.
4. **Ein Datum ohne Tag ist ein Vorschlag.** Klar ist das Rechnungsdatum nur,
   wenn Tag, Monat und Jahr an der Fundstelle stehen. Steht nur Monat und Jahr
   („im Dezember 2025“), trägt der Fragebogen den Ersten des Monats ein, und das
   Datum steht auf „prüfen“. Der Rahmen bleibt.
5. **Eine Jahresangabe stützt den Zeitraum.** Steht an einer Zeile als
   Zeitraum nur ein Jahr („Für Jahr 2025“), prüft der Code, dass der gelesene
   Zeitraum vom 01.01. bis 31.12. dieses Jahres reicht und das Jahr an der
   Zeile steht. Dann hat der Zeitraum eine Fundstelle. Klar ist er, wenn die
   Jahreszahl an der Zeile ab `SCHWELLE_KLAR` gelesen ist, oder wenn dieselbe
   Zahl an anderer Stelle derselben Seite ab `SCHWELLE_KLAR` gelesen ist (etwa
   „Jahresbescheid 2025“). Die Daten setzt der Code, nicht das Modell.
6. **Ein Leistungsdatum im Kopf gilt für alle Zeilen.**
   - Der Fragebogen liest „Leistung erbracht am“, „Leistungsdatum“,
     „Lieferdatum“ und einen einzelnen Einsatztag als Zeitraum von einem Tag:
     von und bis sind dasselbe Datum.
   - Steht der Zeitraum oder das Leistungsdatum einmal im Kopf, und keine Zeile
     nennt einen eigenen, gilt die Fundstelle im Kopf für jede Zeile. Gefunden
     wird sie in der Schreibweise des Blattes.
7. **Beim Abflussprinzip hält der Zeitraum nichts auf.** Gilt für das Objekt
   der Rechnung das Abflussprinzip (ADR 0253, ADR 0355), zählt der
   Leistungszeitraum nicht zu dem, was an einer Rechnung klar sein muss
   (ADR 0306, „Was bei einer Rechnung klar heißt“). Er bleibt sichtbar und darf
   „prüfen“ tragen, aber er hält weder die Übernahme ohne Klick (ADR 0315)
   noch „sauber gelesen“ auf. Beim Leistungsprinzip, und solange das Prinzip
   nicht gewählt oder das Objekt nicht zugeordnet ist (ADR 0353), gilt er wie
   bisher.
8. **Keine erfundene Steuer.** Der Fragebogen lässt die Steueraufteilung leer,
   wenn das Blatt keine Steuer nennt. Nettobetrag, Bemessungsgrundlage und
   Steuerbetrag, die in keiner Schreibweise auf dem Blatt stehen, gelten nicht
   als gelesen: sie werden verworfen, bevor die Lesung geprüft und vorbelegt
   wird.
9. **Der Lieferant ohne Zusatz, den das Blatt nicht trägt.**
   - „(über …)“ steht nur, wenn ein anderes Unternehmen einen Bescheid im
     Auftrag einer Gemeinde verschickt (ADR 0358 übernimmt das aus ADR 0261,
     Punkt 9). Eine Dienststelle derselben Stadt und ein Vermittler („Es
     betreut Sie …“) sind kein solcher Fall.
   - Der Code prüft das: der Zusatz bleibt nur, wenn die Fundstelle des
     Lieferanten „im Auftrag“, „namens“ oder „für die Stadt“ (oder die Gemeinde)
     enthält. Sonst wird er entfernt, bevor gespeichert wird.
   - Eine Web-Adresse gehört nicht zum Namen und wird entfernt.
10. **Zählermiete.** Die Wortliste kennt „Miete Warmwasserzähler (Warmwasser)“
    und „Miete Kaltwasserzähler (Kaltwasser)“, wie schon „Miete
    Heizkostenverteiler (Heizung)“. Im Abrechnungsdokument heißt die Kostenart
    ohne den Klammerzusatz des Blattes. Die Mieten des Warm- und des
    Kaltwasserzählers bleiben zwei Kostenarten.

## Begründung

Jeder der neun Fehler hat dieselbe Form: das Modell füllt eine Lücke, die das
Blatt lässt. Ein erfundener Tag, eine erfundene Steuer, eine erfundene
Bezeichnung sehen in der Maske genauso aus wie gelesene, und der Vermieter
kann sie nur am Papier unterscheiden. Ein leeres Feld mit „prüfen“ sagt ihm,
wo er hinsehen muss.

Ob ein Wert auf dem Blatt steht, lässt sich am Text der Texterkennung
nachsehen, ohne Modell. Deshalb entscheidet das der Code. Das Modell bekommt
nur bessere Anweisungen.

Die Aufstellung entscheidet der Code an den gelesenen Nummern und Daten, weil
„mehrere verschiedene, jede auf dem Blatt“ eine Zählung ist und kein Urteil.
Die Einordnung kennt zwar ein Merkmal „Kostenaufstellung“, aber das ist das
Urteil eines Modells über das ganze Blatt.

Kein Vorschlag aus dem Lieferanten, weil ein Dienstleister mehrere Leistungen
abrechnet: derselbe Messdienst schickt die Heizkostenabrechnung und die Wartung
der Rauchwarnmelder. Ein Vorschlag aus seiner letzten Rechnung wäre oft falsch
und sähe trotzdem richtig aus.

Jahresangabe und Datum im Kopf, weil sonst praktisch keine Rechnung „sauber
gelesen“ ist: im Lauf hatte einer von 25 Leistungszeiträumen eine Fundstelle.
Beim Abflussprinzip entscheidet das Datum der Zahlung, in welche Abrechnung
eine Rechnung fällt, nicht der Leistungszeitraum. Ein „prüfen“, das die
Übernahme aufhält, verlangt dann eine Prüfung ohne Wirkung.

Der Rahmen bleibt beim Block, weil die Texterkennung Kästen nur je Block
liefert. Einen engeren aus der Zeilenzahl zu schätzen ist bei ungleichen
Zeilen falsch, und ein falscher Rahmen ist schlechter als ein zu großer.

## Verworfene Alternativen

**Die Kostenart aus der früheren Wahl beim selben Lieferanten.** Siehe
Begründung; Lasse will keinen Vorschlag.

**Der Dateiname als Hinweis auf die Kostenart** („Kehrwoche“). Ein Dateiname
ist kein Blattinhalt, und er ist beliebig.

**Die Aufstellung am Merkmal der Einordnung erkennen.** Das Urteil eines
Modells; die Zählung der Nummern ist nachprüfbar.

**Ein Pflichtklick auf den Hinweis „Aufstellung“.** Lasse: „Hinweis reicht“.

**Den Rahmen auf die Zeile des Datums zuschneiden.** Lasse: „zu risky“.

**Die beiden Zählermieten zu „Miete Wasserzähler“ zusammenlegen.** Die Miete
des Warmwasserzählers wird mit den Warmwasserkosten verteilt, die des
Kaltwasserzählers mit der Wasserversorgung, nach verschiedenen Schlüsseln.
Zusammengelegt wäre der Schlüssel für eine der beiden falsch.

**Den Zeitraum beim Abflussprinzip gar nicht mehr anzeigen.** Lasse will ihn
stehen lassen; er ist für die Finanzen und für den Mieter weiter eine Angabe.

**Ein Klammerzusatz, der nur das Gewerk wiederholt, zählt nie als zweite
Stelle** (allgemein in der Zuordnung). Größer und schwerer abzugrenzen als zwei
Einträge in der Wortliste; ein Zusatz wie „(anteilig)“ darf nicht verschwinden.

## Folgen

- 2026-10-14: Die Sollwerte aus dem Testfall ändern sich an zwei Stellen. B1:
  an der Aufstellung bleibt die Kostenart leer, statt „Gebäudereinigung“
  vorzuschlagen. B3: der Rahmen liegt um den Block, der das Datum trägt, nicht
  um das Datum allein.
- 2026-10-14: Den Hinweis „Aufstellung“ zeigt die Oberfläche (Nico), aus dem
  Kennzeichen der Vorbelegung.
- 2026-10-14: Die Fragebögen ändern sich, und mit ihnen ihre Prüfsumme in der
  Fassung jeder Lesung (ADR 0265). Gespeicherte Lesungen bleiben, wie sie
  sind; der Bestand der Testkonten wird vor jedem Lauf geleert.
- 2026-10-14: ADR 0306 bleibt, wie sie ist. Punkt 5 und 6 beantworten die dort
  unter Folgen offen gelassene Frage, Punkt 7 nimmt beim Abflussprinzip den
  Zeitraum aus ihrer Liste dessen, was klar sein muss.
- 2026-10-21: Der Hinweis zur Aufstellung heißt „Gelesen als Aufstellung
  mehrerer Rechnungen.“ und steht im Kasten über den Angaben; die leere
  Rechnungsnummer zeigt einen Strich und „Das Dokument nennt mehrere.“ (ADR
  0409, Lasse, #1198). Der Wortlaut lebt seitdem in der Maske, nicht mehr hier.
  Offen ist, ob das Rechnungsdatum einer Aufstellung Pflicht bleibt.
- 2026-11-09: Punkt 2 gilt nicht mehr allein: eine Zeile ohne eigenes Gewerk
  bekommt die Kostenart der gekennzeichneten Überschrift, sonst des Gewerks
  im Briefkopf, nie des Firmennamens (ADR 0475, Punkt 2).

## Offene Punkte

- 2026-10-14: Ob eine Aufstellung gegenüber dem Mieter als Beleg genügt
  (Belegeinsicht), ist eine Rechtsfrage und nicht geprüft.
- 2026-10-14: Der Rabatt je Zeile (21,00 € minus 5 % = 19,95 €) hat im
  Fragebogen kein Feld; im Lauf fehlte „19,95“ schon im Text der
  Texterkennung. Eigener Wunsch.
- 2026-10-14: Die Einheit des Wasserverbrauchs stand in zwei Lesungen
  derselben Datei einmal als m² und einmal als m³. Sie berührt keinen Betrag
  und ist hier nicht gelöst.
- 2026-10-18: Der Rabatt ist entschieden in ADR 0402: eine eigene Kostenzeile
  mit Minus in derselben Kostenart; steht nur ein Prozentsatz da, rechnet der
  Kern den Betrag als Vorschlag mit „prüfen“.
