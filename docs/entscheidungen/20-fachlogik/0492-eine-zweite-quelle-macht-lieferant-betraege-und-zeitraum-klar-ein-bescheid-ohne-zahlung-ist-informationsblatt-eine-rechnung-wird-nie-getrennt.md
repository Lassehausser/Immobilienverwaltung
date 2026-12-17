---
id: 0492
titel: Eine zweite Quelle macht Lieferant, Positionsbeträge und Leistungszeitraum klar; nichts vom Bildrand wird klarer Lieferant, ein Bescheid ohne Zahlung ist ein Informationsblatt, gleiche Rechnungsnummer und gleiches Datum werden nie getrennt, ein am Bildrand abgeschnittenes Blatt hält seine Beträge an, und der Beleg weiß, dass er eine Aufstellung ist
status: entschieden
datum: 2026-11-11
bereich: fachlogik
betrifft:
  - lib/lesezustand.ts
  - lib/zweite-quelle.ts
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - lib/beleg/am-blatt.ts
  - lib/beleg/art.ts
  - lib/beleg/verarbeitung.ts
  - lib/beleg/zusammenfuegen.ts
  - lib/server/zusammenfuegen.ts
  - lib/beleg/rechnung-schema.json
  - lib/beleg/einordnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0088, 0092, 0218, 0278, 0306, 0315, 0363, 0429, 0475, 0478, 0484]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf „Objekt anlegen“ vom 2026-11-10 gingen von 48 Kostendokumenten
des Stapels 2 ohne Klick durch (#1641). Neben der Kostenart (ADR 0484)
hielten vor allem Angaben auf, die richtig dastanden, aber als unsicher
galten:

- **Lieferant** an 19 Dokumenten, 18-mal richtig: die Wortsicherheit des
  einen Ausschnitts lag unter 0,9. Derselbe Name stand oft mehrfach auf dem
  Blatt, im Briefkopf, in der Absenderzeile und in der Fußzeile.
- **Leistungszeitraum** an 68 Positionen nicht gesetzt, obwohl er im Kopf
  steht („Jahresbescheid für 2025“, „für die Zeit vom … bis …“). Der
  Fragebogen kennt keinen Zeitraum des ganzen Dokuments.
- **Rechnungsdatum** an fünf Strom- und Abfallrechnungen leer: der
  Fragebogen hat Anfang und Ende des Leistungszeitraums als zwei
  Rechnungsdaten gelesen, `istAufstellung` (ADR 0363, Punkt 1) zählte zwei
  Daten, und Rechnungsdatum und -nummer wurden geleert.
- **Positionsbeträge** unter 0,9, obwohl sie zusammen auf den Cent den klar
  gelesenen Rechnungsbetrag ergeben (Schornsteinfeger 53,63 + 45,12 = 98,76).

Dazu drei Lesefehler (#1643): ein Grundsteuermessbescheid des Finanzamts,
der „keine Zahlung … zu leisten“ sagt, wurde Gebührenbescheid über den
Messbetrag; eine Wasserrechnung (Deckblatt und Einzelaufstellung mit
derselben Rechnungsnummer und demselben Datum) wurde beim Zusammenfügen zu
zwei Dokumenten; und das Wort eines handschriftlich beschrifteten
Ordnerreiters am Bildrand wurde Lieferant.

Lasse hat am 2026-11-10 entschieden (#1641, Fragen 3 und 4; #1643, Teile A
bis C; #1648, „ja zu deinem Vorschlag“) und am 2026-11-11, dass die
Aufstellung am gespeicherten Beleg mitkommt (#1403). ADR 0478 bleibt: fehlende
Seiten halten die Übernahme immer auf.

Offene Fragen, die beim Bauen zu entscheiden waren, sind unten als solche
gekennzeichnet („Beim Bau festgelegt“).

## Entscheidung

**1. Lieferant klar durch eine zweite Quelle.** Der gelesene Lieferant gilt
auch unter der Schwelle als klar, wenn er eine Fundstelle hat und eines gilt:

- **(a) Er steht mehrfach auf dem Blatt:** seine Suchform (klein, Umlaute
  aufgelöst, Satzzeichen weg; `suchform` in lib/suche.ts) steht in
  mindestens **zwei verschiedenen Blöcken** der Texterkennung des Dokuments,
  einer davon der Block seiner Fundstelle. Zweimal im selben Block ist eine
  Stelle. *Beim Bau festgelegt:* die Suchform muss mindestens vier Zeichen
  haben; ein Kürzel wie „EVU“ aus einer Tabellenzeile wird so nicht durch
  Wiederholung klar.
- **(b) Er ist im Account bekannt:** dieselbe Suchform steht als Lieferant an
  einem anderen Dokument desselben Accounts, das der Vermieter **selbst
  bestätigt** hat (`vom_nutzer_geprueft`). Nur gelesene und *beim Bau
  festgelegt* auch ohne Klick übernommene Dokumente zählen nicht: im selben
  Stapel könnten sich sonst zwei Fehllesungen gegenseitig bestätigen, auch
  über eine Kette von Übernahmen.

**2. Kein Lieferant vom Bildrand** (#1643 C). Liegt der Kasten seiner
Fundstelle am Bildrand und steht der Name in nur einem Block, gilt der
Lieferant nie als klar, auch über der Schwelle, und keine zweite Quelle
aus Punkt 1 macht ihn klar. Er bleibt stehen und trägt „prüfen“. *Beim Bau
festgelegt:* „am Bildrand“ heißt, eine Kante des Kastens liegt höchstens
2,5 % der Seite vom Rand, und der Kasten ist kleiner als die halbe Seite in
beiden Richtungen (ein Block über die ganze Seite sagt über den Rand nichts).
Gemessen an den beiden Fällen des Laufs (Abstand 0,0 % und 2,3 %); kein
klarer Lieferant des Laufs liegt so. Ob ein Wort handschriftlich ist, sagt die
Texterkennung nicht; das prüft die Regel nicht.

**3. Positionsbeträge klar, wenn sie die Summe ergeben.** Ist der
Rechnungsbetrag klar gelesen, hat jede Position einen Betrag mit Fundstelle
(er steht auf dem Blatt, gleich mit welcher Wortsicherheit), und ergeben die
Positionsbeträge zusammen auf den Cent den Rechnungsbetrag, gelten alle
Positionsbeträge als klar. Nicht, wenn eine Position keinen Betrag hat oder
einer gerechnet ist: ein Rabatt aus dem Satz, ein gezahlter Betrag laut
Zahlvermerk, der Rechnungsbetrag als einzige Position, die Summe eines
Abschnitts. Nur Addition ganzer Cent (Regel 1). Ein Blatt mit Abschnitten
behält seine Probe aus ADR 0319.

*Was die Regel zulässt:* zwei Beträge, die beide falsch gelesen sind und sich
auf den Cent ausgleichen, gingen als klar durch. Dafür müsste die
Texterkennung an zwei Stellen so falsch lesen, dass die Fehler genau
gegeneinander aufgehen; einen Betrag, den das Modell passend ergänzt hat,
schließt die Bedingung „steht auf dem Blatt“ aus. Das Restrisiko ist
angenommen.

**4. Leistungszeitraum aus dem Kopf.** Der Fragebogen der Rechnung fragt den
Leistungszeitraum des ganzen Dokuments ab (`leistungszeitraum_von`,
`leistungszeitraum_bis`, `leistungszeitraum_fundstelle`); „für 2025“ heißt
01.01. bis 31.12.2025. Die Vorbelegung setzt ihn an jede Position ohne
eigenen Zeitraum, und dort wird er gemessen wie ein eigener: an der Fundstelle
des Kopfes (`leistungszeitraum`), mit beiden Daten oder der Jahresangabe im
Ausschnitt (ADR 0363, Punkt 5) und der Wortsicherheit gegen die Schwelle.
*Beim Bau festgelegt:* nicht an eine Position, deren Wortlaut ein eigenes
Datum oder ein Jahr außerhalb des Kopfzeitraums nennt (etwa „Nachzahlung
2023“); dort bleibt der Zeitraum leer und trägt „prüfen“. Lesungen ohne das
neue Feld ändern sich nicht.

**5. Zwei Daten sind ein Zeitraum.** Zwei Daten in `rechnungsdaten`, die
Anfang und Ende eines gelesenen Leistungszeitraums sind (des Kopfes oder
einer Position) oder auf dem Blatt als Spanne stehen („01.01.2025 bis
31.12.2025“, „01.01.25 - 31.12.25“), zählen nicht als zwei Rechnungsdaten.
Das Blatt ist dann keine Aufstellung, und Rechnungsdatum und -nummer bleiben
stehen. Gilt beim Lesen; eine schon abgelegte Lesung behält ihre leeren
Felder.

**6. Fehlende Seiten halten weiter auf** (ADR 0478), auch wenn alles andere
klar ist. Objekt und Doppelverdacht ebenso.

**7. Ein Bescheid ohne Zahlung ist ein Informationsblatt** (#1643 A). Der
Fragebogen der Einordnung schließt ihn beim Gebührenbescheid ausdrücklich
aus (wortgleich in beiden Fragebögen). Dazu eine Regel unabhängig vom
Modell, nach der Einordnung und dem Textmodell: ein als Gebührenbescheid
eingeordnetes Blatt, dessen Text „keine Zahlung … zu leisten“ oder das Wort
„Messbetrag“ trägt und keine Fälligkeit nennt (fällig, zahlbar, zu zahlen,
zu entrichten, Lastschrift, Abbuchung), ist ein Informationsblatt: kein
Betrag, keine Kostenzeile. Dass es am Haus ohne Prüfung liegt, baut die
Zuordnung des Stapels (#1671).

**8. Gleiche Rechnung wird nie getrennt** (#1643 B). Nach dem Modell und den
harten Grenzen werden zwei Dokumente des Stapels zu einem, wenn je ein Blatt
dieselbe Rechnungsnummer **und** dasselbe gelesene Rechnungsdatum trägt.
*Beim Bau festgelegt:* die Nummer zählt nur mit der Beschriftung einer
Rechnungsnummer im Text („Rg.-Nr.“, „Rechnungsnummer“), nie eine Kunden-
oder Vertragsnummer, und beide Blätter tragen dieselbe Art. Zwei Rechnungen
desselben Kunden vom selben Tag haben dieselbe Kundennummer, eine Mahnung
nennt Nummer und Datum der Rechnung. Eine unbedingte harte Grenze (Wohnung,
Objekt, verschiedene Nummern, dieselbe gedruckte Seitenzahl, Abrechnungsjahr)
geht vor: dann bleiben sie getrennt. „Seite 1“ einer Einzelaufstellung
beginnt damit einen Teil, kein neues Dokument.

**9. Ein am Bildrand abgeschnittenes Blatt** (#1648 B). Eine reine Funktion
über die Blockkästen der Texterkennung erkennt nach dem Lesen, dass an einer
Bildkante viele Textblöcke anstoßen. *Beim Bau festgelegt:* mindestens vier
Textblöcke berühren dieselbe Kante (höchstens 1 % der Seite Abstand), und sie
sind mindestens ein Viertel der Textblöcke der Seite. Beträge mit Fundstelle
auf einer solchen Seite gelten nicht als klar, auch nicht über die Summe aus
Punkt 3, und die Vorbelegung trägt einen Befund mit Kennung
(`blatt_abgeschnitten`): das Blatt ist abgeschnitten, ein neues Foto hilft.
Die Anzeige baut Nico.

**10. Der Beleg weiß, dass er eine Aufstellung ist** (#1403). `Beleg` trägt
`aufstellung`, gefüllt aus der jüngsten Lesung mit derselben Regel, mit der
die Bestätigung das Rechnungsdatum erlässt (ADR 0429). Die Oberfläche bindet
es an.

**11. Für die Maske** stehen in der Vorbelegung die Schlüssel, an denen der
Server anders misst als die Fundstelle allein: `zweite_quelle` (klar durch
Punkt 1 oder 3) und `nicht_klar` (trotz Fundstelle über der Schwelle nicht
klar, nach Punkt 2 oder 9), in der Benennung von `unklar`. Eine Position mit
dem Zeitraum aus dem Kopf trägt `zeitraum_aus: 'kopf'`.

## Begründung

Lasse, 2026-11-10, Fragen 3 und 4 in #1641: „ja“. Was „klar“ heißt (ADR 0306),
misst eine einzelne Stelle gegen eine Schwelle. Steht derselbe Name an einer
zweiten, unabhängigen Stelle, oder geht eine Summe auf den Cent auf, ist das
eine zweite Messung derselben Angabe, und die ist mehr wert als eine bessere
Wortsicherheit an der ersten. Der Vermieter bestätigt sonst den Namen, der
dreimal auf dem Briefbogen steht.

Die Grenzen der Regeln kommen aus dem, was sie nie tun dürfen: eine falsche
Angabe klar machen. Deshalb zählen getrennte Blöcke und nicht Vorkommen (am
Blatt der Gemeinschaft stand „Fonds“ zweimal im selben Block), nur vom
Vermieter bestätigte Lieferanten, nur Beträge, die auf dem Blatt stehen, und
nie ein Name vom Bildrand, der nur einmal dasteht. Die Nummer einer Rechnung
zählt beim Zusammenfügen nur mit ihrer Beschriftung, weil gleiche
Kundennummern bei verschiedenen Rechnungen der Normalfall sind.

Der Messbescheid ist kein Kostendokument: auf ihm steht, dass nichts zu
zahlen ist. Das Modell hat das erkannt und trotzdem die falsche Art gewählt;
der Satz auf dem Blatt ist eindeutig genug für eine Regel ohne Modell
(Regel 3: das Modell erkennt, der Code entscheidet). Die Bedingung „keine
Fälligkeit“ hält den Grundsteuerbescheid der Gemeinde draußen, der den
Messbetrag ebenfalls nennt.

## Verworfene Alternativen

- **Vorkommen im ganzen Text zählen statt Blöcke.** Einfacher, aber „Fonds“
  stand zweimal in einem Block und wäre klar geworden.
- **Auch ohne Klick übernommene Dokumente als bekannt zählen.** Mehr Wirkung
  im ersten Stapel, aber eine Fehllesung, die selbst ohne Klick durchging,
  könnte eine zweite bestätigen.
- **Die Summenprobe auch ohne Fundstelle je Betrag.** Das Modell ergänzt eine
  unleserliche Zeile gern so, dass die Summe aufgeht; dann wäre die Probe
  keine.
- **Der Zeitraum aus dem Kopf als Rückfall im Code, ohne neues Feld.** Der
  Kopfzeitraum steht nicht in der Lesung; ihn aus dem Text zu suchen hieße,
  im Code zu deuten, was das Modell lesen kann.
- **Gleiche Nummer allein bindet** (wie verschiedene Nummern allein trennen).
  Kundennummern und Mahnungen hätten fremde Dokumente zusammengezogen.
- **Den Lieferanten vom Bildrand leeren.** Der Vermieter sähe dann ein leeres
  Feld ohne Grund; „prüfen“ zeigt ihm, wo er hinsehen muss.
- **Das Abschneiden am Text erkennen** (abgeschnittene Wörter). Das braucht
  ein Wörterbuch oder ein Modell; entschieden war eine reine Funktion über die
  Kästen.

## Folgen

- Die Entscheidung geht als eigene Einreichung vor dem Code (Zweig
  `zweite-quelle-adr`); der Code folgt im Zweig `zweite-quelle`.
- Der Fragebogen der Rechnung und der Einordnung ändern sich; ihre
  Prüfsumme in der Fassung jeder Lesung ändert sich mit (ADR 0265). Alte
  Lesungen tragen den Kopfzeitraum nicht und behalten ihre leeren Felder aus
  Punkt 5.
- Keine Migration.
- 2026-11-12: Beim Bau festgelegt, Punkt 7 (nach Durchsicht 1 und 2): ein
  Bescheid der Gemeinde wird nie Informationsblatt. Die Regel verlangt das
  Finanzamt oder die Finanzkasse als den, der schreibt („durch das Finanzamt
  festgesetzt“ zählt nicht), und keine Fälligkeit: ein Datum mit „fällig“,
  „fällig am/zum/jeweils“, „Fälligkeit(en)“, „Fälligkeitstermine“,
  „zahlbar“, „zu entrichten“, „abgebucht“, „Zahlungstermin“; „zu zahlen“
  allein nicht („an die Gemeinde zu zahlen“ steht auf dem Messbescheid). Dann
  genügt „keine Zahlung … zu leisten“ mit einem Zeichen des Messbescheids
  (Messbetrag, Messbescheid, Grundlagenbescheid) und ohne Guthaben,
  Verrechnung, Erstattung oder Nachzahlung; oder ein Messbetrag mit einem
  zweiten Zeichen (sein Betrag oder „festgesetzt“, der Einspruch, „nicht an
  das Finanzamt“), ohne Widerspruch, Hebesatz und Weg zur Zahlung (Kasse,
  Kassen- oder Buchungszeichen, IBAN, Überweisung). So werden alle sechs
  Blätter des Messbescheids aus dem Lauf Informationsblatt, und die drei
  Grundsteuerbescheide der Gemeinde, deren Fälligkeit erst auf Seite 2 steht,
  bleiben Gebührenbescheid. Fällt das Textmodell aus, steht die Regel an der
  Einordnung selbst und hält die Art für den zweiten Durchgang fest. Die
  Antwort des Modells bleibt daneben stehen (am Urteil `vor_bescheidregel`
  und `dokumentart`, an der Einordnung `dokumentart_modell`), damit der
  Vergleich nach ADR 0321 messbar bleibt, und die Grenzen beim Zusammenfügen
  sehen mit und ohne Textmodell dieselbe Art.
- 2026-11-12: Beim Bau präzisiert, Punkt 3: führt das Blatt seine Zeilen
  ohne Umsatzsteuer und tragen die Positionen ihren Anteil am Rechnungsbetrag
  (ADR 0358), müssen die gelesenen Zeilenbeträge auf den Cent den klar
  gelesenen Nettobetrag ergeben, und der Rechnungsbetrag muss klar sein. So
  die Schornsteinfegerrechnung aus #1641 (45,07 + 37,92 = 82,99 netto,
  98,76 brutto).
- 2026-11-12: Beim Bau gesehen, Punkt 8: im Lauf vom 2026-11-10 waren zwei
  Rechnungen derselben Stadtwerke so getrennt, die Wasser- und eine
  Stromrechnung, je Deckblatt und Einzelaufstellung. Beide bindet die Regel
  am echten Text; sonst bindet sie unter den 125 Blättern des Laufs nichts.

- 2026-11-12: Beim Bau festgelegt, Punkt 1 (nach Durchsicht 1): es zählt der
  gelesene Lieferant als Ganzes in Suchform; ist er nur ein Teil des Namens
  auf dem Blatt, ist das in Ordnung. Nie aus zweiter Quelle: ein Name nur aus
  allgemeinen Wörtern (Rechnung, Seite, Kunde, Datum, Betrag, Konto, Bank,
  Straße, Rechtsformen, Anrede, Hausverwaltung, Bankverbindung, Absender,
  Empfänger usw.), ein Ort (beginnt mit einer Postleitzahl oder steht im
  Text hinter einer), der gelesene Empfänger, ein Name, dessen eigene Wörter
  alle im Block des Anschriftfelds stehen (die Fundstelle `empfaenger`), und
  die Namen, die der Vermieter als seine eigenen gemerkt hat (`bin_ich`,
  `vertrete_ich`, ADR 0389) (Durchsicht 1 und 2). „Bekannt“ zählt nur ein
  Dokument ohne Übernahme ohne Klick (`automatisch_uebernommen_am` leer): die Freigabe einer ohne Klick
  übernommenen Rechnung setzt ebenfalls `vom_nutzer_geprueft`.
- 2026-11-12: Beim Bau festgelegt, Punkt 4 (nach Durchsicht 1): auch ein
  Monat, ein Quartal oder Halbjahr, „Vorjahr“, „Restbetrag“, „Abschlag“,
  „ab 1.7.“, „bis 30.6.“, eine Spanne ohne Jahr („01.01.-30.06.“), Q1 bis
  Q4, „Hj.“, „KW“ oder Monat und Jahr („12/2025“, nicht ein Bruch wie „1/10
  Anteil“) an der Zeile ist ein eigener Zeitraum; dann bekommt sie den
  Kopfzeitraum nicht (Durchsicht 1 und 2).
- 2026-11-12: Beim Bau festgelegt, Punkt 8 (nach Durchsicht 1, abgestimmt in
  der Koordination von A2): die Nummer wird ganz verglichen, nicht nur ihr Anfang. Dazu
  der Lieferant: zwei gelesene, verschiedene Lieferanten verhindern die
  Bindung; einer steckt als ganze Wörter im anderen, gilt er als gleich
  („Stadtwerke …“ mit und ohne „GmbH“). Ein fehlender Lieferant verhindert
  sie nicht, ebenso wenig einer vom Bildrand, der nur einmal auf dem Blatt
  steht (Punkt 2: er gilt nicht), oder einer nur aus allgemeinen Wörtern. So
  bindet die Wasserrechnung, deren Einzelaufstellung das Wort vom
  Ordnerreiter als Lieferanten trägt. Unter einem Tabellenkopf mit zwei
  Beschriftungen („Kundennummer Rechnungsnummer“) zählt die Nummer der
  Zeile darunter nicht (Durchsicht 2).
- 2026-11-12: Punkt 9 erkennt nur ein Foto, das an der Bildkante abschneidet,
  nicht einen schon auf dem Papier abgeschnittenen Ausdruck. Eine Fußzeile
  oder Tabelle, die mit vielen Blöcken bis an die Kante reicht, kann
  ebenfalls anschlagen; die Schwelle bleibt, wie sie ist (Durchsicht 1).
- 2026-11-17: Den Offenen Punkt zum Ausdruck, der schon auf dem Papier
  abgeschnitten ist, nimmt ADR 0520 auf (#1747): ohne Modell, an Wortresten
  am Zeilenanfang, nur für die linke Kante und nur als Hinweis
  (`papierkante`, Kennung `blatt_auf_papier_abgeschnitten`). Die Beträge
  einer solchen Seite bleiben, wie sie gelesen sind; Punkt 9 gilt für sie
  nicht. Die Gesamtübersicht aus dem Lauf vom 2026-11-10 trägt den Hinweis.
- 2026-11-16: Nach Punkt 8 haengt eine allein gebliebene Rückseite (ein
  Informationsblatt ohne eigene Angaben) an dem Blatt, das direkt davor
  aufgenommen ist, über die harte Grenze zwischen Informationsblatt und
  Rechnung hinweg (ADR 0512, #1722).

## Offene Punkte

- Ein Ausdruck, der schon auf dem Papier abgeschnitten ist (der Fall der
  Gesamtübersicht aus dem Lauf vom 2026-11-10: das Blatt liegt ganz im Bild,
  der Text beginnt an einer gedruckten Kante mitten im Wort), stößt an keine
  Bildkante und wird von Punkt 9 nicht erkannt. Der Sollwert aus #1648
  („die Gesamtübersicht trägt den Befund abgeschnitten“) ist damit **nicht
  erfüllt**. Erkennen ließe er sich nur über abgeschnittene Wörter, also über
  die Sprache; ein Kandidat für ein Sprachmodell als Bremse (Strang A,
  Einreichung A4), dort nur als Hinweis.
- Handschrift erkennt die Texterkennung nicht als solche; Punkt 2 greift nur
  über den Bildrand.
