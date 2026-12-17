---
id: 0074
titel: Die erklärte Uploadstufe steht neben der gelesenen Dokumentart, nicht an ihrer Stelle
status: entschieden
datum: 2026-09-09
bereich: datenmodell
betrifft:
  - supabase/migrations/0027_erklaerte_uploadstufe.sql
  - lib/server/belege.ts
  - app/api/belege/route.ts
  - app/anbindung/typen.ts
  - components/upload.tsx
grundlage: []
verwandt: [0002, 0015, 0037, 0040, 0045, 0051, 0056]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der geführte Upload der Einrichtung besteht seit dem 2026-09-07 aus sechs
Teilschritten. Drei davon nehmen Dateien entgegen, und jede Datei weiß dabei,
aus welchem Schritt sie kam: `Uploadart` in `app/anbindung/typen.ts` führt vier
Werte — `mietvertrag`, `betriebskostenabrechnung`, `rechnung`, `stammdaten`.
Die Ablagefläche hängt den Wert als Feld `art` an das Formular
(`app/anbindung/http.ts`).

`app/api/belege/route.ts` liest aus diesem Formular `datei` und `objekt_id`.
Das Feld `art` kommt an und wird verworfen — lautlos, weil ein Route Handler
ein unbekanntes Formularfeld nicht anfassen muss, um es loszuwerden.

Der Beleg trägt seit Migration 0019 eine Spalte `dokumentart`. Sie wird aber
nicht aus der Angabe des Nutzers gefüllt, sondern aus dem, was das Modell im
Dokument gelesen hat (`lib/server/belege.ts`). Die Aussage des Vermieters hat
heute keinen Ort.

Daraus folgt zweierlei, und beides ist im Betrieb sichtbar:

**Der geführte Upload findet seine eigenen Dateien nicht wieder.** In der
Stellung `gemischt` geht `belegHochladen` an den Server, der Uploadstand kommt
weiter aus dem Browserspeicher, weil es für ihn keine Route gibt. Die Datei
liegt also am Server und die Zuordnung zum Teilschritt im Browser. Nach einem
Neuladen ist sie weg. Das ist Issue #32, und `app/anbindung/index.ts` trägt den
Fall bereits als Kommentar: `belegEntfernen` muss deshalb an beide Hälften
gehen, sonst steht eine Datei sichtbar und nicht löschbar da.

**Die billigste Auskunft über ein Dokument bleibt ungenutzt.** Wer eine Datei
im Schritt „Mietverträge" ablegt, hat gesagt, was sie ist. Diese Angabe kostet
keinen Modellaufruf und ist da, bevor irgendetwas gelesen wurde.

## Entscheidung

Der Beleg hält die erklärte Uploadstufe in einer eigenen Spalte fest, getrennt
von der gelesenen `dokumentart`.

Die Stufe ist **Vorauswahl und nie Ergebnis**. Sie darf eingrenzen, welcher
Fragebogen gelesen wird, und sie darf nie als Dokumentart eingetragen werden.

Weichen Stufe und gelesene Art voneinander ab, **entsteht ein Befund**, der dem
Vermieter vorgelegt wird. Keine der beiden Angaben überschreibt die andere, und
der Widerspruch wird nicht still aufgelöst — in keine Richtung.

## Begründung

**Vier Stufen gegen sechzehn Arten, und die Abbildung ist nicht umkehrbar.**
Die Stufe `betriebskostenabrechnung` kann ein Messdienstpaket meinen, die
Abrechnung eines Verwalters, oder die eigene ausgehende Abrechnung an einen
Mieter. Die letzte ist nach ADR 0040 ein Sperrfach: aus ihr darf nie eine
Kostenzeile entstehen, auch wenn Beträge darauf stehen. Eine Stufe, die als
Dokumentart eingetragen würde, könnte genau diese Sperre aufheben — die
Angabe des Nutzers wäre dann eine Umgehung einer fachlichen Regel, und niemand
hätte sie als solche gewollt.

**Aussage und Lesung sind zwei verschiedene Tatsachen.** In derselben Spalte
abgelegt, ist später nicht mehr zu sagen, welche von beiden dort steht. Das ist
dasselbe Argument, mit dem `beleg_extraktion` neben dem Beleg steht: was ein
Modell geliefert hat, wird nicht mit dem vermischt, was gilt.

**Der Widerspruch ist die wertvollste Auskunft, die die beiden Angaben
zusammen geben.** Eine Datei, die im Schritt „Rechnungen" abgelegt wurde und
sich als Mahnung liest, ist genau der Fall, in dem jemand hinsehen soll. Ihn
still aufzulösen — in welche Richtung auch immer — wirft die einzige Probe weg,
die hier ohne Zusatzaufwand zu haben ist. Dieselbe Linie zieht ADR 0002 für
alles, was nach außen geht, und ADR 0015 für die Kostenartzuordnung: das
System schlägt vor, der Vermieter entscheidet.

**Der Server soll die Frage beantworten können, was zu welchem Schritt
gehört.** Solange die Zuordnung nur im Browser steht, gibt es sie einmal je
Gerät und nicht einmal je Vermieter.

## Verworfene Alternativen

**Die Stufe nur unterwegs benutzen und nicht ablegen.** Sie hätte das Lesen
steuern können und wäre danach verfallen. Billig, ohne Migration, ohne diese
Entscheidung. Verworfen, weil es den geführten Upload gespalten lässt: Datei am
Server, Zuordnung im Browser. Issue #32 bliebe unberührt, und der Kommentar in
`app/anbindung/index.ts`, der `belegEntfernen` an beide Hälften schickt, bliebe
stehen.

**Die Stufe als Notlösung in `dokumentart` eintragen, wenn das Modell nichts
liest.** Keine Migration nötig. Verworfen aus zwei Gründen: sie vermischt die
beiden Tatsachen unwiederbringlich, und sie kann das Sperrfach `eigene_abrechnung`
aufheben, indem eine erklärte `betriebskostenabrechnung` als etwas anderes
dasteht.

**Das Feld aus dem Browser entfernen.** Ehrlich gegenüber dem heutigen Zustand
und die billigste aller Varianten. Verworfen, weil die sechs Teilschritte damit
reine Anzeige würden: der Vermieter wird durch eine Gliederung geführt, die
serverseitig nirgends ankommt.

**Eine eigene Tabelle für den Uploadstand.** Sie wäre nötig, wenn an der
Zuordnung mehr hinge als ein Wert je Beleg. Heute hängt daran genau ein Wert je
Beleg. Eine Tabelle dafür wäre eine Fremdschlüsselbeziehung mit eigener
Zugriffsregel und eigenem Isolationstest für eine Angabe, die in eine Spalte
passt. → ADR 0005, keine Struktur auf Vorrat.

## Folgen

2026-09-09: Migration 0027 fügt `beleg.erklaerte_art` hinzu, mit einer Regel
über die vier Werte. Keine neue Tabelle, also keine neue Policy und kein neuer
Isolationstest — die Zugriffsregeln von `beleg` gelten unverändert für die
Spalte. Regel 6 ist damit erfüllt, ohne dass etwas dazukommt.

2026-09-09: `app/api/belege/route.ts` muss das Feld ab jetzt **prüfen**. Ein
unbekannter Wert wird abgewiesen und nicht übergangen. Ein Formularfeld
stillschweigend zu ignorieren ist genau der Zustand, den diese Entscheidung
beendet; ihn für ungültige Werte fortzusetzen hieße, ihn zur Hälfte zu
behalten.

2026-09-09: Die vier Werte der Oberfläche stehen ab jetzt in der Datenbank. Sie
wachsen mit dem geführten Upload und nicht mit dem Feldverzeichnis; die beiden
Listen sind ausdrücklich nicht dieselbe und werden es nicht.

2026-09-09: Die Listen des Uploadstands (`mietvertraege`, `abrechnungen`,
`rechnungen`, `stammdaten`) werden aus den Belegzeilen ableitbar. Issue #32 ist
damit zur Hälfte beantwortet — die Dateien finden zurück in ihren Schritt.

2026-09-09: Welcher Fragebogen aus Stufe und Einordnung folgt, entscheidet
`stelleWeiche()` in `lib/beleg/weiche.ts`, nicht diese Spalte. Bei einem
Widerspruch wird nach der **Einordnung** gelesen und nicht nach der Stufe; die
Stufe wählt nur vor. Die Spalte hält fest, was der Vermieter gesagt hat, damit
der Widerspruch überhaupt benennbar bleibt.

2026-09-09: `sonstiges` und `unlesbar` sind kein Widerspruch zur Stufe. Sie
behaupten nichts über die Art, sondern geben zu, keine gefunden zu haben. Ein
Befund entsteht nur, wenn zwei Aussagen dastehen und einander widersprechen.

2026-09-09: Die vier Stufen stehen dadurch an zwei Orten im Baum — in
`app/anbindung/typen.ts` für die Oberfläche und in `lib/beleg/weiche.ts` für
den Kern, weil `lib/` nichts aus `app/` importiert. Ein Test hält die Listen
gegeneinander. Eine fünfte Stufe ist deshalb immer eine Änderung an drei
Stellen: beide Listen und die Regel der Migration.

## Offene Punkte

2026-09-09: `opt_in` und `bestaetigt_am` des Uploadstands sind Angaben je
Nutzer und nicht je Beleg. Sie haben weiterhin keinen Ort. Issue #32 bleibt
deshalb offen, auch wenn die Dateilisten stehen.

2026-09-09: An welcher Stelle der Oberfläche der Befund erscheint, der bei
einem Widerspruch entsteht. Diese Entscheidung sagt, dass es ihn gibt, nicht wo
er steht.
