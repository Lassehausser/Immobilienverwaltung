---
id: 0129
titel: Belege gehen in Stücken in die Ablage, und die Oberfläche zeigt, wie weit
status: entschieden
datum: 2026-09-19
bereich: betrieb
betrifft:
  - lib/server/supabase.ts
  - lib/server/belege.ts
  - app/anbindung/http.ts
  - components/upload.tsx
grundlage:
verwandt: [0045, 0079]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-19 scheiterte das Hochladen eines Belegs auf dem Entwicklungsrechner
mit `Ablegen gescheitert: fetch failed`. Die Datei war 6,7 MB groß — ein
gewöhnliches Handyfoto einer Rechnung.

Gemessen wurde danach gegen dieselbe Übungsdatenbank, mit je einem frischen
Prozess pro Versuch:

| Größe | Ergebnis |
|---|---|
| 1,0 MB | ok |
| 2,0 MB | ok |
| 3,0 MB | ok |
| 3,4 MB | Abbruch |
| 4,0 MB | Abbruch |
| 6,7 MB | Abbruch |

Der Abbruch kam als `EPIPE`, `ECONNRESET` oder `UND_ERR_SOCKET` nach ein bis
zwei übertragenen Megabyte: die Gegenseite schließt mitten im Senden.

**Was es nicht war**, und das ist der Teil, der die Entscheidung trägt:

- Keine Grenze der Ablage. Der Bucket nimmt 25 MiB (Migration 0011), und die
  Prüfung in `nimmBelegAn` weist erst darüber ab.
- Nicht Node. Dieselben 4 MB gingen im ersten Anlauf mit `curl` durch.
- Keine feste Schwelle. Kurz darauf scheiterte auch `curl`, und ein Versuch bei
  2,5 MB gelang, der nächste nicht.

Es ist die Strecke dazwischen, und sie ist nicht zuverlässig. Eine Software für
selbstverwaltende Vermieter kann sich auf eine gute Leitung nicht verlassen:
der Vermieter sitzt zu Hause, fotografiert Rechnungen mit dem Telefon und lädt
sie über das hoch, was er hat.

Dazu kam, dass die Oberfläche in dieser Zeit nichts sagte. Sie zeigte einen
drehenden Ring und den Satz „wird hochgeladen …", eine halbe Minute lang
unverändert.

## Entscheidung

Ein Beleg geht in Stücken von einem Megabyte in die Ablage, über die
fortsetzbare Schnittstelle von Storage (tus, `/storage/v1/upload/resumable`).
Ein Stück, das abreißt, wird bis zu viermal wiederholt; wo der Server steht,
sagt er selbst, und nicht der Zähler im Client.

Die Oberfläche zeigt währenddessen den Anteil, der schon hinausgegangen ist,
und danach — für die Zeit, in der der Server ablegt — dass sie es nicht mehr
weiß.

## Begründung

Das Stück ist die Einheit, über die eine schlechte Leitung noch trägt. Bei
einem Megabyte ist in keiner Messung ein Abriss aufgetreten, und der Preis
eines verlorenen Stücks ist ein Megabyte und nicht die ganze Datei. Dieselben
6,7 MB, die in einem Zug nie ankamen, lagen so nach 9,1 s da — mit einem Abriss
unterwegs, den niemand bemerkt hat.

Der Versatz kommt nach jedem Stück vom Server zurück und wird nicht selbst
weitergezählt. Nach einem Abriss weiß nur er, wie viel wirklich angekommen ist:
ein Stück kann vollständig eingegangen und erst die Antwort darauf verloren
gegangen sein.

**Auch die kleine Datei geht diesen Weg.** Sie kostet damit eine Anfrage mehr.
Das ist der Preis dafür, dass es nur einen Weg gibt: ein zweiter, der nur bei
kleinen Dateien gegangen wird, wäre der Weg, den kein Testlauf je beim
Abreißen erwischt.

Der Balken zeigt den Weg vom Browser zum Server, nicht den vom Server in die
Ablage. Auf dem eigenen Rechner ist der erste Weg in einem Wimpernschlag vorbei
und der zweite dauert; in Betrieb ist es umgekehrt, denn dann liegt die
langsame Leitung genau dort. Deshalb steht der Balken nach dem letzten Byte
nicht auf 100 %, sondern tritt zurück: ein voller Balken über einem Vorgang,
der noch läuft, ist eine Zusage, die niemand gegeben hat.

## Verworfene Alternativen

**`tus-js-client` einbinden.** Die Bibliothek, die Supabase selbst empfiehlt.
Sie kann mehr als hier gebraucht wird (Pausieren, Fortsetzen über
Sitzungsgrenzen, Parallelität) und wäre eine neue Abhängigkeit —
freigabepflichtig nach Regel 7, und nach ADR 0005 gilt für jede Zeile, die dann
mitläuft, dass sie jemand gegenlesen müsste. Der gebrauchte Teil des Protokolls
sind drei Anfragen: anmelden, schicken, nachfragen.

**Die Grenze für Belege senken.** Drei Megabyte hätten die Messung erklärt und
den Fehler verschwinden lassen. Sie hätten aber das Handyfoto ausgeschlossen,
also genau den Beleg, um den es geht. Eine Grenze, die aus der Schwäche der
Leitung folgt und nicht aus der Sache, ist keine Regel, sondern eine
Kapitulation mit Fehlermeldung.

**Im Browser verkleinern, bevor hochgeladen wird.** Verlockend, weil es die
Datenmenge an der Wurzel angeht. Es verändert aber den Beleg, bevor ihn jemand
gesehen hat — und aus einem verkleinerten Foto liest das Modell schlechter.
Der Beleg ist das Original; was die Ablage annimmt, entscheidet die Ablage.

**Direkt aus dem Browser in die Ablage, mit einer unterschriebenen Adresse.**
Das spart den Umweg über den Server und liefert den Fortschritt frei Haus. Der
Server braucht die Bytes aber selbst: er erkennt den Medientyp an ihnen und
nicht an dem, was die Datei über sich behauptet (`sortiere`), und genau darauf
steht die Weiche vor dem Lesen. Ein zweiter Weg an ihm vorbei wäre ein zweiter
Ort, an dem dieselbe Prüfung stimmen muss.

**Einfach wiederholen, die ganze Datei.** Der billigste Eingriff. Er macht aus
einem Fehlschlag nach 2 MB zwei Fehlschläge nach 2 MB: die Leitung reißt ja
nicht zufällig am Ende, sondern verlässlich unterwegs.

## Folgen

- `Angemeldet` trägt das Token der Anfrage. Es wird gebraucht, weil der
  stückweise Weg an der Ablagebibliothek vorbei über HTTP geht und sich dort
  selbst ausweisen muss; der Client gibt es nicht wieder heraus.
- Das Ablegen wohnt in `lib/server/supabase.ts` und nicht bei den Belegen: es
  liest Adresse und öffentlichen Schlüssel, und die werden nach ADR 0045 nur im
  Schlüsselraum gelesen.
- `belegHochladen` nimmt einen Rückruf für den Fortschritt und geht deshalb
  über `XMLHttpRequest` statt über `fetch`. `fetch` meldet den Fortschritt des
  Hinauflaufens in keinem Browser.
- Ein Testlauf lädt seit dieser Entscheidung 4 MiB wirklich hoch
  (`tests/belegroute.test.ts`). Das dauert ein paar Sekunden und ist der Preis
  dafür, dass die Zusicherung über die Leitung spricht, die der Lauf hat, und
  nicht über eine gedachte.

## Offene Punkte

- 2026-09-19: Was der Balken in Betrieb zeigt, ist ungemessen. Auf dem eigenen
  Rechner ist der erste Weg zu kurz, um ihn zu beobachten — gesehen wurden 0 %,
  12 %, dann „wird abgelegt …".
- 2026-09-19: Der zweite Abschnitt bleibt stumm. Wie weit der Server mit seinen
  Stücken ist, weiß die Oberfläche nicht; dafür bräuchte es einen Rückkanal.
  Offen gelassen, bis jemand daran leidet.
- 2026-09-19: Wer die Seite während des Hochladens verlässt, verliert den
  angefangenen Platz in der Ablage. Er wird nicht aufgeräumt.
