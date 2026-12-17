---
id: 0070
titel: Der Zahlungsstand kommt vom Vermieter, Bankdaten fuellen ihn und ersetzen ihn nicht
status: entschieden
datum: 2026-09-08
bereich: produkt
betrifft:
  - app/(anwendung)/belege/
  - app/(anwendung)/abrechnungen/
  - docs/oberflaeche/
grundlage: []
verwandt: [0002, 0016, 0021, 0052, 0061, 0062]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0061 hat den Kontoauszug als Dateiweg beschrieben und ihn im Ablauf an das
Verbinden eines Bankkontos gehaengt: Regel C9 sagt, die Deckungsluecke werde
beim Verbinden benannt, und der Schritt "gehoert ins Onboarding, nicht in eine
spaetere Fehlermeldung".

Beim Durchgehen des Ablaufs ist aufgefallen, was dieser Weg vom Vermieter
verlangt. Ein Kontoauszug traegt seinen gesamten Zahlungsverkehr: Arzt,
Versicherung, Supermarkt, Unterhalt. Fuer die Betriebskostenabrechnung
brauchbar ist davon ein Bruchteil. Ihn an den Anfang zu stellen heisst, das
Groesste zu verlangen, was das Produkt ueberhaupt verlangen kann — und zwar
bevor es einen einzigen Nutzen gezeigt hat.

Zu trennen ist dabei zweierlei, was das Wort "Onboarding" in ADR 0061
zusammenzieht. Der **Einrichtungsablauf** unter `app/einrichtung/` fragt
Mietvertraege, Unterlagen zum Haus, die alte Betriebskostenabrechnung und
Rechnungen ab. Kontoauszuege kommen dort nicht vor und sind dort nie abgefragt
worden. Gemeint war in C9 der **Verbinden-Ablauf** eines Bankkontos, der in den
Einstellungen liegt.

Zugleich stand die Frage, wozu die Bankdaten an dieser Stelle ueberhaupt
gebraucht werden. Die Antwort ist eng: fuer die Angabe, ob eine Rechnung
bezahlt ist. Beim Abflussprinzip nach `objekt.abrechnungsprinzip` entscheidet
das Zahlungsdatum, in welches Abrechnungsjahr die Kosten fallen. Diese eine
Angabe kann der Vermieter selbst machen — er weiss sie, und `beleg.zahlungsdatum`
gibt es seit Migration 0001.

Zu unterscheiden ist dabei zweierlei, was leicht durcheinandergeht. **Ausgehend**
ist die Zahlung des Vermieters an den Handwerker; sie steht am Beleg.
**Eingehend** ist die Vorauszahlung des Mieters; sie steht in `zahlung` und
bestimmt Rueckstand oder Guthaben. ADR 0061 wurde fuer die eingehende Seite
geschrieben. Der Fall, um den es hier geht, ist die ausgehende.

## Entscheidung

Der Zahlungsstand einer Rechnung ist eine **Angabe des Vermieters**. Er setzt
sie am Beleg, und damit ist die Abrechnung vollstaendig — nicht behelfsmaessig
vollstaendig, sondern vollstaendig.

Bankdaten fuellen diese Angabe, sie ersetzen sie nicht. Drei Wege, absteigend
nach Bequemlichkeit und aufsteigend nach dem, was sie vom Vermieter verlangen:

1. **Die eigene Angabe.** Immer verfuegbar, ohne Voraussetzung.
2. **Die Bankanbindung ueber den Aggregator.** Der beste Weg und unveraendert
   das Ziel nach ADR 0061. Sie fuellt die Angabe von selbst.
3. **Die Auszugsdatei.** Fuer genau zwei Faelle: der Vermieter will keinen
   Bankzugriff einraeumen, oder der Zugriff reicht zeitlich nicht weit genug
   zurueck, um den Abrechnungszeitraum zu decken.

Daraus folgen vier Regeln.

**P1 Der Einrichtungsablauf bleibt unberuehrt.** Seine Pflicht-Uploads —
Mietvertraege, Unterlagen zum Haus, die alte Betriebskostenabrechnung,
Rechnungen — bleiben, was sie sind. Kontoauszuege kommen dort nicht vor, und
das ist keine Aenderung, sondern der bestehende Zustand. Das Angebot, einen
Auszug hochzuladen, gibt es ausschliesslich im Abrechnungslauf.

**P2 Im Abrechnungslauf zuerst die Angabe, dann das Angebot.** Stehen dort
Belege ohne Zahlungsangabe, fragt die Software zuerst nach dem Haken —
derselbe Haken wie in der Belegliste. Erst darunter steht das Angebot, statt
dessen einen Kontoauszug als CSV oder PDF hochzuladen und den Abgleich der
Software zu ueberlassen. Freiwillig, und als Angebot formuliert.

Kein anderer Upload-Ablauf wird davon beruehrt. Die Reihenfolge gilt fuer
diese eine Stelle und ist keine Aussage darueber, wie Uploads sonst aufgebaut
sind.

**P3 Fuer den Auszugs-Upload wird nicht geworben.** Er erscheint allein an der
Stelle aus P2 und wird nirgends sonst angeboten oder erwaehnt.

Fuer die Bankanbindung ueber den Aggregator gilt das **nicht**: auf sie darf
hingewiesen werden, sie ist der beste Weg. Und ohne beides fehlt nichts — die
eigene Angabe macht die Abrechnung vollstaendig, nicht behelfsmaessig.

**P4 Was aus Bankdaten kommt, ist ein Vorschlag.** Ein Abgleich setzt keinen
Haken, er schlaegt ihn vor. Die Bestaetigung bleibt eine Handlung des
Vermieters, nach dem Muster von ADR 0052. Es gibt keine Konfidenzschwelle, ab
der dieser Schritt entfaellt.

**Die Auszugsdatei gleicht nur die ausgehende Seite ab**, also die Belege.
Mietzahlungen traegt der Vermieter weiterhin selbst ein.

**Die eingehende Seite ist dem Aggregator vorbehalten.** Mieteingaenge
anzuzeigen oder zu melden, setzt eine bestehende Bankanbindung voraus. Ohne sie
gibt es diese Funktion nicht. Die Auszugsdatei leistet sie nicht ersatzweise,
und eine Funktion, die es ohne Anbindung nicht gibt, wird auch nicht als
fehlend angezeigt. Auf die Anbindung selbst darf hingewiesen werden, P3.

## Begruendung

Der Grund ist keine Datenschutzvorschrift, sondern ein Verhaeltnis. Das Produkt
verlangt im Onboarding bereits Mietvertraege und Rechnungen — genug Vertrauen
fuer den Anfang. Den vollstaendigen Zahlungsverkehr obendrauf zu verlangen, um
eine Angabe zu ersparen, die der Vermieter in zwei Sekunden selbst machen kann,
ist ein schlechtes Geschaeft: viel verlangt, wenig erspart. Dass dieselbe
Ueberlegung auch der Datenminimierung entspricht, auf die sich ADR 0061 in B2
beruft, ist ein willkommener Nebeneffekt und nicht der Anlass.

P1 und P2 folgen daraus. Ein Angebot wirkt nur dort, wo der Bedarf entsteht.
Beim Einrichten weiss der Vermieter noch gar nicht, wozu ein Kontoauszug gut
sein soll; im Abrechnungslauf, vor einer Liste unbeantworteter Rechnungen,
weiss er es sofort. Und wer dort zuerst den Haken sieht, merkt, dass er den
Auszug gar nicht braucht.

P3 unterscheidet zwischen den beiden Wegen, weil sie verschieden viel
verlangen. Die Bankanbindung ist eingerichtet und laeuft; auf sie hinzuweisen
ist ein Angebot, das Arbeit erspart. Der Datei-Upload ist jedes Mal Handarbeit
und jedes Mal derselbe Vertrauensvorschuss. Ihn zu bewerben hiesse, um etwas
zu bitten, das der Vermieter im Regelfall nicht braucht.

Dass die Auszugsdatei nur die ausgehende Seite abgleicht, ist eine Frage des
Zuschnitts und nicht der Moeglichkeit. Ein Mieteingang wird anders erkannt als
eine Handwerkerzahlung — anderer Betrag, andere Richtung, anderer
Verwendungszweck. Beides zugleich zu bauen hiesse, zwei Zuordnungswege zu
bauen, bevor einer sich bewaehrt hat.

## Verworfene Alternativen

**Der Auszug als Pflichtschritt beim Verbinden**, so wie ADR 0061 C9 ihn
beschreibt. Verworfen aus dem Grund oben: er verlangt das Groesste zuerst. Der
Satz aus C9, der Schritt gehoere ins Onboarding, gilt damit nicht mehr; was von
C9 bleibt, ist der tragende Teil — dass die Deckung gefuehrt wird und eine
Abrechnung mit einer Luecke im Zeitraum nicht still weiterrechnet.

**Eine reine Ja/Nein-Angabe ohne Datum.** Waere die einfachste Bedienung und
verloere die Jahreszuordnung: beim Abflussprinzip entscheidet gerade das Datum,
in welche Abrechnung eine Rechnung faellt. Eine im Februar bezahlte
Dezemberrechnung gehoert ins neue Jahr, und ohne Datum wuesste das niemand.

**Auf die eigene Angabe verzichten und nur auf Bankdaten setzen.** Haette die
Oberflaeche einfacher gemacht und das Produkt von einer Anbindung abhaengig,
die es noch nicht gibt und die nicht jeder Vermieter einraeumen will.

**Den Auszugs-Upload auch anderswo anbieten**, etwa in den Einstellungen neben
der Bankanbindung. Verworfen: an einer Stelle ohne Anlass gelesen, klingt er
wie eine Bitte um Daten. An der Stelle aus P2 gelesen, ist er eine Abkuerzung.
Dasselbe Angebot, und der Ort entscheidet, wie es wirkt.

## Folgen

2026-09-08: Kein Schemaeingriff. `beleg.zahlungsdatum` gibt es seit Migration
0001, die Oberflaeche schreibt es bereits.

2026-09-08: In der Belegliste steht **nur der Haken**, nicht das Datum. Das
Datum ist im einzelnen Beleg und im Abrechnungslauf zu sehen und dort auch zu
aendern. Beim Setzen des Hakens wird der heutige Tag vorbelegt.

2026-09-08: Der Abrechnungslauf zeigt die Belege mit ihrem Zahlungsstand und
darunter das Angebot aus P2. Ob dafuer ein eigener Endpunkt noetig ist, klaert
sich beim Bauen der Oberflaeche; er waere eine Backend-Aenderung und gehoert
dann als eigener Vorgang gestellt.

2026-09-08: Der Hinweis "Kein Bankkonto angebunden" im Schritt Kosten liest
sich heute als Mangel. Er wird ersetzt: die eigene Angabe ist kein Ersatz fuer
eine fehlende Anbindung, sondern der Normalfall. Auf die Anbindung selbst darf
er weiterhin hinweisen, siehe P3.

2026-10-02: **Die Angabe ist seit ADR 0253 das Abrechnungsjahr, das Datum ist
freiwillig.** Der Vermieter sagt „bezahlt im Abrechnungsjahr …“
(`beleg.bezahlt_im_jahr`, Migration 0077); das genaue Datum kann er weiter
angeben. Das ist nicht die hier verworfene Ja/Nein-Angabe: das Jahr behält die
Jahreszuordnung. Die Folge vom 2026-09-08, beim Setzen des Hakens werde der
heutige Tag vorbelegt, gilt nicht mehr: vorbelegt wird das Jahr des
Rechnungsdatums, bei Hausgeld- und Messdienstabrechnungen das ihres
Leistungszeitraums, und der Haken schreibt über `POST /api/belege/[id]/zahlung`,
bei ungeprüften wie bei bestätigten Belegen. Bis dahin hat er nichts
gespeichert (Issue #582, B8). Die Entscheidung oben gilt unverändert; deshalb
bleibt diese ADR `entschieden` und wird nicht ersetzt.

## Offene Punkte

2026-09-08: **Ein Datum, das stillschweigend falsch wird.** Hakt der Vermieter
im Februar eine Dezemberrechnung ab und laesst die Vorbelegung stehen, rutscht
sie beim Abflussprinzip ins neue Abrechnungsjahr. Das ist fachlich richtig und
sieht nach einem Versehen aus. Vorgesehen ist ein Hinweis, wenn das
Zahlungsdatum ausserhalb des Abrechnungszeitraums liegt — sagen, nicht
verhindern. Wie er aussieht, ist nicht entschieden.

2026-10-02: **Teilweise beantwortet durch ADR 0253.** Der Anlass, die
Vorbelegung mit dem heutigen Tag, entfällt: vorbelegt wird das Jahr des
Rechnungsdatums oder, bei Hausgeld und Messdienst, des Leistungszeitraums.
Liegt eine Rechnung in den letzten 45 Tagen des Zeitraums und
fehlt das genaue Datum, nennt die Abrechnungsprüfung sie. Ein Hinweis auf ein
ausdrücklich angegebenes Datum außerhalb des Zeitraums ist weiter nicht
gebaut.

2026-09-08: **Die eingehende Seite ohne Aggregator.** Mietzahlungen bleiben
Handeingabe, und die Auszugsdatei hilft dort nicht. Das ist ein bewusster
Zuschnitt und keine Luecke, die sich von selbst schliesst. Ob der Dateiweg
spaeter auch Mieteingaenge abgleicht, ist offen.

2026-09-08: **Mieteingaenge melden.** Mit bestehender Anbindung waere ein
Hinweis auf einen eingegangenen oder ausbleibenden Mieteingang naheliegend. Ob
das eine Anzeige in der Anwendung ist oder eine Nachricht nach aussen, ist
nicht entschieden; das Zweite beruehrt Regel 8 und ADR 0002.
