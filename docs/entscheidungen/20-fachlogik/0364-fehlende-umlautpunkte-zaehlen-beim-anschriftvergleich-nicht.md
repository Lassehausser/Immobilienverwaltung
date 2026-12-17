---
id: 0364
titel: Fehlende Umlautpunkte zählen beim Vergleich von Anschriften nicht — „Lowenwiesen“ ist „Löwenwiesen“, ohne dass ein Lesefehler verbraucht ist
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/anschrift.ts
  - docs/fachwissen/anschrift.md
grundlage: []
verwandt: [0213, 0223, 0228, 0285, 0363]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-12 hat das Lesen bei fünf von zehn hochgeladenen Rechnungen eines
Hauses keinen Objektvorschlag gemacht (Issue #1038, Punkt 7). Bei drei davon
las die Texterkennung den Straßennamen mit „o“ statt „ö“ (hier am erfundenen
Namen „Löwenwiesen“ gezeigt); zweimal lag auf dem Papier ein Textmarker über
der Anschrift. Der Straßenname des Hauses hat keine
bekannte Endung wie „-weg“ oder „-straße“.

Nach ADR 0228 (dort aus ADR 0213, Punkt 1, übernommen und in ADR 0285
fortgeführt) werden Formen ohne abtrennbare Endung nur buchstabengleich
verglichen. Vor dem Vergleich werden ä, ö und ü zu ae, oe und ue. „Löwenwiesen“
wird so zu „loewenwiesen“, die Lesung „Lowenwiesen“ zu „lowenwiesen“,
und beide sind verschieden. Mit einer bekannten Endung hätte derselbe
Unterschied als ein Lesefehler gegolten und wäre durchgegangen.

Vorgeschlagen war, den fehlenden Umlaut auch ohne Endung als einen Lesefehler
zu zählen. Lasse am 2026-10-14: „nein das sollte nicht als Fehler gelten, ich
habe das Gefühl, dass die Punkte oft übersehen werden von den Textmodellen.“

## Entscheidung

**Zwei Straßennamen, Orte oder Namensteile, die sich nur in den Punkten eines
Umlauts unterscheiden, sind gleich. Das gilt mit und ohne Endung, kostet keinen
Lesefehler und gilt überall, wo Anschriften verglichen werden (ADR 0228).**

1. Neben der heutigen Vergleichsform (ä, ö, ü zu ae, oe, ue) gibt es eine
   zweite, in der jeder Umlaut und seine ausgeschriebene Form zum Grundbuchstaben
   wird: ä und ae zu a, ö und oe zu o, ü und ue zu u. Sind zwei Formen in der
   zweiten Vergleichsform gleich, gelten sie als buchstabengleich.
2. Die Staffel der Lesefehler (ADR 0228, Punkt 3) misst danach, was übrig
   bleibt. Ein fehlender Umlautpunkt verbraucht keinen der erlaubten Fehler.
3. Das gilt für Vertrag, Mieterhöhungsschreiben, Rechnung, die Warnung beim
   Anlegen und das Archiv, also an jeder Stelle, die `lib/anschrift.ts` nutzt.
   Die Sperre und die Unterscheidungsnummer beim Anlegen (ADR 0147, ADR 0177)
   bleiben beim buchstabengleichen Schlüssel, wie ADR 0228 es festlegt.
4. Das Feld `ungefaehr` („Die Straße ist nur fast gleich“) wird gesetzt, wie
   bisher bei jeder Abweichung vom Buchstaben.

## Begründung

Die Punkte eines Umlauts sind das kleinste Zeichen in einem Straßennamen und
das erste, das ein Textmarker, ein schlechter Scan oder ein Textmodell
verliert. Ein Haus, dessen Name einen Umlaut trägt, würde sonst bei jeder
zweiten Rechnung nicht erkannt, und zwar gerade bei Namen ohne Endung, bei
denen sonst nichts nachhilft.

Dass zwei verschiedene Straßen eines Vermieters sich nur in den Punkten eines
Umlauts unterscheiden, ist selten. Und auch dann entscheidet nach ADR 0228 die
Hausnummer mit, und zwei Treffer ergeben keinen Vorschlag.

Kein verbrauchter Lesefehler, weil Lasse es so will und weil es zum Befund
passt: neben dem fehlenden Punkt kann auf demselben Blatt noch ein echter
Lesefehler stehen.

## Verworfene Alternativen

**Den fehlenden Umlaut als einen Lesefehler zählen, auch ohne Endung.** Das war
der Vorschlag. Lasse: er soll nicht als Fehler gelten.

**Nur die Rechnung lockern.** ADR 0228 verlangt eine Regel für die ganze
Anwendung; dieselbe Lesung kann ebenso an einem Vertrag passieren.

## Folgen

- 2026-10-14: Die Tabelle der Vergleichsformen in `docs/fachwissen/anschrift.md`
  bekommt die zweite Form.
- 2026-10-14: Am Lauf vom 2026-10-12 wären es neun von zehn Rechnungen mit
  Objektvorschlag. Die zehnte nennt im Text gar keine Anschrift.

## Offene Punkte

- 2026-10-14: Ob „ß“ und „ss“ ebenso gleich sein sollen, wenn die
  Texterkennung „ß“ als „B“ liest, ist nicht gefragt.
