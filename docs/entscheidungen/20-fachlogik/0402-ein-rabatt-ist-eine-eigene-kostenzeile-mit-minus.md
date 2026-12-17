---
id: 0402
titel: Ein Rabatt auf einer Rechnung ist eine eigene Kostenzeile mit Minus in derselben Kostenart, bei mehreren Kostenarten anteilig auf sie verteilt; steht nur ein Prozentsatz da, rechnet das System den Betrag im Kern und schlägt ihn mit „prüfen“ vor
status: entschieden
datum: 2026-10-18
bereich: fachlogik
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/belegvorbelegung.ts
  - lib/abrechnung/geld.ts
  - lib/vertrag.ts
grundlage:
  - "§ 556 Abs. 1 BGB"
  - "§ 1 Abs. 1 BetrKV"
verwandt: [0004, 0025, 0038, 0083, 0214, 0306, 0315, 0363, 0400]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1092, aus #1038 herausgenommen (Lasse, 2026-10-14, Frage 9): die
Rechnung des Messdienstes über die Wartung der Rauchwarnmelder im Testlauf
vom 2026-10-12. Auf dem Blatt: 5 × 4,20 € = 21,00 €, darauf **5 % Rabatt** →
19,95 €, MwSt 19 % = 3,79 €, Summe 23,74 €. Gelesen wurde die Zeile mit
21,00 €. Netto und Steuer hat das Modell als 20,00 € und 3,74 € eingetragen,
zwei Zahlen, die nirgends stehen. Folge: der schwere Befund „Die Zeilensumme
passt zu keinem von beiden“ (`rechnung_zeilensumme`, `lib/beleg/pruefung.ts`),
und die Rechnung steht als „prüfen“, obwohl Gesamtbetrag und Nummer stimmen.

Zwei Dinge fehlen: der Fragebogen (`lib/beleg/rechnung-schema.json`) hat kein
Feld für einen Rabatt, und im Text der Erkennung fehlt „19,95“ ganz. Die
erfundenen Zahlen verwirft seit ADR 0363, Punkt 8, der Code; der Rabatt
selbst blieb ungelöst (ADR 0363, Offene Punkte vom 2026-10-14).

Für die E-Rechnung ist die Frage gelöst: `lib/beleg/erechnung.ts:186-232`
(`alsZeilen`) macht einen Nachlass auf das Ganze zu einer Kostenzeile mit
negativem Betrag, „er gehoert in die Abrechnung und muss dort sichtbar und
umlegbar sein, nicht in einer Summe verschwinden“. Ohne das gingen 37
Musterrechnungen nicht auf.

Lasse am 2026-10-18 (Antworten 28 und 29): der Rabatt als eigene Minuszeile in
derselben Kostenart; steht nur ein Prozentsatz da, rechnet das System den
Betrag im Rechenkern, abgeschnitten, als Vorschlag mit „prüfen“.

## Entscheidung

**Ein Rabatt oder Nachlass auf einer Rechnung wird eine eigene Kostenzeile mit
negativem Betrag, in derselben Kostenart wie die Zeile, die er mindert.**

1. **Eine eigene Zeile mit Minus.** Der Fragebogen liest einen Rabatt als
   eigene Zeile mit Bezeichnung („Rabatt 5 %“), Betrag und Fundstelle. Die
   geminderte Zeile bleibt, wie sie dasteht.
2. **Dieselbe Kostenart.** Die Minuszeile bekommt die Kostenart der Zeile, die
   sie mindert, und geht mit ihr in die Verteilung. **Mindert sie Zeilen
   verschiedener Kostenarten**, auch als Prozentsatz auf die Summe, wird der
   Rabatt anteilig auf die Kosten der Rechnung verteilt (Lasse, 2026-10-18,
   Frage 50): je Kostenart eine Minuszeile im Verhältnis der Zeilenbeträge,
   gerechnet im Kern über `lib/abrechnung/geld.ts` ohne Rest, so dass die
   Teile zusammen den Rabatt ergeben. Ist der Rabatt gedruckt, gilt er als
   gelesen, und die Teile sind eine Rechnung des Systems an diesem
   gelesenen Betrag; steht nur ein Prozentsatz da, gilt Punkt 4. Eine
   Minuszeile ohne Kostenart bleibt nur, wo schon die geminderten Zeilen
   keine erkennbare tragen.
3. **Die Kette.** Die Zeilen einschließlich der Minuszeile plus die gedruckte
   Steuer ergeben den Bruttobetrag. Daran prüft der Kern die Zeilensumme
   (`rechnung_zeilensumme`).
4. **Steht nur ein Prozentsatz da, rechnet das System.** Nennt das Blatt den
   Rabatt nur als Prozentsatz, ohne Betrag, rechnet der Kern den Betrag aus
   der geminderten Zeile, über `anteil()` aus `lib/abrechnung/geld.ts` und
   abgeschnitten (Regel 1, ADR 0025). Das Modell rechnet ihn nie (Regel 3).
   Der Betrag ist ein Vorschlag und trägt „prüfen“: eine Zahl, die nicht auf
   dem Blatt steht, gilt nicht als gelesen (ADR 0363, Punkt 8).

## Begründung

**Wie die E-Rechnung**, damit eine Rechnung mit Rabatt dieselbe Gestalt hat,
gleich auf welchem Weg sie hereinkommt. Eine Minuszeile bleibt in der
Abrechnung sichtbar und umlegbar; ein still herausgerechneter Rabatt
verschwände in einem Betrag, den so niemand auf dem Blatt findet.

**Eine Zeile statt eines Feldes je Zeile** (Frage 1 in #1092). Ein Feld „Rabatt“
an jeder Zeile verlangte vom Modell, den Rabatt der richtigen Zeile
zuzuordnen, und vom Kern, ihn dort herauszurechnen. Eine eigene Zeile steht so
da, wie das Blatt sie meist druckt: unter den Zeilen, mit Minus.

**Dieselbe Kostenart (Lasse, Antwort 28)**, weil der Rabatt die Kosten dieser
Leistung mindert und nicht eine eigene Leistung ist. In einer anderen
Kostenart, etwa „Sonstiges“, minderte er die Kosten einer anderen Art und
verschöbe Geld zwischen Mietern mit verschiedenen Schlüsseln.

**Anteilig auf die Kosten (Lasse, Frage 50):** „der Rabatt wird anteilig auf
die jeweiligen Kosten in der Rechnung angelegt“. Er mindert die ganze
Rechnung, also jede ihrer Leistungen im Verhältnis ihres Betrags. Eine
offene Zeile ohne Kostenart müsste der Vermieter jedes Mal selbst aufteilen,
und eine Kostenart allein für den ganzen Rabatt minderte eine Leistung um
den Rabatt einer anderen.

**Gerechnet als Vorschlag (Lasse, Antwort 29).** Im Lauf fehlte der Betrag
nach Rabatt schon im Text der Erkennung; ablesen lässt er sich dann nicht. Der
Prozentsatz steht da, und fünf Prozent von 21,00 € sind eine Rechnung, die der
Kern sicher macht. Weil die Zahl selbst nicht auf dem Blatt steht, bleibt sie
ein Vorschlag, den der Vermieter einmal ansieht (ADR 0306: nur Unklares trägt
„prüfen“).

## Verworfene Alternativen

**Ein Feld „Rabatt“ (Satz oder Betrag) an jeder Zeile.** Siehe Begründung.

**Den Rabatt in den Betrag der Zeile hineinrechnen** (19,95 € statt 21,00 €
und −1,05 €). Die Zeile hätte dann einen Betrag, der nicht auf dem Blatt steht,
und der Rabatt wäre unsichtbar.

**Den Betrag nach Rabatt vom Modell rechnen lassen.** Regel 3.

**Den Rabatt in eine eigene Kostenart.** Siehe Begründung.

**Ein Rabatt auf Zeilen verschiedener Kostenarten oder auf die Summe bleibt
offen, ohne Kostenart, mit „prüfen“** (Empfehlung bis zum 2026-10-18, so
zuerst gebaut). Lasse hat anders entschieden (Frage 50): der Vermieter teilte
sonst jeden solchen Rabatt von Hand.

**Erst an mehr Rechnungen messen, wie oft und in welcher Form ein Rabatt
dasteht** (Vorschlag in #1092). Lasse hat entschieden, ohne die Messung zu
bauen; sie bleibt als Nachprüfung (Folgen).

## Folgen

- `rechnung-schema.json`: ein Rabatt oder Nachlass wird als eigene Zeile mit
  negativem Betrag gelesen; nennt das Blatt nur einen Prozentsatz, wird er mit
  Fundstelle gelesen und der Betrag bleibt leer.
- Die Vorbelegung (`lib/belegvorbelegung.ts`) gibt der Minuszeile die
  Kostenart der geminderten Zeile; den Betrag aus dem Prozentsatz rechnet eine
  reine Funktion über `anteil()` und setzt „prüfen“.
- Die Zeilensumme in `pruefung.ts` rechnet die Minuszeile mit. Beim Abschneiden
  kann die Kette um einen Cent nicht aufgehen; die Zeile trägt dann ohnehin
  „prüfen“.
- Sollwert aus dem Testlauf vom 2026-10-12: 21,00 € und −1,05 € in derselben
  Kostenart, Steuer 3,79 €, Summe 23,74 €; die Rechnung steht bis auf den
  vorgeschlagenen Rabattbetrag als klar gelesen da.
- Nach dem Bau an den archivierten Lesungen zählen, wie oft ein Rabatt oder
  Nachlass dasteht und ob als Betrag oder nur als Satz.
- 2026-10-18: **Lohnkosten der Rechnung neben einem Rabatt** (Lasse, Frage
  59). `lohnkostenDerRechnung` (`lib/lohnkosten.ts`) verteilt die Lohnkosten
  der ganzen Rechnung nur über die Zeilen mit positivem Betrag derselben
  Kostenart; die Minuszeile bekommt null Lohnkosten und verhindert die
  Verteilung nicht mehr. Vom gedruckten Lohnbetrag wird nichts abgezogen, die
  Arbeit war dieselbe. Rauchmelder-Wartung: fünf Zeilen zu 4,20 €, −1,05 €
  Rabatt, Lohn laut Blatt 21,00 €: 4,20 € je Zeile, 0 € am Rabatt. Ob ein
  Rabatt den nach § 35a EStG begünstigten Lohnanteil mindert, ist rechtlich
  nicht geprüft.

## Offene Punkte

- 2026-10-18: **Rechtsfrage, ungeprüft:** ob und in welcher Höhe ein Rabatt
  oder Nachlass an die Mieter weitergegeben werden muss. Diese Entscheidung
  gibt ihn ganz weiter. Die beiden Paragraphen unter `grundlage` sind aus dem
  Gedächtnis genannt und nicht nachgelesen. Skonto ist davon getrennt und bleibt, was der
  Fragebogen sagt: bedingt und kein Rabatt.
- [x] 2026-10-18: Ein Rabatt auf die ganze Rechnung mit Zeilen verschiedener
  Kostenarten: welcher Kostenart er zufällt. Entschieden von Lasse (Frage 50):
  anteilig auf alle, siehe Punkt 2.
- [x] 2026-10-18: Ein Rabatt mit Prozentsatz auf die Summe statt auf eine
  Zeile. Entschieden von Lasse (Frage 50): der gerechnete Betrag wird
  ebenso anteilig verteilt und trägt „prüfen“ (Punkt 4).
