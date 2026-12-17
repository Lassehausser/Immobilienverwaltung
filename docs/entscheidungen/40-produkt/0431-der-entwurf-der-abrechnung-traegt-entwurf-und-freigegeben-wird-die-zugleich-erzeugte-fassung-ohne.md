---
id: 0431
titel: Der Entwurf der Abrechnung trägt im PDF das Wort ENTWURF, und freigegeben wird die im selben Schritt erzeugte Fassung ohne dieses Wort
status: entschieden
datum: 2026-10-28
bereich: produkt
betrifft:
  - lib/server/ausgang.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - tests/ausgang.test.ts
grundlage: []
verwandt: [0111, 0246, 0397]
ersetzt: 0411
geprueft: entfaellt
---

## Kontext

ADR 0411 hat offen gelassen, ob ein Entwurf der Abrechnung im PDF selbst als
Entwurf erkennbar sein muss. Anlass war Befund M4 der Sicherheitsprüfung vom
2026-10-20: Die Vorschau ist ein echtes PDF, und der Betrachter des Browsers
hat einen eigenen Knopf zum Speichern. Wer ihn benutzt, hat vor der Freigabe
ein versandfertiges Dokument, das von der freigegebenen Fassung nicht zu
unterscheiden ist. Den Knopf „Herunterladen“ bietet die Oberfläche zwar erst
nach der Freigabe an, das ändert daran aber nichts.

Lasse am 2026-10-28: „dann machen wir ein Wort ENTWURF in das pdf im
Hintergrund haben wir schon das finale pdf geladen was kein ENTWURF text hat
und dass ist dann direkt ready wenn freigegeben wurde.“ Vorher hatte er
gesagt, ein PDF vor der Freigabe sei nicht gut, weil die Freigabe des Nutzers
dann noch fehlt.

Der Einwand dagegen wurde vorher genannt: ADR 0246 bindet die Freigabe an
genau die Bytes, die der Vermieter gesehen hat. Mit dem Vermerk sind gesehene
und versendete Datei nicht mehr dieselbe.

## Entscheidung

**Beim Erstellen eines Entwurfs entstehen aus denselben Angaben zwei Dateien:
die Vorschau mit dem Wort ENTWURF quer über jeder Seite und die Fassung ohne
das Wort. Gezeigt wird die Vorschau. Mit der Freigabe gilt die Fassung ohne
Vermerk, und sie wird dabei nicht neu erzeugt.**

1. Beide Dateien kommen aus demselben Aufruf, aus derselben Beschreibung
   (`abrechnungsdokument`), und unterscheiden sich nur im Vermerk. Die
   Vorschau ist die Fassung mit einem Wasserzeichen von pdfmake.
2. Bis zur Freigabe trägt die Zeile in `ausgangsfassung` Pfad, Prüfsumme und
   Größe der Vorschau. Der Haken gilt weiter der Datei, die der Vermieter
   gesehen hat: Der Browser schickt ihre Prüfsumme, und der Server vergleicht
   sie wie bisher.
3. Die Fassung ohne Vermerk liegt neben der Vorschau, unter demselben Namen
   mit dem Zusatz `.freigabe`. Bei der Freigabe liest der Server sie, bildet
   ihre Prüfsumme selbst und setzt Pfad, Prüfsumme und Größe der Zeile im
   selben Schritt auf sie, in dem `zustand` auf `geprueft` geht. Danach wird
   die Vorschau entfernt.
4. Ein Entwurf von vor dieser Entscheidung hat keine Fassung daneben. Er wird
   freigegeben wie bisher, als die Datei, die er ist.
5. „Herunterladen“ liefert nach der Freigabe die Fassung ohne Vermerk. Die
   Vorschau kann nie freigegeben werden und geht deshalb nie als geprüft
   hinaus.

Weg E aus ADR 0411, die Freigabe nur über eine Funktion der Datenbank, ist
nicht Teil dieser Entscheidung.

## Begründung

**Ein gespeicherter Entwurf trägt jetzt sein Zeichen.** Der Fehler aus M4 war
still: Ein Entwurf mit falschen Zahlen sah aus wie ein geprüftes Dokument.
Jetzt steht das Wort auf jeder Seite, für den Mieter wie für den Vermieter.

**Nichts wird bei der Freigabe neu erzeugt.** Das war der Einwand gegen Weg B
in ADR 0411: Ein Erzeugen bei der Freigabe kann scheitern oder bei geänderter
Schrift anders ausfallen als das Gesehene. Hier entstehen beide Dateien im
selben Moment. Was der Vermieter gesehen hat und was hinausgeht, unterscheidet
sich nur im Vermerk.

**Die Freigabe ist sofort fertig.** Die Fassung liegt beim Freigeben schon da,
wie Lasse es wollte.

**Ohne neue Spalte und ohne Änderung an der Oberfläche.** Die Zeile beschreibt
immer die Datei, die gerade gilt: vor der Freigabe die gezeigte, danach die
versendbare. Der Auslöser aus Migration 0072 erlaubt die Änderung, solange die
Zeile ein Entwurf ist, und sperrt sie danach.

## Verworfene Alternativen

**A, bei ADR 0246 bleiben.** Das ließe das Restrisiko aus M4 stehen, und Lasse
will gerade keine versandfertige Datei vor der Freigabe.

**D, die Vorschau als Seitenbilder.** Damit verlässt vor der Freigabe gar kein
PDF den Server. Dafür ist es teurer, denn jede Seite muss gerendert werden. Ein
Bildschirmfoto bliebe trotzdem möglich. Lasse hat den Vermerk gewählt.

**C, der Vermerk nur an der freigegebenen Fassung.** Ein gespeicherter Entwurf
wäre dann nur am fehlenden Zusatz erkennbar. Das bemerkt kein Mieter.

**Die Fassung ohne Vermerk erst bei der Freigabe erzeugen.** Das ist Weg B aus
ADR 0411 mit dessen Risiko, siehe Begründung.

## Folgen

2026-10-28: Die Bindung „dieselbe Datei, nicht neu erzeugt“ aus ADR 0246 gilt
in dieser Form weiter: nicht neu erzeugt, aber zwei Dateien aus einem Schritt.
Bei ADR 0246 ist das unter Folgen vermerkt.

2026-10-28: Beim Erstellen dauert das Setzen etwa doppelt so lang, weil zwei
PDFs entstehen. Die Freigabe liest eine Datei mehr.

## Offene Punkte

- 2026-10-28: Weg E aus ADR 0411 (Befund 6): Der Übergang zu `geprueft` lässt
  sich mit dem eigenen Token weiter an der Datenbank vorbei setzen, nur im
  eigenen Konto. Nicht entschieden.
- 2026-10-28: Befund N19 ist zur Hälfte erledigt: Die Prüfsumme der
  freigegebenen Datei bildet der Server jetzt selbst. Die der Vorschau
  vergleicht er weiter nur mit der Zeile.
