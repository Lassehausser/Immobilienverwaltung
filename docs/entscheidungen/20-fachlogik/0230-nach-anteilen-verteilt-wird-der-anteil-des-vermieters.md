---
id: 0230
titel: Nach Miteigentumsanteilen verteilt wird der Anteil des Vermieters, nicht der Betrag des ganzen Hauses
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/abrechnung/umlage.ts
  - lib/katalog.ts
grundlage: []
verwandt: [0148]
ersetzt:
geprueft: nein
---

## Kontext

Eine Kostenzeile mit dem Schlüssel `miteigentumsanteile` teilt
`verteileNachSchluessel` durch die **Summe der Anteile der erfassten
Einheiten**, nicht durch `objekt.miteigentumsanteile_gesamt`. Issue #482 hat
gefragt, ob das richtig ist. Es ist richtig, wenn der erfasste Betrag schon der
Anteil des Vermieters ist. Es ist falsch, wenn der Betrag des ganzen Hauses
erfasst wird: dann tragen die Mieter die Kosten fremder Wohnungen mit.

Am 2026-09-30 an echten Unterlagen aus dem Bestand des Projektinhabers geprüft,
drei Objekte:

**Ein Haus im Alleineigentum.** Keine Eigentümergemeinschaft, kein einziger
Miteigentumsanteil, auch der Messdienst vermerkt „WEG: Nein". Verteilt wird
nach Fläche, Personen und direkt. Alle Einheiten gehören dem Vermieter, also
ist „alle erfassten Einheiten" dasselbe wie „das ganze Haus". Die Frage stellt
sich hier nicht.

**Eine Eigentumswohnung, 207 von 1000 Anteilen, Hausgeldabrechnung 2024 und
Betriebskostenabrechnung 2024 an den Mieter.** Die Einzelabrechnung des
Verwalters führt in **jeder Zeile zwei Beträge nebeneinander**, „Gesamt" und
„Ihr Anteil", dazu die Abrechnungsmengen 1.000 und 207. Die Abrechnung an den
Mieter hat die Spalte „Ihr Anteil" übernommen (Hausmeister 500,77 € statt
2.419,20 €) und durch 207 geteilt, also durch die eigenen Anteile. Der Mieter
trägt 100 % des Anteils. Das ist genau die Rechnung, die der Code heute
ausführt.

**Eine zweite Eigentumswohnung mit Stellplatz, Hausgeldabrechnung 2025 und
Wirtschaftsplan 2027.** Der Schlüssel heißt dort „1000/1000", die
Abrechnungsmenge „Gesamt" ist aber **586**, weil der Verwalter nur einen
Teilbereich der Anlage abrechnet. Die Zahl aus der Teilungserklärung ist
nicht die Zahl, durch die geteilt wurde. Der Stellplatz wird nach Einheiten
verteilt (17), nicht nach Anteilen.

Nebenbei: Grundsteuer kommt je Sondereigentum von der Gemeinde, Heizung und
Wasser je Wohnung vom Messdienst, Rauchmelder nach Gerätezahl. Keine dieser
Positionen läuft über die Anteile.

## Entscheidung

**Ein Betrag mit dem Schlüssel `miteigentumsanteile` ist immer der Anteil des
Vermieters**, so wie er in der Hausgeldabrechnung in der Spalte „Ihr Anteil"
steht. Die Software verteilt ihn nur zwischen den Einheiten des Vermieters,
im Verhältnis ihrer Anteile. Geteilt wird durch die Summe dieser Anteile.

`objekt.miteigentumsanteile_gesamt` geht in keine Rechnung ein. Es bleibt eine
Angabe am Objekt, zum Anzeigen und zum Plausibilisieren.

Die Software rechnet einen Hausbetrag **nicht** auf den Anteil herunter.

## Begründung

**Es ist die Rechnung, die der Vermieter schon macht.** Die Hausgeldabrechnung
liefert den Anteil fertig, und die geprüfte Abrechnung an den Mieter hat genau
ihn übernommen. Eine andere Lesart würde den Vermieter zwingen, eine Zahl
einzutragen, die er so nicht vorliegen hat.

**Die Gesamtzahl ist nicht verlässlich.** Im zweiten Objekt stand „1000/1000"
als Schlüssel und 586 als Divisor. Hätte die Software mit der Zahl aus der
Teilungserklärung heruntergerechnet, wäre jede Zeile um rund 40 % zu niedrig
ausgefallen, und zwar still: die Summen wären aufgegangen. Die Spalte „Ihr
Anteil" hat dieses Problem nicht, weil der Verwalter den Divisor schon
angewandt hat.

**Bei einer einzigen Wohnung ist der Schlüssel ohne Wirkung, der Betrag nicht.**
Wer eine Wohnung in einer Gemeinschaft vermietet, gibt ihr 100 % jeder
Anteilszeile. Ob nach Anteilen, Fläche oder Einheiten verteilt wird, ändert
dort nichts. Was zählt, ist allein, welche der beiden Spalten übernommen wurde.
Das ist die Stelle, an der ein Fehler entsteht, und dort setzt die Folge unten
an.

## Verworfene Alternativen

**Den Hausbetrag erfassen und mit eigenen Anteilen durch
`miteigentumsanteile_gesamt` herunterrechnen.** Am 2026-09-30 zunächst
empfohlen, nach dem zweiten Objekt zurückgenommen: die Zahl unter dem
Bruchstrich ist die des Abrechnungskreises, und die steht nicht in der
Teilungserklärung. Die Software würde mit einer richtig aussehenden Zahl falsch
rechnen.

**Je Kostenzeile fragen: Betrag des ganzen Hauses oder schon Ihr Anteil?**
Setzt das Herunterrechnen voraus und erbt dessen Problem. Außerdem eine Frage,
deren Antwort in fast allen Fällen dieselbe ist und die deshalb mechanisch
beantwortet würde.

**Nur warnen, wenn die erfassten Anteile kleiner sind als die des ganzen
Hauses.** Das trifft **jede** vermietete Eigentumswohnung, auch die richtig
erfasste. Eine Warnung, die immer kommt, wird weggeklickt.

## Folgen

- `verteileNachSchluessel` bleibt, wie es ist. Der Kommentar am Zweig
  `miteigentumsanteile` nennt die Lesart.
- Der Hilfetext zum Schlüssel sagt, welche Spalte gemeint ist. Das Beispiel
  „207 von 1000" verleitete dazu, den Hausbetrag einzutragen.
- Fehlende Anteile und Anteile mit Nachkommastellen sind davon unberührt; das
  ist der andere Teil von #482.
- 2026-10-07: Das Dokument an den Mieter nennt die Anteile des Hauses, wenn
  sie am Objekt stehen und groesser sind als die der Wohnungen des
  Vermieters: „Ihre Wohnung 207 von 1.000 Anteilen am Haus. Die Kosten sind
  schon der Anteil Ihrer Wohnung laut Hausgeldabrechnung.“ Vorher stand dort
  „207 von 207“ (#784; Lasse, 2026-10-07, Weg b). Gerechnet wird wie bisher;
  der Satz sagt, warum 207/1.000 nicht nachzurechnen ist.

## Offene Punkte

- Ob die übernommene Zahl wirklich aus der Spalte „Ihr Anteil" stammt, prüft
  die Software nicht. Eine Hausgeldabrechnung trägt in jeder Zeile alles, was
  für diese Prüfung nötig ist: Gesamtbetrag, Gesamtmenge, eigene Menge, eigener
  Betrag. Der Code kann das nachrechnen und melden, wenn der Gesamtbetrag
  übernommen wurde. Das berührt die Belegerfassung und ist als eigener Wunsch
  gestellt, #505.
- Geprüft an zwei Verwaltern. Ein Verwalter, der nur Gesamtbeträge ausweist,
  ist nicht ausgeschlossen. Dann trägt der Vermieter den Anteil selbst
  ausgerechnet ein, und die Lesart gilt weiter.
