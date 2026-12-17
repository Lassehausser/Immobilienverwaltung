---
id: 0296
titel: Abschlagsrechnung und Mahnung tragen keine eigenen Kosten; fehlt die Rechnung, zu der sie gehören, hält die Abrechnung an
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/abschlag.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0122, 0130, 0218, 0253, 0290, 0295]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Feldverzeichnis (`lib/beleg/feldverzeichnis.ts`) kennt die
Abschlagsrechnung und die Mahnung als eigene Dokumentarten, beide in der
Kategorie „trägt Kosten“. Beim Rechnen werden sie behandelt wie eine Rechnung:
ihre bestätigten Kostenzeilen gehen in die Abrechnung ein.

Die Gesamtprüfung vom 2026-10-05 (Issue #703, Punkt 2) hat die Folge benannt.
Ein Abschlag steht neben der Schlussrechnung, die ihn schon enthält, oder eine
Mahnung neben der Rechnung, die sie anmahnt. Beide Beträge gehen ein, und der
Mieter zahlt doppelt. Die Doppelerkennung (ADR 0130) schlägt nicht an: sie
vergleicht Rechnungsnummer oder Lieferant mit gleichem Betrag und Datum, und
ein Abschlag hat einen anderen Betrag als die Schlussrechnung, eine Mahnung
ein anderes Datum als ihre Rechnung.

Schon beim Anlegen des Verzeichnisses ist der Fall an vier
Sanierungsrechnungen aufgefallen. Die Art wurde damals eigens eingeführt,
damit er sich trennen lässt. Getrennt wurde dann nie.

## Entscheidung

**Eine Abschlagsrechnung und eine Mahnung tragen nie selbst Kosten in die
Abrechnung.** Es zählt die Rechnung, zu der sie gehören. Das gilt beim
Leistungs- wie beim Abflussprinzip.

**Zu welcher Rechnung sie gehören, wird in dieser Reihenfolge gesucht:**

1. **Nach der Nummer.** Nennt der Abschlag oder die Mahnung die Nummer einer
   Rechnung, die am selben Haus bestätigt vorliegt, gehört er zu ihr. Auf
   einer Mahnung ist die angemahnte Rechnung meist ausgewiesen (Lasse am
   2026-10-06); diese Angabe geht jeder anderen vor.
2. **Nach Lieferant, Kostenart und Zeitraum.** Sonst gehört er zu einer
   bestätigten Rechnung desselben Lieferanten, die eine Kostenzeile derselben
   Kostenart trägt, deren Leistungszeitraum sich mit seinem überschneidet.

Als Rechnung zählt dabei jeder bestätigte Kostenbeleg, der selbst weder
Abschlag noch Mahnung ist.

**Findet sich keine Rechnung, hält die Abrechnung an**, in deren Zeitraum der
Abschlag oder die Mahnung fällt, und nennt ihn als Grund. Der Ausweg:

- die Rechnung hochladen und bestätigen, oder
- trägt der Beleg die Kosten wirklich selbst, seine Art auf „Rechnung“
  stellen. Bei einer Mahnung gehören dann nur die angemahnten Kosten in die
  Kostenzeilen, nie die Mahnkosten.

Ein Abschlag oder eine Mahnung ohne Kostenzeilen trägt nichts bei und hält
nichts an.

## Begründung

**Der Abschlag ist ein Teil der Schlussrechnung, die Mahnung eine Erinnerung
an eine Rechnung.** Beide sind keine eigene Leistung. Zählen sie mit, zählt
dieselbe Leistung zweimal, und das in jedem Fall, in dem die Rechnung
vorliegt. Das ist kein Verdacht, der im Einzelfall falsch sein kann wie bei
ADR 0130, sondern die Regel.

**Auch beim Abflussprinzip.** Gezahlte Abschläge sind dort zwar Abfluss. Das
System zählt aber die Schlussrechnung ganz im Jahr ihrer Zahlung
(ADR 0253), mit dem Rechnungsbetrag und nicht mit der Nachzahlung. Ein
Abschlag daneben wäre auch dort doppelt. Lasse am 2026-10-06: für beide.

**Die Nummer zuerst, weil sie die Zuordnung ausdrücklich nennt.** Lieferant
und Kostenart sind ein Schluss, die ausgewiesene Rechnung ist eine Angabe auf
dem Blatt.

**Die Kostenart gehört zum Abgleich.** Ohne sie deckte die Wasserrechnung der
Stadtwerke den Stromabschlag desselben Lieferanten, und die Stromkosten
fehlten still, sobald die Stromrechnung nicht da ist.

**Anhalten, wenn die Rechnung fehlt, statt den Abschlag mitzuzählen.** Fehlt
sie, ist die Abrechnung unvollständig; der Abschlag ist dann nur ein Teil
dessen, was in sie gehört. Dieselbe Linie wie beim ungeprüften Beleg
(ADR 0295): unbekannt ist nicht null.

## Verworfene Alternativen

**Jeden Abschlag und jede Mahnung einzeln fragen, „zählt“ oder „zählt
nicht“.** Genauer im Einzelfall, aber eine Frage bei jedem Beleg, ein neues
Feld in der Datenbank und ein neuer Knopf in der Oberfläche. Die Art des
Belegs ist schon die Antwort: wer sie auf „Rechnung“ stellt, sagt „zählt“.

**Nur ein Hinweis „könnte doppelt sein“, der Abschlag zählt weiter.** Wie bei
ADR 0122: ein Hinweis auf dem Weg zum Dokument an den Mieter wird überlesen,
und hier ist die Doppelung die Regel und nicht der Verdacht.

**Abschlag und Mahnung ganz übergehen, ohne anzuhalten.** Dann fehlten die
Kosten still, wenn die Rechnung nicht hochgeladen ist.

**Abgleich nur nach dem Lieferanten.** Siehe Begründung, Strom und Wasser.

## Folgen

`zeilenDerAbrechnung` zählt keine Zeile eines Belegs mit der geltenden Art
Abschlagsrechnung oder Mahnung, für die Abrechnung und die Summe der
Entwurfsliste gleich (Issue #511). Ein neues Hindernis im Vertrag nennt den
Beleg, zu dem die Rechnung fehlt. Die Oberfläche braucht einen Satz dafür;
bis Nico ihn schreibt, steht ein Platzhalter.

Der Abgleich ist eine reine Funktion (`lib/abschlag.ts`) und nimmt den Kern
von Nummer und Name aus der Doppelerkennung (`lib/doppelerfassung.ts`).

2026-10-06: **Gebaut** mit #701 und #703 zusammen. Der Abgleich nach
Lieferant, Kostenart und Zeitraum verlangt **zu jeder Kostenart** des Belegs
eine überschneidende Zeile der Rechnung: ein Abschlag über Wasser und Abwasser
gehört nicht zu einer Rechnung nur über Wasser, er hält an. Beim
Abflussprinzip bleibt ein Abschlag oder eine Mahnung ohne gefundene Rechnung
und ohne jede Zahlungsangabe unter `zahlungsangabe_fehlt`; sonst fiele er in
kein Jahr, und das Hindernis käme nie. Der Rechenstand geht auf den
2026-10-06: Entwürfe von Objekten mit einem solchen Beleg werden beim
nächsten Festhalten ersetzt, samt ihrer Haken (ADR 0205).

2026-10-18: In den Finanzen zählen Abschlag und Mahnung, solange ihre Rechnung
fehlt, und halten nichts an; liegt die Rechnung vor, zählt nur sie (ADR 0398,
Punkt 2, Issue #750). Für die Abrechnung bleibt diese Entscheidung, wie sie
ist.

## Offene Punkte

**Die Lesung liest die angemahnte Rechnung noch nicht eigens.** Das
Feldverzeichnis führt dafür das Feld `bezugsrechnung`, gelesen wird es nicht.
Bis dahin gilt als Nummer der Mahnung die, die als ihre Rechnungsnummer
gelesen und bestätigt ist. Das Lesen gehört zum Belegweg und wird dort
gebaut.
