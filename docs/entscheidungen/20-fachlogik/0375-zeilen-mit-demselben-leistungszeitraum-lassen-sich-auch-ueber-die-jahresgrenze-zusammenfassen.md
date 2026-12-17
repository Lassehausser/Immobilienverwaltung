---
id: 0375
titel: Zeilen einer Rechnung lassen sich in der Maske zusammenfassen, wenn sie dieselbe Kostenart und denselben Schlüssel tragen und in dasselbe Abrechnungsjahr fallen oder genau denselben Leistungszeitraum haben
status: entschieden
datum: 2026-10-15
bereich: fachlogik
betrifft:
  - lib/zeilenzusammenfassung.ts
  - lib/rechnen.ts
  - lib/abfluss.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0025, 0159, 0261, 0290, 0301, 0319, 0358, 0371]
ersetzt: [0370]
geprueft: entfaellt
---

## Kontext

ADR 0370 hat am 2026-10-15 den Knopf „Zeilen zusammenfassen“ festgelegt: nur
Zeilen mit derselben Kostenart, demselben Schlüssel und einem
Leistungszeitraum im selben Abrechnungsjahr des Objekts.

Beim Bau zeigte sich, dass genau der Fall, aus dem der Wunsch kam, damit nicht
geht. Das Testhaus rechnet vom 01.08. bis 31.07. ab; der Gebührenbescheid der
Stadt gilt für das Kalenderjahr. Bio- und Restmüll haben denselben Zeitraum
01.01.–31.12., liegen aber in zwei Abrechnungsjahren und blieben getrennt
(Issue #1039, Notiz 22). Ebenso eine Stromrechnung, deren Zeilen alle vom
01.09. bis 30.06. laufen, in einem Haus mit Kalenderjahr.

Lasse am 2026-10-15 (Frage 34) auf den Vorschlag, Zeilen mit genau demselben
Leistungszeitraum auch über die Jahresgrenze zusammenzufassen: „ja“.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt ADR 0370 und
führt mit, was von ihr weiter gilt. Geändert ist nur Punkt 1.

## Entscheidung

**Tragen mehrere Zeilen einer Rechnung dieselbe Kostenart, bietet die Maske
„Zeilen zusammenfassen“ an. Zusammengefasst werden Zeilen mit demselben
Schlüssel, deren Leistung in dasselbe Abrechnungsjahr des Objekts fällt oder
die genau denselben Leistungszeitraum haben. Den Betrag rechnet der Kern.**

1. **Was zusammengeht.** Dieselbe Kostenart, derselbe Schlüssel (bei einer
   Direktzuordnung dieselbe Wohnung oder dieselben Anteile), und
   - der Leistungszeitraum jeder Zeile fällt in dasselbe Abrechnungsjahr des
     Objekts, **oder**
   - alle Zeilen haben genau denselben Leistungszeitraum, Beginn und Ende
     gleich, auch wenn er über die Grenze zweier Abrechnungsjahre reicht.

   Zeilen ohne Kostenart gehen nicht zusammen.
2. **Was getrennt bleibt, sagt warum.** Erfüllen nicht alle Zeilen einer
   Kostenart die Bedingungen, werden die zusammengefasst, die es tun, und der
   Rest bleibt getrennt, mit dem Grund (aus ADR 0370).
3. **Wie die Zeile entsteht.** Der Betrag ist die Summe der Beträge in ganzen
   Cent, der Leistungszeitraum reicht von der frühesten bis zur spätesten
   Grenze, die Bezeichnung ist die der Kostenart. Gerechnet wird im Kern, nicht
   in der Oberfläche (ADR 0045; aus ADR 0370).
4. **Zusammengefasst wird vor dem Übernehmen.** Der Knopf ändert die Zeilen in
   der Maske. Bis zum Übernehmen lässt es sich rückgängig machen. Danach sind
   die Einzelzeilen in der Maske nicht mehr zu sehen; das Dokument mit allen
   Zeilen bleibt (aus ADR 0370).
5. **Beim Lesen wird nichts zusammengefasst.** ADR 0261, Punkt 3, gilt weiter:
   eine Kostenposition je Zeile des Blattes. Die Messdienstabrechnung hat je
   Kostenart schon eine Position (ADR 0301) und braucht den Knopf nicht (aus
   ADR 0370).

## Begründung

**Handarbeit, die eine Regel kennt** (aus ADR 0370): eine Kostenart, eine
Zeile, mit einem Klick.

**Derselbe Zeitraum ändert die Abgrenzung nicht.** Der Leistungszeitraum
steuert, welcher Teil einer Zeile in welches Abrechnungsjahr fällt (ADR 0290).
Haben alle Zeilen denselben Zeitraum, teilt sich jede im selben Verhältnis auf
die Jahre, und ihre Summe tut es auch. Das Zusammenfassen ändert dann nur, wo
ein Cent abgeschnitten wird. Bei verschiedenen Zeiträumen über die Grenze wäre
das anders, deshalb bleibt es dort beim selben Abrechnungsjahr.

**Nur mit demselben Schlüssel**, weil zwei Zeilen mit verschiedenen
Schlüsseln verschiedene Mieter treffen (aus ADR 0370).

**Nicht schon beim Lesen**, weil die Zeilen des Blattes die Grundlage der
Prüfung gegen den Rechnungsbetrag sind (ADR 0358; aus ADR 0370).

## Verworfene Alternativen

**Nur im selben Abrechnungsjahr** (ADR 0370). Schließt den Bescheid für das
Kalenderjahr in jedem Haus mit Wirtschaftsjahr aus, also den Fall, aus dem
der Wunsch kam.

**Beliebige Zeiträume über die Grenze zusammenfassen** und die Abgrenzung je
Teil merken. Das wäre keine Zeile mehr, sondern mehrere unter einer
Überschrift; im PDF fasst ohnehin der Kern zusammen (ADR 0371).

**Beim Lesen zusammenfassen.** Verworfen von Lasse am 2026-10-13.

## Folgen

- 2026-10-15: Neuer Weg in `fasseZeilenZusammen`: gleicher Zeitraum geht vor
  der Prüfung auf das Abrechnungsjahr. Die Oberfläche (Nico) baut Knopf,
  Rückgängig und die Sätze zu den Gründen, wie für ADR 0370.
- 2026-10-15: Eine zusammengefasste Zeile lässt sich gegen eine Zwischensumme
  des Blattes nicht mehr prüfen (ADR 0319, Punkt 6); gegen den
  Rechnungsbetrag geht die Prüfung weiter auf.

## Offene Punkte

- 2026-10-15: Ob die Einzelzeilen für die Belegeinsicht des Mieters noch zu
  zeigen sind, ist eine Rechtsfrage und ungeprüft (aus ADR 0370).
