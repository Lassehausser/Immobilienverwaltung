---
id: 0510
titel: Eine Einheit lässt sich bei einer einzelnen Kostenart herausnehmen, und eine Direktzuordnung mit Anteilen heißt „Nach Anzahl“ und nennt, was gezählt wird
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/abrechnung/abrechnung.ts
  - lib/server/abrechnung.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/server/schluesselvorlage.ts
  - lib/server/eigene-abrechnung.ts
  - lib/ausgang/angaben.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/belegentwurf.ts
  - lib/vertrag.ts
  - supabase/migrations/0161_einheiten_ausnehmen_und_anzahl.sql
  - components/rechnungsmaske.tsx
  - app/anbindung/http.ts
grundlage:
  - "§ 556a Abs. 1 BGB"
verwandt: [0025, 0026, 0346, 0357, 0487, 0246]
ersetzt:
geprueft: nein
---

## Kontext

Im Testlauf vom 2026-11-16 (#1763) hat Lasse die Abrechnung 2025/26 eines
Hauses mit zwei vermieteten Wohnungen und einer selbst genutzten Werkstatt
erstellt und mit seiner bisherigen Software verglichen. Dort sind Müll und die
Prüfung der Rauchwarnmelder ohne die Werkstatt verteilt: die Werkstatt
verursacht im Haus keinen Müll, und in ihr hängen keine Melder.

Im System zählte jede Einheit bei jedem Schlüssel mit, eine leere beim
Personenschlüssel mit dem Hausdurchschnitt (ADR 0026). Beim Müll trug die
Werkstatt deshalb ein Drittel. Herausnehmen ließ sie sich nur über den Umweg
„Direktzuordnung“ → „Mehrere Einheiten, nach Anteilen“ (ADR 0357), und das
Dokument schrieb dann „Nach Anteilen: Ihre Wohnung 1 von 2“. Notiz 46: „Da
bruachen wir eine Funktion um einzelne einheiten aus dem verteilen bestimmter
kosten rauszu nehmen.“ N6 zum Umweg: „das ist zu kompliziert“.

Lasse am 2026-11-17, auf die Fragen dieser Sitzung: die Maske schlicht selbst
bauen, Nico sieht sie durch; „Nach Anzahl“ über die heutigen Anteile, kein
neuer Schlüssel; im Dokument „Nach Anzahl der …“; und beim Personenschlüssel
„nicht personentage … sondern einfach nur personen also 1 von 2“.

## Entscheidung

1. **Je Kostenzeile lassen sich Einheiten herausnehmen**, bei den
   Schlüsseln, die nach einer Größe verteilen: Wohnfläche, Wohnungen,
   Miteigentumsanteile, Verbrauch, Personen. Eine herausgenommene Einheit zählt
   bei dieser Zeile nicht mit, weder mit ihrer Größe noch als Leerstand, beim
   Personenschlüssel nicht mit dem Hausdurchschnitt. Die übrigen tragen den
   ganzen Betrag. Im Kern fällt sie heraus wie eine Einheit außerhalb des
   Kreises der Zentralanlage (ADR 0487); die Bezugsgröße ist die Summe ohne sie.
   Bei einer Direktzuordnung und beim Messdienst gibt es kein Herausnehmen:
   dort sind die Einheiten schon genannt.

2. **Mindestens eine Einheit bleibt.** Das Übernehmen weist es ab, wenn alle
   Einheiten des Objekts (ohne Garagen, ADR 0346) herausgenommen sind, und der
   Kern wirft, statt den Betrag still beim Vermieter zu lassen.

3. **„Nach Anzahl“ ist die Direktzuordnung mit Anteilen je Einheit** (ADR
   0357), kein neuer Schlüssel. Die Maske bietet sie unter „Wie wird
   verteilt?“ als eigenen Punkt an, mit den Feldern je Einheit und dem Feld
   „Was wird gezählt?“. Das Wort steht im Plural an der Kostenzeile; das
   Dokument schreibt „Nach Anzahl der Rauchwarnmelder: Ihre Wohnung 3 von 5“.
   Ohne Wort bleibt es bei „Nach Anteilen“, mit Anteilen aus der eigenen
   Abrechnung beim Prozentsatz (ADR 0357).

4. **Gemerkt wird über die jüngste Rechnung derselben Kostenart im Objekt.**
   Die Vorlage der Rechnungsseite trägt, was diese herausgenommen und gezählt
   hat (`Schluesselvorlage.zuletzt`). Die Maske belegt es vor, sichtbar und
   änderbar, wenn ein Schlüssel gewählt ist, bei dem es gilt. Die Anteile
   selbst merkt sich das Objekt weiter wie bisher (`umlagepraxis_anteil`).

5. **Personen stehen im Dokument ganz**, wenn es ganze sind: „Ihre Wohnung 1
   von 2 Personen“. Nur wo im Jahr ein Teil einer Person dazukommt, bleibt das
   Zehntel mit „im Mittel“.

6. **Gespeichert wird an der Kostenzeile**, in zwei Spalten
   (`ohne_einheiten`, `anteile_bezeichnung`, Migration 0161), nicht in einer
   eigenen Tabelle.

## Begründung

Der Fall ist eine Einheit des Vermieters, die eine Kostenart nicht
verursacht. Eine Eigenschaft der Einheit („zählt bei Personen nicht“) träfe
alle Kostenarten nach Personen zugleich. Die Werkstatt soll bei Müll heraus,
bei Grundsteuer und Versicherung aber mittragen. Deshalb hängt die Ausnahme an
der Kostenzeile.

Der Kern hatte den Weg schon: die Einheiten außerhalb des Kreises der
Zentralanlage fallen genau so heraus (ADR 0487). Eine zweite Quelle derselben
Menge ist eine Zeile Code und keine neue Regel.

„Nach Anzahl“ als neuer Schlüssel hätte an jeder Stelle, die Schlüssel
aufzählt, nachgezogen werden müssen, dazu die Datenbank, und es rechnete
nichts anders als die Anteile. Was fehlte, war der Name in der Maske und im
Dokument.

Die Spalten liegen an der Kostenzeile, weil die Ausnahme mit ihr lebt: sie
geht mit ihr in den gesicherten Stand, ins Zurücknehmen und ins
Neuübernehmen, ohne einen eigenen Weg. Das Merken über die jüngste Rechnung
braucht keine weitere Tabelle mit Zugriffsregel und sagt dasselbe, was der
Vermieter zuletzt bestätigt hat.

Die Cent folgen weiter ADR 0025: abgeschnitten, der Rest beim Vermieter. Die
Vergleichsabrechnung rundet die 9,496 € des DG auf 9,50 €, das System
schreibt 9,49 €.

## Verworfene Alternativen

- **„Eigennutzung“ als Zustand der Einheit, der sie überall herausnimmt.**
  Trifft die Kostenarten, die sie mittragen soll, mit. Gehört zu #1759 und
  wird dort entschieden.
- **Eine Tabelle `kostenposition_ausnahme` mit Fremdschlüssel.** Sauberer
  gegen entfernte Einheiten, aber jeder Weg, der Kostenzeilen sichert,
  zurücknimmt oder kopiert, hätte eine zweite Tabelle mitführen müssen. Die
  entfernte Einheit fällt beim Lesen weg.
- **Eine Tabelle `umlagepraxis_ausnahme` zum Merken.** Doppelt, was die
  jüngste Rechnung schon sagt, und bräuchte Zugriffsregel und Isolationstest.
- **Die Form mit Dativ, „3 von 5 Rauchwarnmeldern“.** Braucht eine zweite Form
  des Wortes, die das System nicht sicher bilden kann. Lasse hat „Nach Anzahl
  der …“ gewählt.
- **Die Einheit im Dokument nennen („ohne Werkstatt“).** Lasse hat auf die
  Frage geantwortet, die Zahlen sollen ganze Personen nennen. Das Ergebnis
  trägt die Ausnahme (`ohneEinheiten`), das Dokument druckt sie heute nicht.

## Folgen

- 2026-11-17: Rechtlich ungeprüft ist, ob und wann eine Einheit des
  Vermieters bei einer Kostenart herausgenommen werden darf. Das System fragt
  nicht und rechnet mit keiner Annahme. Es verteilt, wie der Vermieter
  auswählt.
- 2026-11-17: Die Maske ist eine schlichte Fassung (Lasse); die Gestaltung geht
  an Nico. Anteile aus der eigenen Abrechnung (Beträge in Cent) stehen in der
  Maske jetzt ebenfalls unter „Nach Anzahl“.

## Offene Punkte

- [ ] 2026-11-17: Die Kostenliste der Abrechnung (`kostengruppen`) fasst
  Zeilen ohne die Ausnahmen zusammen; zwei Rechnungen derselben Kostenart mit
  verschiedenen Ausnahmen stehen dort als eine Gruppe, im Dokument getrennt.
- [ ] 2026-11-17: Der Nachbau `app/anbindung/mock.ts` kennt
  `Schluesselvorlage.zuletzt` nicht; im Mock wird nichts vorbelegt.
