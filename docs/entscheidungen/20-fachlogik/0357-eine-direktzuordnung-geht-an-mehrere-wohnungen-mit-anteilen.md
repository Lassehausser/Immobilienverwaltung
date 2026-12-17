---
id: 0357
titel: Eine Direktzuordnung kann an mehrere Wohnungen gehen, jede mit ihrem Anteil; die Anteile kommen aus der alten Abrechnung derselben Kostenart, sonst vom Vermieter, und gemerkt werden sie je Haus, Kostenart und Wohnung
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/abrechnung/umlage.ts
  - lib/abrechnung/geld.ts
  - lib/schluesselvorlage.ts
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0020, 0025, 0099, 0101, 0306, 0356]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Rechnung des Messdienstes über die Wartung der Rauchwarnmelder eines
Hauses mit drei Wohnungen nennt 23,74 € für 5 Melder und sonst nichts: keinen
Betrag je Wohnung, nicht, wo welcher Melder hängt (Issue #864, Kommentar vom
2026-10-13). Im 2. Geschoss hängen drei, im Dachgeschoss zwei; das Erdgeschoss
bewohnt der Vermieter selbst, seine Wartung läuft getrennt und steht nicht auf
dieser Rechnung. Lasse: „Ich glaube Rauchwarnmelder-Wartung sollte nach Anzahl
der Rauchwarnmelder in jeder Wohnung aufgeteilt sein.“

Die Direktzuordnung trägt heute eine Wohnung je Kostenzeile. Im Lauf wurde die
Rechnung deshalb von Hand in zwei Zeilen geteilt, 14,24 € an das 2. Geschoss
und 9,50 € an das Dachgeschoss, die Beträge von Hand gerechnet. ADR 0101 hat
einen Schlüssel „nach Zahl der Messgeräte“ verworfen, weil eine solche
Verteilung immer die eines Dienstleisters mit Betrag je Wohnung sei; diese
Rechnung nennt keinen.

Der erste Vorschlag war ein neuer Schlüssel „nach Anzahl der Geräte“ mit einer
Gerätezahl an der Wohnung. Lasse am 2026-10-14: „Könnten wir das nicht unter
direktzuordnung lösen? Das system erkennt im hintergrund wo wieviele sind und
legt dann um. Nach anzahl der Rauchmelder ist mir zu spezifisch auf die
Rauchmelder.“

Erkennen lässt sich die Zahl der Melder je Wohnung aus keinem Dokument. Was das
System aber hat, ist die alte Abrechnung des Hauses. Dort steht die
Funktionsprüfung der Rauchwarnmelder 2024/2025 als Direktzuordnung mit Betrag
je Wohnung: 13,90 € im 2. Geschoss, 9,27 € im Dachgeschoss, zusammen 23,17 €,
nichts im Erdgeschoss. Das ist das Verhältnis 3 : 2.

Lasse hat am 2026-10-14 zugestimmt, dass die Anteile aus der alten Abrechnung
still vorbelegt werden (Frage 19, „ja“), dass der Vermieter dort, wo keine
Abrechnung sie kennt, eine Zahl je Wohnung einträgt, die sich das System je
Kostenart und Wohnung merkt (Frage 20, „ja“), und dass der Cent, der bei der
Teilung übrig bleibt, beim Vermieter bleibt; der Sollwert des Testfalls geht
von 9,50 € auf 9,49 € (Frage 21, „ja“).

## Entscheidung

**1. Eine Direktzuordnung kann an mehrere Wohnungen gehen, jede mit ihrem
Anteil.** Der Anteil ist eine Zahl je Wohnung, etwa die Zahl der Geräte oder
der Betrag einer früheren Abrechnung. Verteilt wird der Betrag der
Kostenzeile im Verhältnis dieser Zahlen, im Rechenkern über `verteile`
(ADR 0004). Was beim Abschneiden übrig bleibt, trägt der Vermieter
(ADR 0025). Eine Wohnung ohne Anteil trägt nichts. Die Direktzuordnung an
eine einzige Wohnung ist der Fall mit einem einzigen Anteil und bleibt, wie
sie ist.

**2. Die Anteile kommen aus der alten Abrechnung derselben Kostenart.** Hat
das Haus für diese Kostenart in seinen eigenen Abrechnungen eine
Direktzuordnung mit Betrag je Wohnung, sind diese Beträge die Anteile.
Genommen wird der jüngste Abrechnungszeitraum, für den gilt:

- jede Abrechnung dieses Zeitraums ist ihrer Wohnung eindeutig zugeordnet
  (ADR 0356, Punkt 1),
- es liegen die Abrechnungen aller vermieteten Wohnungen des Hauses für diesen
  Zeitraum vor, sodass eine Wohnung ohne Zeile wirklich keinen Anteil hat,
- und die Beträge je Wohnung ergeben den Gesamtbetrag, den die Abrechnungen
  für die Kostenart nennen.

Dann sind die Anteile still vorbelegt, mit ihrer Herkunft, und werden nicht
einzeln bestätigt (ADR 0306). Fehlt eine Bedingung, wird nicht vorbelegt.

**3. Sonst trägt der Vermieter die Anteile ein.** Eine Zahl je Wohnung, ohne
Einheit; das System teilt im Verhältnis. Er schreibt keinen Betrag aus.

**4. Gemerkt werden die Anteile je Haus, Kostenart und Wohnung.** Was der
Vermieter beim Übernehmen einer Rechnung als Anteile bestätigt, ob vorbelegt
oder eingetragen, gilt für die nächste Rechnung derselben Kostenart im Haus als
Vorbelegung, bis er es ändert. Das ist die Umlagepraxis des Hauses
(ADR 0099), um die Anteile erweitert.

**5. Kein neuer Schlüssel.** Das Enum der Schlüssel bleibt, wie es ist, und
ADR 0101 gilt unverändert: wo ein Dienstleister schon je Wohnung verteilt hat,
heißt es weiter `externe_abrechnung`. Diese Entscheidung betrifft den Fall,
dass die Rechnung nur eine Summe nennt und die Aufteilung beim Vermieter
liegt.

## Begründung

Die Direktzuordnung ist schon heute die Verteilung nach einer Zahl je Wohnung,
nur mit einer einzigen Eins. Mehrere Anteile machen daraus den allgemeinen
Fall, ohne einen neuen Schlüssel, und decken jede Kostenart, die nur einzelne
Wohnungen betrifft: Rauchmelder, Gerätemiete, ein Garten, den zwei von drei
Mietparteien nutzen. Das entspricht Lasses Einwand, ein Schlüssel nach
Rauchmeldern sei zu eng.

Die alte Abrechnung ist die einzige Quelle im System, die die Aufteilung je
Wohnung kennt, und sie ist die Praxis, die der Vermieter mit seinen Mietern
schon hat. Die drei Bedingungen aus Punkt 2 sichern, dass ihre Beträge wirklich
die Aufteilung des Hauses zeigen: eine fehlende Abrechnung ließe eine Wohnung
ohne Anteil erscheinen, die einen hat, und die Summenprobe fängt eine falsche
Zuordnung oder eine falsch gelesene Zahl.

Im Fall des Laufs ergeben die Anteile der alten Abrechnung (1.390 : 927) und
die Zahl der Melder (3 : 2) dieselben Beträge, 14,24 € und 9,49 €, und 1 Cent
beim Vermieter. Die Handrechnung des Testfalls hatte den Cent dem Dachgeschoss
gegeben; nach ADR 0025 trägt ihn der Vermieter.

Gemerkt werden die Anteile, damit der Vermieter sie nicht jedes Jahr neu
einträgt. Ändert sich etwas am Haus, merkt das System es nicht von selbst;
dafür ist eine jährliche Durchsicht als Wunsch angelegt (Issue #1077).

## Verworfene Alternativen

**Ein neuer Schlüssel „nach Anzahl der Geräte“ mit der Gerätezahl an der
Wohnung.** Der erste Vorschlag. Verworfen von Lasse als zu eng; er bräuchte
eine Zahl je Geräteart an jeder Wohnung und einen neunten Wert im Enum, den
ADR 0101 gerade vermieden hat.

**Die Anzahl je Rechnung, jedes Jahr neu.** Jedes Jahr dieselbe Eingabe für
dieselbe Aufteilung.

**Die Anteile aus der alten Abrechnung nur vorschlagen.** Eine Aufteilung, die
der Vermieter selbst so abgerechnet hat und die die Summenprobe bestätigt, ist
klar gelesen (ADR 0306). Lasse hat die stille Vorbelegung gewählt.

**Den Restcent einer Wohnung geben**, wie die Handrechnung des Testfalls. Das
widerspricht ADR 0025: ein Mieter trüge mehr als seinen rechnerischen Anteil.

## Folgen

- Der Rechenkern (`lib/abrechnung/umlage.ts`) nimmt für die Direktzuordnung
  Anteile je Wohnung statt einer Wohnung. Golden Tests vor dem Code
  (Regel 5), darunter 2.374 Cent im Verhältnis 3 : 2 und 1.390 : 927 mit
  1.424 und 949 Cent und 1 Cent Rest.
- Die Anteile an einer Kostenzeile und die gemerkten Anteile des Hauses
  brauchen Platz in der Datenbank (Migration; eine neue Tabelle mit
  Zugriffsregel und Isolationstest im selben Commit, Regel 6).
- Die Vorbelegung des Schlüssels (`lib/schluesselvorlage.ts`) liefert neben
  dem Schlüssel aus der alten Abrechnung die Anteile mit ihrer Herkunft.
- Die Rechnungsmaske zeigt bei der Direktzuordnung die Wohnungen mit ihren
  Anteilen und die Herkunft, und lässt sie ändern (Nico).
- Im lokalen Testfall gilt für die Rechnung des Messdienstes über die
  Rauchwarnmelder: Erdgeschoss 0,00 €, 2. Geschoss 14,24 €, Dachgeschoss
  9,49 €, 0,01 € beim Vermieter (Lasse, 2026-10-14).
- Die Anteile aus der alten Abrechnung setzen die Wohnung der Abrechnung
  voraus; gebaut wird nach ADR 0356.
- 2026-10-14: Im Dokument an den Mieter heißt eine geteilte Direktzuordnung
  „nach Anteilen, Ihre Wohnung 3 von 5“, bei Anteilen aus der alten
  Abrechnung „Ihr Anteil 59,99 %“, gerechnet im Kern. Lasse: „32 empfehkung
  umsetzen“.
- 2026-10-28: Eine Zeile „Verteilt nach Garage“ in der eigenen Abrechnung ist
  eine Direktzuordnung, und ihre Anteile kommen nach Punkt 2 aus den
  Einzelblättern: die Einheiten mit Betrag auf ihrem Blatt tragen ihn, die
  übrigen 0 (`teilmengeAlsDirektzuordnung` in `lib/schluesselvorlage.ts`).
  Kein neuer Schlüssel. Lasse am 2026-10-27 (#941).

## Offene Punkte

- Ob und unter welchen Bedingungen eine Umlage nach der Zahl der Geräte
  zulässig ist, ist Rechtsfrage und ungeprüft. Ebenso, ob die Miete der
  Rauchwarnmelder umlagefähig ist (der Katalog führt sie als nicht
  umlagefähig, die alte Abrechnung des Hauses legt sie um).
- Ob die Stückzahl auf der Rechnung (hier 5) gegen die gemerkten Anteile
  geprüft werden soll, wo die Anteile Stückzahlen sind, ist nicht
  entschieden.
- Ob „nach Rauchwarnmelder umgelegt“ auf einer Rechnung die Direktzuordnung
  vorbelegen soll, ist nicht entschieden; heute belegt die alte Abrechnung den
  Schlüssel vor.
