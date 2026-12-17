---
id: 0398
titel: Die Finanzen teilen Kosten über die Grenze des Abrechnungsjahres wie die Abrechnung, aber ohne verlorenen Cent, zählen Abschlag und Mahnung nur, solange ihre Rechnung fehlt, nennen einen unbestätigten Vertrag, auch den einer Garage, statt ihn still mitzuzählen, und rechnen ein Darlehen im Monat der Auszahlung nur mit dem Zins ab dem Tag der Auszahlung
status: entschieden
datum: 2026-10-18
bereich: fachlogik
betrifft:
  - lib/server/finanzen.ts
  - lib/finanzen/kennzahlen.ts
  - lib/finanzen/__tests__/kennzahlen.test.ts
  - lib/server/abrechnung.ts
  - lib/abschlag.ts
  - lib/abrechnung/zeit.ts
  - lib/server/schnappschuss.ts
  - lib/vertrag.ts
  - lib/vertrag-unbestaetigt.ts
grundlage: []
verwandt: [0004, 0025, 0109, 0111, 0206, 0253, 0259, 0262, 0290, 0296, 0318, 0329, 0346, 0349, 0353, 0355]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Gesamtprüfung vom 2026-10-05 (Issue #702, `main` 212a05c) und die
Durchsicht von #749 (Issue #750) haben vier Stellen gefunden, an denen die
Finanzen anders oder falsch rechnen. Am Code auf `origin/main` e6487840
nachgesehen:

1. **Jahresgrenze (#702, Punkt 2).** Beim Leistungsprinzip nimmt
   `ladeFinanzuebersicht` einen Beleg auf, sobald eine Zeile das Jahr berührt,
   und zählt dann jede Zeile voll (`lib/server/finanzen.ts:232-234`,
   `:245-254`). Eine Versicherung von Juli bis Juni steht in beiden Jahren
   ganz. Die Abrechnung teilt seit ADR 0290 nach Tagen (#667).
2. **Darlehen im Monat der Auszahlung (#702, Punkt 3).** `darlehenImZeitraum`
   (`lib/finanzen/kennzahlen.ts:407-436`) zählt ab dem Monat der Auszahlung
   (`kVon = max(…, ma)`) und bucht in diesem Monat eine volle Rate. Bei einer
   Auszahlung am 28.12. stehen rund 1.200 € Zins für Dezember. Der Test
   „zaehlt ein Darlehen erst ab seiner Auszahlung“
   (`lib/finanzen/__tests__/kennzahlen.test.ts:380`) hält genau das fest:
   Auszahlung am 01.07., sechs Raten von Juli bis Dezember.
3. **Unbestätigte Verträge (#702, Punkt 4).** Mietverhältnisse aus einem
   Vertrag, den die Software ohne Blick übernommen hat und den noch kein
   Mensch bestätigt hat, zählen in den Finanzen ohne Kennzeichnung. Die
   Abrechnung hält an (`mietverhaeltnis_ungeprueft`, `lib/vertrag.ts:4262`,
   `lib/server/abrechnung.ts:1891`, ADR 0206 Punkt 7). Seit ADR 0329 gilt ein
   ohne Blick übernommener Vertrag sofort als geprüft; betroffen sind nur noch
   Verträge aus der Zeit davor.
4. **Abschlag und Mahnung doppelt (#750).** Die Schleife in
   `ladeFinanzuebersicht` summiert alle bestätigten Kostenzeilen je Beleg, auch
   die einer Abschlagsrechnung oder Mahnung. Die Abrechnung zählt sie seit
   ADR 0296 nie (`zeilenDerAbrechnung`, `lib/server/abrechnung.ts:459`). Ein
   Abschlag über 200 € und die Schlussrechnung über 1.200 €: Abrechnung
   1.200 €, Finanzen 1.400 €.

Die Finanzen laufen absichtlich nicht über `zeilenDerAbrechnung`. Diese
Funktion lässt die Heizkostenzeile eines Hausgelds aus, wenn eine
Messdienstabrechnung daneben liegt (ADR 0259, `vomMessdienstGedeckt`); in den
Finanzen ist es umgekehrt: dort ist das Hausgeld die Zahlung und die
Messdienstabrechnung keine Ausgabe (ADR 0262). Und `belegImAbrechnungszeitraum`
lässt ohne Prinzip keinen Beleg zu, während die Finanzen dann nach dem Zahltag
ordnen (ADR 0353, Punkt 4).

Lasse am 2026-10-18 (Antworten 19 bis 22): die Finanzen richten sich nach dem
Abrechnungsjahr des Hauses, und Kosten über dessen Grenze werden beim
Leistungsprinzip aufgeteilt wie in der Abrechnung; Darlehen: erste Rate im
Folgemonat, im Auszahlungsmonat nur Zins ab dem Auszahlungstag nach
tatsächlichen Tagen; ein unbestätigter Vertrag zählt mit und wird genannt;
Abschlag und Mahnung zählen nur, solange ihre Rechnung fehlt.

Lasse am 2026-10-18, nach dem Bau (Fragen 53 und 54): Garagen aus
unbestätigten Verträgen werden in den Finanzen mitgenannt, anders als in der
Abrechnung; und beim Teilen über die Jahresgrenze geht in den Finanzen der
Rest-Cent aus dem Abschneiden in das Jahr mit der niedrigeren Summe, so dass
die Teile zusammen den ganzen Betrag ergeben (Versicherung über 1.200 € vom
01.07. bis 30.06.: 604,93 € und 595,07 € statt 595,06 €). Am selben Tag
(Frage 61), gegen die Empfehlung, die Abrechnung beim Alten zu lassen: die
Regel gilt auch in der Abrechnung, „am Ende soll der Mieter seinen Teil der
Kosten getragen haben, nicht weniger“. ADR 0025 bleibt für die Verteilung
innerhalb eines Jahres auf die Mieter.

## Entscheidung

**Die Finanzen zählen die Kosten eines Jahres nach denselben Regeln wie die
Abrechnung, wo beide dieselbe Frage stellen, und nach eigenen, wo die
Finanzen nach dem Geld fragen.**

1. **Über die Grenze des Abrechnungsjahres wird geteilt wie in der
   Abrechnung.** Beim Leistungsprinzip zählt jede Kostenzeile mit dem Teil,
   der nach Tagen in das Abrechnungsjahr des Hauses fällt; Hausgeld,
   Messdienst und Zeilen mit Beträgen je Einheit fallen ungeteilt in das Jahr,
   in dem ihr Zeitraum endet (ADR 0290). Die Finanzen nehmen dafür dieselben
   Bausteine wie die Abrechnung: `belegImAbrechnungszeitraum` und
   `zeilenNachLeistung` (`lib/server/abrechnung.ts:161`, `:366`). Ist das
   Prinzip noch offen, ordnen sie weiter nach dem Zahltag (ADR 0353, Punkt 4).
   Die Messdienstabrechnung bleibt draußen, das Hausgeld zählt ganz (ADR 0262).
2. **Abschlag und Mahnung zählen nur, solange ihre Rechnung fehlt.** Gehört
   ein Abschlag oder eine Mahnung zu einer bestätigten Rechnung desselben
   Hauses (`zugehoerigeRechnung`, `lib/abschlag.ts:55`, in der Reihenfolge aus
   ADR 0296), zählt nur die Rechnung. Fehlt sie, zählen seine Kostenzeilen
   in den Finanzen, und die Finanzen halten nicht an. Die Abrechnung bleibt,
   wie sie ist: dort zählt er nie, und sie hält an.
3. **Ein unbestätigter Vertrag zählt mit und wird genannt.** Seine Miete und
   seine Vorauszahlung gehen ins Soll, und die Finanzen des Hauses nennen das
   Mietverhältnis, das noch auf die Bestätigung wartet, so wie sie eine
   fehlende Kaltmiete nennen (`kaltmiete_fehlt`, ADR 0318). Sie halten
   nicht an (ADR 0353, Punkt 4). Genannt wird auch das Mietverhältnis einer
   Garage (ADR 0346), anders als in der Abrechnung, die Garagen nicht prüft.
4. **Ein Darlehen: die erste Rate im Monat nach der Auszahlung.** Im Monat der
   Auszahlung zählt keine Rate und keine Tilgung, sondern nur der Zins auf die
   Darlehenssumme vom Tag der Auszahlung bis zum Monatsende, beide Tage
   eingeschlossen, nach den Kalendertagen, geteilt durch die Tage des Jahres.
   Gerechnet im Kern über `anteil()` (Regel 1). Ab dem Folgemonat gilt die
   Rechnung je Monat wie bisher.
5. **Beim Teilen über die Jahresgrenze geht kein Cent verloren, in den
   Finanzen und in der Abrechnung.** Jeder Teil wird nach Tagen abgeschnitten
   wie in Punkt 1; der Cent, der dann zum ganzen Betrag fehlt, geht in das
   Jahr mit der niedrigeren Summe, bei gleichen Teilen in das frühere.
   Berührt eine Zeile mehr als zwei Jahre, bekommen die Teile mit den
   niedrigsten Summen je einen Cent, der kleinste zuerst; keiner bekommt mehr
   als einen. Bei einer Gutschrift gilt dasselbe für den Betrag ohne
   Vorzeichen. Gerechnet in einer gemeinsamen reinen Funktion des
   Rechenkerns über `anteil()` (Regel 1), die Abrechnung und Finanzen
   gleichermaßen nehmen. ADR 0025 bleibt für die Verteilung innerhalb eines
   Jahres auf die Mieter: dort trägt der Vermieter den Rest.

## Begründung

**Dieselben Bausteine, nicht dieselbe Funktion.** Lasse will, dass Finanzen
und Abrechnung für dasselbe Jahr dieselben Kosten nennen, wo sie dieselbe
Frage stellen. Die Teilung nach Tagen ist eine solche Frage; wer zwei
Fassungen davon schreibt, hat zwei Stellen, die auseinanderlaufen. Welche
Belege überhaupt Kosten sind, ist dagegen keine gemeinsame Frage: Messdienst
und Hausgeld werden in beiden Bereichen bewusst verschieden behandelt (ADR
0259, ADR 0262). Deshalb die Bausteine und nicht `zeilenDerAbrechnung`.

**Abschläge zählen, solange die Rechnung fehlt (Lasse, Antwort 22).** Die
Finanzen fragen, was das Konto des Eigentümers verlassen hat (ADR 0262,
Punkt 1). Ein bezahlter Abschlag hat es verlassen. Liegt die Rechnung vor,
trägt sie den ganzen Betrag, und der Abschlag ist ein Teil davon; beide zu
zählen hieße, dieselbe Leistung zweimal zu zählen. Ohne Rechnung den Abschlag
wegzulassen hieße, bezahltes Geld nicht zu zeigen.

**Zählen und nennen statt weglassen oder anhalten (Lasse, Antwort 21).** Ein
ohne Blick übernommener Vertrag ist in aller Regel richtig gelesen; ihn
wegzulassen machte das Soll fast immer falsch. Anhalten passt nicht zu den
Finanzen (ADR 0353, Punkt 4). Die Nennung lässt den Vermieter sehen, worauf
die Zahl steht.

**Auch die Garage wird genannt (Lasse, Frage 53).** Die Finanzen zählen die
Miete einer Garage im Soll mit; worauf eine Zahl steht, soll der Vermieter
sehen, gleich ob Wohnung oder Garage. Die Abrechnung lässt Garagen aus, weil
eine Garage dort keine Betriebskosten trägt (ADR 0346); diese Begründung
trifft die Finanzen nicht.

**In den Finanzen geht kein Geld verloren (Lasse, Frage 54).** Die Finanzen
zeigen, was ein Haus gekostet hat. Eine Rechnung über 1.200 € muss über ihre
Jahre zusammen 1.200 € ergeben; ein Cent, der in keinem Jahr steht, ist Geld,
das das Konto verlassen hat und nirgends erscheint. In der Abrechnung ist der
Rest dagegen gewollt: er bleibt beim Vermieter, damit kein Mieter mehr als
seinen Anteil trägt (ADR 0025). Das niedrigere Jahr, weil sein Teil am
weitesten unter dem genauen Wert abgeschnitten sein kann; das frühere bei
Gleichstand, damit das Ergebnis nicht von der Reihenfolge der Abfrage
abhängt.

**Auch in der Abrechnung (Lasse, Frage 61).** Am Ende soll der Mieter seinen
Teil der Kosten getragen haben, nicht weniger. Wird eine Rechnung auf zwei
Abrechnungen geteilt und jeder Teil abgeschnitten, trägt der Mieter über
beide zusammen einen Cent weniger als die Rechnung, ohne dass eine
Verteilung auf mehrere Mieter ihn verlangt hätte. ADR 0025 meint den Rest,
der beim Verteilen eines Betrags auf die Mieter eines Jahres entsteht, und
dort bleibt er beim Vermieter. Dieselbe Funktion für beide Bereiche, damit
Finanzen und Abrechnung für dasselbe Jahr dieselben Kosten nennen.

**Der Zins ab dem Tag der Auszahlung (Lasse, Antwort 20)**, weil die Bank so
rechnet: im Auszahlungsmonat schuldet der Eigentümer nur Zins für die Tage,
an denen er das Geld hatte, und die erste Rate wird im Folgemonat fällig. Eine
volle Rate am 28.12. ist ein Zins von rund dreißig Tagen zu viel.

## Verworfene Alternativen

**Die Finanzen über `zeilenDerAbrechnung` führen** (Vorschlag in #750). Siehe
Kontext und Begründung: sie ließe die Heizkostenzeile des Hausgelds weg und
ohne Prinzip jeden Beleg.

**Abschlag und Mahnung in den Finanzen nie zählen**, wie in der Abrechnung.
Ein bezahlter Abschlag ohne Rechnung verschwände aus dem, was das Haus
gekostet hat.

**Abschlag und Mahnung in den Finanzen immer zählen**, weil beim
Abflussprinzip ein Abschlag echter Abfluss ist (Erwägung in #750). Dann
zählte jede Leistung, zu der eine Rechnung vorliegt, doppelt.

**Den unbestätigten Vertrag weglassen, bis er bestätigt ist.** Siehe
Begründung.

**Garagen auslassen wie in der Abrechnung.** Siehe Begründung; die Miete der
Garage stünde im Soll, ohne dass der Vermieter sähe, worauf sie steht.

**Den Rest-Cent wegfallen lassen** (gebaut bis zum 2026-10-18). In zwei
Jahren zusammen stünde ein Cent weniger als auf der Rechnung.

**Die Abrechnung beim Alten lassen und nur die Finanzen ändern**
(Empfehlung vor Frage 61, wegen ADR 0025 und der Golden Tests). Lasse hat
widersprochen: siehe Begründung. Finanzen und Abrechnung nennten dann für
dasselbe Jahr verschiedene Kosten.

**Den Rest-Cent dem Jahr mit dem größeren Bruchteil geben** (wie
`verteileOhneRest`). Rechnerisch genauer, aber Lasse hat das Jahr mit der
niedrigeren Summe gewählt; bei zwei Jahren liegt der Unterschied bei
höchstens einem Cent.

**Eine volle Rate im Auszahlungsmonat** (heute) und **gar nichts im
Auszahlungsmonat**. Das eine zählt zu viel Zins, das andere die Zinstage gar
nicht.

## Folgen

- `ladeFinanzuebersicht` geht für die Kosten durch `belegImAbrechnungszeitraum`
  (beim offenen Prinzip mit dem Abflussprinzip) und `zeilenNachLeistung`, und
  lässt Abschlag und Mahnung über `traegtKeineEigenenKosten` und
  `zugehoerigeRechnung` aus, wenn ihre Rechnung vorliegt. Die
  Messdienstabrechnung bleibt draußen wie bisher.
- Der Test „zaehlt ein Darlehen erst ab seiner Auszahlung“ ändert sich mit
  dieser Entscheidung (Regel 5): bei Auszahlung am 01.07. fünf Raten von
  August bis Dezember und der Zins für 31 Tage im Juli. Ein neuer Fall für
  eine Auszahlung am 28.12.: nur der Zins für vier Tage.
- Ein neuer Hinweis in der Antwort der Finanzen je Haus für ein unbestätigtes
  Mietverhältnis, nach dem Muster von `kaltmiete_fehlt` (Strang b), auch für
  Garagen (`lib/vertrag-unbestaetigt.ts`). Die Anzeige ist Nicos; der Satz ist
  ein Platzhalter.
- Punkt 5 rechnet eine reine Funktion im Rechenkern
  (`lib/abrechnung/zeit.ts`: `teileUeberZeitraeume`, `anteilImJahrOhneVerlust`,
  die Nachbarjahre als das Abrechnungsjahr um ganze Jahre verschoben).
  `zeilenNachLeistung` nimmt sie; Abrechnung, Entwurfsliste, Schritt Kosten
  und Finanzen teilen damit gleich. `RECHENSTAND` steigt auf 2026-10-18.1.
  Die Fälle der Versicherung in `tests/leistungsprinzip.test.ts` (Golden Test,
  nach dieser Entscheidung geändert) und `tests/finanzen-wie-abrechnung.test.ts`
  erwarten 595,07 € statt 595,06 € für das zweite Jahr.
- Beim Abflussprinzip kann eine Rechnung, die erst im Folgejahr kommt, einen
  Abschlag aus dem Vorjahr verdrängen: das Vorjahr zeigt dann weniger, das
  Jahr der Rechnung ihren ganzen Betrag. Die Finanzen eines vergangenen
  Jahres ändern sich damit nachträglich, wenn die Rechnung hochgeladen wird.

## Offene Punkte

- 2026-10-18: Ob der Zins im Auszahlungsmonat in diesem Monat oder mit der
  ersten Rate abfließt, sagt die Bank. Für den Cashflow nimmt diese
  Entscheidung den Auszahlungsmonat an; ein Darlehensvertrag, der es anders
  regelt, ist nicht gelesen.
- 2026-10-18: Der Teiler für den Zins nach Tagen (Tage des Jahres, 365 oder
  366) ist gesetzt, nicht von Lasse gewählt; Banken rechnen auch mit 360.
- 2026-10-18: Die verschobene Last beim Abflussprinzip (letzte Folge) ist
  nicht entschieden, nur benannt.
- 2026-10-18: Was als Eingang gegen das Soll steht (#702, Punkt 1), steht in
  ADR 0399.
