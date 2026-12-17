---
id: 0445
titel: Steht ein Wert mehrmals in einem Dokument, zeigt der Rahmen bei jeder Dokumentart auf die Stelle neben seiner Beschriftung, sonst auf das erste Vorkommen, beim Mietvertrag nur im Vertrag selbst; die Sicherheit bleibt beim schwächsten Vorkommen
status: entschieden
datum: 2026-10-30
bereich: fachlogik
betrifft:
  - lib/beleg/bloecke.ts
  - lib/beleg/beschriftung.ts
  - lib/beleg/schreiben.ts
  - lib/beleg/vertragsangaben.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/blatt.ts
grundlage: []
verwandt: [0092, 0219, 0285, 0428]
ersetzt: 0422
geprueft: entfaellt
---

## Kontext

ADR 0422 hat am 2026-10-26 für den Mietvertrag Ort und Sicherheit des Rahmens
getrennt: der Rahmen zeigt auf das Vorkommen mit der Beschriftung in der
Zeile, sonst auf eine Stelle im Vertrag selbst, sonst gibt es keinen. Punkt 6
dort: nur beim Mietvertrag; Rechnung, Mietanpassung und eigene Abrechnung
bleiben, wie sie sind.

Danach zwei Fälle bei anderen Dokumentarten, beide von Nico:

- 2026-10-27, Betriebskostenabrechnung: der Zeitraum steht zweimal mit
  demselben Wortlaut da, als Abrechnungs- und als Nutzungszeitraum, und der
  Rahmen lag am falschen (Kommentar an #1240).
- 2026-10-28, Messdienstabrechnung: der Rahmen des Lieferanten saß auf der
  kleinen Absenderzeile statt auf dem Firmennamen am Fuß (Testlauf
  Abrechnung, Notiz 8).

Bei diesen Dokumentarten nahm der Server weiter das schwächste Vorkommen der
ersten Seite, auf der der Ausschnitt steht, also einen zufälligen Ort.

Lasse am 2026-10-29, Wunschrunde, Antwort 24: dieselbe Regel für alle
Dokumentarten.

## Entscheidung

**Bei jeder Dokumentart sind Ort und Sicherheit des Rahmens getrennt.**

1. **Die Sicherheit** ist die wie bisher: die der Zeile des schwächsten
   Vorkommens auf der ersten Seite, auf der der Ausschnitt steht.
2. **Der Ort**, der Reihe nach: das erste Vorkommen, in dessen Zeile eine
   Beschriftung des Feldes steht; sonst das erste Vorkommen. Steht der
   Ausschnitt nur einmal da, bleibt der Rahmen, wo er war.
3. **Beim Mietvertrag** zählt dabei nur, was zum Vertrag selbst gehört, wie in
   ADR 0422, Punkte 2 und 3: zuerst die Seiten des Vertrags, fremde Schreiben
   (`seitenFremderSchreiben`) nur für die Beschriftung, und gibt es im Vertrag
   kein Vorkommen, keinen Rahmen. Ein jüngeres Schreiben mit der Beschriftung
   in der Zeile gewinnt (ADR 0428).
4. **Ohne Rahmen geht die Sicherheit nicht verloren**, wie in ADR 0422,
   Punkt 4.
5. **Die Beschriftungen** stehen je Dokumentart in einer Tabelle
   (`BESCHRIFTUNG_JE_BOGEN`). Ein Feld ohne Eintrag hat keine feste
   Beschriftung, etwa der Lieferant oder eine Position, und nimmt das erste
   Vorkommen.
6. **Überall, wo ein Rahmen gezeigt wird:** im Vorschlag des Mietvertrags und
   auf den Prüfseiten aller Dokumentarten.

## Begründung

Der Fehler ist bei allen Dokumentarten derselbe: das schwächste Vorkommen ist
für den Ort ein Zufall. Eine Abrechnung nennt den Zeitraum regelmäßig zweimal,
eine Rechnung ohne Steuer denselben Betrag als Netto und als Brutto. Dort
entscheidet die Beschriftung, welches Vorkommen gemeint ist.

Das erste Vorkommen, wo keine Beschriftung entscheidet, weil es nicht
zufällig ist. Es ist auch nicht immer richtig: beim Lieferanten einer
Messdienstabrechnung bleibt der Rahmen auf der Absenderzeile oben, wenn sie
zuerst kommt. Das ist ein bekannter Fall, kein zufälliger.

„Kein Rahmen“ bleibt beim Mietvertrag, weil es nur dort Seiten gibt, die
nicht zum Dokument gehören (ein Anschreiben, ein späteres Schreiben). Bei den
anderen Dokumentarten ist jede Seite die des Dokuments.

## Verworfene Alternativen

**Bei ADR 0422 bleiben.** Lasse am 2026-10-29: dieselbe Regel für alle.

**Für jede Dokumentart eine eigene Regel.** Mehr Regeln für dieselbe Frage,
und der Vermieter sieht denselben Rahmen.

**Alle Vorkommen zeigen.** Wie in ADR 0422: ein Rahmen sagt „hier steht es“.

## Folgen

- An der Oberfläche ändert sich nichts. Sie zeigt weiter `fundstelle.kasten`.
- „Klar“ und „prüfen“ ändern sich nicht, denn die Sicherheit ist dieselbe.
- Der Rahmen ist weiter der ganze Block des Anbieters. Ist der Block eine
  Tabelle, ist er größer als der Wert (#1389). Das löst diese Entscheidung
  nicht.

## Offene Punkte

- Die Beschriftungen außerhalb des Mietvertrags sind aus den Fällen im Issue
  und aus üblichen Vordrucken zusammengestellt, nicht an echten Dokumenten
  gemessen.
- Ob der Lieferant einer Messdienstabrechnung eine Beschriftung bekommt, etwa
  die Rechtsform („GmbH“), damit der volle Name gewinnt: nicht entschieden.
- Der Fall, aus dem #1240 kam (ein Anschreiben vor dem Vertrag), ist an keiner
  Sicherung prüfbar. Lasse am 2026-10-29, Antwort 25: ein nachgebauter Fall
  reicht zum Schließen nicht.
