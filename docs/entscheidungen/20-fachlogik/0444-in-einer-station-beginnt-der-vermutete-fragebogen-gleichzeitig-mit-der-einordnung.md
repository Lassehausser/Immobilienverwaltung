---
id: 0444
titel: In einer Station beginnt der Fragebogen, den die Station vermuten lässt, gleichzeitig mit der Einordnung; nennt die Einordnung einen anderen, wird wie bisher neu gelesen
status: entschieden
datum: 2026-10-29
bereich: fachlogik
betrifft:
  - lib/beleg/weiche.ts
  - lib/beleg/verarbeitung.ts
  - lib/server/belege.ts
  - lib/server/modell.ts
grundlage: []
verwandt: [0073, 0079, 0080, 0311, 0321, 0362, 0443]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein Blatt wird in zwei Durchgängen gelesen (ADR 0073): zuerst die
Einordnung, was für ein Dokument es ist, dazu das Textmodell für die Art
(ADR 0321), und erst danach der Fragebogen dieser Art. Beide Durchgänge
schicken die ganze Datei an den Lesedienst.

Gemessen an den gespeicherten Aufrufen von acht Testläufen
(`beleg_extraktion.aufrufe`, 4. bis 22.10.): Einordnung und Art machen 25 bis
34 % der Lesezeit aus. Je Dokument (Median) sind das beim Mietvertrag 10 bis
17 s vor einem Fragebogen von rund 30 s, bei der eigenen Abrechnung 7 bis
10 s, bei der Rechnung 5 bis 10 s. Am 2026-10-14 war das in #659 als „der
größte verbleibende Hebel“ festgehalten und zurückgestellt (Maßnahme 2).

Maßnahme 2 schlug vor, die Einordnung in einer Station mit erklärter Art zu
überspringen. Der Haken stand dabei: eine falsch einsortierte Datei würde
nicht mehr erkannt. Wie oft die Station die Art richtig vermutet (Lauf vom
2026-10-08, ohne gescheiterte Lesungen): Station Mietverträge 23 von 35, der
Rest überwiegend Mieterhöhungsschreiben (9); Station
Betriebskostenabrechnungen 20 von 20. Im Lauf vom 2026-10-22 waren es in der
Station Mietverträge 22 von 22.

Am 2026-10-29 hat Lasse das Thema Tempo vor dem Testnutzer-Start wieder
geöffnet und entschieden: gleichzeitig beginnen statt überspringen, Mehrkosten
bei einem Fehlgriff ja, zuerst nur Stationen.

## Entscheidung

**In einer Station beginnt der Fragebogen, den die Station vermuten lässt,
gleichzeitig mit der Einordnung.** Vermutet wird die erste Art, die die
Station erwartet: Mietvertrag in der Station Mietverträge, eigene Abrechnung
in der Station Betriebskostenabrechnungen, Rechnung in der Station
Rechnungen. Die Unterlagen zum Objekt grenzen nichts ein und vermuten nichts.

**Die Einordnung bleibt und entscheidet.** Nennt sie denselben Fragebogen,
wird der vorgezogene genommen. Nennt sie einen anderen oder keinen, wird wie
bisher mit dem genannten gelesen, und der vorgezogene ist verworfen. An Weiche,
Befunden und Ergebnis ändert sich nichts.

**Ein Blatt ohne Station wird wie bisher gelesen.** Das betrifft vor allem
„Rechnung erfassen“; dort wird nach der Messung neu entschieden.

Von Claude getroffen, zur Bestätigung durch Lasse:

1. Vorgegriffen wird bei PDF und Foto gleichermaßen. Im Lauf vom 2026-10-08
   lagen die Treffer bei Fotos in der Station Mietverträge bei 15 von 17.
   Nicht vorgegriffen wird bei einer E-Rechnung und einer abgelehnten Datei;
   beide nehmen den Weg über die Einordnung nicht.
2. Scheitert der vorgezogene Aufruf, zählt das nur, wenn er genommen wird.
   Ein verworfener Fehlschlag macht keine Lesung zum Fehlschlag.
3. Der vorgezogene Aufruf steht in `beleg_extraktion.aufrufe` wie jeder
   andere, mit `vorgezogen: genommen` oder `verworfen`. Er ist bezahlt und
   wird mitgezählt (ADR 0397), und an diesem Feld lässt sich die
   Trefferquote nachmessen.
4. Die Zahl der gleichzeitig gelesenen Blätter bleibt vier (ADR 0311). Beim
   Lesedienst laufen damit bis zu acht Aufrufe zugleich statt vier.

## Begründung

Gleichzeitig beginnen behält die Sicherheit der Einordnung und spart ihre
Zeit, wo die Vermutung stimmt. Langsamer als heute wird kein Blatt: stimmt
die Vermutung nicht, beginnt der richtige Fragebogen im selben Augenblick wie
bisher, nach der Einordnung. Der Preis ist ein Aufruf mehr bei jedem
Fehlgriff, nach den Läufen oben bei einem Drittel der Blätter in der Station
Mietverträge und bei keinem in der Station Betriebskostenabrechnungen.

Acht Aufrufe zugleich bleiben weit unter dem Kontingent des Kontos
(„Document OCR, 1.250 Seiten je Minute“, ADR 0311, Folgen vom 2026-10-09):
acht Verträge zu je zehn Seiten in rund 30 Sekunden sind etwa 160 Seiten je
Minute.

## Verworfene Alternativen

**Die Einordnung in einer Station überspringen** (Maßnahme 2 in #659). Spart
dieselbe Zeit und zusätzlich die Kosten der Einordnung. Aber ein
Mieterhöhungsschreiben in der Station Mietverträge würde als Mietvertrag
gelesen, und das war im Lauf vom 2026-10-08 jedes vierte Blatt dort. Lasse hat
am 2026-10-29 gleichzeitig gewählt.

**Einordnung und Fragebogen in einem Aufruf.** Würde die zweite Übermittlung
sparen, verlangt aber einen Fragebogen, der alle Arten zugleich abfragt. Das
widerspricht ADR 0073 (ein Fragebogen je Art, damit jeder klein und genau
bleibt) und wäre ein Umbau des Lesens, keine Beschleunigung.

**Auch ohne Station mit „Rechnung“ vorgreifen.** In „Rechnung erfassen“ ist
die Art meist eine Rechnung im weiteren Sinn, aber nicht immer
(Messdienstabrechnung). Zurückgestellt, bis die Messung mit Stationen vorliegt.

## Folgen

- Je Blatt in einer Station kommt das Ergebnis um die Dauer der Einordnung
  früher, wenn die Vermutung stimmt: beim Mietvertrag 10 bis 17 s.
- Bei einem Stapel mit mehr als vier Blättern begrenzt die Zahl der
  gleichzeitig gelesenen Blätter die Dauer stärker als die Einordnung. Der
  Gewinn dort ist kleiner als je Blatt, rund ein Fünftel.
- Die Prüfung des Nachbaus in `lib/server/__tests__/lesen.test.ts` erlaubt
  zwei Aufrufe je Blatt zugleich.

## Offene Punkte

- 2026-10-29: Nachher zu messen: Trefferquote an `vorgezogen`, Dauer je
  Dokument gegen die Werte oben, und ob Absagen wegen zu vieler Anfragen
  (429) häufiger werden. Am 2026-10-08 gab es bei vier Aufrufen zugleich
  zwei, am 2026-10-16 eine.
- 2026-10-29: Ob mehr als vier Blätter gleichzeitig gelesen werden sollen.
  Für Stapel ist das der größere Hebel. Zu entscheiden nach der Messung.
