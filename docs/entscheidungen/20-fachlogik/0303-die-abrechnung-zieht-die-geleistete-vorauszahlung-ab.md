---
id: 0303
titel: Die Abrechnung zieht die geleistete Vorauszahlung ab; fehlt die Angabe, hält sie an und fragt
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/abrechnung/abrechnung.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/zahlungen.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/vertrag.ts
grundlage:
  - "§ 556 Abs. 3 BGB"
  - "BGH, 18.05.2011, VIII ZR 240/10"
  - "BGH, 23.09.2009, VIII ZA 2/08"
  - "BGH, 16.06.2010, VIII ZR 258/09"
  - "BGH, 30.03.2011, VIII ZR 133/10"
  - "LG Aachen, 10.03.2016, 2 S 245/15"
verwandt: [0004, 0156, 0157, 0283]
ersetzt: 0284
geprueft: nein
---

## Kontext

ADR 0284 hat am 2026-10-05 offengehalten, ob die Abrechnung die
**vereinbarte** oder die **geleistete** Vorauszahlung abzieht. Heute zieht sie
die vereinbarte ab, tagesgenau über den Nutzungszeitraum
(`vorauszahlungImZeitraum` im Rechenkern). Was der Vermieter im Schritt
„Kosten“ als eingegangen einträgt (ADR 0157), geht nicht ins Ergebnis ein.

Die Recherche in ADR 0284, nicht anwaltlich geprüft und überwiegend aus
Zweitquellen, hat ergeben: Die Regel ist die geleistete Vorauszahlung (BGH,
VIII ZR 240/10). Soll statt Ist ist formell wirksam, aber der Höhe nach falsch
(VIII ZA 2/08). Nach Ablauf der Abrechnungsfrist zählt nur noch der Saldo
(VIII ZR 258/09, VIII ZR 133/10), und ein nicht ausgewiesener Rückstand kann
verloren sein (LG Aachen, 2 S 245/15). Im Guthabenfall zahlt der Vermieter mit
Soll womöglich Geld aus, das nie kam: Kosten 2.100 €, vereinbart 2.400 €,
gezahlt 2.000 € ergeben 300 € Guthaben statt 100 € Nachzahlung.

Nico hat am 2026-10-05 Kandidat B gewählt (Issue #719). Lasse hat am
2026-10-06 die Einzelheiten festgelegt.

Eine Lücke kam dabei auf: Die Regel für den Eingang (`istImZeitraum` in
`lib/zahlungen.ts`, ADR 0157) zählt jede Zahlung außer der Kaution, auch eine
Mietzahlung. Heute schreibt nur der Schritt „Kosten“ in die Tabelle, und zwar
die Summe der Vorauszahlung. Mit einem Kontoimport stünde dort aber die ganze
Miete samt Kaltmiete.

## Entscheidung

**Abgezogen wird die geleistete Vorauszahlung des Zeitraums.**

**Als geleistet gilt, was der Vermieter je Mietverhältnis und Zeitraum für die
Vorauszahlung angibt**, auf eine von zwei Weisen:

- **„Vollständig gezahlt“**: ein eigener Vermerk. Er folgt dem vereinbarten
  Betrag. Wird die Vorauszahlung im Vertrag später berichtigt, gilt der
  berichtigte Betrag, ohne dass der Vermieter neu bestätigt.
- **Ein Betrag**: die Summe, die eingegangen ist.

**Mietzahlungen zählen dafür nie.** Wie eine Gesamtzahlung vom Konto auf
Miete und Vorauszahlung aufzuteilen ist, wird entschieden, wenn der
Kontoimport kommt.

**Fehlt die Angabe, hält die Abrechnung an**, je Mietverhältnis ein
Hindernis, und fragt: „Wurde die Vorauszahlung vollständig gezahlt?“ Nichts
wird still angenommen.

**Auf dem Blatt an den Mieter** stehen die vereinbarten Vorauszahlungen wie
bisher, getrennt nach Betriebs- und Heizkosten. Weicht der gezahlte Betrag ab,
steht er darunter, und abgezogen wird er: „vereinbart 2.400 €, gezahlt
2.000 €“. Der gezahlte Betrag wird nicht auf Betriebs- und Heizkosten
aufgeteilt.

**Die Rechtsgrundlagen bleiben ungeprüft.** Ein Anwalt prüft die Punkte 1 bis
4 der Recherche aus ADR 0284, bevor das erste Dokument an einen echten Mieter
geht. Gebaut wird vorher (Lasse am 2026-10-06).

## Begründung

**Das ist die Regel, nicht die Ausnahme.** Nach der Recherche ist die
geleistete Vorauszahlung anzusetzen, und Soll statt Ist kann den Rückstand
kosten. Mit Ist steckt der Rückstand im Saldo und ist mit der Abrechnung
einforderbar.

**Der Vermerk folgt dem Vertrag, weil „vollständig“ genau das heißt.** Wer
bestätigt, dass vollständig gezahlt wurde, sagt: gezahlt wurde, was vereinbart
war. Stand im System ein falscher vereinbarter Betrag und wird er berichtigt,
hat der Mieter in Wirklichkeit den richtigen gezahlt. Eine fest eingetragene
Zahl erzeugte dann einen Rückstand, den es nicht gibt.

**Nur die Vorauszahlung, nie die Miete.** Eine Zahlung über die ganze Miete
mitzuzählen, hieße, Kaltmiete als Betriebskostenvorauszahlung abzuziehen. Das
ist heute nicht möglich, weil niemand Mietzahlungen schreibt. Die Regel steht
trotzdem hier, damit der Kontoimport sie nicht still umdreht.

**Anhalten statt annehmen.** Dieselbe Linie wie beim ungeprüften Beleg
(ADR 0295): unbekannt ist nicht null. Eine Abrechnung mit dem vereinbarten
Betrag als stiller Ersatz wäre wieder Kandidat A.

**Bauen vor der Prüfung**, weil vor dem ersten echten Versand ohnehin nichts
nach außen geht und die Prüfung dann am fertigen Blatt geschehen kann.

## Verworfene Alternativen

**A. Die vereinbarte Vorauszahlung, wie bisher.** Nach der Recherche die
riskantere Variante. Verworfen von Nico am 2026-10-05.

**C. Wahl je Abrechnung, mit bewusstem Soll.** Ob eine Kennzeichnung als Soll
den Rückstand rettet, ist nicht geklärt, und eine Wahl je Abrechnung ist eine
Frage mehr bei jedem Lauf. Verworfen mit B.

**„Vollständig gezahlt“ als fest eingetragener Betrag.** Ohne neues Feld in der
Datenbank, aber nach einer Berichtigung der Vorauszahlung falsch. Siehe
Begründung. Lasse am 2026-10-06: der Vermerk.

**Den gezahlten Betrag nach dem Verhältnis der vereinbarten auf Betriebs- und
Heizkosten aufteilen.** Eine Teilung mehr, die auf dem Blatt eine Genauigkeit
behauptet, die keiner Zahlung entspricht.

## Folgen

Der Rechenkern bekommt je Mietverhältnis den geleisteten Betrag als Angabe.
Ohne sie rechnet er wie bisher; die Pflicht zur Angabe setzt der Server durch,
indem er anhält. Die Golden Tests bleiben damit, wie sie sind.

Der Schritt „Kosten“ nimmt den Vermerk „vollständig gezahlt“ neben dem Betrag
an. Die Oberfläche fragt danach, und ihr Satz „Die Abrechnung rechnet mit der
vereinbarten Vorauszahlung“ entfällt.

Die Rechtsgrundlagen stehen in `KARTE.md` unter „Rechtlich ungeprüft“.

2026-10-06: **Gebaut** mit der Einreichung „Rechenweg“ (Migration 0094). Der
Rechenstand geht auf den 2026-10-06. Auch die Freigabe eines gespeicherten
Entwurfs ohne Fingerabdruck hält an, solange die Angabe fehlt. Der Schritt
„Kosten“ zeigt das Ist weiter nach ADR 0157; eine Einzelzahlung vom Konto
schlüge dort den Vermerk, während die Abrechnung nur die Angabe des
Vermieters liest. Heute schreibt niemand Einzelzahlungen; mit dem Kontoimport
ist beides zusammenzuführen.

2026-10-10 Solange der Abrechnungszeitraum noch läuft, hält die fehlende
Angabe nicht an (Issue #928). Im Lauf vom 2026-10-09 fragte die Abrechnung
2026 für dreizehn Mieter einzeln, ob die Vorauszahlung des ganzen Jahres
gezahlt ist, auch für November und Dezember. Lasse hat am 2026-10-10
entschieden: im laufenden Zeitraum gar nicht fragen, statt nur bis heute.
Gerechnet wird dann mit dem vereinbarten Betrag, wie nach „vollständig
gezahlt“. Ein Hinweis `vorauszahlung_angenommen` nennt die Mietverhältnisse,
und nach dem Ende des Zeitraums kommt das Hindernis von selbst. Eine
Freigabe sperrt das nicht: Auch eine Abrechnung über einen laufenden Zeitraum
lässt sich heute schon freigeben, mit dem Hinweis, dass Rechnungen fehlen
können. Lasse hat am 2026-10-10 dabei entschieden, dass der Server das
PDF eines laufenden Zeitraums nicht sperrt. Stattdessen fragt die Oberfläche
beim Exportieren zurück (Issue #964). Gebaut in `ladeUndRechne`
(`lib/server/abrechnung.ts`), abgesichert durch
`tests/bezahlt-im-jahr.test.ts`.

2026-10-18: Eine Miete, die der Vermieter in den Finanzen als vollständig
gezahlt bestätigt, gilt auch als vollständig gezahlte Vorauszahlung dieses
Mietverhältnisses und Jahres (ADR 0399, Punkt 5). Das ist keine Aufteilung
einer Gesamtzahlung vom Konto, die diese Entscheidung dem Kontoimport
vorbehält, sondern eine Angabe des Vermieters über beide Teile. Ein dort
eingetragener Betrag gilt für die Vorauszahlung nicht.

## Offene Punkte

**Zahlungen nach dem Ende des Zeitraums**, aber vor dem Zugang der
Abrechnung: zählen sie als geleistet für den alten Zeitraum? Aus ADR 0284
übernommen.

**Der Teilmonat beim Mieterwechsel**: tagesgenau oder nach dem, was der
Vertrag für den angebrochenen Monat festlegt? Aus ADR 0284 übernommen.

**Die Aufteilung einer Gesamtzahlung** auf Miete und Vorauszahlung, wenn ein
Kontoimport kommt. Nach einer Zweitquelle gehen Teilzahlungen ohne Bestimmung
zuerst auf die Betriebskostenvorauszahlung (BGH, 21.03.2018, VIII ZR 84/17),
nicht geprüft.

**Die anwaltliche Prüfung** vor dem ersten echten Versand, siehe Entscheidung.
