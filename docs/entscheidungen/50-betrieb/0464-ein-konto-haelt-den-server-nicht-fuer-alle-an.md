---
id: 0464
titel: Ein Konto hält den Server nicht für alle an; Bilder bis 80 Megapixel, eine Umwandlung zur Zeit, PDFs im eigenen Arbeitsprozess mit 60 Sekunden, ein Fehlschlag wird eine Stunde nicht wiederholt, und Tagesgrenzen je Konto für Feedback, Protokoll und Dokumente
status: entschieden
datum: 2026-11-04
bereich: betrieb
betrifft:
  - lib/server/anzeige.ts
  - lib/server/anzeige-pdf.mjs
  - lib/server/blatt.ts
  - lib/server/belege.ts
  - lib/server/feedback.ts
  - lib/server/rechnung-ohne-datei.ts
  - lib/meldungen.ts
  - supabase/migrations/0150_tagesgrenzen.sql
  - supabase/migrations/0155_tagesgrenzen_zeit_vom_server.sql
  - lib/server/wiederherstellen.ts
  - .github/workflows/sicherung.yml
grundlage: []
verwandt: [0187, 0298, 0395, 0439, 0441, 0442, 0450]
ersetzt:
geprueft: entfaellt
---

## Kontext

Alle Tester teilen sich eine Maschine bei Fly mit einem Gigabyte Speicher
(ADR 0439) und eine Datenbank mit 500 MB (ADR 0450). Die
Sicherheitsdurchsicht vom 2026-11-04 (#1549) fand drei Wege, auf denen ein
einzelnes Konto beides für alle anhalten kann:

- Ein Bild bis 100 Megapixel wurde für die Anzeige ganz ausgepackt, rund
  400 MB, und mehrere konnten gleichzeitig laufen.
- PDFium zeichnete jede Seite im Hauptablauf des Servers, ohne Zeitgrenze.
  Ein präpariertes PDF hielt jede Anfrage aller Tester an. Scheiterte die
  Umwandlung, versuchte jedes Öffnen der Seite es von vorn.
- `feedback`, `protokoll` und `klickspur` begrenzten nur die Größe einer
  Zeile, Dokumente gar nichts je Konto.

Bei zehn eingeladenen Testern ist Absicht unwahrscheinlich. Ein sehr großer
Scan oder ein kaputtes PDF aus einem Fremdprogramm reicht für die ersten
beiden Wege.

## Entscheidung

1. Ein Bild darf höchstens 80 Megapixel haben (vorher 100). Ein A3-Scan mit
   600 dpi hat rund 70.
2. Höchstens eine Umwandlung für die Anzeige zur Zeit, über alle Konten.
3. Ein PDF wird in einem eigenen Arbeitsprozess gezeichnet
   (`lib/server/anzeige-pdf.mjs`). Nach 60 Sekunden wird er beendet, und das
   Blatt zeigt das Original.
4. Scheitert die Anzeige eines Blattes, wird sie eine Stunde lang nicht
   wiederholt.
5. Je Konto und Tag (deutsche Zeit) höchstens 200 Rückmeldungen, 5.000
   Zeilen im Protokoll und 500 Dokumente. Die Datenbank weist die nächste
   Zeile ab; der Vermieter liest `tagesgrenze_erreicht` aus dem Katalog.
6. Die nächtliche Sicherung meldet auch den Füllstand der Datenbank, rot ab
   70 %.

Die Zahlen in Punkt 1 und 5 sind Lasses Antworten 5a und 19 vom 2026-11-04.

## Begründung

Jeder Punkt nimmt einen der Wege aus dem Kontext und ändert für den
gewöhnlichen Vermieter nichts, was er merkt: echte Scans liegen unter der
Grenze, die Anzeige eines zweiten Uploads wartet Sekunden, und die
Tagesgrenzen liegen weit über einem Arbeitstag.

Der eigene Arbeitsprozess ist der einzige Weg zu einer echten Zeitgrenze: eine
Seite in der WebAssembly lässt sich mittendrin nicht anhalten. Mit dem Prozess
geht auch sein Speicher, der vorher nie zurückkam.

Die Tagesgrenzen stehen in der Datenbank und nicht im Server, weil ein Konto
mit seinem Zeichen auch an der Anwendung vorbei schreiben kann.

## Verworfene Alternativen

**Ein Zähler je Konto im Speicher des Servers.** Hielte nur, wer über die
Anwendung schreibt.

**Eine Grenze für die Klickspur in derselben Migration.** Die Zahl aus Antwort
5a, 20.000 Ereignisse je Tag, liegt unter einer Stunde gewöhnlicher Arbeit:
die Maus allein wird bis zu zehnmal je Sekunde festgehalten. Mit ihr bräche
die Spur nach rund einer halben Stunde ab. Siehe Offene Punkte.

## Folgen

Ein Lauf am selben Tag mit mehr als 500 Dokumenten in einem Konto, etwa ein
großer Testlauf auf der Übungsdatenbank, braucht ab jetzt ein zweites Konto
oder den nächsten Tag.

Zählen und Anlegen sind kein Vorgang. Zwei Anfragen im selben Augenblick
können die Grenze um eine Zeile überschreiten.

Der Arbeitsprozess wird zur Laufzeit aus dem Baum geladen (`process.cwd()`).
Das Abbild für Fly enthält den Baum (`Dockerfile`, `COPY . .`).

Dateien, die ein Konto mit seinem Zeichen direkt in seinen Ordner der Ablage
legt, ohne Zeile in `beleg`, zählt keine der Grenzen. Die Ablage hat 1 GB.

2026-11-11: Durchsicht vor dem Zusammenführen, Migration 0155. Die Zeit an
`feedback` und `protokoll` setzt jetzt die Datenbank: vorher zählte eine
Zeile, die mit einem alten Datum angelegt wurde, nie, und an der Anwendung
vorbei gab es keine Grenze. Eine Zeile, deren Kennung es schon gibt, ist
keine neue: Postgres ruft den Auslöser auch für ein Upsert, und
`lib/server/listenantworten.ts` speichert die Zahlungen an `beleg` so; nach
500 Dokumenten an einem Tag schlug das fehl. Ein Zurückholen an der Grenze
sagt jetzt `tagesgrenze_erreicht` statt „ließ sich nicht zurückholen“.

2026-11-11: Der Arbeitsprozess aus Punkt 3 ist ein Worker im selben Prozess
(`node:worker_threads`), kein eigener Prozess. Die Zeitgrenze hält, der
Speicher nicht: die WebAssembly von PDFium kann bis 2 GiB wachsen, die
Maschine hat 1 GB. Nach 60 Sekunden geht der Speicher mit dem Worker; davor
kann ein präpariertes PDF die Maschine noch anhalten.

2026-11-11: Weil nur eine Umwandlung zur Zeit läuft (Punkt 2) und die
Blattansicht im Altfall auf ihre wartet, verzögert ein Konto mit vielen
langsamen PDFs die erste Anzeige für alle, bis zu 60 Sekunden je PDF.

## Offene Punkte

- 2026-11-04: Eine Grenze für die Klickspur. Vorschlag statt Ereignissen:
  höchstens 20 MB je Konto und Tag, gemessen wie `klickspur_paket_begrenzt`
  in Migration 0148. Ob die Klickspur bei zehn Testern die 500 MB auch ohne
  Missbrauch füllt, ist nicht gemessen (ADR 0441, Folgen). Wartet auf Lasse.
- 2026-11-04: Eine Grenze je Konto für direkt abgelegte Dateien in der
  Ablage. Ginge über die Zugriffsregel „belege anlegen nur eigene“ auf
  `storage.objects`; nicht gebaut, weil die Höhe nicht entschieden ist.
- 2026-11-11: Rückdatieren an `beleg`. Dort setzt die Datenbank die Zeit
  nicht selbst, weil Zurückholen ein entferntes Dokument mit seinem alten
  `erstellt_am` wieder anlegt. Wer an der Anwendung vorbei Dokumente mit
  altem Datum anlegt, umgeht die Grenze von 500 weiter. Ginge mit einer
  eigenen Zählung je Konto und Tag statt der Zeitspalte.
- 2026-11-11: Speicher des PDF-Arbeitsprozesses begrenzen, etwa mit einem
  eigenen Prozess statt eines Workers (siehe Folgen). Ebenso läuft das
  Auspacken von HEIC und das Zählen der Seiten eines PDFs
  (`seitenzahl`) weiter im Hauptablauf, ohne Zeitgrenze.
- 2026-11-11: Erreicht ein Konto die 5.000 Zeilen im Protokoll, fehlen die
  Vermerke danach; Zurückholen (`lib/server/wiederherstellen.ts`) liest aus
  ihnen, ob ein Dokument nach dem Entfernen noch bearbeitet wurde.
