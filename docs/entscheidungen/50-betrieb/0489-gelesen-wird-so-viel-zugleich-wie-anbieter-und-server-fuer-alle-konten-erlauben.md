---
id: 0489
titel: Gelesen wird so viel zugleich, wie die Grenzen des Anbieters für alle Konten und der Speicher des Servers erlauben, kein Konto bekommt mehr als die Hälfte, solange ein anderes wartet, nach einer Absage wird langsamer gelesen, das Lesen beginnt von selbst, wenn nichts mehr kommt, und jeder Lauf misst seine Minuten je zehn Blätter
status: entschieden
datum: 2026-11-11
bereich: betrieb
betrifft:
  - lib/beleg/lesetakt.ts
  - lib/server/lesetakt.ts
  - lib/server/lesen.ts
  - lib/server/modell.ts
  - lib/server/vormerkung.ts
  - lib/server/upload.ts
  - lib/beleg/restzeit.ts
  - lib/beleg/lesezustand.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - app/api/belege/route.ts
  - app/api/einrichtung/upload/abschluss/route.ts
  - app/api/einrichtung/upload/lesestand/route.ts
  - app/api/einrichtung/abschluss/route.ts
grundlage: []
verwandt: [0080, 0265, 0311, 0326, 0361, 0362, 0420, 0439, 0464]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-11-10 hat Lasse 128 Fotos echter Unterlagen in einem Stapel auf
„Objekt anlegen“ hochgeladen (#1647). Vom Klick auf „Unterlagen lesen lassen“
bis zum letzten gelesenen Blatt vergingen 22,5 Minuten, mit dem Zusammenfügen
24. Notiz 4: „das auslesen hat lange gedauert. Eigentlich zu lange.“

Woran es lag, steht an den gespeicherten Aufrufen (ADR 0265):

- Gelesen wurden höchstens **vier Blätter zugleich**, die Zahl `GLEICHZEITIG`
  aus ADR 0311, Punkt 2. Sie hieß dort selbst „ein Startwert“ und ist nie
  gemessen worden. Sie galt je Station und Konto; eine Grenze für alle Konten
  zusammen gab es nicht. Zehn Konten hätten mit bis zu vierzig Aufrufen
  zugleich gelesen.
- **Die Grenzen des Anbieters bremsten nicht.** Der ganze Stapel passt in eine
  Minute Kontingent: 256 von 1.250 Seiten der Texterkennung, 317.730 von
  500.000 Tokens des Textmodells. Gebremst haben die Dauer der einzelnen
  Aufrufe (im Mittel 18 Sekunden bei der Texterkennung) und die Vier.
- **Gelesen wurde erst nach einem Klick**, gut eine Minute nach dem letzten
  Hochladen. Notiz 2: „Funktion anklicken dass keine dokumente merh
  nachkommen. D.h. wenn alle Dokumente hochgeladen sidn geht es automatisch zum
  auslesen ohne dass man auslesen klicken muss“.
- **Ein Blatt blieb ungelesen**, zweimal an der Zeitgrenze von 120 Sekunden
  gescheitert, und die Seite hat es nicht gesagt (B1).

Lasse hat am 2026-11-10 und 2026-11-11 entschieden: so schnell wie möglich
(„Maximum rausholen“), eine Obergrenze für alle Konten zusammen aus den
Grenzen des Anbieters, als Einstellung an einer Stelle; kein Konto bekommt mehr
als die Hälfte, solange ein anderes wartet (Lasse: „ja“); bei Absagen
langsamer werden; das Lesen startet von selbst; Ungelesenes wird mit Namen
genannt; gemessen wird je zehn Blätter, Soll höchstens 1,7 Minuten. Die
Grenzen aus der Konsole des Anbieters vom 2026-11-10: Textmodell
`mistral-medium-latest` 500.000 Tokens je Minute und 16,67 Anfragen je
Sekunde, Texterkennung 1.250 Seiten je Minute, eine Datei höchstens 100 MB.

#659 (fünf Maßnahmen für das Tempo, messen vorher und nachher) geht in #1647
auf; seine Messung ist die Messung dieser Entscheidung.

## Entscheidung

1. **Die Grenzen des Anbieters stehen an einer Stelle und gelten für alle
   Konten zusammen** (`GRENZEN_DES_ANBIETERS`, lib/beleg/lesetakt.ts). Jeder
   Aufruf beim Anbieter geht erst, wenn er hineinpasst: Seiten je Minute bei
   der Texterkennung, Tokens je Minute und Anfragen je Sekunde beim
   Textmodell. Gezählt wird vorab mit den Seiten der Datei oder einer
   Schätzung der Tokens, danach mit dem, was der Anbieter berechnet hat. „Alle
   Konten zusammen“ heißt: über alle Konten dieses Server-Prozesses.
2. **Der Server begrenzt selbst, was er im Speicher trägt**
   (`GRENZEN_DES_SERVERS`): höchstens 32 Blätter und 48 MiB an Dateien
   zugleich, über alle Konten. Ein Blatt hält einen Platz für die Dauer eines
   Versuchs; zwischen zwei Versuchen hält es keinen. Genommen wird ein Blatt
   (`lesen_seit`, ADR 0311, Punkt 4) erst, wenn es einen Platz hat. Hängt ein
   Versuch länger als zehn Minuten, gibt der Takt den Platz von selbst zurück
   und schreibt es ins Serverprotokoll.
3. **Kein Konto bekommt mehr als die Hälfte der Plätze, solange ein anderes
   wartet.** Wartet keines, darf ein Konto alle nutzen. Ein frei werdender
   Platz geht an das wartende Konto mit den wenigsten Plätzen, bei gleich
   vielen an den älteren Wunsch. Ein Konto, das schon mehr als die Hälfte hält,
   behält sie; es bekommt nur keinen neuen.
4. **Nach einer Absage wegen der Grenze (429) wird langsamer gelesen.** Die
   Zahl der Plätze halbiert sich, für dieselbe Ursache höchstens einmal in zehn
   Sekunden, und neue Aufrufe derselben Art warten, so lange der Anbieter es
   sagt (`Retry-After`, sonst zwei Sekunden, höchstens eine Minute). Nach einer
   halben Minute ohne Absage wächst die Zahl je gelungenem Aufruf um eins. Die
   Wiederholungen aus ADR 0311 bleiben; ein Blatt, dessen Reihe trotzdem
   scheitert, ist aufgegeben und wird genannt (Punkt 7), nie still liegen
   gelassen.
5. **Das Lesen beginnt von selbst, wenn der Vermieter sagt, dass keine
   Dokumente mehr kommen, und das Hochladen fertig ist.** Die Oberfläche sagt
   es dem Server mit `sobald_hochgeladen` beim Abschicken der Station. Ist kein
   Hochladen dieses Kontos im Gang und hat die Station ein neu angekommenes,
   noch nie gelesenes Blatt, schickt der Server sofort ab; sonst merkt er sie
   vor und schickt sie ab, sobald das letzte Hochladen fertig ist und 20
   Sekunden lang keines mehr läuft oder endet; ein Hochladen, das nach fünf
   Minuten nicht zu Ende gemeldet ist, zählt nicht mehr. Scheitert das
   Abschicken, bleibt die Vormerkung stehen, und der nächste Abruf des
   Lesestands versucht es noch einmal. Die Wiederaufnahme beim Abruf des
   Lesestands (ADR 0311, Punkt 5) liest nur Blätter, die vor dem letzten
   Abschicken der Station ankamen oder schon einen Leseversuch hatten, und
   solange hochgeladen wird oder eben wurde, gar nichts; eine nachgeschickte
   Datei liest erst das nächste Abschicken. Das Abschicken bleibt die
   Handlung, die das Lesen freigibt (ADR 0080); nur ein Klick löst es nicht
   mehr aus.
6. **Jeder Lauf misst sich.** Ist ein Lauf einer Station gelesen, steht im
   Protokoll (`stapel.gelesen`), wie viele Blätter er gelesen hat, welche nicht,
   wann er angestoßen wurde, wann sein letztes Blatt fertig war und wie viele
   Minuten je zehn Blätter das sind. Gemessen wird vom Anstoß bis zum letzten
   fertigen Blatt, gelesen oder aufgegeben, ohne Zusammenfügen. **Soll:
   höchstens 1,7 Minuten je zehn Blätter.**
7. **Ungelesenes wird mit Namen genannt.** Der Lesestand der Station nennt
   jedes aufgegebene Blatt mit dem Namen, den die Liste der Dokumente zeigt
   (`nicht_lesbar_dokumente`, ADR 0420), und die Messung aus Punkt 6 nennt es
   ebenfalls. Die Zusammenfassung auf „Objekt anlegen“ sagt daraus „1 Dokument
   nicht gelesen“.
8. **Die Restzeit passt zum neuen Tempo.** Sie misst den Durchsatz ab dem
   Beginn dieses Laufs, nicht ab dem ersten Abschicken der Station (ADR 0080
   zählt das erste Mal), und nennt eine Zahl erst nach einer vollen Runde: so
   vielen fertigen Blättern, wie das Konto gerade zugleich lesen kann (nach
   Plätzen und Bytes), höchstens der Hälfte der Blätter des Laufs, mindestens
   vier (ADR 0326, Punkt 4).

## Begründung

**Die Grenzen des Anbieters allein wären zu viel.** Ein Foto ist eine Seite,
ein Aufruf der Texterkennung dauert im Mittel 18 Sekunden: 1.250 Seiten je
Minute ließen rund dreihundert Fotos zugleich zu. Jedes davon liegt beim
Lesen mit seiner Textform im Speicher, zusammen rund das Vierfache der Datei.
Die Maschine bei Fly hat ein Gigabyte für alle Tester (fly.toml, ADR 0439),
und ADR 0464 hat schon die Umwandlung der Anzeigefassung deshalb auf eine zur
Zeit begrenzt. Die eigene Grenze nach Bytes und nicht nur nach Blättern, weil
eine Datei bis 25 MiB groß sein darf: 32 solche wären 800 MiB.

**Vierzehn bis neunzehn zugleich reichen fürs Soll mit Abstand.** Der
nachgebaute Lauf (Folgen) braucht 0,62 Minuten je zehn Blätter statt 1,76.
Mehr zugleich holt wenig mehr: dann bestimmt das längste Blatt die Dauer, am
2026-11-10 ein Blatt mit zwei Zeitüberschreitungen und knapp fünf Minuten.

**Die Hälfte je Konto ist einfach und fair genug für die Testphase.** Mit zwei
Konten bekommt jedes die Hälfte; mit mehr verteilt die Regel „das Konto mit den
wenigsten zuerst“ den Rest. Eine genauere Verteilung will Lasse beim
Verkaufsstart ansehen (Offene Punkte).

**Die Plätze je Versuch und nicht je Reihe**, weil ein Blatt nur während des
Versuchs seine Datei im Speicher hat. Hielte es seinen Platz über die Pausen
von 30, 60 und 120 Sekunden, säßen gescheiterte Blätter auf Plätzen, die
andere bräuchten.

**Langsamer werden statt fest bleiben**, weil eine Absage sagt, dass irgendeine
Grenze erreicht ist, auch eine, die wir nicht kennen: ein zweiter Prozess, ein
Messskript, eine Grenze des Anbieters, die nicht in der Konsole steht.
Halbieren und langsam wieder wachsen findet die Grenze, ohne sie kennen zu
müssen.

**Die Vormerkung am Server**, weil das Abschicken eine Handlung am Server ist
(ADR 0080) und die Oberfläche dafür keinen zweiten Weg braucht. Die 20
Sekunden decken die Pause zwischen zwei Dateien: die Oberfläche lädt drei
zugleich und beginnt die nächste, sobald eine fertig ist, und bei schlechtem
Netz dauert der Beginn der nächsten länger als einen Augenblick.

**Die Messung im Protokoll**, weil die Nachmessung sonst wieder aus den Aufrufen
der Lesungen nachgebaut werden müsste, wie für dieses Issue. Eine Zahl je Lauf
macht das Soll prüfbar.

## Verworfene Alternativen

**Eine höhere feste Zahl je Konto**, etwa dreißig. Sie gälte nicht für alle
Konten zusammen: zehn Konten hätten dreihundert zugleich, und der Speicher
wäre die Grenze, an der der Server stehen bleibt.

**Nur die Grenzen des Anbieters, ohne eigene Grenze.** Siehe Begründung: bei
Fotos rund dreihundert zugleich, mehr als die Maschine trägt.

**Die Hälfte je Konto an jedem Aufruf statt an den Plätzen**, mit dem Konto
im Zusammenhang der Anfrage. Ein Blatt hält seine Datei über drei Aufrufe;
gerecht verteilt werden muss, wer Speicher hält, und das ist das Blatt.

**Ein gemeinsamer Zähler in der Datenbank** für mehrere Prozesse. Es läuft
eine Maschine (ADR 0439), und eine Datenbankfunktion dafür wäre gegen
ADR 0005. Offener Punkt, sobald es zwei werden.

**Beim Hochladen lesen** (#659, Maßnahme 3). Lasse will, dass der Vermieter
sagt, wann nichts mehr kommt; gelesen und bezahlt wird erst danach (ADR 0080).

**Den Haken nur in der Oberfläche**: der Browser schickt ab, wenn seine
Schlange leer ist. Das geht mit dem bisherigen Abschicken ohnehin weiter. Am
Server liegt die Entscheidung, wann „fertig“ ist, an derselben Stelle wie das
Abschicken, und die Oberfläche muss nicht wissen, welche Uploads ein anderer
Reiter desselben Kontos noch hat.

**Lange Dokumentarten länger lesen lassen oder teilen, Einordnung und
Fragebogen nicht hintereinander** (Lösungsvorschlag 3 und 5 in #1647). Für das
Soll nicht nötig (Folgen); nach der Nachmessung zu entscheiden.

## Folgen

2026-11-11: Gebaut. Die Planung ist rein (`lib/beleg/lesetakt.ts`: Fenster,
Plätze, Drossel), der Takt des Prozesses steht in `lib/server/lesetakt.ts`.
Jeder Aufruf in `lib/server/modell.ts` geht vor jedem Versuch durch den Takt;
die Signaturen von `artaufruf` und `frageTextmodell` sind unverändert.
`lib/server/lesen.ts` liest eine Station mit allen Plätzen, die der Takt gibt
(`liesAlle`), das Nachlesen ebenso (`liesNach`), und ein einzelner Anstoß der
Oberfläche nimmt seinen Platz im Versuch. `GLEICHZEITIG` aus
`lib/beleg/lesezustand.ts` ist entfernt.

2026-11-11: Ein Aufruf nennt an der Lesung, wie lange er vor dem Takt gewartet
hat (`gewartet_ms`, ADR 0265); `am` ist der Beginn nach dem ersten Warten,
`dauer_ms` zählt das Warten nicht mit. So bleibt die Dauer beim Anbieter
messbar.

2026-11-11: **Gemessen vorher**, am Lauf vom 2026-11-10 (Protokoll, Lesungen
samt der später entfernten aus `verlauf`): Klick auf „Unterlagen lesen lassen“
11:37:43,9 UTC (`upload.stufe_abgeschlossen`), letztes Blatt fertig 12:00:14,6
UTC (`beleg.gelesen`), 128 Blätter, davon eines aufgegeben um 11:51:57.
Rechnung: 22 Minuten 30,6 Sekunden sind 22,51 Minuten, durch 12,8 sind das
**1,76 Minuten je zehn Blätter**. Das Soll 1,7 aus #1647 ist dieselbe Messung,
gerundet aus „22 Minuten für 127 Blätter“. Bis zum Zusammenfügen (12:01:50)
waren es 24,1 Minuten, 1,88 je zehn. Höchstens vier Aufrufe zugleich, keine
Absage 429, 374 Aufrufe an den erhaltenen Lesungen, zusammen 5.024 Sekunden
beim Anbieter über 131 Versuche.

2026-11-11: **Nachgebaut, nicht gemessen**: die Probe in
`lib/server/__tests__/lesetakt.test.ts` liest die 128 Blätter mit dem echten
Takt gegen einen Lesedienst, der jeden Aufruf so lange braucht wie am
2026-11-10 gemessen (`lauf-2026-11-10-aufrufe.json`, ohne Namen und Inhalte).
Was zwischen den Aufrufen eines Versuchs vergeht (Datei holen, Datenbank),
steht dort als feste Nebenzeit von 2,55 Sekunden je Versuch, so gewählt, dass
der Nachbau mit vier Plätzen die gemessenen 22,51 Minuten trifft. Mit dem
neuen Takt: **7,95 Minuten, 0,62 Minuten je zehn Blätter**, höchstens 19
Blätter zugleich (die 48 MiB begrenzen, nicht der Anbieter), höchstens 89
Seiten in einer Minute; mit vierfacher Nebenzeit 0,70. Angenommen, nicht
gemessen: ein Aufruf dauert beim Anbieter gleich lange, ob vier oder zwanzig
zugleich laufen, und keiner wird abgesagt. Über die Hälfte der Zeit bestimmt
das eine Blatt mit zwei Zeitüberschreitungen (knapp fünf Minuten).

2026-11-11: **So wird im nächsten Testlauf nachgemessen** (#659): im Protokoll
der Vermerk `stapel.gelesen` der Station, Feld `minuten_je_10`, gegen das Soll
1,7; `nicht_gelesen` gegen die Zusammenfassung auf dem Bildschirm. Die größte
Gleichzeitigkeit und das Warten am Takt aus `beleg_extraktion.aufrufe`
(`am`, `dauer_ms`, `gewartet_ms`), Absagen als `zustand` 429 dort und im
Serverprotokoll. Ob die Annahme oben hält, zeigt der Vergleich der
Aufrufdauern mit denen vom 2026-11-10.

2026-11-11: Nach der ersten Durchsicht: 20 statt drei Sekunden nach dem
letzten Hochladen, keine Wiederaufnahme beim Abruf, solange hochgeladen wird
oder eben wurde (`nimmLesenWiederAufNachDemHochladen`, in den Routen des
Lesestands und des Einrichtungsstands), eine gescheiterte Vormerkung steht
wieder da, ein Platz geht nach fünf Minuten von selbst zurück, und die Runde
der Restzeit ist auf die Hälfte des Laufs und auf die Bytes gedeckelt.

2026-11-12: Nach der zweiten Durchsicht: die Wiederaufnahme liest nur, was
vor dem letzten Abschicken ankam oder schon versucht wurde (das erste
Abschicken aus `upload_abschluss`, jedes weitere aus dem Speicher); hat das
Konto in den 20 Sekunden noch einmal hochgeladen, schickt erst der Wecker
dieses letzten Hochladens ab; laufende Uploads tragen ihren Beginn und zählen
nach fünf Minuten nicht mehr; eine wieder eingetragene Vormerkung versucht
der Abruf des Lesestands erneut; ein Platz geht nach zehn statt fünf Minuten
von selbst zurück, weil ein Anstoß des Nachlesens bis zu drei Blätter zu je
120 Sekunden liest.

2026-11-11: Für ADR 0362, Punkt 1, und den dort fortgeltenden Punkt 2 aus
ADR 0311 gilt statt „bis zu vier zugleich“ Punkt 2 und 3 hier; vermerkt an
ADR 0362. Das Abschicken von selbst ist an ADR 0080 vermerkt.

## Offene Punkte

- 2026-11-11: Die Verteilung je Konto, wenn die Testphase vorbei ist und der
  Verkauf beginnt. Lasse: „das will ich mir nochmal genauer anschauen wenn wir
  raus aus der testphase sind“.
- 2026-11-11: Laufen mehrere Prozesse, zählt jeder für sich, und zusammen
  können sie die Grenze des Anbieters überschreiten; die Absage fängt es auf
  (Punkt 4). Einen gemeinsamen Zähler gibt es nicht. Die Messskripte unter
  `scripts/` rufen den Anbieter ebenfalls am Takt vorbei.
- 2026-11-11: 32 Blätter und 48 MiB sind gesetzt, nicht gemessen. Den Speicher
  der Maschine bei Fly unter einem großen Stapel messen und die Bytes danach
  stellen.
- 2026-11-11: Ob der Anbieter bei zwanzig Aufrufen zugleich je Aufruf so
  schnell bleibt wie bei vier, ist ungemessen; die Nachmessung zeigt es.
- 2026-11-11: Lösungsvorschlag 3 (lange Dokumentarten länger oder geteilt) und
  5 (Einordnung und Fragebogen nicht hintereinander) aus #1647 sind nicht
  gebaut; nach der Nachmessung entscheiden. Vorschlag 4 (Fragebogen schlanker)
  kommt nach Strang A.
- 2026-11-11: Die Vormerkung aus Punkt 5 steht im Speicher. Startet der Server
  zwischen Haken und letztem Hochladen neu, ist sie weg, und die Station steht
  nicht als abgeschickt da.
- 2026-11-12: Startet der Server neu, während er einen nachgeschickten Stapel
  liest, weiß er nur noch vom ersten Abschicken der Station
  (`upload_abschluss`). Blätter dieses Stapels, die noch keinen Leseversuch
  hatten, nimmt die Wiederaufnahme dann nicht auf; sie warten auf das nächste
  Abschicken oder eine neue Vormerkung.
- 2026-11-11: Die Uploads je Konto zählt der Server nur über
  `POST /api/belege`; ein Hochladen auf anderem Weg hält die Vormerkung nicht
  an.
