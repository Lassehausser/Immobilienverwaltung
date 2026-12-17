---
id: 0063
titel: Der Vertrag zwischen Oberflaeche und Server steht als Typdatei und wird uebersetzt, nicht gelesen
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - lib/vertrag.ts
  - lib/server/
  - app/api/
  - app/anbindung/
  - tests/vertrag.test.ts
grundlage: []
verwandt: [0041, 0045, 0046, 0049, 0054, 0060]
ersetzt:
geprueft: entfaellt
---

## Kontext

Mit ADR 0060 liegen Oberflaeche und Server in einem Repository. Damit faellt
das Werkzeug weg, das sie vorher zusammenhielt, und die Frage stellt sich neu:
woran merkt jemand, dass ein Aufruf nicht mehr zu seiner Route passt.

Im Repository der Oberflaeche gab es dafuer drei Dateien. Eine Spezifikation
beschrieb dreissig Endpunkte, eine Abgleichliste fuehrte Feld fuer Feld, was
kein Gegenstueck hat, und ein Skript hielt die Datentypen ueber einen
Nachbarordner gegen die erzeugten Datenbanktypen. Das Skript hat getragen; die
beiden Beschreibungen nicht. Die Spezifikation war am Stand `2669d24` vom
2026-09-02 gemessen und behauptete `api_routen: 0`, waehrend es sechs Tage
spaeter sechs gab, und die Empfehlung, die sie daraus ableitete, war zu dem
Zeitpunkt durch vier Entscheidungen ueberholt.

Dazu kam ein Befund im Baum selbst. Die Absagen der Serverseite hatten drei
verschiedene Formen: `{ fehler, hinweis }` bei fehlender Anmeldung,
`{ ok: false, grund }` in den Routen, `{ ok: false, status, grund }` in
`lib/server/`, dazu je nach Fall `maengel`, `gruende` oder `beleg_id`. Die
Oberflaeche erwartete eine vierte, `{ code, meldung, feld }`. An der Abrechnung
trug `status` zugleich zwei Bedeutungen: im Fehlerfall die Zahl 409, im
Erfolgsfall das Wort `geprueft`.

## Entscheidung

`lib/vertrag.ts` ist der Vertrag. Er traegt die Zugaenge, die Formen und eine
Fehlerform, und er wird **uebersetzt statt gelesen**: beide Seiten importieren
dieselbe Datei, `lib/server/` erfuellt sie und `app/anbindung/` verlangt sie.

Eine Absage hat genau eine Form: `{ ok: false, code, meldung, feld? }`. Der
Code ist maschinenlesbar und aendert sich nie, die Meldung ist ein deutscher
Satz und darf umformuliert werden. **Der HTTP-Status steht nicht mehr im
Rumpf**; welcher zu welchem Code gehoert, sagt eine Tabelle im Vertrag.

Die Pfade werden nirgends getippt. `ZUGANG` nennt sie einmal, `pfad()` setzt
die Platzhalter, und `tests/vertrag.test.ts` haelt die Liste gegen den
Dateibaum unter `app/api/` — in beide Richtungen.

Der Vertrag liegt unter `lib/`. **Die Durchreichen duerfen ihn nicht
importieren**; sie bekommen die Typen ueber `lib/server/`.

## Begruendung

Weil eine Beschreibung nicht rot wird. Genau das ist das Argument aus ADR 0041
ueber Aussagen, die eine Abwesenheit beschreiben, und die drei Dateien im
anderen Repository sind sein Beleg: sie standen sechs Tage lang falsch da, und
niemandem fiel es auf, weil nichts sie gegen den Baum hielt.

Beide Richtungen im Test, weil sie verschiedene Fehler fangen. Eine Route ohne
Eintrag ist eine, von der die Oberflaeche nichts erfaehrt. Ein Eintrag ohne
Route ist ein Aufruf ins Leere — der Fall, der tatsaechlich eingetreten ist.

Der Dateibaum als Wahrheit und nicht ein gepflegtes Verzeichnis, weil ein
Verzeichnis eine dritte Liste neben den beiden waere, die es schon gibt.

Der Status raus aus dem Rumpf, weil derselbe Fall sonst an zwei Stellen zwei
Zahlen bekommen kann und weil ein Name nicht zwei Bedeutungen tragen soll. Eine
Tabelle beantwortet beides an einer Stelle.

Code **und** Meldung, weil ein Test, der auf den Wortlaut prueft, bei jeder
Umformulierung rot wird und deshalb irgendwann jede Meldung festnagelt. Der
Code ist das, was gilt; der Satz ist das, was der Vermieter liest.

Der Vertrag unter `lib/` und nicht unter `app/`, weil er die Form der Daten
festlegt und die am Schema haengt. Nach ADR 0043 gehoert das dem Gruender. Die
Oberflaeche darf ihn lesen: ihr sind nach ADR 0045 nur `lib/server/`,
`lib/beleg/` und `lib/abrechnung/` verboten.

Dass die Durchreichen ihn nicht importieren duerfen, ist keine Setzung, sondern
eine Beobachtung: Pruefung 3 aus ADR 0045 misst jeden `from`-Ausdruck, `import
type` eingeschlossen. Die Pruefung abzuschwaechen waere der falsche Weg — sie
haelt genau das, wofuer sie gebaut wurde. Der Umweg ueber `lib/server/` kostet
eine Zeile je Typ.

## Verworfene Alternativen

**OpenAPI und ein Erzeuger.** Der uebliche Weg und hier der teuerste: eine neue
Abhaengigkeit, die nach ADR 0005 freigabepflichtig waere, ein Erzeugungsschritt
im Bau, und eine zweite Quelle neben den Typen. Bei zwei Personen und sieben
Zugaengen leistet der Uebersetzer dasselbe umsonst.

**Die Spezifikation als Prosa weiterfuehren und besser pflegen.** Genau das war
schon der Plan, und er ist gescheitert. Eine Regel, die von Aufmerksamkeit
lebt, ist keine.

**Ein Verzeichnis der Routen von Hand pflegen** statt den Baum zu messen. Waere
eine dritte Liste, die auseinanderlaufen kann. Dasselbe Argument wie in
ADR 0043 gegen zwei Zustaendigkeitslisten.

**`grund` behalten und `meldung` daneben stellen**, damit die Tests nicht auf
einmal kippen. War so geplant und wurde beim Bauen verworfen: es waren drei
Zusicherungen, nicht dreissig. Zwei Namen fuer dieselbe Sache haetten laenger
gelebt als die Ersparnis.

**Den Status im Rumpf lassen.** Haette die Routen unveraendert gelassen. Faellt
aus, weil dann jede neue Absage die Zahl selbst waehlt und derselbe Fall an
zwei Stellen verschieden beantwortet wird.

**Den Vertrag unter `app/anbindung/` fuehren**, wo die Oberflaeche ihn ohnehin
braucht. Haette bedeutet, dass die Form der Daten dem gehoert, der die Seiten
baut, und dass `lib/server/` aus `app/` importiert — die Richtung, die ADR 0048
ausdruecklich umdreht.

## Folgen

Sieben Zugaenge stehen in `ZUGANG`, und `tests/vertrag.test.ts` haelt sie gegen
`app/api/`. Beim Bauen einmal absichtlich gebrochen, in beide Richtungen: die
Pruefung wird rot und nennt die Route.

`lib/vertrag.ts` prueft zwei eigene Zusagen mit dem Uebersetzer. Die Liste der
Umlageschluessel deckt sich mit dem Enum aus den erzeugten Datenbanktypen, und
`Herkunft` deckt sich mit `lib/beleg/verarbeitung.ts`. Die erste Zusage hat beim
Schreiben sofort einen Fehler gefunden: der Vertrag hatte `miteigentumsanteil`,
das Schema fuehrt `miteigentumsanteile`.

`lib/server/` gibt seine Formen nicht mehr selbst vor, sondern reicht die des
Vertrags weiter. `Umlageschluessel`, `PositionEingang`, `BestaetigungEingang`,
`Serverhindernis`, `Freigabe` und die Erfolgsformen stehen jetzt an einer
Stelle statt an zwei.

`POST /api/sitzung` antwortet zusaetzlich mit `benutzer_id` und `email`, und
`GET /api/sitzung` mit `ok`. Die Oberflaeche benutzt diese Route als Anmeldung
und haette die Angabe sonst in einem zweiten Aufruf holen muessen.

`app/anbindung/index.ts` kennt eine dritte Stellung, `gemischt`: die Aufrufe
aus `ANGEBUNDEN` kommen vom Server, alle uebrigen aus dem Mock. Die Liste ist
heute leer und ist der Fortschrittsanzeiger der Anbindung. Ohne sie waere die
Wahl gewesen, alles auf einmal umzuschalten — bei einer vollstaendig gebauten
Oberflaeche und sieben Routen also zwischen "nichts echt" und "das meiste
kaputt".

`NEXT_PUBLIC_API_BASIS` ist nicht mehr erforderlich. Die Muster beginnen mit
`/api`, und Oberflaeche und Routen liegen im selben Server; gesetzt wird sie
nur, wenn er woanders laeuft.

In `app/anbindung/http.ts` stehen zwei Sorten Pfad nebeneinander. Wo es eine
Route gibt, kommt er aus dem Vertrag; wo nicht, steht er weiter als
Zeichenkette und beschreibt, was einmal entstehen soll. Der Unterschied ist am
Aufruf zu sehen, und jeder wandert um, sobald seine Route steht.

Die Pruefung aus ADR 0045 hat beim Schreiben dieser Datei einen Kommentar
abgewiesen, der den Namen einer Umgebungsvariable nur erwaehnte. Sie liest Text
und nicht Code. Das ist der Preis dafuer, dass sie sich nicht austricksen
laesst, und er ist richtig herum bezahlt: sie irrt in die sichere Richtung.

2026-09-08, beim Durchstich im Browser gefunden:

**`.env.example` widersprach dem Vertrag.** Die Vorlage setzte
`NEXT_PUBLIC_API_BASIS=/api`, aus Phase eins, als die Pfade das Praefix noch
nicht selbst trugen. Seit dieser Entscheidung tun sie es, und die Oberflaeche
rief `/api/api/einrichtung/abschluss` und bekam 404. Die Vorlage laesst den
Wert jetzt leer und sagt im Kommentar, warum. Der Fall ist ein gutes Beispiel
fuer die Grenze des Vertrags: er haelt zusammen, was der Uebersetzer sieht,
und eine Umgebungsvariable sieht er nicht.

**Die Anmeldung nimmt den Bestand aus dem oertlichen Teil der Adresse.** Der
Vergleich lief vorher gegen die ganze Eingabe, also gegen `b`. Das Feld ist vom
Typ `email`, und der Browser laesst ein blosses `b` gar nicht erst abschicken —
im Browser sah es aus, als passiere beim Klick nichts. Jetzt entscheidet der
Teil vor dem `@`: `b` oder etwas, das auf `-b` endet, nimmt Bestand B.

## Offene Punkte

**`ANGEBUNDEN` ist leer.** Der Vertrag steht, und es haengt noch nichts daran.
Die ersten Eintraege kommen mit den Routen fuer Objekte, Wohnungen und
Mietverhaeltnisse. Bis dahin ist der Nachweis, dass er traegt, ein
Uebersetzerlauf und kein laufendes Programm.

**Die Anmeldung waehlt den Bestand ueber das E-Mail-Feld.** `anmelden("b")`
nimmt Bestand B, alles andere A. Das ist eine Notloesung an einer Oberflaeche,
die fuer eine echte Anmeldung gebaut ist, und es steht hier, damit niemand sie
fuer einen Entwurf haelt. Sauber waere ein eigener Umschalter, wie ihn
`app/bestandswaehler.tsx` fuer die Erfassungsmaske hat. Faellt mit Stufe C weg.

**Die Aufrufe ohne Route sind noch nicht beschrieben.** Der Vertrag nennt unter
"Was die Oberflaeche allein fuehrt", was bewusst kein Gegenstueck hat. Was ein
Gegenstueck bekommen soll, steht dort noch nicht als Form, sondern erst als
Absicht — Pruefbestaetigungen, gezahlte Betraege, Freigabe je Wohnung.

**Die Fehlerform ist auf der Oberflaeche noch nicht gepruefft.** `http.ts` liest
`code`, `meldung` und `feld` und wirft `ApiFehler`. Ob die Seiten die Codes
sinnvoll unterscheiden, zeigt sich erst, wenn der erste Aufruf angebunden ist.
