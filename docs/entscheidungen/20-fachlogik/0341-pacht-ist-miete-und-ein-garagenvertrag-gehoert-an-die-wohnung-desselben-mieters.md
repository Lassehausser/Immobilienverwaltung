---
id: 0341
titel: Eine Pacht wird als Kaltmiete gelesen und eine vereinbarte Mehrwertsteuer nur gemeldet; ein eigener Garagenvertrag wird eine Sache mit Betrag am Mietverhältnis desselben Mieters, und ohne ein solches wird er nicht angelegt
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/synonyme.json
  - lib/beleg/pruefung.ts
  - lib/beleg/vertragsangaben.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
grundlage:
  - "§ 581 BGB"
  - "§ 9 UStG"
verwandt: [0126, 0181, 0281, 0339]
ersetzt:
geprueft: nein
---

## Kontext

Unter den 21 Verträgen aus Nicos Lauf vom 2026-10-08 (Issue #937) waren ein
Gewerberaumpachtvertrag und ein eigener Garagenvertrag.

**Der Pachtvertrag** nennt in Ziffer 4.1 die Pacht von 1.458 € zuzüglich
Mehrwertsteuer, Nebenkosten und einen Stellplatz zu 70 €, ebenfalls zuzüglich
Mehrwertsteuer, und darunter den Bruttobetrag. Gelesen wurde die Pacht richtig
und vom Vorschlag wieder geleert, weil die Schreibweise „1.458.- €“ nicht als
Zahl erkannt wird (ADR 0281, Punkt 1). Die Summenprobe meldete rot, weil die
Mehrwertsteuer kein Feld hat. Den Stellplatz konnte der Vermieter nicht
übernehmen. Die Wörter „Pacht“ und „Mehrwertsteuer“ kennt der Fragebogen nicht.

**Der Garagenvertrag** („Mietvertrag für eine Garage“, 80 € einschließlich
Nebenkosten) gehört dem Mieter einer Wohnung im selben Haus. Übernommen wurde er
als eigene Wohnung mit Nutzung „Wohnen“. So trägt er bei jeder Verteilung nach
Einheiten einen vollen Anteil (ADR 0126), und die Garage fehlt am Mietverhältnis
dessen, der sie gemietet hat. Einen Weg dorthin gibt es nicht: ADR 0181 hat die
Garage als eigene Einheit „für jetzt“ verworfen.

Den Sollwert hat Nico am 2026-10-09 abgestimmt: Nutzung Gewerbe, Pacht
1.458 € als Miete, Stellplatz 70 €, Vorauszahlungen getrennt. Die Garage
gehört mit 80 € ab ihrem Vertragsbeginn an das Mietverhältnis der Wohnung
desselben Mieters, nie als eigene Wohnung.

Lasse hat am 2026-10-10 entschieden:
- Die Mehrwertsteuer wird nur gemeldet, und die Summenprobe rechnet ohne sie.
- Eine eigene Vertragsart „Pacht“ gibt es nicht.
- Der Garagenvertrag kommt an das Mietverhältnis desselben Mieters.
- Hat dieser Mieter im Haus keine Wohnung, kommt der Fall in einen eigenen
  Wunsch (Issue #981).

## Entscheidung

1. **Pacht ist Miete.** „Pacht“, „Pachtzins“ und „Nettopacht“ werden als
   Kaltmiete gelesen, der Pächter als Mieter. Eine eigene Vertragsart gibt es
   nicht. Die Nutzung „Gewerbe“ gibt es seit Migration 0001, und sie bleibt
   die einzige Unterscheidung.

2. **Eine vereinbarte Mehrwertsteuer wird gemeldet, nicht geführt.** Nennt der
   Vertrag die Mietbeträge „zuzüglich Mehrwertsteuer“ oder „netto“, lesen alle
   Betragsfelder den Nettobetrag. Ein leichter Hinweis sagt, dass
   Mehrwertsteuer vereinbart ist. Die Summenprobe rechnet netto gegen netto.
   Ein Bruttobetrag, der um die Mehrwertsteuer über der Summe liegt, ist kein
   Widerspruch. Eine Angabe zur Umsatzsteuer am Mietverhältnis gibt es nicht.

3. **Ein eigener Garagenvertrag gehört an die Wohnung desselben Mieters.** Ist
   ein Vertrag als Vertrag über eine Garage oder einen Stellplatz gelesen (die
   Nutzung `garage`), wird er keine Wohnung. Er wird eine angelegte Sache nach
   ADR 0339, Punkt 1: mit Art, Betrag und Beginn aus diesem Vertrag, am
   Mietverhältnis im selben Haus, dessen Mieter derselbe ist. Vorgeschlagen
   wird es; bestätigt wird es mit der Übernahme. Nennt der Vertrag die
   Nebenkosten als enthalten, bekommt die Sache keine eigene Vorauszahlung.

4. **Ohne ein solches Mietverhältnis wird er nicht angelegt.** Dann bleibt der
   Vertrag mit einem Hinweis liegen, nie als Wohnung und nie still. Der Fall
   steht in Issue #981.

## Begründung

**Für die beiden Aufgaben des Programms ist Pacht dasselbe wie Miete.** Das
Programm kontrolliert, ob das Geld eingeht, und es legt Betriebskosten um
(ADR 0181). Dafür trägt die Pacht dieselbe Rolle wie die Kaltmiete. Was
rechtlich anders ist, etwa die Fruchtziehung nach § 581 BGB, berührt keine
dieser beiden Aufgaben. Eine eigene Vertragsart müsste jede Stelle kennen, die
heute Kaltmiete liest.

**Die Mehrwertsteuer melden, weil sie sonst verschwindet und die Probe rot
macht.** Ohne Hinweis steht der Vertrag da wie eine Wohnungsmiete. Ohne
Nettorechnung meldet die Summenprobe einen Widerspruch, der keiner ist. Sie
zu führen, also brutto zu buchen und auszuweisen, gehört in die Abrechnung mit
Gewerbe. Die hat keinen Fall, solange niemand eine solche Abrechnung erstellt.
Das ist nicht der verworfene Hinweis aus ADR 0181: dort ging es um eine
Steuerpflicht, die aus dem Gesetz folgt. Hier steht die Mehrwertsteuer im
Vertrag.

**Der Garagenvertrag an das Mietverhältnis, weil dort sein Geld hingehört.**
Der Mieter zahlt die Garage zusätzlich zur Wohnung, und die Einnahme gehört
zu ihm. Als eigene Einheit trüge sie Müllabfuhr und Hausreinigung mit
(ADR 0126). Das ist genau der Grund, aus dem ADR 0181 diesen Weg verworfen hat.

## Verworfene Alternativen

**Eine Vertragsart „Pacht“ mit eigenen Feldern.** Verworfen von Lasse am
2026-10-10. Siehe Begründung.

**Ein Feld für die Umsatzsteuer am Mietverhältnis**, mit Satz und Bruttobetrag.
Für später, wenn eine Abrechnung mit Gewerbe gebaut wird. Heute würde es nur
gepflegt, nie gelesen.

**Den Garagenvertrag als eigene Einheit mit Nutzung „Garage“.** Siehe
ADR 0181 und Issue #981.

**Den Garagenvertrag als zweites Mietverhältnis derselben Wohnung.** Heute
der einzige Weg auf dem Prüfbildschirm („vorhanden: Wohnung 03“). Zwei
Mietverhältnisse in derselben Wohnung zur selben Zeit gelten im Programm als
Überschneidung, und die Garage wäre wieder eine Miete statt einer Sache.

## Folgen

- Fragebogen: „Pacht“ in der Beschreibung der Kaltmiete und in den Wörtern des
  Fragebogens. Ein Feld dafür, ob die Beträge netto zuzüglich Mehrwertsteuer
  stehen, mit Fundstelle.
- Die Schreibweise „1.458.- €“ (Punkt statt Komma vor dem Strich) wird als
  Zahl gelesen. Das ist eine Berichtigung an ADR 0281, Punkt 1, und steht dort
  als Folge.
- Ein Vertrag mit gelesener Nutzung `garage` geht auf den Weg aus Punkt 3.
  Auf dem Prüfbildschirm wird „Garage“ nicht mehr still zu „Wohnen“. Das ist
  Nicos Hälfte.
- Der Stellplatz mit eigenem Betrag im Pachtvertrag ist eine angelegte Sache
  (ADR 0339, Punkt 1) und wird übernommen.
- „Außenflächen“ und „Außenwerbung“ sind keine Garage. Das regelt ADR 0339,
  Punkt 4.

- 2026-10-12: **Die Punkte 3 und 4 sind durch ADR 0346 abgelöst.** Ein eigener
  Garagenvertrag wird keine Sache am Mietverhältnis der Wohnung mehr, sondern
  ein eigenes Mietverhältnis an einer Einheit der Art Garage, die bei keiner
  Verteilung zählt, verbunden mit dem Mietverhältnis der Wohnung desselben
  Mieters. Ohne ein solches entsteht es ohne Verbindung. Die Punkte 1 und 2
  gelten unverändert. Lasse am 2026-10-12.

## Offene Punkte

- 2026-10-10: Ungeprüfte Rechtsfragen. Was bei Pacht für die Umlage der
  Nebenkosten gilt; welche Kosten bei Gewerbe über die Betriebskostenverordnung
  hinaus umgelegt werden dürfen (`docs/fachwissen/umlage.md`); die
  Umsatzsteuer auf Pacht und Nebenkosten bei Option des Verpächters
  (§ 9 UStG); ob die Kautionsgrenze für Wohnraum bei Gewerbe gilt. Die
  Kautionsprobe bleibt bis dahin, wie sie ist.
- ~~2026-10-10: Garagenvertrag ohne Wohnung desselben Mieters, Issue #981.~~
  **Erledigt am 2026-10-12** mit ADR 0346, Punkt 5.
- 2026-10-10: Woran „derselbe Mieter“ erkannt wird. Im Lauf standen Vor- und
  Nachname auf dem Garagenvertrag vertauscht (Issue #927, Punkt 4). Der
  Vergleich nimmt deshalb beide Reihenfolgen. Gemessen ist er an einem Fall.
