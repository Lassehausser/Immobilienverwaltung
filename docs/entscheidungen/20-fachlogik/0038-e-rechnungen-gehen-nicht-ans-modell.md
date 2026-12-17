---
id: 0038
titel: Eine E-Rechnung wird ausgelesen und nicht von einem Modell gelesen
status: entschieden
datum: 2026-09-01
bereich: fachlogik
betrifft:
  - lib/beleg/sortierung.ts
grundlage:
  - "§ 14 UStG"
verwandt: [0032, 0036, 0037]
ersetzt:
geprueft: nein
---

## Kontext

Der Belegweg war zunaechst als ein Weg gedacht: Datei hinein, Modell liest,
Felder heraus.

Ein Teil der Eingaenge traegt seine Zahlen aber bereits strukturiert bei. Eine
E-Rechnung nach ZUGFeRD oder Factur-X ist ein ganz normal aussehendes PDF, in
das die Rechnungsdaten zusaetzlich als XML eingebettet sind; eine XRechnung ist
reines XML. Betrag, Steuersatz, Leistungszeitraum und Lieferant stehen dort als
Feld und nicht als Bild.

Seit 2025 besteht die Pflicht, solche Rechnungen empfangen zu koennen. Ihr
Anteil an dem, was ein Vermieter bekommt, waechst damit von Jahr zu Jahr.

Bei einer hybriden Rechnung ist der strukturierte Teil der massgebliche, wenn
Bild und XML voneinander abweichen. Ein Modell auf das Bild anzusetzen liest in
diesem Fall nicht nur ungenauer, sondern das Falsche.

## Entscheidung

Vor jedem Modellaufruf entscheidet `lib/beleg/sortierung.ts`, welchen Weg eine
Datei nimmt. Liegen die Rechnungsdaten strukturiert vor, werden sie ausgelesen
und kein Modell gefragt.

Erkannt wird an den ersten Bytes, nicht an der Dateiendung.

Laesst sich am Anhangsnamen erkennen, dass eine E-Rechnung vorliegt, das XML
aber nicht herausloesen, wird das gemeldet und nicht stillschweigend auf das
Bild ausgewichen.

## Begruendung

Die Zahlen sind exakt. Es gibt keinen Erkennungsfehler, keine verwechselte
Ziffer und keine Gegenrechnung, die aufgehen muss. Der ganze Aufwand aus
ADR 0037 entfaellt fuer diese Belege, weil es nichts nachzurechnen gibt.

Rechtlich ist der strukturierte Teil ohnehin der massgebliche. Ein Verfahren,
das ihn ignoriert und stattdessen das Bild deutet, liest bei einer Abweichung
das Unverbindliche.

Die Erkennung an den ersten Bytes statt an der Endung, weil eine Endung eine
Behauptung des Absenders ist. Ein Handyfoto, das jemand in `.pdf` umbenannt hat,
faellt sonst an einer Stelle durch, an der niemand mit ihm rechnet.

Die eigene Meldung fuer den verschlossenen Fall, weil das Gegenteil der
schlechteste Ausgang waere: exakte Zahlen liegen vor, werden nicht benutzt, und
niemand erfaehrt davon. Genau so entsteht stilles Vertrauen in ein Ergebnis, das
besser haette sein koennen.

## Verworfene Alternativen

**Alles ans Modell, auch die E-Rechnung.** Ein Weg statt zwei, weniger Code.
Ausgefallen, weil es bei einer Abweichung das falsche von beiden liest und weil
es einen Fehler einbaut, wo keiner sein muesste.

**Den Objektbaum des PDF zerlegen, um den Anhang gezielt zu finden.** Der
saubere Weg auf dem Papier. Ausgefallen, weil ein PDF sich auf mehrere gueltige
Arten aufschreiben laesst und ein Zerleger, der eine davon nicht kennt, still
auf das Bild zurueckfaellt. Stattdessen werden alle Datenstroeme entpackt und am
Inhalt geprueft: nur was sich entpacken laesst und ein bekanntes Wurzelelement
traegt, gilt als gefunden.

**Eine Bibliothek fuer ZUGFeRD.** Nach ADR 0005 freigabepflichtig und fuer die
blosse Erkennung nicht noetig: `node:zlib` ist eingebaut.

**Erst spaeter bauen, zunaechst nur Fotos.** Ausgefallen, weil der Anteil dieser
Rechnungen jedes Jahr steigt und ein zweiter Weg nachtraeglich teurer
einzuziehen ist als von Anfang an.

## Folgen

`erfassungsquelle` unterscheidet damit ehrlich: eine ausgelesene E-Rechnung ist
kein `ocr`.

Der Sortierschritt laeuft serverseitig, weil er `node:zlib` benutzt. Das ist
auch sein Ort: die Datei liegt zu diesem Zeitpunkt bereits im Bucket.

Ein abgelehnter Dateityp wird nicht weitergereicht. Der Bucket aus Migration
0011 laesst ohnehin nur die zugelassenen Typen zu; diese Pruefung sitzt davor
und begruendet die Ablehnung in einem Satz.

## Offene Punkte

**Die Felder aus dem XML herauszuholen ist noch nicht gebaut.** Erkannt und
ausgeloest wird es, gedeutet noch nicht. Dafuer braucht es einen XML-Leser, und
der ist nach ADR 0005 freigabepflichtig. Bis dahin meldet die Messstrecke, dass
strukturierte Daten vorliegen, und zeigt sie an.

2026-09-01: **Erledigt.** Die Freigabe ist erteilt, `lib/beleg/erechnung.ts`
liest CII und UBL. Begruendung der Paketwahl in ADR 0039.

Dabei ist ein Punkt aufgefallen, der diese Entscheidung ergaenzt: **ZUGFeRD hat
Profile, und die zwei kleinsten tragen keine Rechnungszeilen.** MINIMUM und
BASIC WL enthalten nur Parteien, Summen und Steuerbetrag. Der Satz "eine
E-Rechnung traegt ihre Zahlen exakt bei sich" gilt damit nur oberhalb davon.

Fuer diese beiden Profile werden **Kopfdaten aus dem XML und Zeilen aus dem
Modell zusammengesetzt** (`verschmelze()`). Bei jedem Kopffeld gewinnt das XML,
auch gegen das Modell. Das ist nicht nur bequemer als eines von beiden, sondern
besser: der Gesamtbetrag steht danach exakt fest, und die gelesenen Zeilen
muessen sich genau darauf addieren. Die Gegenrechnung aus ADR 0037 bekommt damit
einen festen Anker statt zweier gelesener Zahlen und faengt einen Lesefehler in
einer Zeile zuverlaessiger als bei einem reinen Foto.

Entschieden wird das ausdruecklich daran, ob Zeilen im XML stehen, und nicht an
der Profilkennung: die ist eine Behauptung des Erzeugers, die Zeilen sind eine
Tatsache.

**§ 14 UStG ist nicht anwaltlich geprueft**, ebenso wenig der Satz, dass bei
hybriden Rechnungen der strukturierte Teil vorgeht. Beides ist aus
Fachpublikationen uebernommen und gehoert am Gesetzestext gegengelesen.

**Order-X und Gutschriften** werden von der Erkennung mit angenommen, aber der
Belegweg dahinter kennt heute nur Rechnungen. Was mit einer erkannten Gutschrift
geschieht, ist nicht entschieden.
