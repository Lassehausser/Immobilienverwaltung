---
id: 0268
titel: Den Verteilerschlüssel fragt nur die Umlagepraxis, und dort lässt sich jede Kostenart berichtigen und jede Zeile weglassen
status: ersetzt
datum: 2026-10-04
bereich: oberflaeche
betrifft:
  - components/abrechnungspruefung.tsx
  - components/umlagepraxis.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
verwandt: [0097, 0098, 0215, 0216, 0267]
ersetzt:
geprueft: nein
---

## Kontext

Eine alte Betriebskostenabrechnung durchläuft in der Einrichtung zwei
Schritte:
- Auf ihrem **Prüfbildschirm** stand je Kostenart ein Feld für den
  Katalogeintrag und eines für den Verteilerschlüssel.
- In der **Umlagepraxis** des Hauses stand der Verteilerschlüssel noch einmal,
  dort als Pflichtfeld. Erst dort gilt er (ADR 0097). Was der Prüfbildschirm
  gewählt hatte, war nur Vorbelegung.

Der Vermieter entschied den Schlüssel also zweimal, bei mehreren Abrechnungen
eines Hauses sogar einmal je Abrechnung.

Den Katalogeintrag fragte die Umlagepraxis dagegen nur, wenn **keiner**
zugeordnet war. Eine falsch zugeordnete Kostenart ließ sich nur auf dem
Prüfbildschirm berichtigen. Nach der Übernahme ist der gesperrt, und eine
klar gelesene Abrechnung wird ohne ihn übernommen (ADR 0216). Ein solcher
Fehler ging so unberichtigt in die Praxis ein.

Weglassen ließ sich in der Umlagepraxis nur eine Zeile ohne Kostenart. Zwei
Zeilen derselben Kostenart mit verschiedenem Grundanteil ließen sich deshalb
nie bestätigen. Den Grundanteil ändert dort niemand, und keine der beiden
ließ sich weglassen.

Der Projektinhaber am 2026-10-03, nach der Frage, ob die Felder für ihn und
für die Software nötig sind: Der Schlüssel soll an einer Stelle entschieden
werden.

## Entscheidung

**Der Verteilerschlüssel wird nur in der Umlagepraxis gefragt**, einmal je
Kostenart und Haus. Der Prüfbildschirm der Abrechnung zeigt je Kostenart nur
noch den Katalogeintrag. Der gelesene Schlüssel geht unverändert mit und
belegt die Umlagepraxis vor.

**In der Umlagepraxis lässt sich an jeder Zeile die Kostenart berichtigen und
die Zeile weglassen**, nicht nur an einer Zeile ohne Kostenart.

## Begründung

Eine Angabe, die an zwei Stellen gefragt wird, von denen nur eine gilt, kostet
den Vermieter Zeit und lässt ihn raten, welche zählt.

Der Schlüssel ist eine Frage an das Haus, nicht an ein einzelnes Blatt. Die
Umlagepraxis fasst die Blätter eines Hauses zusammen und zeigt, wo sie sich
widersprechen (ADR 0097). Dort lässt er sich einmal und im Zusammenhang
entscheiden.

Die Kostenart bleibt auf dem Prüfbildschirm, weil sie dort am Blatt geprüft
wird. In der Umlagepraxis kommt sie dazu, weil das die einzige Stelle ist, die
der Vermieter nach einer Übernahme noch erreicht.

## Verworfene Alternativen

**Beide Felder auf dem Prüfbildschirm lassen.** Das war der Zustand, der die
Rückmeldung ausgelöst hat.

**Auch die Kostenart nur in der Umlagepraxis fragen.** Dann prüft der
Vermieter die Zuordnung nicht mehr am Blatt, wo er die Zeile vor sich hat.

**Den Grundanteil in der Umlagepraxis änderbar machen.** Er ist ein gelesener
Wert der Abrechnung und keine Wahl des Vermieters. Weglassen löst den
Widerspruch ohne eine neue Eingabe.

## Folgen

2026-10-04 Gebaut in #623 (Prüfbildschirm) und #625 (Umlagepraxis).

2026-10-04 ADR 0216 nennt einen mehrdeutigen Schlüssel als Grund, die Karte
zu zeigen. Die Karte erscheint dann weiterhin (`abrechnungOhneBlick`), fragt
den Schlüssel aber nicht mehr. Beantwortet wird er in der Umlagepraxis.

2026-10-04 Eine in der Umlagepraxis berichtigte Kostenart ändert die Praxis,
nicht die gespeicherte Abrechnung. Das Berichtigen der Abrechnung selbst ist
#621.

2026-10-05 Ersetzt durch ADR 0293: Der Verteilerschlüssel wird am Blatt geprüft und mit „Abrechnung übernehmen“ bestätigt; die Einrichtung hat keinen Umlage-Bildschirm mehr.
