---
id: 0374
titel: Kommt dieselbe Frage der Abrechnung mehrmals, wird sie einmal gestellt — als „Alle …“, wo die Antwort für alle gleich ist, als Liste mit einem Speichern, wo sie sich unterscheidet; einzeln nur, was selten ist und je Fall verschieden
status: entschieden
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - lib/hindernisbuendel.ts
  - lib/server/listenantworten.ts
grundlage: []
verwandt: [0303, 0307, 0338, 0368, 0369]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bei der Runde zu Bündel B am 2026-10-10 hat Lasse geschrieben: „grundsätzlich
sollten wir uns überlegen, welche Fragen man für die Erstellung einer BKA, wo
man mehr als eine Einheit besitzt, zusammenlegen kann“ (Issue #976). Im
Testlauf vom 2026-10-09 standen dreizehn gleiche Punkte „vollständig gezahlt?“
untereinander, einer je Mietverhältnis (#928).

Zwei Fragen waren schon gebündelt: „Alle vollständig gezahlt“ (ADR 0303, #928)
und die Personenzahl als Liste mit „alle stimmen noch“ (ADR 0338). Für die
übrigen gab es keine Regel. Am 2026-10-15 wurden alle Hindernisse und Hinweise
der Abrechnung danach durchgezählt, ob sie je Mietverhältnis, je Wohnung oder
je Rechnung kommen, und Lasse hat je Frage entschieden (Fragen 23 bis 33,
alle „ja“).

## Entscheidung

**Kommt dieselbe Frage der Abrechnung für mehrere Mietverhältnisse, Wohnungen
oder Rechnungen, wird sie einmal gestellt. Ist die Antwort für alle gleich,
genügt ein Knopf „Alle …“. Unterscheidet sie sich, steht eine Liste mit einem
Feld je Fall und einem Speichern. Einzeln bleibt nur, was selten ist und sich
je Fall wirklich unterscheidet.** Jede neue Frage der Abrechnung folgt dieser
Regel von Anfang an.

Je Frage, Stand 2026-10-15:

| Frage | Kommt je | Form |
|---|---|---|
| Vorauszahlung vollständig gezahlt? | Mietverhältnis | „Alle vollständig gezahlt“, wie gebaut (ADR 0303) |
| Personenzahl | Mietverhältnis | Liste mit „alle stimmen noch“, wie entschieden (ADR 0338) |
| Vorauszahlung fehlt | Mietverhältnis | Liste, ein Feld je Mieter, ein Speichern |
| Auszug nur vorläufig | Mietverhältnis | einzeln |
| Mietvertrag noch nicht geprüft | Mietverhältnis | einzeln, mit Weg zum Vertrag |
| Wohnfläche fehlt | Wohnung | Liste, ein Feld je Wohnung, im Schritt selbst, ein Speichern |
| Miteigentumsanteile fehlen | Wohnung | ebenso |
| Wassermengen fehlen | Wohnung | ebenso |
| Rechnung noch nicht geprüft | Rechnung | ein Punkt „N Rechnungen prüfen“ mit Weg in die Sammelprüfung |
| Monat der Zahlung fehlt | Rechnung | Liste, ein Feld je Rechnung, ein Speichern |
| Kein Verteilerschlüssel | Kostenzeile | einmal je Kostenart; die Antwort gilt für alle Zeilen dieser Kostenart im Zeitraum |
| Abschlag oder Mahnung ohne Rechnung | Rechnung | einzeln |
| „laut Messdienst“ ohne Beträge | Kostenzeile | einzeln |
| Hinweise zur Kenntnis (bezahlt kurz vor Ende des Zeitraums, zählt in ein anderes Jahr) | Rechnung | eine Überschrift, darunter die Liste |

**Was der Server dafür liefert.** Die Hindernisse kommen gebündelt: je Art ein
Punkt mit der Liste der Fälle, beim Schlüssel je Kostenart. Wo eine Liste mit
einem Speichern steht, nimmt der Server alle Antworten in einer Anfrage an und
schreibt sie ganz oder gar nicht. Ein Schlüssel, der einmal je Kostenart
gegeben wird, gilt für jede Kostenzeile dieser Kostenart im
Abrechnungszeitraum, die noch keinen hat; Zeilen mit einem Schlüssel bleiben,
wie sie sind.

## Begründung

**Dieselbe Frage dreizehnmal ist keine Prüfung, sondern Fleißarbeit.** Wer
mehrere Wohnungen hat, liest jede Frage einmal und beantwortet sie für alle;
das Produkt soll ihm diese Form geben, statt ihn durch dreizehn Kästen zu
schicken.

**Liste statt „Alle“, wo die Antworten verschieden sind.** Eine Vorauszahlung
oder eine Wohnfläche ist je Fall eine andere Zahl. Ein Knopf „Alle gleich“
wäre dort falsch; die Liste spart trotzdem das Öffnen und Schließen je Punkt.

**Im Schritt selbst**, weil jeder Weg zum Objekt ein Umweg ist (ADR 0373). Eine
Fläche oder ein Anteil ist ein Feld, keine Seite.

**Ganz oder gar nicht**, weil eine halb gespeicherte Liste eine Frage
hinterlässt, von der der Vermieter glaubt, sie sei beantwortet.

**Der Schlüssel je Kostenart**, weil die Zeilen einer Kostenart in einem Haus
fast immer nach demselben Schlüssel gehen. Wo nicht, ändert der Vermieter die
einzelne Zeile an der Rechnung.

**Einzeln, was selten ist**, weil eine Liste für einen Fall eine Überschrift
mehr ist, als die Frage braucht.

## Verworfene Alternativen

**Alle Fragen in einem großen Formular.** Verschiedene Fragen haben
verschiedene Wege und Folgen; gebündelt wird dieselbe Frage, nicht alle.

**Den Schlüssel je Kostenzeile weiter einzeln fragen.** Das ist der Zustand,
der bei vielen gelesenen Zeilen je Rechnung zu langen Listen gleicher Fragen
führt.

## Folgen

- 2026-10-15: Server: gebündelte Hindernisse, Speichern mehrerer Antworten in
  einer Anfrage, Schlüssel je Kostenart. Oberfläche (Nico): Listen, Knöpfe
  „Alle …“, Überschrift für die Hinweise.
- 2026-10-15: Gebaut (Serverhälfte). Die Bündel stehen zusätzlich zu den
  Hindernissen in `Pruefung.gebuendelt` (`lib/hindernisbuendel.ts`), die
  Hindernisse selbst bleiben je Fall: an ihnen hängt, ob gerechnet wird.
  Gebündelt werden `zahlungsangabe_fehlt`, `kein_schluessel` (je Kostenart)
  und `keine_vorauszahlung`. Fläche, Anteile, Wassermengen und die
  Personenzahl waren schon ein Punkt mit Liste; die zu prüfenden Rechnungen
  sind seit ADR 0315 ein Hinweis mit Liste (`belege_ungeprueft`). Vier Wege,
  je ein Schreibbefehl an eine Tabelle: `POST /api/objekte/[id]/vorauszahlungen/[jahr]`
  (`insert`), `…/flaechen-und-anteile` und `…/zahlungsmonate` (`upsert` über
  vorher gelesene Zeilen), `…/schluessel-je-kostenart/[jahr]` (`update` mit
  Filter). Ganz oder gar nicht heißt: erst jede Antwort prüfen, dann ein Befehl.
  Eine Transaktion über mehrere Befehle gibt es ohne Datenbankfunktion nicht;
  wird eine Zeile zwischen Lesen und Schreiben entfernt, legte der `upsert`
  sie neu an.
- 2026-10-15: Lasse auf die Rückfragen: Eine Vorauszahlung, die über die
  Liste eingetragen wird, gilt ab Beginn des Abrechnungszeitraums, oder ab
  Mietbeginn, wenn der später liegt; über die Zeit davor behauptet das System
  nichts. Deshalb fehlt die Vorauszahlung jetzt je Zeitraum: `keine_vorauszahlung`
  steht, wenn am ersten Tag des Mietverhältnisses im Zeitraum keine Stufe gilt,
  auch wenn später eine beginnt (vorher nur ohne jede Stufe). Ein früherer
  Zeitraum fragt also wieder. Dem Rechenkern, der eine Vorauszahlung ab
  Mietbeginn verlangt, rückt der Server eine erste Stufe, die spätestens am
  ersten Tag im Zeitraum beginnt, auf den Mietbeginn; im Zeitraum rechnet er
  dasselbe (`lib/stufen-im-zeitraum.ts`). Das Bündel zum Schlüssel trägt je
  Kostenart das Katalogangebot nach derselben Regel wie an der Rechnung
  (`katalogangebot`, ADR 0368 Punkt 3). Das Restrisiko des `upsert` nimmt
  Lasse hin; die Startseite wird nicht gebündelt.

## Offene Punkte

- 2026-10-15: Wie oft jede Frage in einem echten Lauf gleichzeitig steht, ist
  nur für „vollständig gezahlt?“ (dreizehn, 2026-10-09) gezählt.
