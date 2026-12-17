---
id: 0065
titel: Ein Beleg darf ankommen, bevor er weiss, wohin er gehoert
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - supabase/migrations/0019_belegeingang.sql
  - lib/beleg/objektzuordnung.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - app/api/belege/
grundlage: []
verwandt: [0007, 0021, 0040, 0051, 0052, 0054, 0064]
ersetzt:
geprueft: entfaellt
---

## Kontext

`beleg.objekt_id` war seit Migration 0001 `not null`. Das war richtig, solange
ein Beleg von der Kommandozeile aus mit seinem Objekt zusammen hereinkam.

Die Einrichtung fuehrt es nicht so. Ihr Schritt Upload steht **vor** dem
Schritt Objekt, und das mit Absicht: der Vermieter soll seine Unterlagen
hinlegen, und die Software soll daraus lesen, was sie kann. Ihn zuerst nach
Adresse, Flaeche und Heizungsart zu fragen und danach nach den Belegen kehrt
den Sinn des Schrittes um.

Dazu zwei Dinge, die dabei sichtbar wurden.

`beleg` hatte **keine Spalte fuer die Dokumentart**, obwohl ADR 0040
entschieden ist und `lib/beleg/` sechzehn Arten liest. Die Art lebte allein in
`beleg_extraktion.vorschlag`, also in einem JSON-Feld. Solange ein Beleg immer
eine Rechnung war, fiel das nicht auf. Im Eingang liegen Mietvertraege, eigene
Abrechnungen und Rechnungen nebeneinander, und nur sechs der sechzehn Arten
tragen ueberhaupt Kosten.

Und **eine Bestaetigung liess sich nicht zuruecknehmen**. ADR 0021 verlangt es
ausdruecklich: erneutes Oeffnen nimmt die Bestaetigung zurueck. ADR 0052 hat
den Weg dorthin nicht gebaut. Ein Tippfehler im Betrag waere damit dauerhaft
gewesen.

## Entscheidung

`beleg.objekt_id` darf leer sein. Ein Beleg ohne Objekt liegt im **Eingang**,
seine Datei unter `{benutzer_id}/eingang/{beleg_id}.{ext}`.

Der Server **schlaegt ein Haus vor**, indem er die Anschriften der Objekte des
Nutzers im gelesenen Text sucht. Passt genau eines, wird es vorgeschlagen.
Passt keines oder mehr als eines, wird nichts vorgeschlagen.

**Der Vorschlag rechnet nicht mit einem Modell.** Verglichen werden
Zeichenketten.

`beleg` bekommt eine Spalte `dokumentart` mit einem Check auf die sechzehn
Arten aus ADR 0040.

Ein **bestaetigter** Beleg traegt sein Objekt. Die Pflicht wandert an den
Freigabezustand, statt zu verschwinden.

Eine Bestaetigung laesst sich **zuruecknehmen**, solange fuer das Haus kein
Rechenstand ueber den Entwurf hinaus besteht.

## Begruendung

Der Eingang, weil die Reihenfolge der Einrichtung eine fachliche Entscheidung
ist und keine technische. Der andere Weg waere gewesen, den Schritt Objekt
nach vorn zu ziehen — das loest dasselbe Problem ohne eine Zeile Migration und
nimmt dem Schritt Upload seinen Zweck.

Der Vorschlag, weil auf den meisten Rechnungen an einen Vermieter die Anschrift
des Objekts steht: der Schornsteinfeger nennt sie als Kehrort, der Versorger
als Verbrauchsstelle, der Grundsteuerbescheid als Lage des Grundstuecks. Wer
zwei Haeuser hat, ordnet sonst jede Rechnung von Hand zu.

**Kein Modell**, weil die Zuordnung entscheidet, in welche Abrechnung ein
Betrag faellt. Das ist Regel 3 und hier kein Nebensatz. Ein Modell hat den Text
gelesen; was auf dem Blatt steht, ist Extraktion, und was daraus folgt, ist es
nicht. Ein Zeichenkettenvergleich ist nachvollziehbar, wiederholbar und in
einem Test ohne Netz zu pruefen.

**Bei Zweifel kein Vorschlag**, weil ein falscher schlechter ist als keiner: er
sieht aus wie eine Antwort, und der Vermieter bestaetigt ihn, statt hinzusehen.
Dasselbe Argument steht in ADR 0021 gegen den vorbelegten Verteilerschluessel.

Die Hausnummer wird als **ganzes Wort** verglichen, damit 14 und 14a derselben
Strasse unterscheidbar bleiben. Strasse und Hausnummer muessen **nah
beieinander** stehen, sonst faende "Lindenstr." aus dem Briefkopf die "14" aus
einer Betragszeile.

Die Dokumentart als Spalte und nicht im JSON, weil sich ueber ein JSON-Feld
nicht abfragen laesst, was im Eingang liegt, und weil der Schnitt zwischen
kostentragend und nicht kostentragend serverseitig zu ziehen ist. Als Check und
nicht als Enum, weil die Liste bereits einmal von acht auf sechzehn gewachsen
ist: ein Check laesst sich mit einer Migration ersetzen, ein Enum-Wert nicht
mehr entfernen.

Die Objektpflicht am Freigabezustand statt an der Spalte, weil
`kostenposition.objekt_id` `not null` ist und eine Kostenzeile ohne Haus in
keine Abrechnung faellt. Dieselbe Form wie der Check aus 0013 fuer den
Bruttobetrag.

Die Ruecknahme, weil ADR 0021 sie verlangt und ADR 0052 sie vergessen hat. Sie
endet dort, wo ADR 0054 anfaengt: ein Schnappschuss bleibt ein Schnappschuss,
und was der Mieter hat, wird nicht rueckwirkend anders. Steht fuer das Haus ein
Stand ueber dem Entwurf, bleibt der Beleg, wie er ist.

Die Datei zieht beim Zuordnen mit, obwohl die Storage-Regel nur den ersten
Abschnitt prueft und sie liegenbleiben koennte. Sonst sagte der Pfad das eine
und die Spalte das andere, und beim naechsten Lesen wuesste niemand, welchem zu
glauben ist.

## Verworfene Alternativen

**Den Schritt Objekt vor den Upload ziehen.** Der Weg ohne Migration, im Plan
zunaechst empfohlen und vom Gruender verworfen. Er loest das technische
Problem und nimmt dem Schritt seinen Zweck.

**Eine eigene Tabelle `beleg_eingang`** fuer den ungeordneten Zustand,
Uebernahme nach `beleg` erst bei der Zuordnung. Am saubersten gegenueber
Regel 8 und die teuerste Fassung: zwei Tabellen mit denselben Spalten, zwei
Zugriffsregeln, zwei Isolationstests, und jede spaetere Spalte an beiden. Eine
nullbare Spalte sagt dasselbe.

**Ein Modell fragen, welches Haus gemeint ist.** Naheliegend, weil das Modell
den Text ohnehin gelesen hat, und ein Verstoss gegen Regel 3. Die Zuordnung
entscheidet ueber die Abrechnung.

**Den Vorschlag auch bei mehreren Treffern abgeben**, mit dem besten zuerst.
Faellt aus: siehe Begruendung.

**Den Vorschlag in `beleg` ablegen.** Er haengt am Bestand der Objekte, und der
aendert sich — wer sein zweites Haus anlegt, hat andere Kandidaten als vorher.
Ein abgelegter Vorschlag waere ab dem naechsten Objekt eine Behauptung ueber
einen alten Stand. Er entsteht deshalb beim Annehmen und reist mit der Antwort.

**Die Dokumentart als Enum.** Siehe Begruendung.

**Die Ruecknahme ohne Sperre.** Waere einfacher und wuerde einem freigegebenen
Dokument die Grundlage entziehen.

## Folgen

Fuenf Zugaenge mehr, zwanzig insgesamt. Drei neue Routendateien; `GET` kommt an
`/api/belege` dazu, `DELETE` an `/api/belege/[id]/bestaetigen`.

`lib/beleg/objektzuordnung.ts` ist rein und ohne Netz, mit fuenfzehn Faellen
unter `lib/beleg/__tests__/`. Zwei davon haben beim Schreiben einen Denkfehler
im Entwurf aufgedeckt: die Vergleichsform kuerzte `strasse` nur als eigenes
Wort, und "Lindenstrasse" ist eines. Und die Annahme, "14" treffe auf "14a" zu,
war falsch — sie tut es nicht, und das ist gut so.

`listeBelege` leitet den Zustand eines Belegs ab, statt ihn zu speichern:
`im_eingang`, `nicht_lesbar`, `zuordnung_pruefen`, `gelesen`, `geprueft`. Er
ergibt sich vollstaendig aus dem, was ohnehin dasteht; eine Spalte waere ein
zweiter Ort fuer dieselbe Auskunft.

Je Beleg zaehlt die **juengste** Extraktion. Es kann mehrere geben: ein
gescheiterter Modellaufruf legt nach ADR 0051 auch eine an.

Ein Fall in `tests/belegroute.test.ts` hat sich umgedreht. "ohne objekt_id: 422"
heisst jetzt "ohne objekt_id: angenommen, und zwar in den Eingang". Das steht so
im Test, mit dem Datum daneben.

**Eine zweite Luecke aus 0011 ist abgetragen.** `kostenposition_eigene` prueft
seit dieser Migration auch `einheit`. Der Kommentar in 0011 hatte es vermerkt
und den Zeitpunkt genannt: sobald `einheit` ihre eigene Regel bekommt. Das war
seit 0012 der Fall, und mit ADR 0052 schreibt der Belegweg Kostenpositionen mit
`einheit_id`.

Die Oberflaeche hat sechs Aufrufe mehr am Server, siebzehn von
vierunddreissig. `belegSpeichern` schickt keinen Entwurf mehr: der bleibt im
Browser, und gesendet wird die Bestaetigung oder ihre Ruecknahme.
`belegePruefbedarf` bekommt keinen eigenen Zugang, weil die Zahl die Laenge
einer Liste ist, die die Oberflaeche ohnehin holt.

2026-09-30: **Die Zuordnung vergleicht jetzt nach ADR 0228.** Gesucht wird
weiter im ganzen Text, entschieden wird nach der einen Regel fuer Anschriften:
die Strasse bis auf Lesefehler, die Hausnummer genau, Postleitzahl und Ort
direkt hinter der Anschrift bestaetigen nur, und eine Postleitzahl irgendwo im
Text trennt weiter gleichnamige Haeuser. Die eigene Vergleichsform dieser
Entscheidung ist entfallen; ein Vorschlag traegt `ungefaehr` und einen Satz wie
beim Vertrag. "Bei Zweifel kein Vorschlag" bleibt: passen zwei, keiner.

2026-10-02: **Das Bestätigen nimmt das Objekt mit** (Issue #578, Festlegung
von Lasse). Die Seite „Neue Rechnung“ legte jede Rechnung in den Eingang, und
das Feld „Objekt“ auf dem Prüfbildschirm kam nie beim Server an; die Route
`zuordnung` rief keine Seite auf. `BestaetigungEingang` trägt seither ein
freiwilliges `objekt_id`: liegt der Beleg im Eingang, wird er beim Bestätigen
diesem Objekt zugeordnet, nach derselben Regel wie hier (eigenes Objekt, die
Datei zieht mit, `setzeObjekt` in `lib/server/belege.ts`). Ein anderes Objekt
als das am Beleg wird abgewiesen und nicht umgehängt. Und der Server sagt
„liegt noch im Eingang“ jetzt **vor** den Mängeln der Positionen, mit Umlaut.
Die eigene Route bleibt für das Zuordnen ohne Bestätigen.

2026-10-05: **Die Prüfseite der eigenen Abrechnung bekommt das erkannte
Objekt mit** (Issue #729, ADR 0294). Die Einrichtung legt Abrechnungen ohne
Objekt ab (ADR 0204), die Prüfseite bekam `objekt_id` null und konnte keine
Einheit anbieten. `Abrechnungsvorschlag.objekt_erkennung` sagt jetzt sicher,
nicht sicher oder mehrere, mit Grund; bei sicher wird vorbelegt, auch mit
abweichender Postleitzahl, die daneben steht. Übernommen ist das Objekt erst
mit der Übernahme, also durch die Handlung des Vermieters. Ebenso trägt das
Lesen einer Rechnung (`BelegGelesen.objekt_erkennung`) die Erkennung neben
`vorschlag_objekt`. Die Abrechnung sucht ihr Objekt dafür an den gelesenen
Feldern wie der Vertrag und nicht mehr über den freien Text, der nur die
Grundform kennt.

## Offene Punkte

**Die Seite Abrechnungen zeigt in der gemischten Stellung nichts.**
`abrechnungenAuflisten` leitet im Mock aus dem Mock-Bestand ab, und der ist
dort leer. Nichts zu zeigen ist richtiger, als Entwuerfe aus Belegen
abzuleiten, die der Mock nicht kennt. Es faellt weg, sobald die Abrechnung
ihren eigenen Zugang bekommt.

**Der Vorschlag steht nicht in der Liste.** `listeBelege` gibt
`vorschlag_objekt: null` zurueck, weil er am Bestand der Objekte haengt. Die
Oberflaeche zeigt ihn aus der Antwort des Uploads. Wer die Seite neu laedt,
sieht ihn nicht mehr und muss von Hand zuordnen. Zu loesen, wenn der Eingang
eine eigene Ansicht bekommt: dann wird er beim Lesen neu gebildet.

**Der Text, in dem gesucht wird, ist ungleich lang.** Beim Modellweg sind es
die Seiten der Anbieterantwort, bei einer E-Rechnung das XML, sonst nur die
gelesenen Kopffelder. Wie gut die Zuordnung im Feld trifft, ist nicht gemessen.
`scripts/messe-extraktion.mjs` waere der Ort dafuer.

**Mehrere Dateien eines Vorgangs bleiben mehrere Belege.** Ein Abrechnungspaket
des Messdienstes kommt als zwanzig Seiten in fuenf Dateien. `lib/beleg/gruppierung.ts`
kann sie zusammenfassen, der Eingang benutzt das nicht.

**Die Dokumentart entscheidet noch nichts.** Sie steht in der Spalte und wird
nirgends gelesen. Der Schnitt — nur kostentragende Arten kommen in die
Rechnungsliste, aus einem Sperrfach entsteht nie eine Kostenzeile — ist damit
moeglich und nicht gezogen.
