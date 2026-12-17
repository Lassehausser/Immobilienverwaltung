---
id: 0113
titel: Ein abgelegtes Dokument heißt, was auf ihm steht
status: ersetzt
datum: 2026-09-18
bereich: oberflaeche
betrifft:
  - lib/beleg/benennung.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - components/blattpruefer.tsx
grundlage: []
verwandt: [0066, 0091]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein hochgeladenes Blatt trug bisher seinen rohen Dateinamen: `IMG_4821.jpg`,
`Scan 2026-09-17 14-22.pdf`, `dokument(3).pdf`. Wer zwanzig davon in einer
Liste hat, erkennt keines wieder und muss jedes einzeln öffnen, um zu sehen,
was es ist.

Aufgefallen beim Testdurchlauf am 2026-09-18. Die Notiz lautete zunächst nur
„Dokumente sollten umbenannt werden" und wurde auf Rückfrage präzisiert: der
Name soll aus dem Inhalt kommen, nicht vom Nutzer vergeben werden.

Die Angaben dafür liegen bereits vor. Aus jedem gelesenen Blatt kommen
Anschrift, Wohnung und Mieter; die Betriebskostenabrechnung bringt zusätzlich
ihren Abrechnungszeitraum mit. Was fehlte, war die Regel, in welcher
Reihenfolge daraus ein Name wird — und was geschieht, wenn ein Stück davon
fehlt oder zu unsicher gelesen wurde.

## Entscheidung

Jedes Blatt trägt einen Namen, der aus dem Gelesenen gebildet wird. Der Aufbau:

```
Mietvertrag – Grünleswiesen 21 – 1. OG
Mietvertrag – Grünleswiesen 21 – Anna Meier
Betriebskostenabrechnung – Grünleswiesen 21 – W2 – 24/25
Rechnung 3 – Grünleswiesen 21
```

**Der Regelfall** ist `Dokumentart – Anschrift – Wohnung`. Die Wohnung ist das
Geschoss; fehlt es, tritt der Vor- und Nachname des Hauptmieters an seine
Stelle.

**Fehlt Anschrift oder Wohnung**, bleibt das vorhandene Stück hinter der
Dokumentart stehen. **Fehlt beides**, trägt das Blatt eine laufende Nummer:
`Mietvertrag 1`, `Mietvertrag 2`.

**Rechnungen tragen immer eine Nummer**, auch mit Anschrift:
`Rechnung 1 – Anschrift`.

**Die Betriebskostenabrechnung trägt statt der Wohnung ihr Jahr.** Deckt sich
ihr Zeitraum mit dem Kalenderjahr, steht er vierstellig (`2024`), sonst
zweistellig über den Wechsel (`24/25`). Das Jahr wird **aus dem Zeitraum
abgeleitet** und nicht erfragt.

**Eine Einheitenkennung erscheint nur**, wenn dem Vermieter in diesem Haus mehr
als eine Wohnung gehört.

**Die Anschrift nimmt das zugeordnete Haus**, nicht das Blatt. Erst ohne
Zuordnung zählt, was gelesen wurde.

**Ein gelesenes Feld zählt, solange es nicht nachweislich schwach ist**: liegt
die kleinste Wortsicherheit seiner Fundstelle unter `SCHWELLE_KLAR`, gibt es das
Feld für den Namen nicht. Ein Feld ganz ohne Verankerung wird genommen.

**Der Name wird nicht gespeichert**, sondern bei jeder Abfrage neu gebildet.
`original_dateiname` bleibt daneben stehen und bleibt, was der Vermieter
hochgeladen hat.

## Begründung

**Abgeleitet schlägt gemerkt.** Ein gespeicherter Name wäre ab dem Moment
falsch, in dem ein Blatt besser gelesen oder endlich einem Haus zugeordnet
wird — und niemand käme auf die Idee, ihn nachzuziehen. Aus dem Bestand
gebildet, verbessert er sich von selbst. Dieselbe Begründung trägt den
Lauf-Schritt (ADR 0066) und den nächsten Einrichtungsschritt (ADR 0112, liegt
als PR #129 zur Freigabe und ist deshalb noch nicht unter `verwandt` verknüpft).

**Das Haus ist die bessere Anschrift als das Blatt.** Sie ist vom Vermieter
bestätigt, einheitlich geschrieben und hat keine Wortsicherheit, an der sie
scheitern könnte. Genau daran scheiterte es im Test: „Grünleswiesen 21" wurde
als „Grünlesuisen 21" gelesen. Eine Rechnung hat ohnehin keine Anschrift auf
dem Blatt — ihr Ausgabeschema kennt kein solches Feld.

**Das Geschoss vor dem Mieternamen.** Es ändert sich nicht, wenn jemand
auszieht. Zwei Blätter derselben Wohnung gehören zusammen, auch wenn zwischen
ihnen ein Mieterwechsel liegt; nach dem Mieter benannt fielen sie auseinander.

**Rechnungen immer nummeriert.** Sie sind das häufigste Blatt im Haus. Zwanzig
Rechnungen derselben Anschrift wären sonst zwanzigmal derselbe Name, und die
Nummer ist das einzige, was sie ohne Öffnen unterscheidet.

**Die Einheitenkennung nur bei mehreren.** Bei einer einzigen Wohnung
unterscheidet sie nichts und macht jeden Namen länger. Ein Name, der für alle
Blätter dasselbe zusätzliche Wort trägt, trägt es umsonst.

**Verworfen wird nur, was nachweislich schwach ist.** Nicht jedes Blatt kommt
durch die Texterkennung: eine PDF mit Textebene hat überhaupt keine
Wortsicherheiten. Wer nur nimmt, was nachweislich stark ist, lässt
ausgerechnet die sauber gelesenen Dokumente namenlos. Dass ein Ausschnitt
mehrfach auf dem Blatt vorkommt (`treffer > 1`), führt aus demselben Grund
nicht zum Verwerfen: es macht die Fundstelle mehrdeutig, nicht den Wert falsch.

**Die Schwelle gehört in den Vertrag.** `SCHWELLE_KLAR` stand in
`components/blattpruefer.tsx` mit dem Zusatz „sie steht genau einmal, hier".
Das galt, solange nur die Oberfläche sie brauchte. Jetzt entscheidet auch der
Server mit ihr, und zwei Zahlen an zwei Orten wären zwei Wahrheiten darüber,
was „klar gelesen" heißt. Sie steht weiterhin genau einmal, nur woanders; die
Ansicht reicht sie von dort weiter.

**Im Namen heißt es Betriebskostenabrechnung.** Die Oberfläche nennt dieselbe
Art „eigene Abrechnung", weil die Anzeige sie von der eines Messdienstes
unterscheiden muss. Im Namen eines Dokuments ist das die falsche Auskunft: der
Vermieter sucht seine Betriebskostenabrechnung, und aus wessen Feder sie
stammt, weiß er.

## Verworfene Alternativen

**Den Namen in einer Spalte ablegen.** Der naheliegende Weg, und er hätte
erlaubt, ihn später von Hand zu ändern. Verworfen, weil er eine Migration
kostet und vor allem, weil er veraltet: das Blatt wird besser gelesen, der Name
bleibt der alte. Wer ihn nachziehen will, braucht einen Auslöser an jeder
Stelle, die an einem Blatt etwas ändert.

**Den Nutzer selbst benennen lassen.** Verworfen, weil es Arbeit verlagert
statt sie abzunehmen. Wer zwanzig Rechnungen hochlädt, will sie nicht zwanzigmal
betiteln — und genau dafür hat er sie hochgeladen, statt alles einzutippen. Ein
Feld zum Umbenennen bleibt später möglich; es braucht dann die Spalte, die hier
verworfen wurde.

**Die Anschrift immer vom Blatt nehmen**, wie die Vorgabe es wörtlich nahelegt.
Verworfen, nachdem im Test genau diese Stelle fehlerhaft gelesen wurde. Das
zugeordnete Haus weiß es besser, und ein Name, der eine verlesene Straße führt,
ist schlechter als der Dateiname: er sieht richtig aus.

**Alles verwerfen, was keine Verankerung hat.** Die strengere Lesart von „zu
niedrige Konfidenz". Verworfen, weil sie die sauberen Fälle bestraft — ein
digital erzeugtes PDF hat keine Wortsicherheiten und wäre damit nie benennbar.

## Folgen

- 2026-09-18: Die Regel steht rein in `lib/beleg/benennung.ts` und hat zwanzig
  eigene Tests ohne Datenbank. Was als sicher genug gilt, entscheidet dagegen
  `lib/server/belege.ts` — das hängt an der Verankerung und damit an einer
  Eigenschaft der Extraktion.
- 2026-09-18: `Beleg` trägt das Feld `name`. Es ist abgeleitet und hat keine
  Spalte; `original_dateiname` steht unverändert daneben.
- 2026-09-18: Benannt wird der **Stapel**, nicht das einzelne Blatt: die
  laufenden Nummern hängen an der Menge. Die Reihenfolge ist `erstellt_am` —
  ein später hinzugekommenes Blatt hängt sich hinten an, statt die Namen der
  anderen zu verschieben.
- 2026-09-18: `SCHWELLE_KLAR` wohnt in `lib/vertrag.ts`.
  `components/blattpruefer.tsx` reicht sie weiter. Wer sie misst, ändert die
  Zeile dort und hakt den offenen Punkt in ADR 0091 ab.
- 2026-09-18: `listeBelege` liest zwei Tabellen mehr — `objekt` für die
  Anschrift und `einheit` für die Zahl der Wohnungen je Haus.
- 2026-09-18: Der Trenner ist der Halbgeviertstrich mit Leerzeichen, nicht der
  Bindestrich der Tastatur. Ein Name ist Text für den Vermieter und folgt
  denselben Regeln wie jeder andere.
- 2026-09-20: **Die Oberfläche zeigt den Namen überall, wo bisher der rohe
  Dateiname stand**, und den Dateinamen nirgends mehr: in den Dateilisten des
  Uploads, als Kartentitel beim Prüfen von Verträgen und Abrechnungen, auf der
  Bestätigen-Seite, in den Rechenproben der Umlage, in der Belegliste ohne
  Absender und in der Unterzeile des einzelnen Belegs. Der Vertrag der
  Oberfläche (`app/anbindung/typen.ts`) führt `name` seitdem; der Mock nähert
  ihn an, weil er weder Vorschlag noch Haus kennt. Entscheidung des
  Projektinhabers: der Originalname ist für den Vermieter ohne Belang.

## Offene Punkte

- 2026-09-18: ~~Die Anzeige des Namens ist nicht mitentschieden. Der Server
  liefert ihn; wo und wie er den Dateinamen ersetzt, gehört der Oberfläche.~~
  Erledigt am 2026-09-20, siehe Folgen.
- 2026-09-18: Ein Blatt lässt sich nicht von Hand umbenennen. Das ist die
  Kehrseite davon, den Namen nicht zu speichern, und trifft den Fall, in dem
  die Erkennung danebenliegt und der Vermieter es besser weiß.
- 2026-09-18: Beim Herunterladen trägt die Datei weiterhin ihren
  ursprünglichen Namen. Ob der abgeleitete Name dorthin durchschlagen soll, ist
  offen — er enthält Umlaute und Halbgeviertstriche, und was davon in einem
  Dateinamen tragbar ist, ist eine eigene Frage.
- 2026-09-18: `SCHWELLE_KLAR` bleibt gesetzt und nicht gemessen. Sie steht
  jetzt an einer Stelle, an der ihr Wert mehr entscheidet als zuvor — der
  offene Punkt in ADR 0091 wiegt damit schwerer.
