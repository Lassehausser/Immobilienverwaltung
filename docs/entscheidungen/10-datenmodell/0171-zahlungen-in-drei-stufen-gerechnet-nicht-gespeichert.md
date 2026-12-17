---
id: 0171
titel: Zahlungen haben drei Stufen — Tag, Monat, Jahr — und nur die unterste wird gespeichert
status: entschieden
datum: 2026-09-22
bereich: datenmodell
betrifft:
  - supabase/migrations/0023_bankkonten_und_umsaetze.sql
  - supabase/migrations/0024_zahlung_regel_und_herkunft.sql
  - lib/finanzen/kennzahlen.ts
  - lib/server/finanzen.ts
grundlage: []
verwandt: [0095, 0156, 0157, 0164]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #325 hält fest, dass das Monatsdiagramm der Finanzen elf Nullen und
einen Jahresbetrag zeigt. Der Grund ist nicht die Darstellung: es gibt im
System **keine** monatlichen Zahlungen. Der einzige Schreibweg in `zahlung`
legt eine Zeile je Mietverhältnis und Abrechnungszeitraum an — die vom
Vermieter bestätigte Jahressumme, datiert auf den letzten Tag.

Daraufhin die Festlegung des Projektinhabers am 2026-09-22, sinngemäß im
Wortlaut:

> Sobald wir die Bank-API haben, machen wir mindestens einmal am Tag einen
> Fetch und schauen, ob eine Überweisung angekommen ist. Jedes Mal, wenn eine
> angekommen ist, speichern wir die ab. Dann sollte eine Überstruktur pro
> Monat schauen, ob Zahlungen in diesem Monat getätigt wurden, und die
> aufsummieren. Genau das Gleiche für das Jahr. Drei Stufen: Tag, Monat,
> Jahr. Monat baut auf Tag auf, Jahr baut auf Monat auf.

## Was davon schon dasteht

Am 2026-09-22 nachgemessen. **Der Stufenbau ist bereits das gebaute Modell**,
es fehlt allein der Import:

| Stufe | im Schema |
|---|---|
| Tag | `kontoumsatz` — je Buchung eine Zeile, mit `buchungstag`, `betrag_cent`, `verwendungszweck`, `gegenpartei_iban` |
| Zuordnung | `mieter.iban` (Migration 0028), Brücke `zahlung.kontoumsatz_id` |
| Herkunft | `zahlung.herkunft`: `kontoumsatz` oder `vermieter`, mit Bedingung erzwungen |
| Art | `zahlung.art`: Miete, Nebenkosten, Nachzahlung, Guthaben, Kaution, Sonstige |

Dazu eine Eigenschaft, die den täglichen Abruf von selbst absichert:
`kontoumsatz` trägt `unique (bankkonto_id, quelle_kennung)`. **Zweimal
abrufen kann keine Doppelbuchung erzeugen** — die Datenbank weist die zweite
ab. Der Abruf braucht deshalb kein Gedächtnis darüber, was er schon geholt
hat.

## Entscheidung

**Drei Stufen, und nur die unterste wird gespeichert.**

| Stufe | wo sie herkommt |
|---|---|
| **Tag** | gespeichert: `kontoumsatz`, und daraus `zahlung` mit Datum |
| **Monat** | **gerechnet** beim Lesen, aus den Tagen |
| **Jahr** | **gerechnet** beim Lesen, aus den Monaten |

**Keine gespeicherten Zwischensummen.** Weder eine Tabelle je Monat noch eine
je Jahr, weder als Spalte noch als materialisierte Sicht.

**Die Zuordnung einer Buchung zum Mietverhältnis ist ein Vorschlag, keine
Feststellung.** Wo die IBAN eindeutig auf genau ein Mietverhältnis passt, darf
sie durchlaufen; wo nicht, wird gefragt. Dieselbe Linie wie
`schlageObjektVor()`: bei Zweifel kein Vorschlag.

**Die bestätigte Jahressumme bleibt**, als gröbste Stufe und als
Rückfallweg — sie ist heute die einzige Quelle und bleibt für jeden Zeitraum
richtig, in dem nichts Feineres vorliegt. → ADR 0157

## Begründung

**Die Datenmenge trägt kein Vorrechnen.** Ein selbstverwaltender Vermieter
hat Größenordnung fünfzig Mietverhältnisse und zwölf Monate im Jahr. Die
Summe über ein paar hundert Ganzzahlen kostet nichts, und Regel 1 macht sie
exakt: ganze Cent summieren sich ohne Rundung.

**Gespeicherte Zwischensummen laufen auseinander, und zwar still.** Eine
nachträgliche Buchung der Bank, eine Korrektur, eine Zahlung, die der
Vermieter einem anderen Mietverhältnis zuordnet — jedes Mal müssten Tag,
Monat und Jahr nachgezogen werden. Wird eine Stufe vergessen, sagt der Monat
etwas, das die Tage nicht hergeben. Beide Zahlen sehen plausibel aus, und
niemand merkt es. Dieselbe Sorte Fehler wie die Doppelzählung aus Issue #137.

**Der gewünschte Nutzen kommt nicht vom Speichern.** „Immer mit der
Granularität arbeiten, die wir brauchen" hängt daran, dass die **unterste**
Stufe stimmt. Genau die ist heute kaputt: die einzige Zahlung im System gibt
sich als Buchung vom letzten Tag des Zeitraums aus. Das Speichern von Monat
und Jahr würde diesen Fehler nach oben durchreichen, nicht beheben.

**Und das Rechnen gibt es schon.** `lib/finanzen/kennzahlen.ts` rechnet Soll
und Ist bereits je Monat aus den Zahlungen. Diese Hälfte funktioniert; nur
ihre Eingabe ist falsch.

## Verworfene Alternativen

**Monats- und Jahressummen speichern.** Vom Projektinhaber vorgeschlagen und
nach Rücksprache am 2026-09-22 verworfen. Das Argument dafür bleibt gültig und
steht hier, damit es nachlesbar ist: wächst der Bestand irgendwann so weit,
dass das Summieren spürbar wird, ist eine Zwischensumme der übliche Weg. Bis
dahin kostet sie mehr Richtigkeit, als sie an Geschwindigkeit bringt. Sollte
es so weit kommen, ist eine materialisierte Sicht der bessere Griff als eine
Tabelle, die von Hand gepflegt wird.

**Die Zuordnung automatisch und endgültig.** Verworfen: der Partner überweist,
das Konto ist gemeinsam, der Mieter wechselt die Bank. Eine falsch zugeordnete
Zahlung ändert das Bild zweier Mietverhältnisse auf einmal.

**Die bestätigte Jahressumme abschaffen, sobald der Import steht.** Verworfen:
sie bleibt für Zeiträume vor dem Import die einzige Quelle, und für
Vermieter ohne Bankanbindung die einzige überhaupt.

## Folgen

- 2026-09-22: Der Abruf braucht kein Gedächtnis — `quelle_kennung` je Konto
  ist eindeutig, und ein zweiter Abruf desselben Tages läuft ins Leere.
- 2026-09-22: Issue #325 ist mit dieser Entscheidung **nicht** behoben. Sie
  sagt, wie es sein soll; die falsche Kurve steht weiter da.
- 2026-09-22: Die zweite Hälfte von Issue #209 — der Abgleich und die stille
  Zustimmung — hängt an der untersten Stufe und nicht an dieser Entscheidung.

## Offene Punkte

- 2026-09-22: **Wie oft abgerufen wird und was bei einem Ausfall geschieht.**
  „Mindestens einmal am Tag" ist gesagt; ob stündlich, was bei einem Fehler
  der Bank passiert und wie weit zurück ein Abruf greift, ist offen.
- 2026-09-22: **Woran eine Überweisung als eindeutig gilt.** IBAN allein, IBAN
  und Betrag, oder IBAN und Verwendungszweck. Die Antwort entscheidet, wie oft
  der Vermieter gefragt wird.
- 2026-09-22: **Was mit einer Buchung geschieht, die zu keinem Mietverhältnis
  passt.** Sie gehört nicht verworfen — eine Handwerkerrechnung, die abgeht,
  ist ebenfalls eine Bewegung auf dem Konto.
