---
id: 0262
titel: Die Messdienstabrechnung ist in den Finanzen keine Ausgabe; sie verteilt Geld, das über andere Belege abgeflossen ist
status: entschieden
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/server/finanzen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0111, 0230, 0242, 0253, 0259]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Haus des Testlaufs vom 2026-10-02, einer Wohnung in einer WEG, tragen zwei
bestätigte Unterlagen dieselben Heizkosten der Wohnung für 2025. Die
Hausgeldabrechnung führt sie im Sammelkonto Heizkosten mit 753,50 €. Die
Messdienstabrechnung führt sie als Heizung 403,68 € und Warmwasser 349,82 €.

Für die Betriebskostenabrechnung regelt ADR 0259, dass die Heizzeile des
Hausgelds dann nicht zählt: Die Messdienstabrechnung ist die Grundlage der
Verteilung nach Verbrauch.

Die Finanzen (`lib/server/finanzen.ts`) kennen diese Regel nicht. Sie nehmen
jede Kostenzeile jedes bestätigten Belegs eines Jahres in die Kosten des Hauses
auf. Sind Hausgeld und Messdienstabrechnung beide bestätigt, stehen die
Heizkosten zweimal da, im Beispiel 753,50 € zu viel (Issue #591).

Lasse hat am 2026-10-02 gefragt, ob die Finanzen derselben Regel folgen sollten
wie die Abrechnung, oder ob es ein getrennter Sachverhalt ist. Nach der
Antwort, dass es zwei Fragen sind, hat er entschieden: In den Finanzen zählt
das Hausgeld, die Heizkostenabrechnung nie.

## Entscheidung

**Ein Beleg der geltenden Art `messdienstabrechnung` geht nicht in die Kosten
der Finanzen ein, gleich ob daneben eine Hausgeldabrechnung liegt. Die
Betriebskostenabrechnung bleibt, wie sie ist (ADR 0259).**

Im Einzelnen:

1. **Zwei Fragen, zwei Grundlagen.** Die Betriebskostenabrechnung fragt, was
   der Mieter trägt und nach welchem Maßstab. Dafür ist die Verteilung nach
   Verbrauch aus der Messdienstabrechnung die Grundlage. Die Finanzen fragen,
   was das Konto des Eigentümers verlassen hat. Das ist die Zahlung an die WEG
   oder an den Lieferanten, nie die Messdienstabrechnung.
2. **Die Messdienstabrechnung ist keine Zahlung.** Sie verteilt Kosten, die
   über andere Belege bezahlt wurden: in der WEG über das Hausgeld, im eigenen
   Haus über die Rechnungen für Brennstoff, Wartung und Messdienst. Sie zählt
   deshalb auch dann nicht, wenn keine Hausgeldabrechnung daneben liegt.
3. **Ein Hinweis statt einer Schätzung.** Hat ein Haus im Jahr eine bestätigte
   Messdienstabrechnung, aber keine bestätigte Hausgeldabrechnung, sagen die
   Finanzen dieses Hauses: Die Heizkostenabrechnung zählt hier nicht als
   Ausgabe. Die Heizkosten stehen erst da, wenn die Rechnungen, über die sie
   bezahlt wurden, hochgeladen sind. Die Software setzt keinen Betrag ein.
4. **Welche Belege in ein Jahr fallen**, regelt weiter ADR 0253. Diese
   Entscheidung nimmt nur eine Art heraus.

## Begründung

**Die Finanzen zählen Geld, das geflossen ist.** Eine Ausgabe ist, was der
Eigentümer bezahlt hat. In der WEG hat er die Heizkosten an die Verwaltung
gezahlt, über das Hausgeld. Der Messdienst hat von ihm nichts bekommen. Die
Messdienstabrechnung ist wie der Zettel, auf dem steht, wer am Tisch was
gegessen hat. Bezahlt wurde die Rechnung für den ganzen Tisch.

**Die Art entscheidet, nicht das Nebeneinander.** Eine Regel „nur auslassen,
wenn ein Hausgeld deckt“, wie in ADR 0259, fragte in den Finanzen das Falsche.
Ohne Hausgeld wäre die Messdienstabrechnung im eigenen Haus doppelt neben den
Brennstoffrechnungen, oder sie stünde allein für Geld, dessen Zahlung kein
Beleg zeigt.

**Ein Hinweis, weil die fehlende Zahl ehrlicher ist als eine geschätzte.** Fehlen
die Rechnungen für den Brennstoff, sind die Finanzen unvollständig. Die
Messdienstabrechnung als Ersatz einzusetzen, sähe vollständig aus und zählte
Geld, dessen Abfluss niemand belegt hat.

## Verworfene Alternativen

**Dieselbe Regel wie in der Abrechnung (ADR 0259): die Heizzeile des Hausgelds
auslassen.** Das Ergebnis wäre im WEG-Fall dieselbe Summe, aber nach der
falschen Logik. Die Finanzen zeigten die Messdienstabrechnung als Ausgabe, und
im eigenen Haus stünde sie neben den Brennstoffrechnungen doppelt.

**Die Messdienstabrechnung nur auslassen, wenn ein Hausgeld vorliegt.** Löst den
gemessenen Fall und lässt den des eigenen Hauses offen, siehe oben.

**Ohne Hausgeld die Messdienstabrechnung als Ersatz zählen.** Bequem, solange
die Rechnungen für den Brennstoff fehlen. Sobald sie da sind, wäre es doppelt,
und die Software könnte den Übergang nicht sicher erkennen.

## Folgen

- `lib/server/finanzen.ts` nimmt Belege der geltenden Art
  `messdienstabrechnung` aus den Kosten und setzt den Hinweis aus Punkt 3 an
  das Haus.
- `Objektfinanzen` bekommt Hinweise je Haus. Sie anzuzeigen ist ein Auftrag
  an die Oberfläche.

## Offene Punkte

- Ob die Finanzen später aus der Messdienstabrechnung eine Aufteilung zeigen
  (etwa wie viel der Heizkosten auf Warmwasser entfällt), ohne sie als
  Ausgabe zu zählen, ist nicht entschieden.
