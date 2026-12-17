---
id: 0509
titel: Zeilen des Messdienstes derselben Kostenart werden auch dann eine Zeile, wenn eine Wohnung in ihnen mit Zeiträumen steht, die sich nicht berühren
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/abrechnung/zusammenfassen.ts
grundlage: []
verwandt: [0291, 0347, 0371, 0508]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1764, Testlauf vom 2026-11-16/17 (Befund B20 b). Ein Haus mit drei
Einheiten; eine Wohnung wechselt zum 01.04. den Mieter. Der Messdienst
schickt je Nutzer eine Einzelabrechnung: die der Vormieterin trägt die
Wohnung mit 01.10.–31.03., die übrigen tragen die Wohnung mit 01.04.–30.09.
und die anderen Einheiten.

Im Dokument stand bei „Heizkosten“ als Gesamtkosten für die Vormieterin
1.042,37 €, für die beiden anderen 1.349,50 €. Die Heizkosten des Hauses
laut Messdienst: 2.391,87 €, die Summe beider. Ebenso Wasserversorgung.

Ursache: ADR 0371, Punkt 3, fasst Zeilen des Messdienstes je Nutzungszeitraum
„nur bei denselben Zeiträumen, sonst bleiben die Zeilen getrennt“
(`messdienstPasst` in lib/abrechnung/zusammenfassen.ts). Also blieben zwei
Zeilen „Heizkosten“, jede mit ihrer eigenen Summe, und jedes Dokument zeigt
die, an der der Mieter etwas trägt. Die Anteile stimmten.

**Von Lasse entschieden** (2026-11-17): je Kostenart eine Zeile, so dass
jeder Mieter die Kosten des Hauses als Gesamtkosten sieht und sein Anteil
gleich bleibt.

## Entscheidung

Steht eine Wohnung in zwei Zeilen des Messdienstes derselben Kostenart, und
in beiden mit Nutzungszeiträumen, dann gehen die Zeilen zusammen, wenn sich
jeder Zeitraum der einen mit einem der anderen **deckt oder keinen berührt**.
Gedeckte Zeiträume werden addiert wie bisher, getrennte an die Liste der
Wohnung angehängt. So bleibt, was ADR 0291 verlangt: die Zeiträume einer
Wohnung überschneiden sich nicht.

Teilweise überlappende Zeiträume bleiben getrennt, ebenso eine Wohnung, die
in einer Zeile mit und in der anderen ohne Zeitraum steht (die bekannte
Lücke aus ADR 0347, Offene Punkte).

Ergänzt ADR 0371, Punkt 3; die übrigen Punkte gelten unverändert.

## Begründung

Je Nutzungszeitraum geht ein Betrag ganz an das Mietverhältnis, das den
Zeitraum berührt (ADR 0291). Ob zwei getrennte Zeiträume in einer Zeile
stehen oder in zweien, ändert daran nichts: `verteileNachNutzung` geht die
Zeiträume einzeln durch, unabhängig von ihrer Reihenfolge, und teilt nicht.
Also bleiben die Anteile Cent für Cent gleich, und nur die Spalte
„Gesamtkosten“ zeigt jetzt die Kosten des Hauses.

## Verworfene Alternativen

**Die Gesamtkosten im Dokument über die Zeilen derselben Kostenart addieren.**
Dann stünde im Dokument eine Summe, die der Rechenkern nicht hat, und die
Zeilen blieben zwei; die Rechenansicht des Vermieters zeigte weiter zwei
„Heizkosten“.

**Bei denselben Zeiträumen bleiben** (ADR 0371, Punkt 3, wie er war). Der
Mieterwechsel mit Einzelabrechnung je Nutzer ist kein Sonderfall.

## Folgen

- Eine schon festgehaltene Abrechnung ändert sich nicht. Wird sie neu
  gerechnet, steht je Kostenart eine Zeile, mit `zusammengefasstAus` über
  alle Einzelabrechnungen.
