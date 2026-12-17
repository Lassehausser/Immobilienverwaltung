---
id: 0114
titel: Wann ein Befund den Vermieter erreicht, entscheidet die Herkunft des Wertes
status: entschieden
datum: 2026-09-18
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0037, 0042, 0083, 0084, 0089, 0091]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testdurchlauf vom 2026-09-18 sah der Vermieter beim Nachsehen eines
gelesenen Mietvertrags dieselbe Aussage zweimal: an den Feldern Kaltmiete und
Vorauszahlung, und darunter noch einmal in einer Liste "Befunde der
Gegenrechnung". Die Ursache ist einfach — `components/pruefbildschirm.tsx`
legt das Feld `befunde` der Antwort zweimal aus, gefiltert je Zeile und
ungefiltert als Ganzes.

Der erste Schluss daraus war, die Befunde ganz abzuschneiden: die Gegenrechnung
sei eine Pruefung der Software an sich selbst. Eine solche Fassung war am
2026-09-18 gebaut und ist vor der Einreichung zurueckgenommen worden. Sie stand
gegen einen Einwand, der gegriffen hat: vier der Proben eines Mietvertrags
fangen etwas, das sonst niemand faengt, und haetten danach keinen Weg mehr zum
Vermieter gehabt.

**Was gestoert hat, war die staendige Anwesenheit und nicht die Pruefung.** Die
Achse, die vorher nicht benannt war: nicht die Art der Pruefung entscheidet,
wann ihr Ergebnis erscheint, sondern **woher der geprueffte Wert kommt.**

Die Durchsicht von `pruefeMietvertrag` hat danach ergeben, dass eine Einteilung
in "beweisend" und "plausibel" nicht aufgeht. Von elf Pruefpfaden ist genau
einer aus sich heraus beweisend, zwei beweisen nur einen Widerspruch zwischen
getrennt gelesenen Werten, fuenf sind ueberhaupt keine Aussage ueber den
Vertrag, sondern ueber unser eigenes Lesen, und einer ist gar keine Pruefung,
sondern ein Vorschlag im Gewand eines Befundes.

## Entscheidung

Wann ein Befund den Vermieter erreicht, haengt an der Herkunft des Wertes. Drei
Regime, und eine Zuordnung der Proben des Mietvertrags dazu.

**Regime 1, der Wert wurde maschinell gelesen.** Der Fehler erscheint erst beim
Weiterdruecken, nicht dauerhaft neben dem Feld und nicht als Liste, die auch
dasteht, wenn alles stimmt.

**Regime 2, der Wert wurde eingetippt.** Die Pruefung laeuft sofort, sobald der
Vermieter das Feld verlaesst.

**Regime 3, das Feld ist leer und der Wert errechenbar.** Ein Vorschlag am
Feld, sofort.

Fuer den Mietvertrag gilt damit:

**Die Pruefziffer der IBAN faerbt ihr Feld.** Sie ist die einzige Probe, die
aus sich heraus beweist: sie traegt ihre Arithmetik im Wert selbst, kommt ohne
Sollwert aus und zeigt auf genau ein Feld.

**Die Aussagen ueber unser eigenes Lesen gehen an ihr jeweiliges Feld** — die
nicht lesbare Wohnflaeche an die Wohnflaeche, der fehlende Mietername an den
Mieternamen, das Datum, das keines ist, an sein Datum. **Nicht gesammelt an
einer Stelle.** Sie sollen als Fehler gefaerbt werden; die Farbe selbst ist
eine Entscheidung der Oberflaeche, siehe Folgen.

**Die gerechnete Kaltmiete kommt aus der Pruefung heraus und wird ein Vorschlag
am Feld.** Sie ist Regime 3 und keine Probe.

## Begruendung

Der Kern steht in Regime 1, und er ist eine Aussage ueber uns und nicht ueber
den Vermieter: **schlaegt eine Pruefung sofort rot an, nachdem wir selbst
gelesen haben, sagt sie meist nur, dass wir schlecht gelesen haben.** Das
wissen wir ohnehin — dafuer gibt es die Verankerung aus ADR 0083, die je Feld
misst, wie klar die Zeichen zu lesen waren. Dem Vermieter unsere eigene
Leseschwaeche als seinen Fehler vorzulegen, ist die falsche Auskunft, und er
kann nichts damit anfangen: er hat den Wert nicht eingegeben.

Beim Weiterdruecken ist die Lage umgekehrt. Dort ist er fertig, und die Frage
lautet nicht mehr "hast du dich vertan", sondern "willst du so weitergehen".
Das ist der Moment, in dem ein Widerspruch zaehlt.

Regime 2 braucht keine Begruendung ueber die Umkehrung hinaus: was er selbst
eingegeben hat, kann er sofort richtigstellen, und ihn bis zum Weiterdruecken
warten zu lassen waere eine Verzoegerung ohne Grund.

Regime 3 ist der Fall, der die ganze Unterscheidung noetig gemacht hat. Ein
Vorschlag fuer ein leeres Feld hilft **nur vorher**. Beim Weiterdruecken hat der
Vermieter die Zahl laengst selbst auf dem Blatt gesucht, und der Vorschlag kommt
zu spaet, um ihm die Suche zu ersparen. Er gehoert deshalb an das leere Feld und
nicht in die Liste am Ende.

Dass die Aussagen ueber unser Lesen an ihr Feld gehen und nicht an eine
Sammelstelle, folgt derselben Linie: der Vermieter sucht die Stelle auf dem
Blatt, an der etwas fehlt. Eine Liste zwingt ihn, die Zuordnung selbst
herzustellen, die die Software schon hat.

## Verworfene Alternativen

**Die Befunde ganz abschneiden.** Der erste Schluss, gebaut und zurueckgenommen.
Er haette die vier Proben mitgenommen, die etwas fangen, das sonst niemand
faengt: die IBAN-Pruefziffer, die Kaution ueber drei Monatsmieten (eine
verlesene Ziffer oder eine nach Paragraph 551 BGB unwirksame Klausel), ein
Mietende vor dem Mietbeginn, und eine Summe, die nicht aufgeht. Der Fehler lag
darin, die Doppelung fuer das Problem zu halten: gestoert hat die staendige
Anwesenheit.

**Nur die Liste am Ende weglassen und die Befunde am Feld behalten.** Die
kleinere Aenderung, und sie beendet die Doppelung ebenso. Ausgefallen, weil sie
die staendige Anwesenheit nicht beendet, sondern halbiert.

**Das vorhandene Gewicht fuer die Einteilung benutzen.** Nachgemessen falsch.
`Gewicht` kennt `schwer` und `leicht`, aber die Grenze liegt quer: die
Summenprobe ist `schwer` und die IBAN `leicht`, obwohl beide beweisen; die
Kaution ist `leicht` und die nicht lesbare Wohnflaeche `schwer`, obwohl keine
von beiden etwas beweist. Das Gewicht misst, wie sehr ein Befund das Gelesene
fragwuerdig macht, nicht, worauf er beruht.

**Die Herkunft je Feld am Server fuehren.** Waere noetig, wenn der Server
zwischen Regime 1 und 2 unterscheiden sollte. `Herkunft` in `lib/vertrag.ts`
ist heute je *Dokument* — `xml`, `modell`, `zusammengefuehrt` —, nicht je Feld.
Ausgefallen, weil die Oberflaeche die Unterscheidung ohnehin treffen kann: nur
sie haelt den Vorschlag und die Eingabe des Nutzers nebeneinander. Eine
Herkunft je Feld waere ein eigenes Datenmodell fuer eine Auskunft, die an der
Stelle, wo sie gebraucht wird, schon vorliegt.

**Die gerechnete Kaltmiete ueber `AUS_DER_PRUEFUNG` ausliefern.** Der
naheliegende Weg, und er waere falsch. Die Schleife haengt an jedes Feld daraus
die Verankerung, den Satz aus `fehlend` und die Fundstelle des gleichnamigen
gelesenen Wertes. Fuer eine gerechnete Zahl ist alles dreies falsch: sie hat
keine Wortsicherheit, weil sie nie gelesen wurde, sie fehlt nicht, und sie steht
an keiner Stelle des Blattes.

## Folgen

**Am Server ist genau eine Aenderung noetig, und sie ist klein.** `Vertragsfeld`
traegt seit dem 2026-09-18 ein Feld `rechnerisch`, getrennt von `wert`, damit
unterscheidbar bleibt, was vom Blatt gelesen und was gerechnet wurde. Genau ein
Feld traegt heute etwas darin: `kaltmiete_cent`. Die Zahl gab es schon —
`GepruefterMietvertrag` fuehrt sie seit ADR 0084 als `kaltmieteRechnerischCent`
—, sie hat den Server nur nie verlassen.

**`lib/beleg/pruefung.ts` bleibt unberuehrt.** Der Zweig fuer die fehlende
Kaltmiete ruft `pruefung(false, ...)` und zaehlt damit in `gesamt`, ohne in
`bestanden` zu zaehlen. Ihn herauszunehmen wuerde `konfidenz` verschieben und
damit `beleg.ocr_konfidenz` nach ADR 0037. "Aus der Pruefung heraus" heisst
deshalb: die **Zahl** wird aus dem Fliesstext des Befundes gehoben. Der Befund
selbst bleibt und wandert mit den vier anderen ans Weiterdruecken.

**Die Farbe ist nicht hier gesetzt.** Dass die Aussagen ueber unser Lesen als
Fehler gefaerbt werden, ist Lasses ausdrueckliche Absicht, und er hat
zugleich gesagt, dass die Entscheidung darueber bei dem liegt, der die
Oberflaeche baut. Sie steht hier als Absicht, die ihm vorliegt, und nicht als
gesetzte Farbe.

**Der groessere Teil der Umsetzung liegt in der Oberflaeche.** Der Abschnitt
"Befunde der Gegenrechnung" steht heute dauerhaft und zeigt bei leerer Liste die
gruene Marke "keine Auffaelligkeiten"; die Befundzeilen je Feld stehen ebenso
dauerhaft. Beides gehoert an den Moment, in dem der Vermieter weitergehen will.
Die Unterscheidung zwischen Regime 1 und 2 kann ohnehin nur sie treffen.

**Fuer "nur wenn sie fehlschlagen" ist nichts zu filtern.** `befunde` enthaelt
schon heute ausschliesslich fehlgeschlagene Proben: `pruefung()` legt einen
Befund nur bei `!ok` an. Eine leere Liste heisst bereits "alles ging auf".

## Offene Punkte

2026-09-18: **Zwei Proben bleiben ohne Ziel.** Die Summenprobe und "Mietende vor
Mietbeginn" beweisen einen Widerspruch, koennen aber nie sagen, **welcher** der
zwei oder drei getrennt gelesenen Werte falsch ist. Sie koennen damit das
Dokument treffen, aber kein Feld faerben. Dass die IBAN ihr Feld faerbt, ist
entschieden; wohin diese beiden zeigen, ist es nicht. Das ist ein offener Punkt
und kein geloester.

2026-09-18: **Die Rueckrechnung gilt allein der Kaltmiete.** Dieselbe Arithmetik
ginge in jede Richtung, sobald genau einer der vier Werte fehlt — auch fuer die
Vorauszahlungen, und Lasse will sie haben. Sie ist trotzdem nicht gebaut: eine
Gesamtmiete kann einen Stellplatz enthalten, und dann ist die Differenz nicht
die fehlende Vorauszahlung, sondern die Garage. Die Rueckrechnung braucht erst
die Zusicherung, dass die Gesamtmiete nur aus den drei Posten besteht. Steht als
Nachtrag an **Issue #96**; gebaut wird sie erst, wenn der geklaert ist.

2026-09-18: **Die Einstufung steht erst fuer den Mietvertrag.** `pruefung.ts`
traegt vier weitere Prueffunktionen — Rechnung, Messdienst, Mietanpassung und
eigene Abrechnung —, und fuer sie ist nicht zugeordnet, welche Probe unter
welches Regime faellt. Gefuehrt wird das in **Issue #136** und nicht hier: eine
Entscheidung ist keine Aufgabenliste.
