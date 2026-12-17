---
id: 0428
titel: Steht ein Betrag im Vertrag und in einem jüngeren Schreiben derselben Datei, zeigt der Rahmen auf das jüngere
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/beleg/bloecke.ts
  - lib/beleg/schreiben.ts
grundlage: []
verwandt: [0219, 0392, 0422]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1240. Die Nachprüfung vom 2026-10-27 an den gesicherten Lesungen
vom 2026-10-22 fand einen Rahmen, der sich mit ADR 0422 verschoben hatte: die
Vorauszahlung für Betriebskosten eines Vertrags vom Mai 2002. Auf der
Vertragsseite steht der Betrag in der Spalte der Beträge, ohne Beschriftung in
der Zeile. Hinter dem Vertrag liegt in derselben Datei ein Schreiben vom
28.08.2002: „Ihre monatliche Zahlung beträgt € 470,00 (€ 410,00 Miete und
€ 60,00 Nebenkostenvorauszahlungen)“. Der Rahmen zeigt seit ADR 0422 dorthin.
Die Nachprüfung hatte das als Verschlechterung gezählt.

Lasse am 2026-10-28 (Wunschrunde, Frage 3): „es sollte die aktuellste
Vorauszahlung umrandet sein. Also wenn es ein Erhöhungsschreiben ist das
neuer als die des Vertrags ist, dann sollte das umrandet sein.“

## Entscheidung

**Steht derselbe Betrag im Vertrag und in einem jüngeren Schreiben derselben
Datei, zeigt der Rahmen auf das jüngere.** Der Rahmen zeigt, woher der
geltende Betrag kommt.

Heute ergibt die Ortswahl aus ADR 0422 das von selbst: ein Schreiben, das
`seitenFremderSchreiben` nicht als fremd erkennt, zählt als Seite des
Vertrags, und dort gewinnt die Stelle mit der Beschriftung in der Zeile. Ein
älteres Begleitschreiben vor dem Vertrag bleibt fremd. Eine eigene Regel nach
dem Datum gibt es nicht.

## Begründung

Der Vermieter fährt über die Vorauszahlung, um nachzusehen, ob sie stimmt.
Hat ein späteres Schreiben sie bestätigt oder geändert, ist das die Stelle,
die ihm das sagt. Der Fall aus der Nachprüfung ist damit kein Fehler.

## Verworfene Alternativen

- **Jedes Schreiben hinter dem Vertrag ist fremd, auch das erste** (so stand
  es als „Was fehlt“ im Kommentar der Nachprüfung). Das hätte den Rahmen auf
  die Spalte ohne Beschriftung zurückgeholt, also weg vom aktuellsten Betrag.

## Folgen

- Der Fall ist ohne Personenbezug als Test festgehalten
  (`tests/rahmen-im-vertrag.test.ts`, „Ein juengeres Schreiben mit demselben
  Betrag traegt den Rahmen“).
- Eine Erhöhung mit einem anderen Betrag betrifft diese Regel nicht: sie ist
  eine eigene Stufe mit eigenem Rahmen (ADR 0392). Der Betrag am Vertrag
  bleibt der des Vertrags.

## Offene Punkte

- Erkennt `seitenFremderSchreiben` ein jüngeres Schreiben doch als fremd,
  zeigt der Rahmen nach ADR 0422 auf den Vertrag. Eine Regel nach dem Datum
  der Schreiben kommt, wenn ein solcher Fall gemessen ist.
- Ob dieselbe Regel für den doppelt genannten Zeitraum einer eigenen
  Abrechnung gilt (Nicos Fall vom 2026-10-27 in #1240), ist nicht
  entschieden. Dort ist der Rahmen außerdem der ganze Block, nicht die Zeile.
