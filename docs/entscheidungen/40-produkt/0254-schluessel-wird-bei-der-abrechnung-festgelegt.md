---
id: 0254
titel: Der Verteilerschlüssel wird bei der Abrechnung festgelegt — die alte Abrechnung belegt vor und wird dort durchgesehen, der Katalog bietet nur an
status: ersetzt
datum: 2026-10-02
bereich: produkt
betrifft:
  - lib/schluesselvorlage.ts
  - lib/server/schluesselvorlage.ts
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/finanzen.ts
  - lib/finanzen/kennzahlen.ts
  - lib/server/schnappschuss.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - app/api/objekte/[id]/schluesseldurchsicht/route.ts
  - app/api/kostenpositionen/[id]/route.ts
  - app/api/objekte/[id]/umlagepraxis/route.ts
  - supabase/migrations/0078_schluessel_bei_der_abrechnung.sql
grundlage: []
verwandt: [0021, 0099, 0122, 0146, 0206, 0215]
ersetzt: [0097, 0159]
geprueft: entfaellt
---

## Kontext

Am 2026-10-02 hat Lasse den Belegupload mit echten Unterlagen durchlaufen
(Issue #581). Beim Prüfen einer Rechnung verlangte die Software den
Verteilerschlüssel, und ohne ihn ließ sie sich nicht als geprüft speichern
(`maengel()` in `lib/server/bestaetigen.ts`). Lasse will ihn erst bei der
Betriebskostenabrechnung festlegen. Seine alte Abrechnung, die er beim
Einrichten hochgeladen hatte, half dabei nicht: die Rechnungsseite liest nur
die bestätigte Praxis (`umlagepraxis`), und den Umlage-Schritt der Einrichtung
hatte er nie bestätigt. Darunter stand der Katalogwert als Hinweis, „Vorschlag
aus dem Katalog: Verbrauch“, obwohl Lasse der Vermutung dahinter nicht traut.

Drei Entscheidungen regelten die Frage, und zwei davon widersprachen sich:

- **ADR 0021** (2026-08-21): der Schlüssel startet leer, der Katalogwert ist
  nur Hinweis, und Kästchen und Knopf sind gesperrt, solange eine
  Pflichtangabe fehlt. Seit dem 2026-09-14 durch ADR 0097 ersetzt.
- **ADR 0097** (2026-09-14): aus dem Katalog wird nie vorbelegt, aus der
  bestätigten Praxis schon; die drei übrigen Festlegungen von ADR 0021 gelten
  dort wortgleich weiter.
- **ADR 0159** (2026-09-22): erfasst wird vollständig, und was in die
  Abrechnung darf, entscheidet die Abrechnung. „Der Katalog belegt den
  Schlüssel vor“ — gegen ADR 0097, ohne sie zu ersetzen. Verworfen wird dort
  „Positionen ohne Schlüssel zulassen“, weil eine solche Position in der
  Abrechnung stillschweigend herausfiele.

Server und Seite folgten ADR 0097. ADR 0159 war an dieser Stelle nicht
umgesetzt.

Lasse hat am 2026-10-02 entschieden, wörtlich:

> Ich würde nicht aus dem Katalog automatisch ausfüllen ich bin mir unsicher wie
> sicher unsere praxisvermutung ist. aber es sollte einen knopf geben mit unser
> Vorschlag: xy wenn man den klickt wird der ausgefüllt. ja zu bei der
> Betriebskostanabrechnunge gesammelt durchsehen

> ja und auch schon vorausgefüllt mit kurzem hinweis

(der zweite Satz auf die Frage, ob die alte Abrechnung auf der Rechnungsseite
als Vorlage dienen soll), und die Zusammenfassung mit „2&5 ja“ bestätigt. Das
ist keine der beiden bisherigen Fassungen. Eine ADR gilt ganz oder ist
ersetzt; ein „teilweise ersetzt“ gibt es nicht (ADR 0097). Diese Entscheidung
ersetzt deshalb ADR 0097 und ADR 0159 und führt mit, was von beiden weiter
gilt. Sie ist danach die geltende Fassung für beide Fragen.

Die Datenbank ließ es nicht zu: `kostenposition.umlageschluessel` war seit
Migration 0001 `not null`. Lasse hat Migrationen für diese Runde erlaubt
(„4 ja“, 2026-10-02).

## Entscheidung

**1. Beim Bestätigen einer Rechnung ist der Schlüssel keine Pflicht.** Eine
Position ohne Schlüssel ist gültig und wird so gespeichert. Ohne Schlüssel
gibt es keine Wohnung und keine Beträge je Wohnung; ein Wert, der kein
Schlüssel ist, bleibt ein Mangel.

**2. Steht die Kostenart in einer alten Abrechnung des Objekts, wird der
Schlüssel von dort vorbelegt, mit Herkunft.** Das gilt auch dann, wenn der
Umlage-Schritt der Einrichtung nie bestätigt wurde. Es gelten dabei diese
Regeln:

- **Es zählt nur die jüngste alte Abrechnung des Objekts**, die mit dem
  spätesten Zeitraum. Ihre Blätter desselben Jahres (eines je Wohnung)
  zählen zusammen, und nur die, die der Vermieter geprüft hat
  (`beleg.vom_nutzer_geprueft`). Nennt sie die Kostenart nicht, wird nichts
  vorbelegt, auch wenn eine ältere sie nennt: das Fehlen kann Absicht sein.
  Ist keines ihrer Blätter geprüft, wird ebenfalls nichts vorbelegt, statt auf
  eine ältere auszuweichen. Festgelegt am 2026-10-02 nach der Durchsicht.
- **Die Kostenart einer alten Zeile ist die bestätigte Zuordnung**, also die
  Zuordnung je Zeile (`eigene_abrechnung_position_kostenart`), und nur ohne
  sie `kostenart_id`. `kostenart_vorschlag_id` und die Kandidaten zählen nie:
  sie sind ein Vorschlag des Lesens.
- Sind sich die Zeilen der jüngsten Abrechnung nicht einig, wird nichts
  vorbelegt.
- Eine Zeile ohne gespeicherten Schlüssel, deren Schlüsseltext eine
  Direktzuordnung nennt („Direktzuord.“), gilt als Direktzuordnung. Sonst
  wird aus einer Zeile ohne Schlüssel nichts vorbelegt.
- **Eine Direktzuordnung braucht eine Einheit.** Hat das Objekt genau eine
  vermietete Einheit, ist es diese. Sonst wird nichts vorbelegt.
- Die bestätigte Praxis des Hauses geht der alten Abrechnung vor.

Im Zweifel wird nichts vorbelegt.

**2a. Heizung und Warmwasser bekommen aus der alten Abrechnung keine
Vorbelegung.** Gemeint sind Heizung, Warmwasser und die verbundene Anlage.
Ist der Beleg eine Messdienstabrechnung mit Beträgen je Einheit, ist
`externe_abrechnung` vorbelegt, mit der Herkunft „vom Messdienst
abgerechnet“. Ohne Messdienst gibt es für diese Kostenarten keine Vorbelegung
aus der alten Abrechnung. Eine bestätigte Praxis gilt auch hier, nach dem
Messdienst. Festgelegt am 2026-10-02 bei der Durchsicht dieser Einreichung.

**3. Aus dem Katalog wird nie vorbelegt.** Der Server liefert den Katalogwert
nur als Angebot. Die Oberfläche zeigt es als Knopf „Unser Vorschlag: …“ und
trägt es erst auf Knopfdruck ein. **`externe_abrechnung` wird nur auf einer
Messdienstabrechnung mit Beträgen je Einheit angeboten.** Ohne Beträge
verteilt dieser Schlüssel nichts. Heizung und Warmwasser haben ohne Messdienst
deshalb kein Katalogangebot.

**4. Der Schlüssel wird bei der Betriebskostenabrechnung festgelegt.**

- Eine Kostenzeile ohne Schlüssel hält die Abrechnung an, je Zeile ein
  Hindernis (`kein_schluessel`).
- Die Liste der Abrechnungen liefert alle Kostenzeilen des Zeitraums mit
  Schlüssel, Herkunft, Stand der Durchsicht und Vorlage, zur gesammelten
  Durchsicht.
- **Ein Schlüssel aus der alten Abrechnung gilt erst nach dieser Durchsicht
  als bestätigt.** Bis dahin hält die Abrechnung an
  (`schluessel_nicht_durchgesehen`, ein Hindernis für alle).
- **Eine Zeile mit `externe_abrechnung` ohne Beträge je Einheit hält die
  Abrechnung an** (`externe_ohne_betraege`). Der Rechenkern bekommt so eine
  Zeile nie. Ändern lässt sich eine Zeile auf diesen Schlüssel nur, wenn sie
  Beträge je Einheit trägt; sonst wird die Änderung abgewiesen, wie beim
  Bestätigen.
- Bestätigt wird gesammelt, mit den Kennungen der gesehenen Zeilen. Vermerkt
  werden nur Zeilen mit einem Schlüssel aus der alten Abrechnung, die noch
  nicht durchgesehen sind; ein zweiter Aufruf überschreibt nichts. Eine
  einzelne Zeile ändert der Vermieter wie bisher. Was er dort setzt, hat er
  gewählt und braucht keine Durchsicht mehr.
- **Riegel:** Gehört eine genannte Zeile in den Zeitraum einer Abrechnung,
  die nicht mehr Entwurf ist (und nicht ersetzt), wird nichts vermerkt.
  **Welche Zeile wohin gehört, entscheidet dieselbe Regel wie die
  Abrechnung:** beim Abflussprinzip das Jahr der Zahlung nach
  `lib/abfluss.ts`, beim Leistungsprinzip der Leistungszeitraum. Eine 2026
  bezahlte Zeile sperrt eine freigegebene Abrechnung 2025 nicht. Keine
  Abrechnung geht nach `geprüft`, solange in ihrem Zeitraum eine Zeile ohne
  Schlüssel, mit undurchgesehenem Schlüssel aus der alten Abrechnung oder mit
  externer Abrechnung ohne Beträge steht. Das prüft der Server selbst, auch
  ohne Fingerabdruck.

**4a. In den Finanzen ist eine Zeile ohne Schlüssel „noch nicht verteilt“.**
Sie ist weder umlagefähig noch nicht umlagefähig, sondern eine dritte Klasse
mit eigener Summe und Zeilenzahl. Die Gesamtkosten enthalten sie.
Vermieterkosten, Leerstandsanteil und alles, was daraus folgt
(Nettomietertrag, Cashflow, Renditen, Kostenquote), rechnen sie nicht ein.
Steht dort mehr als null, sind diese Zahlen vorläufig, und die Oberfläche
sagt es. Festgelegt am 2026-10-02 nach der Durchsicht.

**5. Woher ein Schlüssel stammt, bestimmt der Server beim Bestätigen.**
Stimmt der geschickte Schlüssel mit der Vorbelegung aus der alten Abrechnung
überein (bei einer Direktzuordnung auch in der Einheit), stammt er von dort.
Sonst hat ihn der Vermieter gewählt, auch wenn er den Katalogvorschlag
übernommen hat oder die bestätigte Praxis. Die Herkunft steht an der Zeile
und ändert sich nur, wenn der Vermieter den Schlüssel ändert.

**Weiter gilt aus ADR 0097**, unverändert:

- **Stammdaten sind vollständig anzugeben.** Ausgenommen sind nur Angaben,
  die für den Fall nicht gelten können.
- **Aus der bestätigten Praxis des Hauses wird vorbelegt**, mit Herkunft,
  Datum und Weg zum Beleg. Eine solche Praxis entsteht **nie** durch das
  Auslesen eines Belegs, sondern nur durch eine Bestätigungshandlung des
  Vermieters.
- **Ein Haken an der Praxis ist nur bei Auffälligkeit fällig**, und die
  Fälle sind abzählbar.
- **Eine Rechnung zählt erst nach zwei getrennten Handlungen**, Kästchen und
  Knopf. Beide sind gesperrt, solange eine Pflichtangabe fehlt; der
  Verteilerschlüssel ist keine mehr.
- **Das Öffnen einer bestätigten Rechnung nimmt die Bestätigung zurück.**

**Weiter gilt aus ADR 0159**, unverändert:

- **Erfassen heißt vollständig übernehmen, nicht vorsortieren.**
- **Die Abrechnung geht von sich aus durch alle erfassten Positionen ihres
  Zeitraums und legt vor.** Der Vermieter bestätigt oder widerspricht.
- **Eine Lücke zwischen Zeilensumme und Rechnungsbetrag ist eine Lücke unserer
  Erfassung**, nie eine Absicht des Vermieters.

## Begründung

**Beim Prüfen der Rechnung fehlt der Zusammenhang, den der Schlüssel braucht.**
Das ist der Gedanke aus ADR 0159, und Lasse hat ihn am echten Blatt bestätigt.
Bei der Abrechnung sieht der Vermieter alle Kosten des Jahres nebeneinander.

**Der Einwand von ADR 0159 gegen Positionen ohne Schlüssel trägt nicht
mehr.** Er lautete, eine solche Position falle in der Abrechnung
stillschweigend heraus. Sie hält die Abrechnung jetzt an, mit ihrer Kennung.
Eine Leerstelle, die anhält, ist sichtbarer als eine Vorbelegung, die man
übersieht. Das war der Anlass von ADR 0021, „da vergisst man
drüberzuschauen“.

**Die alte Abrechnung ist keine Vermutung, aber auch keine Bestätigung.** Sie
ist ein Blatt, das der Vermieter geprüft hat, und sie sagt, wie er dieses Haus
umgelegt hat. Das ist mehr als der Katalog, der über ein Haus vermutet, das
niemand angesehen hat. Es ist aber weniger als die bestätigte Praxis: geprüft
hat er beim Übernehmen die Lesung des Blattes, nicht die Frage, ob es so
weitergehen soll. Daher die Mittelstellung. Die Vorbelegung steht mit Herkunft
im Feld, und gerechnet wird mit ihr erst nach der Durchsicht. Die Bedingung
aus ADR 0097 bleibt damit gewahrt: aus dem Lesen entsteht keine Praxis und
keine geltende Entscheidung, nur ein sichtbarer Vorschlag mit Quelle.

**Heizung und Warmwasser kommen vom Messdienst.** Im Testlauf steht auf der
alten Hausgeldabrechnung „Heizungskosten: Direktzuord.“. Gemeint war: der
Messdienst hat für diese Wohnung abgerechnet, und die Gemeinschaft hat den
Betrag weitergereicht. Als Direktzuordnung vorbelegt, stünde auf der
Messdienstrechnung desselben Jahres der falsche Schlüssel. Bei einer Wohnung
ergäbe er dieselbe Zahl, bei zweien nicht. Was der Messdienst verteilt hat,
steht auf seinem Blatt. Daher kommt die Vorbelegung, und nicht aus einer
Lesart, die eine andere Abrechnung von ihm gemacht hat.

**Der Katalog nur auf Knopfdruck** ist Lasses Entscheidung. Er traut der
Praxisvermutung nicht. Gemessen ist das in ADR 0097: der Katalog liegt bei
Müll und Wasser in vielen Häusern daneben. Ein Knopf spart das Tippen und
lässt das Urteil beim Vermieter.

**Die Herkunft bestimmt der Server, nicht die Seite.** Ein Feld, das die Seite
schickt, wäre nur so wahr wie die Seite. Der Vergleich mit der Vorbelegung ist
im Zweifel streng: wer bewusst denselben Schlüssel wählt, sieht ihn einmal
mehr in der Durchsicht. Das kostet einen Klick für alle Zeilen. Umgekehrt
ginge ein ungesehener Schlüssel in die Abrechnung.

**Gesammelt bestätigen, mit Kennungen.** Ein Haken je Zeile wäre die Formalie,
die ADR 0097 und ADR 0059 vermeiden. „Alles des Jahres“ ohne Kennungen hieße,
auch eine Zeile als gesehen zu führen, die nach dem Öffnen dazugekommen ist.

## Verworfene Alternativen

**Den Schlüssel aus der alten Abrechnung erst über die bestätigte Praxis
anbieten, wie bisher.** Verworfen: genau das ist im Testlauf gescheitert. Der
Umlage-Schritt lässt sich übergehen, und nichts sagt dem Vermieter, dass er
fehlt.

**Den Schlüssel aus der alten Abrechnung ohne Durchsicht gelten lassen.**
Verworfen. Dann wäre eine Lesung von 2025 still die Grundlage von 2026, und
das ist der Zustand, den ADR 0097 mit ihrer Bedingung ausschließt.

**Den Katalog vorbelegen, wie ADR 0159 es sagt.** Verworfen durch Lasse,
siehe oben.

**Die Herkunft von der Seite mitschicken lassen.** Verworfen. Der Server
müsste ihr glauben, und eine Seite, die das Feld vergisst, machte jeden
Schlüssel zu einem gewählten.

**Die Herkunft beim Rechnen ableiten statt speichern.** Verworfen. Der
Vergleich mit der heutigen Vorbelegung ändert sich mit jeder neu
hochgeladenen Abrechnung, und ob durchgesehen ist, steht nirgends sonst.

**Ohne Migration bleiben**, etwa mit einem Platzhalter statt der Leerstelle.
Verworfen. Der Katalogwert als Platzhalter widerspräche Punkt 3, und
`nicht_umlagefaehig` verfälschte die Abrechnung, ohne dass es jemand merkt.

**„Direktzuordnung“ in die Wortliste der Schlüssel aufnehmen.** Verworfen.
Die Wortliste speist auch die Praxis des Hauses, und eine Direktzuordnung ist
nach ADR 0099 eine Eigenschaft der Zeile und keine Praxis. Die Deutung steht
deshalb nur in der Vorbelegung.

## Folgen

- 2026-10-02: Migration 0078. `kostenposition.umlageschluessel` darf null
  sein, dazu kommen `schluessel_herkunft` (`eigene_abrechnung` | `vermieter`,
  null genau ohne Schlüssel, Vorgabe `vermieter` für den Bestand und für jeden
  Schreibweg, der die Spalte nicht kennt) und `schluessel_durchgesehen_am`.
  Ohne Schlüssel steht auch keine Wohnung an der Zeile. Keine neue Tabelle.
- 2026-10-02: `lib/schluesselvorlage.ts` (rein) trägt die Regeln aus den
  Punkten 2, 3 und 5 und `offeneSchluessel` für Punkt 4.
  `lib/server/schluesselvorlage.ts` liest dafür die alten Abrechnungen, die
  Praxis und die vermieteten Einheiten.
- 2026-10-02: `maengel()` verlangt keinen Schlüssel mehr. `bestaetigeBeleg`
  speichert die Herkunft. `aenderePosition` setzt sie auf `vermieter`, leert
  die Durchsicht und nimmt für eine Direktzuordnung `einheit_id` an.
- 2026-10-02: `ladeUndRechne` meldet `kein_schluessel` und
  `schluessel_nicht_durchgesehen`. Eine Zeile ohne Schlüssel erreicht den
  Rechenkern nie.
- 2026-10-02: `ladeEntwuerfe` liefert an jeder Zeile Herkunft, Durchsicht und
  Vorlage. `POST /api/objekte/[id]/schluesseldurchsicht` mit
  `{ position_ids }` bestätigt die Durchsicht; der Vermerk ist
  `kostenposition.schluessel_durchgesehen`.
- 2026-10-02: `praxisstand` (`GET /api/objekte/[id]/umlagepraxis`) liefert je
  Kostenart des Katalogs die Vorlage: Vorbelegung mit Herkunft, oder keine mit
  Grund, und das Katalogangebot. Das Jahr wählt nur die Praxis. Mit
  `?beleg=` erkennt der Server die Messdienstabrechnung mit Beträgen je
  Einheit aus der geltenden Art und der jüngsten Lesung (Punkt 2a).
- 2026-10-02: Die Vorlage in der Durchsicht kennt keinen Messdienst. Beträge
  je Einheit stehen an einer bestätigten Zeile nur, wenn sie
  `externe_abrechnung` trägt. Eine Heizkostenzeile ohne Schlüssel bekommt
  deshalb dort keine Vorbelegung.
- 2026-10-02: Die Finanzen (Punkt 4a): `Kostenzeilefinanz.umlagefaehig` und
  `Kostenart.umlagefaehig` dürfen null sein. `Finanzbasis` trägt
  `kostenNochNichtVerteiltCent` und `kostenNochNichtVerteiltZeilen`, auch in
  der Summe aller Häuser. Den Satz dazu schreibt die Oberfläche.
- 2026-10-02: `aenderePosition` weist `externe_abrechnung` ohne Beträge je
  Einheit ab. `ladeUndRechne` meldet `externe_ohne_betraege`. `gibFrei`
  rechnet vor `geprüft` neu und hält bei den drei Schlüsselhindernissen an.
- 2026-10-02: Die Durchsicht weist eine Kennung, die keine ist, mit 422 ab und
  vermerkt im Protokoll nur die tatsächlich gesetzten Zeilen; vermerkt sie
  keine, entsteht kein Eintrag. `durchgesehen` zählt die Zeilen dieses
  Aufrufs, ein wiederholter Aufruf meldet 0.
- 2026-10-02: Die Zuordnung eines Belegs zum Abrechnungszeitraum steht als
  reine Funktion `belegImAbrechnungszeitraum` in `lib/server/abrechnung.ts`.
  `ladeUndRechne` und der Riegel der Durchsicht benutzen beide sie, damit die
  zweite Stelle nicht veraltet. Bis zur zweiten Durchsicht maß der Riegel am
  Leistungszeitraum und sperrte beim Abflussprinzip fremde Zeilen. `?beleg=` an
  `praxisstand` verlangt einen Beleg desselben Objekts (oder aus dem Eingang).
  Ein leerer Schlüssel beim Bestätigen gilt als keiner.
- 2026-10-02: `scripts/karte.mjs` liest `ersetzt` auch als Liste. Bis dahin
  fiel eine Liste still weg, ohne Kante und ohne Prüfung des Status; das
  betraf ADR 0140.
- 2026-10-02: Was die Oberfläche anbinden muss, steht in der Einreichung unter
  „Für Nico“ und in #581: die Vorbelegung mit Hinweis, der Knopf, `belegOffen`
  ohne Schlüssel, die Durchsicht und das Jahresfeld.
- 2026-10-02: Offene Punkte von ADR 0159. „Was mit bereits erfassten Belegen
  geschieht“: sie tragen `vermieter`, erscheinen in der Durchsicht und halten
  nichts an. „Ob die Durchsicht ein eigener Schritt wird“ bleibt bei der
  Oberfläche.
- 2026-10-02: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“). Lasse hat diese Ausnahme am 2026-10-02 für diese Runde
  festgelegt.
- 2026-10-05: Ersetzt durch ADR 0280. Geändert ist die Einschränkung auf
  geprüfte Blätter in Punkt 2: auch eine übernommene, noch nicht geprüfte
  eigene Abrechnung belegt vor, mit dem Kennzeichen „noch nicht geprüft“
  (Issue #657). Dazu kommen „Direktzuord.“ als Gewohnheit des Hauses an seiner
  Wohnung (berührt Punkt 2a und die verworfene Alternative „Direktzuordnung in
  die Wortliste“) und das Schlüsselkürzel mit Punkt. Alles Übrige gilt dort
  unverändert weiter.
- 2026-10-07: ADR 0319 nimmt eine Quelle der Vorbelegung dazu, die
  Einteilung des Blattes (Issue #789), nur für `nicht_umlagefaehig`. Sie
  beruft sich auf Punkt 3 (aus dem Katalog nie) und Punkt 5 (Herkunft) dieser
  Entscheidung, die über ADR 0280 weiter gelten; dort und in ADR 0319 stand
  zuerst „Punkt 3 und 5 von ADR 0280“.

## Offene Punkte

- 2026-10-02: **Gleicher Code, andere Wahl.** Die alte Zeile „Versicherung“
  ist im Testlauf einer anderen Kostenart zugeordnet als die Versicherung auf
  der Hausgeldabrechnung 2025. Dann gibt es keine Vorbelegung, nur das
  Katalogangebot. Ob verwandte Kostenarten einander vorbelegen dürfen, ist
  nicht entschieden.
- 2026-10-02: **Der Stapel aus ADR 0159** bleibt: im Testlauf hielten nach dem
  Bestätigen sieben Zeilen auf Durchsicht und drei ohne Schlüssel an, bei
  einem Haus mit einer Wohnung. Ob das zu viel ist, zeigt erst die Oberfläche.
- 2026-10-02: **Ungeprüfte Blätter im jüngsten Jahr.** Gibt es im jüngsten
  Jahr ein geprüftes und ein ungeprüftes Blatt (eines je Wohnung), zählt das
  geprüfte allein. Das ungeprüfte kann für dieselbe Kostenart etwas anderes
  sagen. Die Vorbelegung bleibt durchsichtspflichtig. Ob bei gemischter Lage
  `juengste_ungeprueft` gelten soll, ist nicht entschieden.
- 2026-10-02: **`gibFrei` leitet das Jahr aus dem Beginn des Standes ab** und
  rechnet das Wirtschaftsjahr neu aus dem Objekt. Wurde der Beginn des
  Wirtschaftsjahres seit dem Festhalten geändert, prüft es ein anderes Fenster
  als das des Standes. Dieselbe Annahme trifft `standFuerHandlung` schon
  heute. Ob der Zeitraum des Standes durchgereicht werden soll, ist nicht
  entschieden.
- 2026-10-02: **Die Vorgabe `vermieter`** führt einen künftigen Schreibweg,
  der die Spalte nicht kennt, als gewählt. Heute legt nur `bestaetigeBeleg`
  Zeilen an.
