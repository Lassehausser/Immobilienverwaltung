---
id: 0092
titel: Der Vermieter sieht sein Blatt und bestätigt darauf — der Server zeigt die Stelle, schlägt das Haus vor und legt erst auf seine Handlung hin an
status: ersetzt
datum: 2026-09-12
bereich: fachlogik
betrifft:
  - lib/beleg/bloecke.ts
  - lib/beleg/verankerung.ts
  - lib/server/blatt.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
  - lib/server/belege.ts
  - app/api/belege/[id]/blatt/route.ts
  - app/api/belege/[id]/uebernahme/route.ts
  - supabase/migrations/0038_blatt_und_uebernahme.sql
grundlage: []
verwandt: [0002, 0005, 0032, 0035, 0037, 0042, 0045, 0065, 0083, 0088, 0089, 0090, 0091]
ersetzt:
geprueft: entfaellt
---

## Kontext

Stufe 1 des Prüfbildschirms steht (ADR 0091, PR #77): der Vermieter sieht nach
dem Hochladen, was aus seinem Mietvertrag gelesen wurde, mit einer Marke je
Angabe. Sie zeigt und übernimmt nichts, und das war richtig so — ADR 0091 nennt
drei Gründe, warum der Server Stufe 2 nicht deckte:

**Kein Weg zur Datei.** Bei einer Angabe, die als „am Blatt nachsehen" markiert
ist, sagt die Software dem Vermieter, er solle nachsehen, und zeigt ihm das
Blatt nicht. Der Bucket `belege` ist privat (Migration 0011), und es gab keine
Route, die ihn öffnet.

**Keine Koordinaten.** Die Antwort des Anbieters führt je Seite `blocks` mit
`topLeftX`, `topLeftY`, `bottomRightX`, `bottomRightY` und dazu `dimensions`.
Gelesen wurde davon **nichts**: der Typ `Seite` in `verankerung.ts` nimmt
ausdrücklich nur `markdown` und `confidenceScores`. Die halbe Strecke lag
trotzdem schon da — die Verankerung sucht den wörtlichen Ausschnitt eines
Feldes im Seitentext und liefert einen Zeichenbereich.

**Keine Übernahme.** Aus einem bestätigten Vorschlag entstand nichts. Der
Vermieter tippte dieselben Werte, die vor ihm auf dem Schirm standen, von Hand
in „Häuser" und „Mieter". ADR 0089 führt das unter „Offene Punkte", zusammen
mit zwei weiteren: der Vertrag wird nicht als geprüft markiert, und die
Zuordnung zu einem Haus ist noch die des Belegs.

Die letzte Frage ist die fachliche: **wie findet ein bestätigter Vertrag zur
Wohnung?** `objekt_id` kommt heute aus dem Beleg, also aus der
Anschriftsprüfung beim Eingang (ADR 0065), und die läuft über den **ganzen
Blatttext**. Auf einem Mietvertrag stehen mehrere Anschriften — die des
Vermieters, die des Mieters, die der Wohnung —, und welche getroffen hat, sagt
das Ergebnis nicht.

## Entscheidung

**Die Datei geht als signierte URL heraus, nicht als gerendertes Bild.**
`GET /api/belege/[id]/blatt` gibt je Seite des Dokuments eine kurzlebige
signierte URL auf die abgelegte Datei, dazu Medientyp und die angezeigten
Maße. Fünfzehn Minuten; läuft sie ab, wird erneut aufgerufen.

**Die Brücke Feld → Block läuft über denselben Zeichenvergleich wie die
Verankerung.** Ein Block trägt seinen eigenen Text; wird er im Seitentext
wiedergefunden, hat auch er einen Zeichenbereich, und der Block, dessen Bereich
den des Feldes überdeckt, ist der gesuchte. Kein Modell, keine Heuristik über
Abstände. Das Ergebnis hängt als `fundstelle` an jedem Feld des Vorschlags.

**Es zählt das Minimum über den ganzen Block, nie der Durchschnitt.** Gemessen
wird je Wort, korrigiert wird je Block: ein einziges schwach gelesenes Wort
macht den ganzen Block schwach. `fundstelle.sicherheit` ist deshalb **nicht**
dasselbe wie `sicherheit` am Feld daneben — dort steht das schwächste Wort der
Fundstelle des Feldes, hier das des ganzen Blocks.

**Eine Schwelle zieht der Server weiterhin nicht.** Sie steht als
`SCHWELLE_KLAR` an genau einer Stelle in der Oberfläche (ADR 0091), und dort
bleibt sie. Der Server liefert Zahlen und fällt kein Urteil.

**Die Kästen gehen aufgerichtet und in Prozent heraus.** Der Anbieter meldet
sie in Bildpunkten der **gespeicherten** Datei, der Browser zeigt das Bild nach
EXIF gedreht. `beleg.ausrichtung` hält die Drehung, gelesen beim Annehmen aus
denselben Bytes wie `aufgenommen_am`.

**`POST /api/belege/[id]/uebernahme` legt an, und zwar aus dem Rumpf.** Haus,
Wohnung und Mietverhältnis entstehen aus dem, was der Vermieter bestätigt hat —
nicht aus dem Vorschlag, den der Server noch einmal einläse. Danach steht
`vom_nutzer_geprueft` am Kopf des Dokuments und `mietverhaeltnis.beleg_id` zeigt
darauf.

**Der Vertrag findet zum Haus über seine eigene Anschrift, und zur Wohnung über
den Vermieter.** Der Vorschlag trägt neu `objekt_vorschlag`: das Haus, das zu
der Anschrift passt, die **der Vertrag selbst** nennt, gehalten gegen den
Bestand mit derselben Funktion wie beim Belegeingang. Für die Wohnung gibt es
**keinen Vorschlag**. Beide Entscheidungen trifft der Vermieter, und die Anfrage
nennt sie: `objekt_id` oder ein neues `objekt`, `einheit_id` oder eine neue
`einheit`.

## Begründung

**Warum signierte URL und nicht gerenderte Seiten.** Rendern hieße, aus einem
PDF oder einem HEIC Bilder zu machen, und dafür bräuchte es eine
Bildbibliothek. Die kommt nach ADR 0005 nicht dazu — dasselbe Argument, mit dem
ADR 0088 darauf verzichtet hat, aus elf Fotos ein PDF zu bauen. Es ist auch
sachlich der bessere Weg: der Vermieter soll **seine** Aufnahme sehen und nicht
eine Nachbildung, und die Datei über den Server zu schleusen hieße, jedes
Handyfoto zweimal durch eine Vercel-Funktion zu tragen.

**Warum die Mandantentrennung dabei doppelt liegt.** Die Belegzeile wird unter
den Zugriffsregeln des Nutzers geholt, und das Signieren läuft über denselben
Client und damit unter der Storage-Regel aus Migration 0011, die den ersten
Pfadabschnitt gegen `auth.uid()` hält. Ein fremdes Blatt ist von einem nicht
vorhandenen nicht zu unterscheiden — an beiden Stellen.

**Warum der Block und nicht das Feld die Einheit der Korrektur ist.** Praktisch
trifft es sich, dass der Block auch die Einheit ist, die Koordinaten hat —
Wörter haben keine. Fachlich ist es das Richtige: wer einen Betrag abtippt,
tippt die Zeile ab, in der er steht. Ein sauber gelesener Betrag in einem
Block, dessen Beschriftung verlesen ist, gehört angesehen. Ein Mittelwert über
zwölf klare Wörter deckt die eine verlesene Ziffer zu, und genau sie ist der
ganze Schaden.

**Warum die Ausrichtung eine Spalte bekommt.** Sie ist nur aus den Bytes der
Datei zu lesen, und die hat allein `nimmBelegAn` in der Hand. Dort kostet sie
nichts — derselbe TIFF-Kopf, aus dem schon `aufgenommen_am` kommt. Später zu
holen hieße, eine bis zu 25 MiB große Datei herunterzuladen, um zwei Bytes zu
lesen. Und ohne sie wäre der Rahmen bei **113 von 124** Aufnahmen aus dem
Bestand um 90 Grad verdreht — also fast immer, und sichtbar.

**Warum die Übernahme nicht die Route ist, die ADR 0089 verworfen hat.** Jene
hätte aus dem Beleg allein abgeleitet, was ein Haus braucht, und hätte raten
müssen: ein Vertrag nennt keine Heizungsart, kein Wirtschaftsjahr und keinen
Verbrauchsanteil. Diese hier leitet nichts ab. Jeder Wert kommt aus dem Rumpf,
also aus dem, was der Vermieter gesehen und berichtigt hat; die
Vollständigkeitsprüfung aus `stammdaten.ts` läuft unverändert darüber und
verlangt genau das, was der Vertrag nicht nennt. Der Unterschied ist nicht die
Route, sondern die Quelle der Werte. Regel 8 ist damit nicht umgangen, sondern
erfüllt: die Bestätigung ist die Handlung, die anlegt.

**Warum die Anschrift des Vertrags die bessere Quelle ist als der Blatttext.**
ADR 0065 lässt die Zuordnung über den ganzen Text laufen, und das ist für einen
Eingangsbeleg richtig: auf einer Rechnung steht die Anschrift des Hauses
irgendwo, und wo genau, ist nicht zu sagen. Auf einem Mietvertrag ist es
umgekehrt. Das Schema fragt die Anschrift des Mietgegenstandes ausdrücklich ab
(ADR 0083), und sie ist die einzige der drei, die etwas über das Haus aussagt.
Der ganze Blatttext trifft mit derselben Wahrscheinlichkeit die des Vermieters
— und der wohnt oft im selben Ort.

**Warum es für die Wohnung keinen Vorschlag gibt.** Eine Lage wie „2. OG links"
ist nur innerhalb eines Hauses eindeutig, sie wird in jedem Vertrag anders
geschrieben, und es gibt kein gemessenes Verfahren, sie gegen den Bestand zu
halten — `objektzuordnung.ts` vergleicht Straße, Hausnummer und Postleitzahl,
und keines davon hat eine Wohnung. Einen Vorschlag ohne Grundlage zu machen
wäre schlimmer als keiner: er sähe aus wie eine Entscheidung. Bei der
Einrichtung ist der Normalfall ohnehin die neue Wohnung; wer eine vorhandene
meint, nennt sie.

**Warum `objekt_id` daneben stehenbleibt.** Es ist eine andere Auskunft —
„unter welchem Haus liegt dieses Blatt" —, und sie wird weiter gebraucht. Sie
umzudeuten hieße, ein Feld, das die Oberfläche schon bekommt, stillschweigend
etwas anderes sagen zu lassen. Ein zweites Feld ist ehrlicher als ein
umgewidmetes.

**Warum die Fundstellen nicht abgelegt werden.** Sie entstehen aus den
Rohantworten, die ohnehin dastehen, durch Zeichenvergleich und Arithmetik. Eine
Spalte daneben wäre dieselbe Auskunft an einem zweiten Ort — dasselbe Argument,
mit dem ADR 0088 eine eigene Spalte für die Lesung je Seite verworfen hat.

## Verworfene Alternativen

**Die Datei durch den Server reichen**, als `GET …/blatt/datei` mit den Bytes
im Rumpf. Dann liefe jedes Handyfoto durch eine Vercel-Funktion, bei elf
Blättern elfmal, und die Antwortgröße wäre begrenzt. Die signierte URL geht
direkt an den Speicher und kostet den Server nichts.

**Die Blockkonfidenz des Anbieters nehmen**, statt sie aus den Wortwerten zu
bilden. Sie ist seit dem Wechsel auf Körnung `word` (ADR 0042) **nicht mehr
da**: `confidenceScores` am Block ist dort null. Und sie wäre ein Mittel, kein
Minimum.

**Den Kasten in Bildpunkten liefern** und die Oberfläche umrechnen lassen. Zwei
Rechnungen dort, wo nie gerechnet wird (ADR 0045): die Drehung und der Anteil.
Die Drehung ist dabei die gefährliche — sie braucht die EXIF-Angabe, die die
Oberfläche gar nicht hat.

**Die Ausrichtung beim Anzeigen aus der Datei lesen**, statt sie abzulegen.
Hieße, die ganze Datei zu holen, um zwei Bytes zu lesen, und zwar bei jedem
Aufruf des Prüfbildschirms.

**Den Vorschlag beim Übernehmen erneut einlesen** und nur eine Bestätigung
entgegennehmen. Bequem, und es hätte die Berichtigungen des Vermieters
weggeworfen: was er auf dem Schirm geändert hat, stünde nirgends. Der ganze
Zweck des Prüfbildschirms ist, dass er berichtigen kann.

**`ersetzeMietverhaeltnisse` benutzen**, statt anzuhängen. Der naheliegende Weg
und der falsche: es löscht die vorhandenen. Der zweite Vertrag derselben
Wohnung — der Vormieter, nachgereicht — nähme damit den ersten weg, und das
fiele erst bei der nächsten Abrechnung auf.

**Den Beleg beim Übernehmen dem Haus zuordnen** und die Datei mitziehen lassen,
wie `ordneBelegZu` es tut. Bei einem elfblättrigen Vertrag sind das elf
Verschiebungen in einer Anfrage, und jede vorher ausgegebene signierte URL wird
dabei ungültig. Die Verbindung zum Haus besteht ohnehin über
`mietverhaeltnis.beleg_id`. Steht als offener Punkt.

**Die Wohnung über die Lage vorschlagen.** Siehe Begründung: kein Merkmal, kein
Maß, kein Sollwert.

## Folgen

2026-09-12: Migration 0038 gibt `beleg` die Spalte `ausrichtung` mit einer
Prüfregel auf die acht EXIF-Werte, und `mietverhaeltnis` die Spalte `beleg_id`
mit `on delete set null`. Die Zugriffsregel `mietverhaeltnis_eigenes` aus
Migration 0012 wird ersetzt und wächst um die Elternprüfung nach ADR 0035. Eine
Rekursion wie bei `teil_von` in Migration 0034 ist hier nicht möglich: die Regel
sitzt auf `mietverhaeltnis`, die Unterabfrage geht auf `beleg`.

2026-09-12: `nimmBelegAn` liest die Ausrichtung beim Annehmen mit
`liesAusrichtung(daten)` — ein Aufruf neben `liesAufnahmezeit(daten)`, derselbe
TIFF-Kopf, dieselben Bytes. Das ist die einzige Zeile dieser Entscheidung, die
im Belegweg selbst steht.

2026-09-12: `lib/beleg/bloecke.ts` ist neu und rein, dazu
`lib/beleg/__tests__/bloecke.test.ts` mit siebzehn Fällen. Aus
`verankerung.ts` ist `feldsuchen()` herausgelöst: beide Seiten bilden damit
**dieselben** Schlüssel, und ein Rahmen kann nicht an einem anderen Feld hängen
als seine Sicherheit.

2026-09-12: `lib/server/blatt.ts` und `lib/server/uebernahme.ts` sind neu, dazu
die Routen `/api/belege/[id]/blatt` und `/api/belege/[id]/uebernahme` und
`tests/uebernahme.test.ts` mit fünfzehn Fällen. Beide Routen stehen in
`ZUGANG`; `tests/vertrag.test.ts` hält das.

2026-09-12: `Vertragsfeld` trägt `fundstelle`, `Vertragsvorschlag` trägt
`objekt_vorschlag`. Beides ist **additiv** — Stufe 1 der Oberfläche läuft
unverändert weiter.

2026-09-12: Aus `stammdaten.ts` sind `einheitsmaengel()` und
`mietverhaeltnismaengel()` herausgelöst und werden von `maengel()` und von der
Übernahme benutzt. Die Sätze an den Vermieter stehen damit an **einer** Stelle.
`legeMietverhaeltnisAn()` ist ausgeführt, weil die Übernahme anhängt statt zu
ersetzen. Aus `belege.ts` ist `vorschlagAusText()` ausgeführt und `ERLAUBT`
ebenso — aus letzterem bildet `blatt.ts` die Umkehrung Endung → Medientyp.

2026-09-12: Ein neuer Vermerk `beleg.uebernommen` im Protokoll (ADR 0068). Ein
eigener und nicht `beleg.bestaetigt`: dort wird eine Kostenzeile bestätigt, hier
entsteht Bestand.

2026-09-12: Der Isolationstest bekommt drei Fälle zu `mietverhaeltnis.beleg_id`,
darunter die Gegenprobe — ohne sie wäre der Test auch dann grün, wenn gar nichts
mehr ginge. Genau diese Lage bestand zwischen Migration 0034 und 0035.

2026-09-12: **Ein zweiter Aufruf der Übernahme legt nichts daneben.** Ein
bereits übernommener Vertrag antwortet mit `bereits_bestaetigt`. Wer berichtigen
will, nimmt die Bestätigung zurück.

## Offene Punkte

2026-09-12: **Die Zahl der Rahmen ist nicht gemessen.** Wieviele Felder eines
echten Vertrags einen Block finden, ist an keinem Bestand nachgezählt — der
Zeichenvergleich ist derselbe wie bei der Verankerung, deren Quote gemessen ist,
aber ein Block muss zusätzlich seinen **eigenen** Text im Seitentext
wiederfinden. Ein Feld ohne Block bekommt keinen Rahmen und nicht den
nächstbesten; das ist die sichere Seite, aber es kann sein, dass es häufiger
vorkommt als gedacht.

2026-09-12: **Ein Blatt, das vor dieser Migration abgelegt wurde, trägt keine
Ausrichtung.** Es wird als nicht gedreht behandelt, und bei einem quer
gespeicherten Handyfoto liegen seine Rahmen falsch. Nachzuholen wäre es nur
durch erneutes Lesen der Bytes; solange es keine Nutzer gibt, ist das kein
Schaden.

2026-09-12: **Der übernommene Beleg bleibt im Eingang.** `objekt_id` wird nicht
gesetzt und die Datei nicht verschoben, weil Pfad und Spalte sonst
auseinanderfielen und die ausgegebenen signierten URLs ungültig würden. Die
Verbindung zum Haus besteht über `mietverhaeltnis.beleg_id`. Zu lösen zusammen
mit dem offenen Punkt aus ADR 0088, dass `ordneBelegZu` die Folgeseiten nicht
kennt.

2026-09-12: **Die Bestätigung lässt sich nicht zurücknehmen, ohne das Angelegte
zu entfernen.** `vom_nutzer_geprueft` am Beleg zurückzusetzen gibt es schon; was
fehlt, ist der Weg, dabei auch das entstandene Mietverhältnis wieder
wegzunehmen. Heute bliebe es stehen, und eine zweite Übernahme legte ein
zweites daneben.

2026-09-12: **Mehrere Mieter, Umlagevereinbarung und Verteilerschlüssel gehen
weiterhin nicht mit.** Beide offenen Punkte aus ADR 0089 bleiben offen; die
Übernahme legt genau einen Hauptmieter an, wie die Stammdatenmaske ihn führt.

2026-09-12: **Die Gültigkeit der signierten URL ist gesetzt und nicht
gemessen**, wie die Schwelle 0,9. Fünfzehn Minuten sind eine Abwägung zwischen
einem Bild, das mitten im Prüfen wegbricht, und einer URL, die nicht
zurückzunehmen ist. Zu messen wäre, wie lange ein Vermieter tatsächlich an
einem Vertrag sitzt.
