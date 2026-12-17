---
id: 0347
titel: Kostenzeilen derselben Kostenart und desselben Lieferanten werden vor dem Verteilen zu einer Zeile zusammengefasst, beim Messdienst auch Grund- und Verbrauchskosten
status: ersetzt
datum: 2026-10-13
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
verwandt: [0025, 0148, 0205, 0231, 0246, 0261, 0266, 0290, 0301]
ersetzt:
geprueft: nein
---

## Kontext

Im Testlauf vom 2026-10-12 hat Lasse die Betriebskostenabrechnung eines
Hauses mit drei Wohnungen bis zu den drei PDFs durchlaufen (Notiz 36, Issue
#1033). Jedes PDF hatte 24 Zeilen. Die Aufstellung des Hausmeisterdienstes
über neun Einsätze stand neunmal untereinander da, „95,20 € → 31,73 €“, ohne
Unterschied; die Schornsteinrechnung zweimal; die Messdienstabrechnung mit
neun Zeilen in der Reihenfolge ihrer Kennungen, darunter zweimal „Heizung“ mit
2.205,17 € und 2.205,18 € und zweimal „Warmwasserversorgung“ mit 543,54 €.
Das sind Grund- und Verbrauchskosten; im PDF sieht es aus wie doppelt
gezählt. Der Kopf der Messdienstgruppe stand allein als letzte Zeile einer
Seite. Lieferanten trugen den gelesenen Zusatz „(über …)“ aus ADR 0261.

Die Ursache liegt vor dem Dokument. Eine Kostenposition entsteht je Zeile der
Rechnung (ADR 0261, Punkt 3), beim Messdienst je Kostenart des Blattes (ADR
0301), und die Abrechnung bildete je Kostenposition genau eine Kostenzeile,
verteilte sie einzeln und schnitt jeden Anteil ab (ADR 0025). Neun Zeilen zu je
95,20 € auf drei Wohnungen ergeben je Wohnung 9 × 31,73 = 285,57 €; der Mieter
rechnet 856,80 € ÷ 3 = 285,60 € nach und findet drei Cent nicht. ADR 0246
hatte „je Kostenart Gesamtkosten und Anteil“ festgelegt; gebaut war je
Kostenzeile.

Die Summen der PDFs stimmten mit ihren Eingaben auf den Cent. Falsch war die
Darstellung, und mit ihr die Rundung.

Lasse hat am 2026-10-13 entschieden (Frage 15): im PDF eine Zeile je
Kostenart und Lieferant, zusammengefasst vor dem Verteilen; auf die Frage, was
vor dem Versand gebaut sein muss: „1 PDF je Kostenart“. Er verschickt die
erste echte Abrechnung erst danach. Die Empfehlung zur Frage hatte zusätzlich
vorgeschlagen, bei Heizung und Warmwasser Grund- und Verbrauchskosten getrennt
zu lassen; darauf Lasse am selben Tag: „Wie kommst du darauf dass ich die
heizkosten in grund und Verbrauch splitten wollte in der BKA soll es eine
position geben die Heizkosten heißt“, und auf Nachfrage: „Je Kostenart eine
Zeile“.

## Entscheidung

**Kostenpositionen derselben Kostenart und desselben Lieferanten gehen als eine
Kostenzeile in die Verteilung, wenn sie denselben Schlüssel und dieselbe
Bezugsgröße haben. Ihre Beträge werden addiert, dann wird verteilt.**

1. **Vor dem Verteilen.** Der Anteil einer Wohnung ist der Anteil an der
   Summe, nicht die Summe der Anteile: 856,80 € ÷ 3 = 285,60 € je Wohnung.
   Abgeschnitten wird wie bisher je Verteilung, und den Rest trägt der
   Vermieter (ADR 0025 unverändert).
2. **Was zusammengeht.** Dieselbe Kostenart, derselbe Lieferant, derselbe
   Schlüssel und dieselbe Bezugsgröße. Bei einer Direktzuordnung heißt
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
4. **Derselbe Lieferant** ist der Name ohne einen gelesenen Zusatz
   „(über …)“ am Ende, ohne Unterschied in Groß- und Kleinschreibung und
   Leerraum.
5. **Feste Reihenfolge.** Die Kostenzeilen stehen im Ergebnis nach der
   Reihenfolge des Katalogs, dann nach Lieferant; im Dokument die Gruppen in
   fester Folge der Schlüssel. Nicht nach Kennung.
6. **Kein Gruppenkopf allein am Seitenende.** Der Kopf einer Gruppe steht mit
   mindestens ihrer ersten Zeile auf derselben Seite.
7. **Im Dokument steht der Lieferant ohne gelesenen Zusatz „(über …)“.**
   Gespeichert bleibt er, wie er bestätigt ist.

Nicht Teil dieser Entscheidung: Zeilen schon beim Lesen oder beim Übernehmen
zusammenzufassen (die Kostenposition bleibt je Zeile der Rechnung, ADR 0261,
Punkt 3), ein Knopf „Zeilen zusammenfassen“ in der Rechnungsmaske, das Lesen
des Zusatzes „(über …)“ selbst, und der Name der Kostenart Heizung im Katalog.

## Begründung

**Vor dem Verteilen, weil der Mieter es so nachrechnet.** Auf dem Blatt steht
eine Zeile mit Gesamtkosten und Anteil. Wer nachrechnet, teilt die
Gesamtkosten durch den Schlüssel und erwartet den Anteil. Neun abgeschnittene
Anteile ergeben bis zu neun Cent weniger, als dasteht, und sehen aus wie ein
Rechenfehler. Erst nach dem Verteilen zusammenzufassen hieße, Anteile zu
addieren, die schon abgeschnitten sind; die Zeile ließe sich dann nicht
nachrechnen.

**Die Rundung wird nur einfacher.** Weniger Verteilungen heißen weniger
abgeschnittene Cent beim Vermieter. Ein Mieter trägt damit meist einige Cent
mehr als bisher, bei einer Teilung nach Tagen auch einmal einen weniger, aber
nie mehr als seinen rechnerischen Anteil an der Summe; das war die Bedingung
aus ADR 0025, und sie gilt weiter.

**Beim Messdienst ändert sich je Wohnung kein Cent.** Die Beträge je Wohnung
hat der Messdienst verteilt; addiert trägt jede Wohnung die Summe dessen, was
er ihr zuweist. Hat in einer Wohnung der Mieter gewechselt und weist der
Messdienst keinen Betrag je Nutzungszeitraum aus, wird die Summe nach Tagen
auf die Mieter geteilt statt jede Zeile einzeln; dabei kann sich ein Cent
zwischen den Mietern und dem Vermieter verschieben.

**Die Abgrenzung bleibt unberührt.** Jede Position zählt mit dem Teil, der in
den Abrechnungszeitraum fällt (ADR 0290), bevor addiert wird. Verteilt wird
nach den Bezugsgrößen des Abrechnungszeitraums, nicht nach dem
Leistungszeitraum der einzelnen Rechnung. Zwei Rechnungen derselben Kostenart
mit verschiedenen Leistungszeiträumen verteilt der Kern deshalb ohnehin nach
demselben Verhältnis; addiert ändert sich nur, wo abgeschnitten wird.

**Je Kostenart eine Zeile, auch bei der Heizung**, weil Lasse es so
entschieden hat: in der Abrechnung an den Mieter eine Position Heizkosten.

**Je Lieferant und nicht nur je Kostenart**, weil Lasse es so entschieden hat
und weil der Mieter mit dem Lieferanten weiß, welche Rechnung er bei der
Belegeinsicht verlangt.

## Verworfene Alternativen

**Erst im PDF zusammenfassen**, aus den schon abgeschnittenen Anteilen
(Empfehlung C der Befunde vom 2026-10-12). Rechenkern und Daten blieben
unberührt, aber der Anteil wäre 285,57 € statt 285,60 €, und der Mieter könnte
die Zeile nicht nachrechnen. Von Lasse zugunsten von „vor dem Verteilen“
abgewählt.

**Bei Heizung und Warmwasser Grund- und Verbrauchskosten getrennt lassen** und
so beschriften („Heizung, Grundkosten“). Stand in der Empfehlung zu Frage 15;
ein erster Bau dieser Einreichung mit einer neuen Spalte für die Bezeichnung
der Zeile vom Blatt wurde vor dem Zusammenführen zurückgenommen. Ausgefallen,
weil Lasse es nie entschieden hat und es nicht will (Kontext). Dazu kam, was
die Durchsicht jenes Baus gezeigt hat: welche gespeicherte Position Grund- und
welche Verbrauchskosten trägt, steht nur in der Lesung, und wo sich eine
bestätigte Zeile nicht sicher zuordnen ließ, fiel die Trennung still weg.

**Beim Lesen oder beim Übernehmen zusammenfassen.** Beim Lesen müsste ein
Modell Summen bilden (Regel 3). Beim Übernehmen ginge die Zeile der Rechnung
verloren, und ihr Leistungszeitraum würde zur Spanne; beim Leistungsprinzip
wäre das falsch (ADR 0290). Bleibt als eigener Knopf in der Maske möglich,
nicht hier.

**Nur je Kostenart, ohne Lieferant.** Zwei Rechnungen verschiedener Firmen in
einer Zeile ließen den Mieter nicht erkennen, welche Belege dahinterstehen.
Von Lasse nicht gewählt.

## Folgen

- 2026-10-13: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“), die Lasse für diesen Fall festgelegt hat: der Versand der
  ersten echten Abrechnung wartet darauf.
- 2026-10-13: Die erwarteten Werte von Abrechnungen mit mehreren
  Kostenpositionen derselben Kostenart und desselben Lieferanten ändern sich
  um die abgeschnittenen Cent. Keine Zahl eines bestehenden Golden Tests ist
  davon betroffen; der Fall steht in `lib/abrechnung/__tests__/zusammenfassen.test.ts`.
- 2026-10-13: Ein festgehaltener Stand von vorher gilt als anderes Ergebnis
  und wird beim nächsten Festhalten ersetzt (ADR 0205, 0231), auch wo sich nur
  die Reihenfolge der Zeilen ändert. Ein freigegebener Stand bleibt; an einem
  ersetzten Entwurf schon freigegebene Einzelfassungen verlieren ihren
  Verweis auf den Stand, wie bei jeder Anhebung des Rechenstands.
- 2026-10-13: Eine zusammengefasste Kostenzeile nennt im Ergebnis die
  Kennungen aller Kostenpositionen, aus denen sie besteht, damit eine
  Änderung an einer davon die freigegebenen Fassungen findet, die sie tragen
  (ADR 0287).

## Offene Punkte

- 2026-10-13: Ob die Heizkostenverordnung verlangt, Grund- und
  Verbrauchskosten im Dokument an den Mieter getrennt auszuweisen, ist eine
  Rechtsfrage und nicht geprüft. Die Grundlage oben ist aus dem
  Arbeitskontext notiert, nicht am Gesetzestext gelesen.
- 2026-10-13: Die Kostenart heißt im Katalog „Heizung“; Lasse will
  „Heizkosten“. Eigenes Issue, nicht hier.
- 2026-10-13: **Bekannte Lücke beim Messdienst.** Steht eine Wohnung in einer
  Zeile mit Beträgen je Nutzungszeitraum und in einer anderen derselben
  Kostenart ohne, lassen sich die beiden nicht zusammen verteilen; sie bleiben
  zwei Zeilen mit demselben Namen im Dokument, wie vor dieser Entscheidung.
  Ein Messdienst gibt Grund- und Verbrauchskosten in aller Regel in derselben
  Form aus. Ein Hinweis an den Vermieter ist nicht gebaut.
- 2026-10-13: Die drei Mieten der Messgeräte (Heizkostenverteiler,
  Warmwasser- und Kaltwasserzähler) bleiben drei Zeilen: der Katalog führt
  sie als drei Kostenarten. Ob sie eine werden sollen, wäre eine eigene
  Entscheidung über Gruppen von Kostenarten.
