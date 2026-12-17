---
id: 0078
titel: Ob ein Beleg Kosten tragen kann, sagt der Server je Zeile — nicht jede Liste für sich
status: entschieden
datum: 2026-09-10
bereich: datenmodell
betrifft:
  - lib/vertrag.ts
  - lib/server/belege.ts
  - app/anbindung/mock.ts
  - components/upload.tsx
grundlage: []
verwandt: [0002, 0015, 0040, 0045, 0051, 0074]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der geführte Upload der Einrichtung zeigte seine eigenen Dateien nicht an. Wer
einen Mietvertrag hochlud, sah danach eine leere Ablagefläche. Der Grund war
eine richtige Entscheidung an der falschen Stelle benutzt: `belegeAuflisten`
lässt Mietverträge, Stammdaten und Betriebskostenabrechnungen absichtlich aus —
sie sind keine Rechnungen —, und genau daran hing der Upload. Das ist Issue #32.

Bei der Prüfung des dort vorgeschlagenen Wegs, einer zweiten Route für dieselben
Daten ungefiltert, sind zwei Dinge aufgefallen.

**Die zweite Route gäbe es schon.** `listeBelege` in `lib/server/belege.ts`
filtert nichts. Sie liefert alle Belege des Nutzers samt Eingang. Eine weitere
Route dafür wäre ein zweiter Name für dieselbe Abfrage — und ab dann zwei Orte,
an denen dieselbe Regel stimmen muss.

**Der Filter, den sie umgehen sollte, steht nur im Browser.** Er lebt in
`app/anbindung/mock.ts` und arbeitet über die Kennungslisten des Uploadstands.
Auf dem Server gibt es ihn nicht. Damit dreht sich der Fehler um, sobald die
Belege vom Server kommen: hochgeladene Mietverträge, Teilungserklärungen und die
eigene ausgehende Abrechnung stünden in der Rechnungsliste, zählten im
Prüfbedarf der Navigation mit, und der Vermieter würde aufgefordert, zu einem
Mietvertrag den Lieferanten und den Rechnungsbetrag einzutragen.

Der zweite Fall ist der schwerere. Der erste fällt auf — eine leere Fläche sieht
man. Der zweite sieht aus wie Arbeit, die man eben hat.

Dazu kommt: aus der eigenen ausgehenden Abrechnung an den Mieter darf nach
ADR 0040 **nie** eine Kostenzeile entstehen. Sie ist das Papier, das
herauskommt. Diese Sperre hing damit an einer Liste im Browserspeicher.

## Entscheidung

Es gibt **eine** Liste. Sie ist ungefiltert und trägt je Zeile zwei Angaben: die
erklärte Uploadstufe (`erklaerte_art`, ADR 0074) und ein abgeleitetes
`kostenbeleg`.

`kostenbeleg` sagt, ob aus diesem Beleg eine Kostenzeile entstehen kann. Der
Server leitet es ab, und wer eine Rechnungsliste zeigt oder den Prüfbedarf
zählt, filtert danach.

Die Ableitung: Ist die Art gelesen, entscheidet ihre Kategorie aus
`lib/beleg/feldverzeichnis.ts` — `traegt_kosten` ja, `ohne_geld` und `sperrfach`
nein. Ist sie `unklar` oder noch gar nicht gelesen, zählt ersatzweise die Stufe:
alles außer `rechnung` fällt heraus. Ohne Stufe, also von Hand erfasst, bleibt
der Beleg drin.

## Begründung

**Eine Sperre, die jede Liste für sich nachbaut, ist irgendwann an einer Stelle
nicht nachgebaut.** Heute sind es vier Leser: die Rechnungsliste, der Zähler in
der Navigation, die Abrechnungsentwürfe und der geführte Upload. Die Regel
viermal zu schreiben heißt, sie dreimal falsch zu haben, sobald sie sich ändert
— und dort fällt es niemandem auf, weil nichts kaputtgeht.

**Der Server hat die Auskunft, der Browser hat sie nicht.** Die Kategorie hängt
an der gelesenen Dokumentart, und die steht an der Zeile. Der Browser kennt sie
nur, weil sie mitgeliefert wird; ihn die Regel darauf anwenden zu lassen, heißt
die Regel dorthin zu geben, wo die Daten nicht herkommen.

**Ein abgeleitetes Feld statt einer zweiten Route.** Beide Leser bekommen
dieselbe Antwort und suchen sich heraus, was sie brauchen. Zwei Routen für
dieselbe Abfrage wären zwei Wege, die auseinanderlaufen können, ohne dass eine
Prüfung anschlägt — dasselbe Argument, mit dem ADR 0050 das Messskript auf einen
Weg zusammengezogen hat.

**Die Stufe als Ersatzauskunft ist billig und da, bevor gelesen wurde.** Sie
kostet keinen Modellaufruf. Und sie ist genau so lange gültig, wie es keine
bessere gibt: sobald das Blatt gelesen ist, entscheidet das Blatt.

## Verworfene Alternativen

**Eine zweite Route, die ungefiltert liefert** (der Vorschlag aus Issue #32).
Billig und schnell gebaut. Verworfen, weil sie eine bestehende Route verdoppelt
und den schwereren der beiden Fehler stehen lässt: die Rechnungsliste bliebe
falsch, sobald die Belege vom Server kommen.

**Einen Parameter an `listeBelege`,** etwa `?alle=1`. Verworfen, weil dann der
Aufrufer entscheidet, welche Regel gilt — und die Regel, dass aus einer eigenen
Abrechnung keine Kostenzeile entsteht, ist keine, die ein Aufrufer wählen darf.

**Den Filter serverseitig anwenden und gefiltert ausliefern.** Verworfen, weil
der geführte Upload die vollständige Liste braucht: er muss die Mietverträge
zeigen, die er selbst entgegengenommen hat. Gefiltert auszuliefern hieße, den
Fehler aus Issue #32 auf den Server zu verlegen.

**Eine Spalte `kostenbeleg` an `beleg`.** Verworfen aus demselben Grund wie beim
Status (ADR 0074, `beleg_extraktion`): sie ergibt sich vollständig aus dem, was
ohnehin dasteht, und ein zweiter Ort für dieselbe Auskunft kann auseinanderlaufen.

**Die Kennungslisten des Uploadstands auf den Server heben.** Sie wären eine
dritte Quelle neben `erklaerte_art` und `dokumentart` für dieselbe Frage. Seit
ADR 0074 sind sie aus den Belegzeilen ableitbar; eine eigene Ablage dafür wäre
Struktur auf Vorrat. → ADR 0005

## Folgen

2026-09-10: `Beleg` in `lib/vertrag.ts` trägt `erklaerte_art` und `kostenbeleg`.
Beide sind abgeleitet, keine ist eine Spalte; `erklaerte_art` kommt aus der
Spalte von Migration 0027, `kostenbeleg` aus der Kategorie und der Stufe.

2026-09-10: Der Doppelgriff in `app/anbindung/index.ts`, der `belegEntfernen` an
Mock und Server zugleich schickt, wird überflüssig, sobald die Oberfläche nur
noch aus dieser einen Liste liest. Sein eigener Kommentar kündigt das an.

2026-09-10: `belegeAuflisten` und `uploadDateienLaden` beantworten dieselbe
Frage. Der zweite Aufruf kann entfallen; die Oberfläche entscheidet, wann. Das
ist Oberfläche und nicht Kern — die Entscheidung hier macht es möglich, sie
schreibt es nicht vor.

2026-09-10: Wer eine neue Dokumentart aufnimmt, entscheidet mit ihrer Kategorie
zugleich, ob sie in der Rechnungsliste erscheint. Das ist beabsichtigt und der
Grund, warum die Kategorie in `feldverzeichnis.ts` die wichtigste Angabe je Art
ist.

## Offene Punkte

2026-09-10: Ob der Prüfbedarf in der Navigation dasselbe zählen soll wie die
Rechnungsliste zeigt. Heute zählen die beiden Fassungen Verschiedenes — der
Server zählt, was nicht abgehakt ist, der Mock, was noch offen ist. Diese
Entscheidung sagt, welche Belege überhaupt in Frage kommen, nicht welche davon
zu zählen sind.

2026-09-10: `opt_in` und `bestaetigt_am` des Uploadstands sind Angaben je Nutzer
und nicht je Beleg. Sie haben weiterhin keinen Ort. Issue #32 bleibt insoweit
offen, wie schon ADR 0074 festhält.
