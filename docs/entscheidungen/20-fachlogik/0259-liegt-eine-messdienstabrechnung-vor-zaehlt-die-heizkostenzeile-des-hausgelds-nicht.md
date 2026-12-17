---
id: 0259
titel: Liegt für Objekt und Zeitraum eine Messdienstabrechnung vor, geht die Heizkostenzeile einer Hausgeldabrechnung nicht in die Betriebskostenabrechnung ein
status: entschieden
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/heizkostenvorrang.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0020, 0122, 0130, 0230, 0242]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-02 hat Lasse den Belegupload mit den echten Unterlagen einer
Eigentumswohnung durchlaufen (Issue #587). Für dieselbe Wohnung lagen zwei
Unterlagen vor, die dieselben Heizkosten enthalten:

- die Hausgeldabrechnung 2025 des Verwalters mit einer Zeile „Sammelkonto
  Heizkosten“, Anteil der Wohnung 753,50 €,
- die Messdienstabrechnung 2025 mit Heizkosten 403,68 € und
  Warmwasserkosten 349,82 €, zusammen 753,50 €, bei denselben Gesamtkosten der
  Liegenschaft.

Wer beide bestätigt, hat die Heizkosten doppelt in der
Betriebskostenabrechnung, im Lauf 753,50 € zu viel. Die Doppelprüfung aus
ADR 0130 sieht es nicht: sie vergleicht Kostenart und Betrag auf den Cent, und
hier steht eine Zeile gegen zwei. ADR 0230 nennt „Heizung und Wasser je
Wohnung vom Messdienst“ und lässt die Hausgeld-Heizzeile unbehandelt; ADR 0242
behandelt die Hausgeldabrechnung wie eine Rechnung.

Lasse war zuerst unsicher, welche Unterlage Vorrang haben soll, und hat dann
entschieden: „10 Messdienst“.

## Entscheidung

**Decken bestätigte Zeilen einer Messdienstabrechnung derselben Art, die im
Abrechnungszeitraum selbst zählt, den Leistungszeitraum der Heizkostenzeile
einer Hausgeldabrechnung, geht diese Heizkostenzeile nicht in die
Betriebskostenabrechnung ein. Die Abrechnungsprüfung nennt sie mit Grund.**

Im Einzelnen:

1. **Die Heizkostenzeile** ist eine bestätigte Kostenzeile eines Belegs der
   geltenden Art `hausgeldabrechnung` mit einer der Kostenarten `heizung`,
   `warmwasser` oder `heizung_warmwasser_verbunden`. Erkannt wird sie an der
   Kostenart, die der Vermieter beim Bestätigen gewählt hat, nicht am Text
   des Blattes.
2. **Liegt vor** heißt: bestätigte Kostenzeilen von Belegen der geltenden
   Art `messdienstabrechnung` am selben Objekt decken den Leistungszeitraum
   der Heizkostenzeile **lückenlos**, allein oder aneinander anschließend.
   Berühren genügt nicht.
3. **Dieselbe Art.** Heizung nur gegen Heizung (`heizung` oder
   `heizung_warmwasser_verbunden` im Messdienst), Warmwasser nur gegen
   Warmwasser (`warmwasser` oder `heizung_warmwasser_verbunden`). Eine
   Heizkostenzeile `heizung_warmwasser_verbunden` im Hausgeld braucht beide
   Teile gedeckt. Im gemessenen Fall trägt das Sammelkonto mit der Kostenart
   `heizung` 753,50 €, und der Messdienst deckt es mit Heizung und Warmwasser.
4. **Nur was im Zeitraum selbst zählt.** Hausgeld- und Messdienstzeilen
   kommen nur von Belegen, die in dieser Abrechnung zählen, nach derselben
   Regel wie jeder Beleg: beim Abflussprinzip nach dem Tag der Zahlung, beim
   Leistungsprinzip nach dem Leistungszeitraum. Eine Messdienstabrechnung,
   die erst im Folgejahr bezahlt ist, verdrängt in diesem Jahr nichts.
5. **Ausgelassen wird in der Abrechnung, nicht beim Bestätigen.** Die Zeile
   bleibt gespeichert. Wird die Messdienstabrechnung entfernt oder ihre
   Bestätigung zurückgenommen, geht sie wieder ein. Die Reihenfolge des
   Hochladens spielt keine Rolle.
6. **Gesagt wird es, nicht gesperrt.** Die ausgelassene Zeile steht in der
   Abrechnungsprüfung und am Rechenergebnis, mit Betrag, Beleg und den
   Messdienstabrechnungen, die dieselben Kosten tragen. Gerechnet wird
   trotzdem.
7. **Ohne deckende Messdienstabrechnung bleibt die Heizkostenzeile**, wie sie
   ist. Das ist der Stand vor dieser Entscheidung und ändert sich nicht.

## Begründung

**Der Messdienst trägt die Einzelheiten, das Hausgeld nur die Summe.** Die
Messdienstabrechnung verteilt nach Verbrauch und Fläche und nennt die Beträge
je Wohnung; das Hausgeld übernimmt daraus eine Zeile. Wer sich für eine der
beiden entscheiden muss, nimmt die, die erklärt, woher die Zahl kommt.

**An der Kostenart und nicht am Text.** „Sammelkonto Heizkosten“ heißt bei
jedem Verwalter anders. Die Kostenart hat der Vermieter selbst gewählt, sie
ist bestätigt und eindeutig.

**In der Abrechnung und nicht beim Bestätigen**, weil die Zeile richtig
gelesen und richtig bestätigt ist: falsch ist nur, sie zweimal zu zählen.
Gelöscht oder gar nicht erst angelegt, käme sie nicht zurück, wenn die
Messdienstabrechnung wieder geht, und niemand sähe, dass sie fehlt.

**Gesagt und nicht gesperrt**, weil der Fall eindeutig ist und die Lösung
feststeht. Eine Sperre fragte den Vermieter nach einer Antwort, die er schon
gegeben hat.

**Decken und nicht berühren, dieselbe Art und nicht dieselbe Gruppe.**
Ausgelassen wird eine Zahl, die anderswo schon steht. Das ist nur sicher,
wenn die andere Stelle denselben Zeitraum und dieselbe Kostenart trägt: eine
Heizperiode Mai bis April deckt das Kalenderjahr des Hausgelds zur Hälfte,
und eine Messdienstabrechnung nur über Warmwasser trägt keine Heizung. Im
Zweifel bleibt die Zeile, und gerechnet wird wie vor dieser Entscheidung.

**Nur was im Zeitraum zählt**, weil eine Auslassung sonst Kosten verschiebt,
die in diesem Jahr gar nicht ankommen: beim Abflussprinzip fehlten die
Heizkosten im Jahr des Hausgelds, obwohl der Messdienst dort nicht zählt.
Dass sie dafür beim Abflussprinzip in zwei Jahren ankommen können, steht
unter „Offene Punkte“.

## Verworfene Alternativen

**Das Hausgeld hat Vorrang, der Messdienst wird ausgelassen.** Am 2026-10-02
gefragt, von Lasse verworfen.

**Die Doppelprüfung aus ADR 0130 um „Summe der Teile gleich Summe der
Gegenseite“ erweitern.** Sie meldet nur und lässt den Vermieter entscheiden.
Hier ist die Entscheidung schon getroffen, und ein Hinweis, der immer gleich
beantwortet wird, wird überlesen. Die Betragsgleichheit taugt zudem nicht als
Kennzeichen: weicht der Verwalter um einen Cent ab, wäre die Doppelung wieder
unsichtbar.

**Beim Bestätigen der Hausgeldabrechnung die Heizzeile gar nicht anlegen.**
Hängt an der Reihenfolge: kommt der Messdienst später, stand die Zeile schon.
Und sie käme nicht zurück, wenn der Messdienst geht.

**Die Gesamtkosten der Liegenschaft vergleichen** (Issue #587, Vorschlag 2).
Sie stehen nur in der Lesung, nicht in den bestätigten Zahlen, und eine Regel
der Abrechnung soll nur mit Bestätigtem arbeiten (Regel 8).

**Ein Berühren der Zeiträume und die ganze Gruppe genügen lassen.** So
stand es im ersten Entwurf dieser Einreichung. Die Durchsicht hat gezeigt,
dass dann ein Tag Überschneidung oder eine Messdienstabrechnung nur über
Warmwasser die ganze Heizzeile verdrängt, und beim Abflussprinzip eine erst
im Folgejahr bezahlte Messdienstabrechnung die Heizkosten aus dem Jahr
nimmt, in dem sie anfielen.

## Folgen

- `lib/heizkostenvorrang.ts` hält die Regel rein, ohne Datenbank.
  `ladeUndRechne` in `lib/server/abrechnung.ts` wendet sie auf die bestätigten
  Zeilen der Belege an, die im Zeitraum zählen, und lässt die genannten aus,
  bevor gerechnet wird.
  `lib/abrechnung/` bleibt unberührt; die Golden Tests ändern sich nicht.
- `Gerechnet`, `NichtGerechnet` und `Pruefung` im Vertrag tragen
  `ausgelassen`, eine Liste mit Grund `heizkosten_beim_messdienst`. Der Satz
  dazu gehört der Oberfläche.
- 2026-10-02: Dazu `hinweise_abrechnung` an denselben drei Stellen, mit Art
  `heizkosten_teilweise_gedeckt` und einem Satz für den Vermieter (siehe
  „Offene Punkte“, teilweise gedeckt).
- Der Fingerabdruck eines gespeicherten Standes hängt am Ergebnis. Ein
  Entwurf, der vor dieser Entscheidung mit beiden Zeilen gespeichert wurde,
  gilt danach als abweichend und wird beim nächsten Festhalten ersetzt
  (ADR 0205). Ein freigegebener Stand bleibt, wie er ist (ADR 0054).
- Entscheidung und Code stehen in derselben Einreichung, als Ausnahme von
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen
  Code“), die Lasse am 2026-10-02 für diese Runde festgelegt hat.

## Offene Punkte

- **Die Miete der Messgeräte und der Messdienst selbst** stehen auf manchen
  Hausgeldabrechnungen als eigene Zeile (`messgeraetemiete_heizung`,
  `messgeraetemiete_warmwasser`, `messdienst`) und stecken auf anderen im
  Sammelkonto. Ob die Messdienstabrechnung sie dann ebenfalls trägt, sagt
  keine bestätigte Zahl. Sie bleiben heute stehen.
- **Eine Hausgeldabrechnung, deren Heizzeile vom Messdienst abweicht**, etwa
  weil der Verwalter anders abgegrenzt hat, wird genauso ausgelassen. Ob die
  Abweichung gemeldet werden soll, ist nicht entschieden.
- **Mehrere Wohnungen im Objekt**: Die Regel fragt je Objekt und Zeitraum,
  nicht je Wohnung. Trägt eine Messdienstabrechnung nur die Beträge einer
  Wohnung, die Hausgeldabrechnung einer anderen Wohnung desselben Objekts
  aber ihre eigene Heizzeile, fiele auch diese heraus. Im gemessenen Bestand
  hat jedes Objekt mit Hausgeld eine Wohnung; für Objekte mit mehreren
  Eigentumswohnungen ist das zu klären.
- **Teilweise gedeckt**: Deckt der Messdienst nur einen Teil des Zeitraums
  (Heizperiode Mai bis April gegen ein Kalenderjahr), bleibt die ganze
  Heizzeile des Hausgelds stehen, und der gedeckte Teil zählt doppelt. Ob das
  als Rückfrage angehalten werden soll, ist nicht entschieden.
- 2026-10-02: **Teilweise gedeckt wird gesagt.** Berühren Messdienstzeilen
  derselben Art den Zeitraum, ohne ihn zu decken, gibt die
  Abrechnungsprüfung einen Hinweis (`hinweise_abrechnung`, Art
  `heizkosten_teilweise_gedeckt`, mit dem Betrag der Heizzeile und dem der
  berührenden Messdienstzeilen): „Heizkosten können doppelt zählen: die
  Messdienstabrechnung deckt den Zeitraum … nur teilweise. Bitte prüfen.“
  Ein Hinweis und kein Hindernis: die Oberfläche hat noch keinen Weg, ihn
  aufzulösen, und eine Sperre ohne Ausweg blockierte die Abrechnung.
  Gerechnet wird mit beiden Zeilen. Offen bleibt, ob er zur Rückfrage wird,
  sobald es einen Ausweg gibt (Durchsicht, Befund N2).
- 2026-10-02: **Beim Abflussprinzip können die Heizkosten in zwei Jahren
  ankommen.** Ist das Hausgeld im Jahr X bezahlt und die
  Messdienstabrechnung im Jahr Y, zählt die Heizung in X über das Hausgeld
  und in Y über den Messdienst; keine der beiden Abrechnungen sieht die
  andere. Das folgt aus dem Abflussprinzip und Punkt 4, nicht aus einem
  Fehler; ob und wie es auszugleichen ist, hängt an den Rechtsfragen zum
  Abfluss (#583). Gebaut ist dafür nichts (Durchsicht, Befund N4).
- **Die Finanzen zählen weiter doppelt.** `lib/server/finanzen.ts` nimmt jede
  Kostenzeile jedes bestätigten Belegs im Jahr in die Kosten des Hauses,
  ohne diese Regel. Liegen Hausgeld und Messdienst vor, steht die Heizung
  dort zweimal. Nicht Teil dieser Entscheidung.
