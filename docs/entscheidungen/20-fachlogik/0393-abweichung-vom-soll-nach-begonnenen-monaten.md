---
id: 0393
titel: Die Abweichung vom Soll in den Finanzen hält das Eingegangene gegen das Soll der begonnenen Monate bis heute, und in der Summe mehrerer Häuser zählen nur Häuser mit erfassten Zahlungen
status: entschieden
datum: 2026-10-16
bereich: fachlogik
betrifft:
  - lib/finanzen/kennzahlen.ts
  - lib/server/finanzen.ts
grundlage:
  - "§ 556b Abs. 1 BGB"
verwandt: [0109, 0157, 0171, 0318]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1178, Punkt 1: die Oberfläche rechnete die Differenz zwischen
Eingegangenem und Soll selbst (`components/finanzen-ansicht.tsx`,
`k.istCent - k.sollGesamtCent`). PR #1219 hat sie als
`abweichungVomSollCent` in den Kern geholt (`lib/finanzen/kennzahlen.ts`),
mit derselben Regel: Ist minus Soll des ganzen Zeitraums, null ohne erfasste
Zahlung. Die Durchsicht von Nicos PR #1222, die denselben Punkt baute, fand an
dieser Regel zwei Fehler, die vorher schon in der Oberfläche standen und mit
dem Umzug zur Serverwahrheit geworden wären:

- **Das laufende Jahr.** Der Zeitraum ist das ganze Wirtschaftsjahr;
  `lib/server/finanzen.ts` begrenzt ihn nicht. Das Soll zählt bis zum
  Jahresende, das Ist nur bis heute. Im Oktober steht ein Haus mit pünktlich
  gezahlten Mieten deshalb rot rund zwei Monatsmieten „unter Soll“.
- **Die Summe über mehrere Häuser.** `summiereBasis` setzt das Ist bekannt,
  sobald ein Haus Zahlungen hat, und zieht dann das Soll **aller** Häuser ab,
  auch das der Häuser ohne erfasste Zahlung. Beispiel: Haus A voll bezahlt,
  10.000 € Ist gegen 10.000 € Soll; Haus B ohne Bankkonto, 12.000 € Soll. Je
  Haus ergibt das 0 und unbekannt, oben steht rot „12.000 € unter Soll“.

Lasse hat am 2026-10-16 entschieden, dass das Soll für den Vergleich bis heute
zählt und nur die Differenz betrifft. Offen blieb, ob tagesgenau oder nach
Monaten; am selben Tag hat er auch das entschieden: gezählt wird das Soll der
begonnenen Monate.

## Entscheidung

**1. Die Abweichung vom Soll ist das Eingegangene abzüglich des Solls der
begonnenen Monate bis heute.** Begonnen ist ein Monat des Zeitraums, dessen
Beginn nicht nach heute liegt; der laufende Monat zählt ganz. Das Soll eines
Monats ist das, was die Finanzen ohnehin je Monat rechnen, bei einem Einzug
oder Auszug mitten im Monat anteilig. Liegt der Zeitraum ganz in der
Vergangenheit, ist es das Soll des ganzen Zeitraums. Liegt er ganz in der
Zukunft, ist es null.

**2. Nur die Abweichung zählt bis heute.** Die Zeile Kaltmiete, der
Nettomietertrag, der Cashflow, die Renditen und die Monatsreihe rechnen weiter
mit dem Soll des ganzen Zeitraums.

**3. „Heute“ ist eine Eingabe der Rechnung.** Der Server gibt den Tag mit;
`lib/finanzen/` liest keine Uhr.

**4. Ohne erfasste Zahlung ist die Abweichung unbekannt, nicht null minus
Soll.** In der Summe mehrerer Häuser zählen nur die Häuser, deren Abweichung
bekannt ist: die Summe ist die Summe ihrer Abweichungen, und das Soll, gegen
das sie steht, ist die Summe ihrer Solls bis heute. Hat kein Haus eine, ist
auch die Summe unbekannt.

## Begründung

**Bis heute**, weil sonst Ungleiches verglichen wird: Geld, das bis heute
gekommen ist, gegen Geld, das bis zum Jahresende fällig wird. Rot soll heißen,
dass Geld fehlt, nicht dass das Jahr noch läuft.

**Nach begonnenen Monaten statt tagesgenau**, weil die Miete zu Beginn des
Monats fällig ist (für Wohnraum § 556b Abs. 1 BGB, ungeprüft). Tagesgenau
gezählt stünde ein Haus, das normal zahlt, Mitte des Monats „über Soll“: die
Miete für den ganzen Monat ist da, das Soll erst zur Hälfte. Mit begonnenen
Monaten erzeugt die Zeitgrenze im laufenden Monat keine Abweichung.

**Nur die Abweichung**, weil Kaltmiete, Cashflow und Renditen sagen, was das
Haus im Jahr einbringt, und nicht, was bis heute fällig war. Eine Rendite aus
zehn Monaten Miete wäre eine andere Kennzahl.

**Heute als Eingabe**, weil sich eine Regel, die an der Uhr hängt, im Test
nicht festhalten lässt; dasselbe gilt in der Rechnung schon für den Zeitraum.

**Häuser ohne Zahlungen aus der Summe**, weil ihr Ist unbekannt ist und eine
unbekannte Zahl nicht als null in eine Summe gehen darf (ADR 0109: was nicht
zu rechnen ist, ist null und nicht 0).

## Verworfene Alternativen

**Tagesgenau bis heute.** Siehe Begründung: ein normal zahlendes Haus stünde
jeden Monat einige Wochen „über Soll“.

**Den Zeitraum bis heute kürzen.** Dann änderten sich auch Kaltmiete, Kosten,
Leerstand, Darlehen und Renditen des laufenden Jahres, und ein Vergleich
zweier Jahre wäre keiner mehr.

**Die Summe aus den Summen weiter rechnen** (Ist aller Häuser minus Soll aller
Häuser). Genau das ist der zweite Fehler aus dem Kontext.

**Auch das Ist bis heute begrenzen.** Eine Zahlung nach heute gibt es bei
einzelnen Zahlungen nicht; die bestätigte Summe eines Zeitraums steht am Ende
des Zeitraums und ist ohnehin keine Zahlung an einem Tag (siehe Offene
Punkte). Lasse hat nur das Soll entschieden.

## Folgen

- `lib/finanzen/kennzahlen.ts`: `Finanzeingabe` trägt `heute`;
  `rechneObjekt` rechnet das Soll bis heute aus denselben Monatsanteilen wie
  die Monatsreihe, getrennt nach Kaltmiete und Vorauszahlung, und setzt die
  Abweichung je Haus. `summiereBasis` zählt beide nur über die Häuser, deren
  Abweichung bekannt ist.
- `lib/server/finanzen.ts` gibt den heutigen Tag mit.
- Die Oberfläche liest die Abweichung vom Server und rechnet sie nicht selbst
  (`components/finanzen-ansicht.tsx`, Nico). Der Nachbau in
  `app/anbindung/mock.ts` (Nico) muss `heute` mitgeben; ohne rechnet die
  Abweichung wie bei einem vergangenen Zeitraum.

## Offene Punkte

- 2026-10-18: **Eine bestätigte Summe im laufenden Jahr.** Eine vom Vermieter
  bestätigte Summe (`vermieter_bestaetigt`) steht am Ende des Zeitraums und
  gilt für den ganzen Zeitraum. Steht sie im laufenden Jahr, hält die
  Abweichung eine Jahressumme gegen das Soll bis heute und zeigt „über Soll“.
  Bestätigt wird heute nur beim Abrechnen, also für vergangene Jahre; der Fall
  ist deshalb nicht entschieden.
- 2026-10-18: **#702, Punkt 1, bleibt die Ursache, die übrig ist.** Diese
  Entscheidung macht die Zeitgrenze und die Summe über mehrere Häuser
  richtig, nicht den Vergleich selbst. Das Eingegangene besteht heute in der Regel
  nur aus den beim Abrechnen bestätigten Vorauszahlungen (lib/server/pruefung.ts),
  das Soll aber aus Kaltmiete plus Vorauszahlung (ADR 0109). Solange keine
  Mietzahlungen erfasst werden, steht ein Haus deshalb auch danach „unter
  Soll“, ohne dass Geld fehlt. Ob nur Vorauszahlung gegen Vorauszahlung
  verglichen wird, ist nicht entschieden. Das Soll bis heute ist dafür
  getrennt nach Kaltmiete und Vorauszahlung gerechnet, an einer Stelle.
- 2026-10-18: **Heute in UTC.** Der Server nimmt den Tag wie an den übrigen
  Stellen aus `toISOString`. In den ersten ein bis zwei Stunden eines Monats
  nach deutscher Zeit zählt der neue Monat damit noch nicht.
