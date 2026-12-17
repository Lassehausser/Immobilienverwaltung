---
id: 0026
titel: Den Leerstandsanteil traegt der Vermieter, bei Personenumlage zaehlt die leere Wohnung mit dem Hausdurchschnitt
status: entschieden
datum: 2026-08-24
bereich: fachlogik
grundlage:
  - "BGH VIII ZR 159/05"
  - "§ 556a BGB"
betrifft:
  - lib/abrechnung/
verwandt: [0004, 0025]
ersetzt:
geprueft: nein
---

## Kontext

Steht eine Wohnung waehrend des Abrechnungszeitraums leer, muss entschieden
werden, wie ihr Anteil an den Betriebskosten behandelt wird. Wird sie einfach
aus der Verteilung genommen, teilen die uebrigen Mieter den vollen Betrag unter
sich auf und tragen damit das Vermietungsrisiko des Vermieters.

Eine Recherche am 2026-08-24 ergab, dass die Hauptfrage geklaert ist. Der BGH
hat mit Urteil vom 31.05.2006 (VIII ZR 159/05) entschieden, dass der Vermieter
die auf leer stehende Wohnungen entfallenden Betriebskosten grundsaetzlich
selbst traegt. Der Umlageschluessel darf wegen Leerstands nicht geaendert
werden. Eine Ausnahme kommt nur bei erheblichem Dauerleerstand in Betracht.

Nicht geklaert ist ein Sonderfall: bei Umlage nach Personenzahl hat eine leere
Wohnung null Bewohner und faellt damit rechnerisch aus der Verteilung heraus,
obwohl sie drinbleiben soll. Die Praxis behilft sich mit einer gedachten
Personenzahl. Zu ihrer Hoehe werden mehrere Wege vertreten: eine Person, der
Durchschnitt der uebrigen Wohnungen, oder die letzte tatsaechliche Belegung.
Der BGH hat sich dazu nicht abschliessend geaeussert.

## Entscheidung

**Grundsatz.** Eine leerstehende Wohnung bleibt in der Verteilung. Ihr Anteil
faellt dem Vermieter zu und wird nicht auf die uebrigen Mieter verteilt. Das
gilt fuer jeden Umlageschluessel.

**Nach Wohnflaeche.** Die Quadratmeter der leeren Wohnung zaehlen unveraendert
mit. Ihr Anteil bleibt beim Vermieter. Kein Sonderfall.

**Zu gleichen Teilen je Wohnung.** Die leere Wohnung zaehlt als Wohnung mit.
Kein Sonderfall.

**Nach Miteigentumsanteilen.** Der Anteil der leeren Wohnung zaehlt
unveraendert mit. Kein Sonderfall.

**Nach Personenzahl.** Die leere Wohnung zaehlt mit der **durchschnittlichen
Personenzahl der im selben Zeitraum bewohnten Wohnungen desselben Objekts**.
Der Wert wird nicht gerundet: wohnen in zwei Wohnungen zwei und eine Person,
zaehlt die leere mit 1,5.

**Nach Verbrauch.** Die leere Wohnung verbraucht nichts und traegt deshalb
nichts. Der verbrauchsunabhaengige Teil, etwa die Grundkosten bei Heizung,
folgt seinem eigenen Schluessel und faellt darueber dem Vermieter zu.

**Teilweiser Leerstand.** Steht eine Wohnung nur einen Teil des Jahres leer,
gilt die Regel nur fuer diesen Teil. Fuer die bewohnte Zeit zaehlt die
tatsaechliche Personenzahl.

## Begruendung

Die Hoehe der gedachten Personenzahl entscheidet, wie viel vom Leerstand beim
Vermieter bleibt und wie viel die uebrigen Mieter tragen. Je niedriger sie
angesetzt wird, desto mehr tragen die Mieter.

Der Gruender hat zunaechst eine Person erwogen, mit der Ueberlegung, eine leere
Wohnung verursache keinen Muell. Diese Ueberlegung traegt nicht, weil die
Muellgebuehr nach Tonnengroesse und Abfuhrrhythmus fuer das ganze Haus
feststeht und durch den Leerstand nicht sinkt. Der Betrag bleibt derselbe; es
geht allein darum, wer ihn schultert. An einem Beispiel mit 600 Euro, zwei
bewohnten Wohnungen mit zwei und einer Person und einer leeren Wohnung, in der
sonst drei Menschen wohnen: bei einer gedachten Person zahlt der Mieter mit
zwei Personen 300 Euro statt 200 Euro, also 100 Euro mehr, als wenn die
Wohnung bewohnt waere.

Der Hausdurchschnitt ist als Mittelweg gewaehlt. Er kommt ohne Daten aus der
Vergangenheit aus, passt sich von selbst an die tatsaechliche Belegung des
Hauses an, und setzt die leere Wohnung deutlich hoeher an als die pauschale
eine Person. Er verlangt nicht, dass die Belegung frueherer Mietverhaeltnisse
vollstaendig erfasst ist.

## Verworfene Alternativen

**Die letzte tatsaechliche Belegung.** Am naechsten an der Wirklichkeit und
damit am schwersten angreifbar: die Mieter zahlen genau so viel wie bei voller
Vermietung. Ausgefallen, weil sie die Belegung frueherer Mietverhaeltnisse
voraussetzt und den Vermieter am meisten kostet.

**Pauschal eine Person.** In der Praxis vertreten und vom BGH nicht
ausgeschlossen, aber die fuer den Vermieter guenstigste und damit am ehesten
angreifbare Variante. Sie laesst einen Teil des Leerstands bei den Mietern.

**Die leere Wohnung herausrechnen.** Widerspricht dem Urteil des BGH
unmittelbar.

## Folgen

Die Umlage nach Personen braucht die Belegung als Zeitreihe je Wohnung, nicht
als einzelne Zahl. Die Tabelle `personenzahl_zeitraum` bildet das bereits ab.
Die Erfassungsoberflaeche fuehrt heute nur eine einzelne Zahl je Wohnung und
muss dafuer erweitert werden.

Der Rechenkern braucht zu jedem Zeitraum die Information, ob eine Wohnung
bewohnt war. Das ergibt sich aus dem Mietverhaeltnis, das in der
Erfassungsoberflaeche noch fehlt.

Der Hausdurchschnitt wird je Zeitraum gebildet, nicht einmal fuer das ganze
Jahr. Zieht im Juni jemand aus, aendert sich der Durchschnitt ab Juni.

Der Leerstandsanteil des Vermieters wird ausgewiesen und nicht stillschweigend
weggelassen, aus demselben Grund wie die Rundungsdifferenz in ADR 0025.

2026-11-11: Ausgewiesen wurde der Leerstand bis hier nur zusammen mit der
Rundung und den nicht umlagefähigen Kosten, als ein Betrag „beim Vermieter“.
Im Testlauf Abrechnung vom 2026-11-05 stand dort 0,03 €, und niemand konnte
sagen, woher (Issue #1563). Entschieden von Lasse: Leerstand und Rundung
kommen als eigene, zusätzliche Zahlen; der Betrag beim Vermieter bleibt, und
die Golden Tests gelten unverändert. Die Rundung siehe ADR 0025.

2026-11-12: Gebaut. Das Ergebnis trägt `leerstandCent`, `rundungCent` und
`uebrigesCent` neben `nichtUmlagefaehigCent`; die vier ergeben zusammen
`vermieterCent`. Unter Übriges steht, was weder Leerstand noch Rundung ist:
ein Vorwegabzug ohne Einheit, eine Pauschalmiete, eine Zeile, die ein
Mietverhältnis laut Vertrag nicht trägt, eine Zeile ohne versorgte Einheit,
was der Messdienst keiner Einheit gibt, und eine Zeile ohne Gewicht, solange
in den Wohnungen jemand wohnt; wohnt im ganzen Zeitraum niemand darin, ist es
Leerstand, auch nach Personen oder Verbrauch. Gerechnet
wird unverändert, die Golden Tests sind unberührt; der Rechenstand steigt auf
2026-11-12, weil das Ergebnis neue Felder trägt. Getestet in
`lib/abrechnung/__tests__/beim-vermieter.test.ts`.

## Offene Punkte

2026-08-24: **Geklaert.** Stehen alle Wohnungen leer, gibt es keine Mieter und
der Vermieter traegt ohnehin saemtliche Kosten. Der Hausdurchschnitt wird dann
gar nicht gebraucht. Der Rechenkern gibt in diesem Fall keine Mieterabrechnung
aus und darf nicht durch eine Division durch null scheitern.

Ob eine selbstgenutzte Wohnung des Eigentuemers wie Leerstand behandelt wird.
Das Schema kennt dafuer das Merkmal `wird_vermietet`; ob die Personenzahl dort
tatsaechlich erfasst wird oder ebenfalls geschaetzt werden muss, ist offen.

Ab welchem Umfang ein Dauerleerstand die vom BGH genannte Ausnahme ausloest.
Fuer einen Kleinvermieter mit wenigen Einheiten vermutlich ohne Bedeutung,
nicht geprueft.

Die Rechtsbezuege stammen aus einer Recherche auf Fachportalen, nicht aus dem
Urteilstext. Wie im gesamten Repository nicht anwaltlich geprueft.
