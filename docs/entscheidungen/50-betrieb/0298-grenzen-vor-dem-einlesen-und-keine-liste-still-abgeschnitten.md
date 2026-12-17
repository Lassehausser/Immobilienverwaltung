---
id: 0298
titel: Ein Beleg wird vor dem Einlesen gemessen, die Texterkennung hat ein Zeitlimit, und keine Liste wird still abgeschnitten
status: ersetzt
datum: 2026-10-06
bereich: betrieb
betrifft:
  - app/api/belege/route.ts
  - lib/server/belege.ts
  - lib/server/anzeige.ts
  - lib/server/modell.ts
  - lib/server/supabase.ts
  - supabase/config.toml
grundlage: []
verwandt: [0001, 0005, 0045, 0138, 0187, 0278, 0299]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Gesamtprüfung vom 2026-10-05 (Issue #704) hat vier Stellen gefunden, an
denen der Server keine Grenze zieht. Keine ist an einem echten Objekt
aufgefallen, alle vier sind am Code nachgesehen.

**Die Größe eines Belegs wird erst nach dem Einlesen geprüft.** Die Route liest
den ganzen Rumpf der Anfrage in den Speicher, und erst `nimmBelegAn` vergleicht
ihn mit den 25 MiB, die der Bucket annimmt. Eine Datei von einem Gigabyte liegt
also vollständig im Speicher, bevor sie abgelehnt wird.

**Ein Bild wird ohne Blick auf seine Abmessungen entpackt.** Für HEIC, HEIF und
TIFF entsteht eine Anzeigefassung (ADR 0138, ADR 0187). Dafür packt der Server
das Bild in Bildpunkte aus, vier Byte je Punkt. Bei HEIC geschieht das ohne
jede Prüfung, bei TIFF gilt nur die Voreinstellung von `sharp`, rund 268
Megapixel. Eine Datei kann klein sein und ausgepackt Gigabytes belegen.

**Die Texterkennung hat kein Zeitlimit.** Das Textmodell beim Zusammenfügen hat
60 Sekunden je Versuch (ADR 0278), der Aufruf der Texterkennung hat keines.
Hängt der Anbieter, wartet die Anfrage, bis der Hoster sie abbricht.

**Die Datenbank gibt je Abfrage höchstens 1000 Zeilen heraus, und sagt es
nicht.** `supabase/config.toml` setzt `max_rows = 1000`, und auf dem gehosteten
Projekt ist das die Voreinstellung. Darüber wird die Antwort ohne Fehler
gekürzt. Im Server stehen am 2026-10-06 grob 180 Abfragen, die eine Liste holen
und weder eine Grenze noch Portionen kennen. Die Belegliste sortiert
aufsteigend nach dem Anlegen; abgeschnitten würden dort also die **neuesten**
Belege und die **jüngsten** Lesungen.

## Entscheidung

1. **Die Größe wird vor dem Einlesen geprüft.** Kündigt die Anfrage eine Länge
   über der Grenze an, wird sie abgelehnt, ohne gelesen zu werden. Kündigt sie
   keine an, wird beim Lesen mitgezählt und abgebrochen, sobald die Grenze
   überschritten ist. Die Grenze bleibt 25 MiB.
2. **Jedes Bild wird angenommen und für die Anzeige verkleinert, abgelehnt wird
   nur über 100 Megapixeln.** Die Abmessungen werden gelesen, bevor das Bild
   ausgepackt wird. Die Absage kommt beim Hochladen und sagt, was zu tun ist.
3. **Ein Versuch der Texterkennung dauert höchstens 120 Sekunden.** Ein
   abgelaufener Versuch wird nicht wiederholt. Das Blatt gilt als nicht
   gelesen, und der Vermieter stößt das Lesen neu an.
4. **Keine Liste wird still abgeschnitten.** Die Verbindung zur Datenbank
   erkennt eine Antwort, die genau an der Zeilengrenze endet, und holt den Rest
   selbst in Portionen nach, in einer festen Reihenfolge. Wo sie keine feste
   Reihenfolge herstellen kann, ist das eine Absage und kein gekürztes
   Ergebnis.

## Begründung

**Warum die Größe vor dem Einlesen.** Eine Grenze, die erst nach dem Einlesen
greift, schützt die Ablage und nicht den Server. Die angekündigte Länge kostet
nichts; wer sie weglässt, wird beim Lesen gezählt.

**Warum eine Obergrenze für Bilder, obwohl alles verkleinert wird.** Lasse hat
am 2026-10-06 gefragt, ob man nicht alles annehmen und bei Bedarf komprimieren
kann. Für alles echte Material geschieht genau das: die Anzeigefassung ist ohnehin
verkleinert, das Original bleibt unberührt. Aber **verkleinern verlangt
auspacken**, und das Auspacken ist die Gefahr. Die Grenze muss deshalb vor dem
Auspacken stehen. 100 Megapixel liegen über allem, was echtes Material
erreicht: Handyfotos bis 50, ein A4-Scan mit 600 dpi rund 35, ein A3-Scan mit
600 dpi rund 70. Darüber liegen nur kaputte oder absichtlich gebaute Dateien.
Ausgepackt sind 100 Megapixel rund 400 MB, was ein Server mit 2 GB trägt.

**Warum 120 Sekunden.** Ein Blatt dauert beim Anbieter heute rund 20 Sekunden
(ADR 0278). 120 lassen langen PDFs Luft. Gesetzt, nicht gemessen; ob die Zahl
trägt, zeigt die Dauer je Aufruf, die seit ADR 0265 an jeder Lesung steht. Ein
abgelaufener Versuch wird nicht wiederholt, weil ein Anbieter, der zwei Minuten
lang nicht antwortet, beim zweiten Versuch selten schneller ist, und die
Wartezeit des Vermieters sich sonst vervielfacht.

**Warum an der Verbindung und nicht an jeder Abfrage.** Es sind rund 180
Stellen, und jede künftige müsste wieder daran denken. Genau das wird
vergessen; die heutigen 180 sind der Beweis. Alle laufen durch denselben
Client (`clientMitToken`), und dort sitzt die Regel einmal. Das hält
außerdem die Dateien anderer Sitzungen frei.

**Warum eine Absage, wo keine feste Reihenfolge herzustellen ist.** Portionen
ohne feste Reihenfolge können einen Eintrag doppelt liefern und einen anderen
gar nicht. Das wäre derselbe stille Verlust, nur seltener. Laut ist besser als
still.

## Verworfene Alternativen

**Alles annehmen und ohne Grenze komprimieren.** Siehe Begründung: das
Komprimieren selbst packt aus.

**60 Megapixel.** Zuerst vorgeschlagen. Eine 50-Megapixel-Handykamera liegt
knapp darunter, ein A3-Scan darüber. Die Grenze soll Angriffe abwehren und
nicht echte Scans; 100 tut das ebenso.

**90 Sekunden für die Texterkennung.** Zuerst vorgeschlagen, weil Einordnen,
Lesen und Zusammenfügen dann zusammen in die 300 Sekunden der Leseroute
passen. Lasse hat 120 gewählt; was daraus folgt, steht unter Folgen.

**Jede Abfrage einzeln in Portionen.** Siehe Begründung.

**Die Zeilengrenze hochsetzen.** Verschiebt die Grenze und lässt sie still.
Auf dem gehosteten Projekt ginge es zudem nur über das Dashboard, an einer
Stelle, die das Repository nicht sieht.

**Die Liste in der Oberfläche seitenweise zeigen.** Bei zehntausenden Belegen
wird das der richtige Weg sein, weil dann nicht mehr alles geladen werden
sollte. Heute ist es ein Umbau auf Nicos Seite für einen Bestand, den niemand
hat. Siehe Offene Punkte.

## Folgen

- Eine zu große Datei bekommt dieselbe Absage wie bisher (`datei_zu_gross`),
  nur bevor der Server sie liest.
- Ein Bild über 100 Megapixeln bekommt beim Hochladen eine Absage. Die
  Anzeigefassung prüft dieselbe Grenze noch einmal, weil sie auch beim ersten
  Abruf eines Blattes entsteht.
- Im ungünstigsten Fall dauert ein Anstoß der Leseroute länger als ihre 300
  Sekunden: Einordnen und Lesen je 120, das Zusammenfügen bis zu zweimal 60.
  Dann bricht der Hoster hart ab, statt dass der Server sauber absagt. Am
  Rechner unter `next dev` gibt es diese Grenze nicht.
- Die Verbindung braucht für jede Tabelle eine feste Reihenfolge. Die meisten
  haben eine Spalte `id`; für die übrigen steht der Schlüssel im Code, und ein
  Test hält die Liste gegen die Tabellen der Datenbank.
- Zwischen zwei Portionen kann ein anderer Vorgang schreiben. Ein dabei neu
  angelegter Eintrag kann fehlen; doppelt kommt keiner, weil die Reihenfolge
  fest ist.
- 2026-10-06: Berichtigung zum Kontext. Die Texterkennung hatte nicht „kein
  Zeitlimit“, wie Wunsch und Kontext sagen, sondern die Voreinstellung des SDK
  von Mistral, 300 Sekunden je Versuch (`timeoutMs || 300000` in
  `funcs/ocrProcess.ts`). Das ist so lang wie die ganze Leseroute
  (`maxDuration = 300`); deshalb brach bisher der Hoster ab und nicht der
  Server. Die 120 Sekunden senken die Grenze von 300 und führen sie nicht erst
  ein. Aufgefallen bei der Durchsicht der Code-Einreichung.
- 2026-10-06: Berichtigung zur Folge davor. Auch doppelt kann ein Eintrag
  kommen, und zwar wenn zwischen zwei Portionen vor der Stelle, an der die
  nächste beginnt, einer eingefügt wird; wird dort einer gelöscht, fehlt ein
  anderer. Beides braucht einen Schreibvorgang desselben Nutzers, während eine
  Liste von über 1000 Zeilen geladen wird.

- 2026-10-14: Ersetzt durch ADR 0361. Geändert ist nur Punkt 3: die
  Zeitgrenze gilt je Fragebogen (240 Sekunden für die Abrechnung eines
  Messdienstes), der Server hält sie mit einer eigenen Uhr, und nach einer
  Zeitüberschreitung versucht er es einmal von selbst.

## Offene Punkte

- Auf Vercel nimmt eine Funktion keine Anfrage und keine Antwort über 4,5 MB an
  (ADR 0299). Damit scheitern dort Belege lange vor den 25 MiB, und eine sehr
  lange Belegliste auch.
- Bei Beständen in den Zehntausenden sollte die Belegliste nicht mehr ganz
  geladen, sondern in der Oberfläche seitenweise gezeigt werden.
