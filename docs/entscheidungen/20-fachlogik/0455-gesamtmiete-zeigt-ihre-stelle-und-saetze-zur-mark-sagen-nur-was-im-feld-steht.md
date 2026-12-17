---
id: 0455
titel: Die Gesamtmiete geht mit ihrer Stelle als Prüfwert mit, der Hinweis zur Mark steht nur an der Kaltmiete, und die Sätze an den Mietbeträgen sagen in höchstens zwei Sätzen, was wirklich im Feld steht
status: entschieden
datum: 2026-11-03
bereich: fachlogik
betrifft:
  - lib/server/vertragsvorschlag.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/vertragsangaben.ts
grundlage:
verwandt: [0219, 0281, 0334, 0343, 0434]
ersetzt:
geprueft: nein
---

## Kontext

Testlauf durch Dokumente und Prüfbildschirme am 2026-11-02, ein Mietvertrag
in D-Mark (Issue #1525). Drei Dinge fielen am Prüfbildschirm auf.

Unter der Kaltmiete stand der Satz zur Gesamtmiete: „… ergeben zusammen X;
als Gesamtmiete steht Y da“. Seit dem Zweig `testlauf-dokumente` zeigen die
anderen Beträge im Satz ihre Stelle auf dem Blatt, die Gesamtmiete nicht. Ihre
Stelle wird seit jeher gesucht (`FELDTABELLEN.mietvertrag`), ging aber im
Vorschlag verloren, weil `felder` nur Felder der Maske führt und die
Gesamtmiete ein Prüfwert ist.

Bei einem Vertrag in Mark stand unter einer Vorauszahlung „Vorbelegt ist der
Betrag nur bei Vorauszahlung Heizkosten“, während das Feld leer war. In Mark
wird nie vorbelegt, das Feld trägt die Umrechnung nur als Vorschlag
(ADR 0343). Unter der Kaution stand rot „nicht als Betrag zu lesen: "DM"“,
denn gelesen war nur das Zeichen.

Im Nachbau mit Beispieldaten zeigte sich ein viertes Problem, und Lasse hielt
es fest: „diese sätze können wir in der länge so nicht stehen lassen“. Der
Bildschirm hängt alle Hinweise eines Feldes aneinander. Der Hinweis zur Mark
hatte drei Sätze und stand seit ADR 0343 an der Kaltmiete **und** an jeder
Vorauszahlung mit Vorschlag. Der Satz zum doppelten Betrag hatte drei Sätze.
Unter einem Feld standen so fünf und sechs Sätze, gegen die Regel aus
ADR 0334 (höchstens zwei). Der Hinweis zur Mark widersprach sich außerdem
selbst: „Tragen Sie sie selbst ein“ stand neben dem Knopf, der die Umrechnung
übernimmt.

## Entscheidung

1. **Die Gesamtmiete geht als Prüfwert mit.** Der Vertragsvorschlag trägt
   `pruefwerte.gesamtmiete.fundstelle`, den Rahmen, den die Suche ohnehin
   findet, oder null. Ein Feld der Maske wird sie nicht. Die Oberfläche kann
   damit das Wort „Gesamtmiete“ im Satz auf ihre Stelle zeigen lassen.

2. **Der Hinweis zur Mark steht nur an der Kaltmiete**, in zwei Sätzen:
   „Der Vertrag steht in DM. Die heutige Miete steht meist in einer späteren
   Mietanpassung.“ An den Vorauszahlungen steht er nicht mehr. Dort sagt der
   Vorschlag am Feld („Vertrag in DM, … DM → … EUR“) dasselbe.

3. **Der Satz zum doppelten Betrag hat zwei Sätze**, nennt den Betrag in der
   Währung des Vertrags und sagt „vorgeschlagen“, wo das Feld in Mark nur den
   Vorschlag trägt:
   „90,00 DM steht nur einmal im Vertrag, war aber beiden Vorauszahlungen
   zugeordnet. Vorgeschlagen ist er nur bei den Heizkosten.“ In Euro
   entsprechend „Vorbelegt ist er nur bei den Betriebskosten.“ Der Nachsatz
   „Sehen Sie auf dem Dokument nach“ entfällt, denn die Namen im Satz zeigen
   ihre Stelle.

4. **Eine Kaution, von der nur das Zeichen gelesen ist**, nimmt ihre Zahl aus
   dem gelesenen Ausschnitt, wenn dort genau ein Betrag in Mark steht. Sie
   bekommt dann wie jede Kaution in Mark die Umrechnung als Vorschlag. Steht
   keiner oder mehr als einer dort, kommt ein leichter Hinweis:
   „Die Kaution steht in DM, ihr Betrag war nicht zu lesen. Sehen Sie auf dem
   Dokument nach.“ Ein Wert mit Ziffern, der sich nicht lesen lässt, behält
   den schweren Befund mit dem gelesenen Wortlaut.

## Begründung

Der Rahmen der Gesamtmiete ist schon da. Ihn mitzuschicken kostet keinen
Modellaufruf und gilt auch für schon gelesene Verträge. Ein Feld der Maske
wäre falsch, denn übernommen wird die Gesamtmiete nicht. Sie dient der
Gegenprobe, und zwei Sätze nennen sie (`vertrag_gesamtmiete`,
`vertrag_einmalzahlung_frage`). Eine Angabe neben den Feldern dient beiden.

Den Hinweis zur Mark einmal zu sagen, reicht. Er gilt für den ganzen Vertrag,
und jede Vorauszahlung zeigt ihre Umrechnung ohnehin selbst. Wiederholt hing
er an jedem anderen Satz des Feldes und machte den eigentlichen Befund
unlesbar.

Ein Satz, der „vorbelegt“ sagt, während das Feld leer ist, liest sich wie ein
Fehler der Software. Bei der Kaution gilt dasselbe für das Zitat „"DM"“: ein
fehlender Betrag ist kein verlesener, und ein roter Satz verlangt mehr, als
der Fall braucht. Die Abrechnung braucht die Kaution nicht.

## Verworfene Alternativen

- **Den Rahmen der Gesamtmiete am Befund `vertrag_gesamtmiete` aufhängen.**
  Das war Nicos zweiter Vorschlag. Der Satz zur Einmalzahlung nennt die
  Gesamtmiete auch, und an einem Befund hinge der Rahmen dort nicht.
- **Alle Hinweise eines Feldes am Server zu einem Satz zusammenfassen.** Wie
  zwei Hinweise an einem Feld erscheinen, entscheidet die Oberfläche. Der
  Server sorgt dafür, dass keiner doppelt kommt und jeder kurz ist.
- **Die Kaution aus dem ganzen Seitentext suchen.** Auf einem Altvertrag
  stehen viele Beträge in Mark. Nur der eigene Ausschnitt sagt, welcher die
  Kaution ist.

## Folgen

- Die Oberfläche nimmt „Gesamtmiete“ in die Verweiswörter auf und liest den
  Rahmen aus `pruefwerte.gesamtmiete.fundstelle`. Der Typ in
  `app/anbindung/typen.ts` und der Nachbau in `app/anbindung/mock.ts` sind
  Nicos Hälfte.
- Treffen trotzdem zwei Hinweise an einem Feld zusammen, sollte nur der
  wichtigere dastehen und der zweite hinter „Mehr“. Das ist ebenfalls Nicos
  Hälfte.
- ADR 0343, Folgen („Der Hinweis zur Mark hängt an den Betragsfeldern“), gilt
  für die Vorauszahlungen nicht mehr.
- Test: `tests/vertragsvorschlag.test.ts` (Prüfwert),
  `tests/betraege-mark-pacht.test.ts` (Hinweis nur an der Kaltmiete),
  `lib/beleg/__tests__/vertragsangaben.test.ts` (Satz zum doppelten Betrag in
  Mark und Euro), `lib/beleg/__tests__/mietvertrag.test.ts` (Kaution aus dem
  Ausschnitt).

## Offene Punkte

- „Vorgeschlagen“ setzt voraus, dass das Feld in Mark eine Umrechnung trägt.
  Steht der Vertrag nur nach dem Fragebogen in Mark, ohne Zeichen an den
  Zahlen, gibt es keinen Vorschlag (ADR 0343, Punkt 2). Dann läuft die Probe
  auf den doppelten Betrag auch nicht, und der Satz entsteht nicht.
- Im Testlauf stand der Satz zur Gesamtmiete an einem Vertrag in Mark, obwohl
  dort nach ADR 0343 nicht nachgerechnet wird. Vermutlich war der Vertrag nur
  zum Teil als Mark erkannt. Nachgesehen ist das nicht, die Daten liegen in
  Nicos Konto.
