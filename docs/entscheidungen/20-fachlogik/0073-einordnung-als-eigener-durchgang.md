---
id: 0073
titel: Die Einordnung ist ein eigener Durchgang, und eine Weiche schickt das Blatt an seinen Fragebogen
status: entschieden
datum: 2026-09-09
bereich: fachlogik
betrifft:
  - lib/beleg/weiche.ts
  - lib/beleg/einordnung-schema.json
  - lib/beleg/schemata.ts
  - lib/server/modell.ts
  - scripts/messe-extraktion.mjs
grundlage: []
verwandt: [0002, 0015, 0037, 0040, 0042, 0050, 0056, 0072]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bis heute gab es einen Fragebogen für alles: `rechnung-schema.json`. Seine
erste Frage war „was für ein Dokument ist das", und danach fragte er nach
Lieferant, Rechnungsnummer und Beträgen. Jedes Blatt lief hindurch — auch das
Wartungsprotokoll, das nie einen Betrag trägt, und der Mietvertrag, der keine
Rechnungsnummer hat.

Das trug, solange es einen Fragebogen gab. Inzwischen sind es drei: das
Messdienstpaket hat seit ADR 0056 ein eigenes Schema, der Mietvertrag seit
ADR 0072. Die Einordnung gehört damit keinem von ihnen mehr, sitzt aber in
einem.

Dazu kommt eine zweite Quelle, die es seit dem Zusammenzug der Repositories
gibt und die niemand benutzt: die **Uploadstufe**. Die Einrichtung führt den
Nutzer durch getrennte Ablagen — Mietverträge, Betriebskostenabrechnungen,
Rechnungen, Unterlagen zum Haus. Die Oberfläche hängt die Stufe als Feld `art`
ans Formular. `app/api/belege/route.ts` liest sie nicht: die Route holt genau
`datei` und `objekt_id` aus dem Formular. Der Nutzer sagt also bereits, was
kommt, und niemand hört zu.

## Entscheidung

Die Einordnung läuft als **eigener Durchgang** mit
`lib/beleg/einordnung-schema.json`. Dieses Schema fragt drei Dinge ab — die
Dokumentart, die wörtliche Stelle, an der sie zu erkennen war, und eine
Anmerkung — und **keinen einzigen Wert**.

Danach entscheidet `lib/beleg/weiche.ts`, welcher Fragebogen das Blatt liest.
Der Modellaufruf bekommt den Fragebogen seit dieser Entscheidung als Parameter;
vorher stand er in `lib/server/modell.ts` fest importiert.

Für das Zusammenspiel mit der Uploadstufe gelten drei Sätze:

1. **Die Stufe grenzt ein, sie bestimmt nicht.** Vier Stufen stehen sechzehn
   Dokumentarten gegenüber, und die Zuordnung ist in beide Richtungen
   mehrdeutig.
2. **Die Einordnung bestimmt**, welcher Fragebogen liest — sie urteilt über
   dieses eine Blatt, die Stufe über einen Stapel.
3. **Ein Widerspruch wird nicht still aufgelöst**, in keine Richtung. Er wird
   ein Befund und geht an den Vermieter.

`sonstiges` und `unlesbar` widersprechen der Stufe nie. Sie sind keine
Behauptung über die Art, sondern das Eingeständnis, keine gefunden zu haben.

## Begründung

**Warum die Einordnung heraus muss.** Ein Fragebogen mit den Feldern aller
sechzehn Arten wäre riesig, und die Messung vom 2026-09-02 sagt das Gegenteil
von dem, was man erwartet: das Modell liest aus kleinen, flachen Schemata
besser als aus großen, verschachtelten. Der Schemawechsel hat die
Verankerungsquote um acht Prozentpunkte gehoben, gerade weil er die Fragen
präziser und nicht mehr gemacht hat. Wächst die Zahl der Arten, ist das
Zusammenlegen der falsche Weg.

**Warum die Beschreibung der Dokumentart wörtlich übernommen wird.** Sie ist an
124 Aufnahmen gemessen — `sonstiges` fiel von 32 auf 10, `unlesbar` von 11 auf
6. Zwei Fassungen desselben Textes laufen auseinander, und die schlechtere
merkt niemand. Ein Test hält beide Dateien byteweise gegeneinander.

**Warum die Stufe nicht einfach die Art setzt.** „Betriebskostenabrechnung" als
Stufe kann drei fachlich verschiedene Blätter meinen: das Abrechnungspaket
eines Messdienstes, die Abrechnung eines Verwalters an den Vermieter, und die
eigene ausgehende an einen Mieter. Das letzte ist ein Sperrfach nach ADR 0040,
aus dem nie eine Kostenzeile entstehen darf. Eine Stufe, die die Art setzt,
würde genau diesen Unterschied einebnen.

**Warum der Widerspruch nach oben geht.** Weil keine der beiden Seiten sicher
recht hat. Der Nutzer kann eine Datei in die falsche Ablage gelegt haben, und
die Einordnung kann danebenliegen. Das still in eine Richtung aufzulösen hieße,
eine Entscheidung zu treffen, für die die Grundlage fehlt — dieselbe Linie wie
bei der Kostenartzuordnung in ADR 0015 und beim Pflichtschritt aus ADR 0002.

**Warum trotzdem nach der Einordnung gelesen wird und nicht nach der Stufe.**
Weil die Einordnung das Blatt gesehen hat und die Stufe nur den Stapel. Der
Befund geht mit, aber das Lesen richtet sich nach dem, was dasteht.

## Verworfene Alternativen

**Bei einem Fragebogen bleiben und ihn wachsen lassen.** Kostet keinen zweiten
Aufruf und ist gebaut. Ausgefallen an der Messung: flache, kleine Schemata
werden besser gelesen, und mit jeder neuen Art würde dieses größer.

**Die Stufe wählt den Fragebogen direkt, ohne Einordnungsdurchgang.** Der
billigste Weg — ein Aufruf statt zwei —, und die Gegenprobe wäre die erste
Frage des jeweiligen Fragebogens, die es ohnehin gibt. Ausgefallen als
Entscheidung des Gründers: die Vorfilterung sei da, aber es schade nicht, sie
gegenzuprüfen. Bleibt als Ausweichpfad, falls die Kosten je Blatt einmal ins
Gewicht fallen.

**Die Einordnung aus der Stufe ableiten, wo sie eindeutig ist.** Also bei
„Mietverträge" gar nicht fragen. Ausgefallen am selben Argument wie oben, und
zusätzlich daran, dass gerade der eindeutige Fall der gefährliche ist: wer
zwanzig Verträge hochlädt und eine Nebenkostenabrechnung dazwischen hat, findet
sie nur, wenn hingesehen wird.

**Den Widerspruch zugunsten der Stufe auflösen.** Der Nutzer weiß, was er
hochlädt. Ausgefallen, weil er es je Stapel weiß und nicht je Blatt, und weil
ein falsch einsortierter Beleg damit unsichtbar würde.

## Folgen

**Ein Blatt kostet jetzt zwei Modellaufrufe statt einem.** Bei rund einem
halben Cent je Aufruf und dem Bedarf von drei Objekten ist das Rauschen; die
Messung vom 2026-09-02 nennt 124 Aufrufe für 62 US-Cent. Bei einem Blatt, das
nichts hergibt — `sonstiges`, `unlesbar`, und die Sperrfächer ohne Feldliste —
bleibt es bei einem: die Weiche gibt dort keinen zweiten Fragebogen aus.

**Die Messstrecke misst ab jetzt eine andere Form, als sie gemessen hat.** Die
90,5 Prozent Verankerungsquote und die Trefferquote der Dokumentarten stammen
aus dem Lauf mit dem zusammengelegten Schema. Ob die Einordnung allein genauso
gut trifft, ist **nicht gemessen**. Siehe Offene Punkte.

2026-09-09: **Nachgemessen, siehe Offene Punkte.** Für die Einordnung gilt der
Satz oben nicht mehr; für die Verankerungsquote steht die Messung weiterhin
aus. Sie hängt am zweiten Durchgang und nicht am ersten.

**Eine neue Dokumentart mit eigenem Fragebogen kommt an drei Stellen dazu**: die
Schemadatei, der Eintrag in `lib/beleg/schemata.ts` und `schemaFuer` in
`lib/beleg/weiche.ts`. Ein Test hält fest, dass keine der drei vergessen wird.

**Die Uploadstufen stehen zweimal im Baum**, in `app/anbindung/typen.ts` und in
`lib/beleg/weiche.ts`. Das ist Absicht: `lib/` importiert nichts aus `app/`,
die Abhängigkeit zeigt vom Rand zum Kern. Ein Test darf beides importieren und
hält die Listen gegeneinander.

**Die Weiche ist gebaut und noch nicht eingehängt.** `verarbeiteBeleg` ruft das
Modell weiterhin fest mit dem Rechnungsschema, damit die Kette unverändert
läuft, solange die Naht zu `lib/server/belege.ts` abgestimmt wird. Siehe Offene
Punkte.

2026-09-09: **Eingehängt.** `verarbeiteBeleg` nimmt die Uploadstufe als vierten
Parameter, fragt zuerst die Einordnung und danach den Fragebogen, den die Weiche
nennt. Eine E-Rechnung überspringt den ersten Durchgang: dass sie eine Rechnung
ist, steht im eingebetteten XML und muss nicht geraten werden. `Verarbeitung`
trägt dafür vier neue Felder — `einordnung`, `weiche`, `messdienst`,
`mietvertrag` —, und `Herkunft` einen neuen Wert `nur-eingeordnet` für das
Blatt, das erkannt und dabei belassen wird. `lib/vertrag.ts` führt ihn mit; die
Zusage `HerkunftWieImBelegweg` hält beide Listen zusammen und hat die Änderung
sofort gemeldet.

2026-09-09: **`geprueft` ist null, wenn ein eigener Fragebogen gelesen hat.**
Ein Messdienstpaket landet in `messdienst`, ein Mietvertrag in `mietvertrag`.
Wer nur `geprueft` auswertet, sieht bei genau diesen beiden Arten nichts — und
das sind die, auf die es ankommt.

Gemeldet aus der Nebensitzung, die den Belegupload baut: `lib/server/belege.ts`
leitet den Status aus `vorschlag` ab, und der kam bisher aus `geprueft`. Ein
Messdienstpaket wird damit erstmals richtig gelesen und sieht danach aus wie
eines, bei dem etwas schiefging. Vorher stand dort ein Rechnungsvorschlag, der
fachlich falsch war und wenigstens „gelesen" ergab.

Für die Beträge ist null die richtige Antwort: ein Messdienstpaket trägt nach
ADR 0040 keinen Endbetrag, und ein Mietvertrag ist ein Sperrfach. Für
`ocr_konfidenz` ist sie es nicht — beide Prüfergebnisse tragen eine Konfidenz
aus derselben `konfidenzAus()`, und beim Messdienstpaket steht dahinter die
stärkste Gegenrechnung im Haus.
- 2026-10-07: Satz 2 („Die Einordnung bestimmt“) gilt seit ADR 0321 für das
  Urteil eines Textmodells über den gelesenen Text; die Einordnung dieses
  Durchgangs läuft weiter, liefert den Text, wird festgehalten und gilt nur
  noch, wenn das Textmodell ausfällt. Die Sätze 1 und 3 bleiben.

## Offene Punkte

2026-09-09: **Ob die Einordnung allein so gut trifft wie im Verbund.** Die
Vermutung, die dagegen spricht: im alten Schema suchte das Modell beim Lesen
gleichzeitig nach Lieferant, Betrag und Positionen, und keinen zu finden ist
selbst ein Hinweis. Ein Durchgang, der nur fragt „was ist das", verliert diese
Nebenbeobachtung. Zu messen an den 124 abgelegten Antworten, bevor der Umbau in
Betrieb geht — das Material liegt, die Messung kostet nichts.

2026-09-09: **Gemessen, und die Vermutung war falsch.** Die Einordnung allein
trifft nicht schlechter, sondern deutlich besser. `sonstiges` und `unlesbar`
zusammen fallen von **16 auf 4** über dieselben 124 Aufnahmen; 99 von 124
Blättern werden gleich eingeordnet. Gewonnen haben die Fächer, auf die es
ankommt: `rechnung` 48 → 53, `messdienstabrechnung` 5 → 8, `eigene_abrechnung`
9 → 11, `leistungsnachweis` 16 → 18. Nur ein einziges Blatt wandert in die
falsche Richtung (`rechnung` → `unlesbar`).

Die drei zusätzlichen Messdienstpakete wiegen dabei am schwersten: auf dieser
Art stehen nach `belegarten.md` 52 Prozent der umlagefähigen Jahreskosten, und
sie ist die einzige mit eigener Gegenrechnung. Die zwei zusätzlichen
`eigene_abrechnung` sind der Doppelbuchungsschutz aus ADR 0040.

Was die Zahl **nicht** sagt: welche Seite recht hat. Von Hand notierte Sollwerte
gibt es weiterhin nicht, und eine Übereinstimmung beweist nichts. Belastbar ist
nur die Richtung — ein Modell, das seltener „weiß nicht" sagt und dabei nicht
in unklare Fächer ausweicht, hat mehr erkannt und nicht mehr geraten.

Die 25 Abweichungen stehen im Einzelnen in `docs/fachwissen/belege-messstrecke.md`.
Nachzumessen mit `node scripts/messe-einordnung.mjs <ordner>`; die Antworten
liegen unter `_roh-einordnung/` und werden nicht noch einmal geholt.

2026-09-09: **Der zweite Durchgang ist nicht eingehängt.** Er berührt
`lib/beleg/verarbeitung.ts` und `lib/server/belege.ts`, und die Grenze zwischen
dieser Arbeit und dem Belegupload im Browser wird gerade abgestimmt. Bis dahin
gilt: `pruefeMessdienst` und `pruefeMietvertrag` sind gebaut, geprüft und
werden von der Anwendung nicht gerufen. Ein hochgeladenes Messdienstpaket wird
erkannt und dann nicht weiter gelesen; darauf stehen nach
`docs/fachwissen/belegarten.md` 52 Prozent der umlagefähigen Jahreskosten.

2026-09-09: **Die Route liest `art` weiterhin nicht.** Die Weiche nimmt die
Vorauswahl entgegen, aber niemand gibt sie ihr. Das gehört zum Belegupload im
Browser und nicht hierher.

2026-09-09: **Für die Betriebskostenabrechnung eines Verwalters an den
Vermieter gibt es keine Dokumentart.** Sie wird heute als `rechnung` gelesen.
Ob sie ein eigenes Fach braucht, ist an echten Blättern zu entscheiden und
nicht am Schreibtisch — `belegarten.md` hat in 124 Aufnahmen keine gesehen.
