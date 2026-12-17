---
id: 0371
titel: Kostenzeilen derselben Kostenart werden vor dem Verteilen zu einer Zeile zusammengefasst, gleich von welchem Lieferanten, der Brief an den Mieter nennt keinen Lieferanten, und sein Kopf sagt jede Angabe einmal
status: entschieden
datum: 2026-10-15
bereich: fachlogik
betrifft:
  - lib/abrechnung/zusammenfassen.ts
  - lib/abrechnung/abrechnung.ts
  - lib/kostenzeilen.ts
  - lib/server/abrechnung.ts
  - lib/server/schnappschuss.ts
  - lib/server/getroffene-fassungen.ts
  - lib/ausgang/betriebskostenabrechnung.ts
grundlage:
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
verwandt: [0025, 0148, 0205, 0231, 0246, 0261, 0266, 0287, 0290, 0301, 0370]
ersetzt: [0347]
geprueft: nein
---

## Kontext

ADR 0347 hat am 2026-10-13 festgelegt, dass Kostenpositionen derselben
Kostenart **und desselben Lieferanten** vor dem Verteilen zu einer Zeile
werden, und dass der Lieferant ohne den gelesenen Zusatz „(über …)“ im
Dokument steht. Die Alternative „nur je Kostenart, ohne Lieferant“ hatte
Lasse damals nicht gewählt.

Nach dem Bau hat Lasse die drei Abrechnungen des Testhauses neu erzeugt und
gelesen (Issue #1063, Notiz 38): „in den pdfs kann der name der Dienstleister
rausgenommen werden. Das ist eine irrelevante Information für den Mieter.
Ausserdem reicht einfach nur die Addresse des Hauses für den Empfänger und dann
die Lage in dem Haus der Wohnung momentan ist eine Dopplung in der Addresse
drinne. Zeitraum und Nutzung überschneidet sich auch.“ Beim Messdienst stand
siebenmal derselbe lange Firmenname in Klammern und brach die Zeilen um.

Entschieden am 2026-10-13: Lieferant weg aus den Kostenzeilen, eine Zeile je
Kostenart, auch bei zwei Lieferanten; im Kopf nennt „Wohnung“ nur die Lage,
„Objekt“ bleibt, „Ihre Nutzung“ steht nur, wenn sie vom Zeitraum abweicht. Am
2026-10-15 (Frage 14): „ja und alle Lieferanten raus aus dem Dokument“, und
dass zwei Lieferanten derselben Kostenart vor dem Verteilen eine Zeile werden,
auch wenn sich dadurch der abgeschnittene Cent verschiebt.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt ADR 0347 und
führt mit, was von ihr weiter gilt.

## Entscheidung

**Kostenpositionen derselben Kostenart gehen als eine Kostenzeile in die
Verteilung, wenn sie denselben Schlüssel und dieselbe Bezugsgröße haben, gleich
von welchem Lieferanten sie stammen. Ihre Beträge werden addiert, dann wird
verteilt. Das Dokument an den Mieter nennt keinen Lieferanten.**

1. **Vor dem Verteilen.** Der Anteil einer Wohnung ist der Anteil an der
   Summe, nicht die Summe der Anteile: 856,80 € ÷ 3 = 285,60 € je Wohnung.
   Abgeschnitten wird wie bisher je Verteilung, und den Rest trägt der
   Vermieter (ADR 0025 unverändert).
2. **Was zusammengeht.** Dieselbe Kostenart, derselbe Schlüssel und dieselbe
   Bezugsgröße. Der Lieferant zählt nicht. Bei einer Direktzuordnung heißt
   dieselbe Bezugsgröße: dieselbe Wohnung. Nach Wohnfläche, Wohnungen,
   Personen, Miteigentumsanteilen und Verbrauch hat jede Zeile eines Zeitraums
   dieselbe Bezugsgröße. Ein Vorwegabzug (ADR 0148, ADR 0266) wird auf die
   zusammengefassten Zeilen verteilt.
3. **Beim Messdienst je Kostenart eine Zeile.** Bei Beträgen je Wohnung werden
   die Beträge je Wohnung addiert; stehen sie je Nutzungszeitraum da, nur bei
   denselben Zeiträumen, sonst bleiben die Zeilen getrennt. Grund- und
   Verbrauchskosten derselben Kostenart werden so eine Zeile: Heizung eine,
   Warmwasser eine. Was der Katalog als eigene Kostenart führt (Wasser,
   Messdienst, Miete der Messgeräte), bleibt je eine eigene Zeile.
4. **Feste Reihenfolge.** Die Kostenzeilen stehen im Ergebnis nach der
   Reihenfolge des Katalogs; tragen zwei Zeilen dieselbe Kostenart (anderer
   Schlüssel oder andere Bezugsgröße), in fester Folge der Schlüssel. Im
   Dokument stehen die Gruppen in fester Folge der Schlüssel. Nicht nach
   Kennung.
5. **Kein Gruppenkopf allein am Seitenende.** Der Kopf einer Gruppe steht mit
   mindestens ihrer ersten Zeile auf derselben Seite.
6. **Das Dokument nennt keinen Lieferanten**, weder in den Kostenzeilen noch
   an einer anderen Stelle. Gespeichert bleibt er, wie er bestätigt ist.
7. **Der Kopf sagt jede Angabe einmal.**
   - „Wohnung“ nennt die Bezeichnung der Wohnung im Haus, nicht noch einmal
     die Anschrift.
   - „Objekt“ bleibt: nach einem Auszug geht der Brief an eine andere
     Anschrift, und dann sagt nur diese Zeile, um welches Haus es geht.
   - „Ihre Nutzung“ steht nur da, wenn der Nutzungszeitraum vom
     Abrechnungszeitraum abweicht, also bei Ein- oder Auszug im Jahr.

Nicht Teil dieser Entscheidung: Zeilen schon beim Lesen oder beim Übernehmen
zusammenzufassen (die Kostenposition bleibt je Zeile der Rechnung, ADR 0261,
Punkt 3; der Knopf in der Maske steht in ADR 0370), und der Name der Kostenart
Heizung im Katalog.

## Begründung

**Vor dem Verteilen, weil der Mieter es so nachrechnet.** Auf dem Blatt steht
eine Zeile mit Gesamtkosten und Anteil. Wer nachrechnet, teilt die
Gesamtkosten durch den Schlüssel und erwartet den Anteil. Mehrere
abgeschnittene Anteile ergeben weniger, als dasteht, und sehen aus wie ein
Rechenfehler (aus ADR 0347).

**Die Rundung wird nur einfacher.** Weniger Verteilungen heißen weniger
abgeschnittene Cent beim Vermieter. Ein Mieter trägt damit meist einige Cent
mehr als bisher, bei einer Teilung nach Tagen auch einmal einen weniger, aber
nie mehr als seinen rechnerischen Anteil an der Summe; das war die Bedingung
aus ADR 0025, und sie gilt weiter. Das gilt jetzt auch für zwei Lieferanten
derselben Kostenart.

**Beim Messdienst ändert sich je Wohnung kein Cent** (aus ADR 0347): die
Beträge je Wohnung hat der Messdienst verteilt; addiert trägt jede Wohnung die
Summe dessen, was er ihr zuweist.

**Die Abgrenzung bleibt unberührt.** Jede Position zählt mit dem Teil, der in
den Abrechnungszeitraum fällt (ADR 0290), bevor addiert wird (aus ADR 0347).

**Ohne Lieferant, weil er den Mieter nicht interessiert** (Lasse). Er macht
die Zeilen lang und bricht sie um. Wer Belege einsehen will, fragt nach einer
Kostenart, und der Vermieter legt alle Belege dazu vor. ADR 0347 hatte den
Lieferanten für die Belegeinsicht behalten; Lasse wiegt die Lesbarkeit höher.

**Eine Zeile je Kostenart, auch bei zwei Lieferanten**, weil sonst zwei gleich
lautende Zeilen dastünden, sobald der Name fehlt.

**Jede Angabe im Kopf einmal**, weil der Brief sonst die Anschrift dreimal und
den Zeitraum zweimal nennt. Die Nutzung ist nur dann eine eigene Angabe, wenn
sie vom Zeitraum abweicht.

## Verworfene Alternativen

**Den Lieferanten behalten und nur kürzen.** Verworfen von Lasse: „alle
Lieferanten raus aus dem Dokument“.

**Je Lieferant getrennt lassen, nur ohne Namen.** Zwei gleich lautende Zeilen
mit verschiedenen Beträgen sähen aus wie ein Fehler.

**Erst im PDF zusammenfassen**, aus den schon abgeschnittenen Anteilen.
Verworfen aus dem Grund von ADR 0347: der Mieter könnte die Zeile nicht
nachrechnen.

**„Objekt“ im Kopf streichen**, weil die Anschrift schon im Empfänger steht.
Nach einem Auszug stimmt das nicht mehr.

## Folgen

- 2026-10-15: Die erwarteten Werte von Abrechnungen mit Kostenpositionen
  derselben Kostenart von zwei Lieferanten ändern sich um die abgeschnittenen
  Cent. Golden Tests bleiben bindend (Regel 5): ändert sich einer, ist es diese
  Entscheidung, und der Test nennt sie.
- 2026-10-15: Ein festgehaltener Stand von vorher gilt als anderes Ergebnis
  und wird beim nächsten Festhalten ersetzt (ADR 0205, 0231), wie bei ADR 0347.
  Ein freigegebener Stand bleibt.
- 2026-10-15: Eine zusammengefasste Kostenzeile nennt weiter die Kennungen
  aller Kostenpositionen, aus denen sie besteht (ADR 0287).
- 2026-11-17: Punkt 3 ergänzt durch ADR 0509: Zeiträume einer Wohnung, die
  sich nicht berühren, gehen zusammen und werden aneinandergehängt.

## Offene Punkte

- 2026-10-15: Aus ADR 0347, weiter offen: ob die Heizkostenverordnung
  verlangt, Grund- und Verbrauchskosten im Dokument getrennt auszuweisen
  (Rechtsfrage, die Grundlage oben ist nicht am Gesetzestext gelesen); die
  bekannte Lücke beim Messdienst mit gemischten Formen je Nutzungszeitraum;
  die drei Mieten der Messgeräte bleiben drei Zeilen.
- 2026-10-15: Ob die Belegeinsicht des Mieters verlangt, dass das Dokument
  den Lieferanten nennt, ist eine Rechtsfrage und ungeprüft.
