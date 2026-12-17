---
id: 0111
titel: Der Umfang ist Betriebskostenabrechnung und Finanzen, nicht die Abrechnung allein
status: entschieden
datum: 2026-09-17
bereich: produkt
betrifft:
  - AGENTS.md
  - lib/finanzen/
  - lib/abrechnung/
  - supabase/migrations/
grundlage: []
verwandt: [0001]
ersetzt: 0002
geprueft: entfaellt
---

## Kontext

ADR 0002 hat am 2026-08-05 vier Bereiche benannt — Abrechnung, steuerliche
Unterlagen, Mieterkommunikation, Vertragsvorlagen — und die Abrechnung zum
ersten Schritt und zum aktuellen Umfang erklärt. Unter „Folgen" stand ein Riegel
dazu: **kein Bereich außerhalb der Abrechnung wird gebaut, bevor die Abrechnung
an zwei echten Objekten trägt.**

Am 2026-09-15 ist mit PR #123 ein fünfter Bereich entstanden: Finanzen. Kaufpreis
und Darlehen je Haus, daraus Cashflow und ein Dutzend Renditekennzahlen. Rund
4.000 Zeilen, zwei Tabellen, ein zweites reines Rechenmodul neben
`lib/abrechnung/`, ein siebter Punkt in der Navigation. Die Abrechnung trägt zu
diesem Zeitpunkt an keinem echten Objekt.

Der Bereich stand in keiner Entscheidung und in keiner Zeile von `AGENTS.md`.
Beim Durchsehen der offenen Einreichungen am 2026-09-17 ist das benannt und
Lasse vorgelegt worden. Seine Antwort: der Bereich gefällt ihm und gehört zum
Produkt.

Damit standen zwei Sätze aus ADR 0002 gegen den Zustand des Repositories, und
einer davon in ihrer **Entscheidung**, die unveränderlich ist. Nicht die
Umsetzung hat sich korrigiert — die Wahl selbst hat sich geändert.

## Entscheidung

Das Produkt bleibt, was ADR 0002 gesagt hat: eine Hausverwaltungssoftware für
selbstverwaltende private Vermieter, nicht ein Abrechnungswerkzeug.

**Der aktuelle Umfang sind zwei Bereiche: die automatisierte
Betriebskostenabrechnung und die Finanzen** — was ein Haus gekostet hat, was es
einbringt, was an die Bank geht, was übrig bleibt, und die Kennzahlen daraus.

Als spätere Bereiche gelten weiterhin, ohne Reihenfolge und ohne Zusage:
Vorbereitung der steuerlichen Unterlagen für den Steuerberater, effizientere
Mieterkommunikation, Vertragsvorlagen.

Die beiden Entwurfsregeln aus ADR 0002 gelten unverändert und sind hier
wiederholt, weil jene Entscheidung mit dieser historisch wird:

**Geteilte Grundlage.** Belegablage, Objekt- und Mietverhältnisdaten sowie das
Freigabemuster dienen allen Bereichen und werden nicht abrechnungsspezifisch
gebaut. Ein Beleg gehört zu einem Objekt und trägt eine Kostenart, er gehört
nicht zu einer Abrechnung. Eine Abrechnung verweist auf Belege, sie besitzt sie
nicht.

**Freigabe als Muster, nicht als Sonderfall.** Jeder nach außen gehende
Artefakt durchläuft entwurf, geprüft, versendet. Der Übergang zu geprüft ist
immer eine ausdrückliche Handlung des Vermieters, nie eine Folge einer
Systemaktion und nie eine wegklickbare Bestätigungsabfrage.

**Der Riegel aus ADR 0002 wird nicht wiederholt.** An seine Stelle tritt: ein
weiterer Bereich wird erst eröffnet, wenn eine ausdrückliche Entscheidung ihn
aufnimmt. Die Schwelle ist damit eine Entscheidung und keine Messung.

## Begründung

**Das stärkste Argument für die Finanzen steht in ADR 0002 selbst.** Dort heißt
es: „Ein Werkzeug, das nur die Abrechnung kann, wird einmal im Jahr benutzt.
Damit entsteht keine Gewohnheit und keine Bindung." Die Finanzen sind der erste
Bereich, der diesen Satz einlöst — eine Renditeübersicht sieht man sich an,
wenn man mag, nicht wenn eine Frist drängt. Das ist dieselbe Begründung, mit
der jene Entscheidung sich gegen „nur Betriebskostenabrechnung" gestellt hat,
nur auf einen Bereich angewandt, den sie nicht aufgezählt hatte.

**Die Daten liegen schon da.** Mieten, Vorauszahlungen, Zahlungseingänge und
Kostenpositionen stehen für die Abrechnung ohnehin im Schema. Was fehlte, waren
zwei Angaben je Haus: Kaufpreis und Darlehen. Der Bereich ist deshalb keine
zweite Datenhaltung, sondern eine zweite Sicht auf dieselbe — genau die
„geteilte Grundlage", die ADR 0002 gefordert hat.

**Die Trennung der Rechenwege ist gewahrt.** `lib/finanzen/` liegt **neben**
und nicht in `lib/abrechnung/`. Die Umlagelogik bleibt einzweckgebunden, wie
ADR 0002 unter Folgen verlangt. Die Kalenderarithmetik wird geteilt, die
Umlageregeln nicht.

**Warum eine neue Entscheidung und keine Ergänzung.** Der Satz „die
automatisierte Betriebskostenabrechnung ist der erste Schritt und der aktuelle
Umfang" steht in der **Entscheidung** von ADR 0002, und dieser Abschnitt ist
unveränderlich. Eine Ergänzung unter Folgen hätte ihn stehen lassen; wer ADR
0002 aufmacht, läse den aktuellen Umfang und bekäme eine Auskunft von vor sechs
Wochen. Das ist der Fall, für den das Regelwerk „neue ADR, alte auf `ersetzt`"
vorsieht.

## Verworfene Alternativen

**ADR 0002 stehen lassen und eine datierte Zeile unter Folgen ergänzen.** Der
billigere Weg, und 35 Entscheidungen verweisen auf 0002. Verworfen, weil die
falsche Aussage in der Entscheidung steht und nicht in den Folgen. Die
bestehenden Verweise bleiben historisch richtig; sie zeigen auf das, was damals
galt, und `KARTE.md` führt den Status.

**Die Finanzen unter „steuerliche Unterlagen" verbuchen.** Wäre ohne neue
Entscheidung ausgekommen. Verworfen, weil es nicht stimmt: eine Rendite ist
keine Steuerangabe, und die Kennzahlen dieses Bereichs landen in keiner
Anlage V.

**PR #123 zurückweisen und den Bereich vertagen, bis die Abrechnung an zwei
echten Objekten trägt.** Das wäre die Anwendung des Riegels aus ADR 0002
gewesen, und dieser Riegel war eine selbst auferlegte Disziplin gegen
Verzetteln. Verworfen von Lasse am 2026-09-17. Der Einwand ist erhoben und
beantwortet worden; er steht hier, damit später nachvollziehbar ist, dass die
Regel nicht übersehen, sondern aufgehoben wurde.

**Den Riegel in abgeschwächter Form neu fassen**, etwa „höchstens zwei Bereiche
gleichzeitig". Verworfen, weil eine Zahl ohne Begründung nur so lange hält, bis
sie das erste Mal stört — genau das ist dem Riegel aus ADR 0002 passiert. Eine
Entscheidung als Schwelle ist ehrlicher: sie kostet jemanden einen Satz
Begründung und hinterlässt eine Spur.

## Folgen

- `AGENTS.md`, Abschnitt „Was das Produkt ist", nennt zwei Bereiche im Umfang
  statt einen, und die Verweise zeigen auf diese Entscheidung statt auf 0002.
- ADR 0002 steht auf `ersetzt`. Geändert wurde dort nur der Status; ihre
  Abschnitte bleiben, wie sie waren.
- Die Umlagelogik in `lib/abrechnung/` bleibt einzweckgebunden. Die Finanzen
  nehmen von dort Kalenderarithmetik und `geld.ts`, keine Umlageregel.
- Die Zustände entwurf, geprüft, versendet werden weiter einmal modelliert und
  wiederholt verwendet.
- `docs/STAND.md` beschreibt einen Umfang, der diesen Bereich nicht kennt, und
  ist neu zu schreiben.

## Offene Punkte

- 2026-09-17: **Die Abrechnung trägt weiterhin an keinem echten Objekt.** Das
  war die Bedingung des alten Riegels, und sie ist nicht erfüllt, sondern
  aufgehoben. Wer in drei Monaten liest, warum zwei Bereiche halbfertig
  nebeneinanderstehen, findet die Antwort hier.
- 2026-09-17: Die neue Schwelle — „eine ausdrückliche Entscheidung" — ist
  schwächer als eine Messung und hält nur, solange jemand sie einfordert. Sie
  ist nicht maschinell geprüft und kann es nicht sein.
- Aus ADR 0002 übernommen: die Reihenfolge der späteren Bereiche. Zu klären an
  den ersten zehn zahlenden Vermietern, nicht am Schreibtisch.
- Aus ADR 0002 übernommen: ob die steuerliche Vorbereitung die Grenze zur
  Steuerberatung berührt und was das für Formulierung und Haftung bedeutet.
- 2026-09-17: Ob die Renditekennzahlen selbst eine Haftungsgrenze berühren. Sie
  sind keine Anlageberatung, aber sie sehen aus wie eine. Die Entscheidung zum
  Bereich Finanzen nennt das nicht.
- 2026-09-17: `verwandt` führt die Entscheidung zum Bereich Finanzen noch
  nicht. Ihre Nummer liegt auf einem Zweig, der nicht zusammengeführt ist, und
  `scripts/karte.mjs --pruefe` bricht bei einem Verweis auf eine Nummer ab, die
  es auf `main` nicht gibt. Nachzutragen, sobald jener Zweig drin ist.
