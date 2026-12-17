---
id: 0370
titel: Zeilen einer Rechnung lassen sich in der Maske zusammenfassen, wenn sie dieselbe Kostenart und denselben Schlüssel tragen und in dasselbe Abrechnungsjahr fallen; gelesen wird weiter je Zeile des Blattes
status: ersetzt
datum: 2026-10-15
bereich: fachlogik
betrifft:
  - lib/rechnen.ts
  - lib/abfluss.ts
  - lib/vertrag.ts
  - lib/zeilenzusammenfassung.ts
grundlage: []
verwandt: [0025, 0159, 0261, 0290, 0301, 0347, 0358, 0371]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-12 lieferte das Lesen je Zeile des Blattes eine
Kostenposition (ADR 0261, Punkt 3). Bei sieben Rechnungen waren es 26 gelesene
Zeilen für 9 wirkliche Kostenarten. Lasse hat in der Maske von Hand
zusammengelegt: die Stromrechnung von acht Zeilen auf eine, Bio- und Restmüll
des Bescheids in eine Zeile Abfallgebühren (Issue #1039, Notizen 18, 21, 22).

Lasse hat am 2026-10-13 entschieden (Frage 15): „Im PDF immer je Kostenart …
und schon vor dem Verteilen … In der Maske gibt es einen Knopf ‚Zeilen
zusammenfassen‘, beim Lesen wird nichts zusammengefasst.“ Der PDF-Teil steht in
ADR 0347 und ihrer Nachfolgerin ADR 0371. Die Bedingungen des Knopfes standen
nur in der Empfehlung; Lasse hat sie am 2026-10-15 bestätigt (Frage 10):
dieselbe Kostenart, derselbe Schlüssel, dasselbe Abrechnungsjahr, sonst
getrennt mit einem Satz warum, und danach sind die Einzelzeilen in der Maske
nicht mehr zu sehen.

## Entscheidung

**Tragen mehrere Zeilen einer Rechnung dieselbe Kostenart, bietet die Maske
„Zeilen zusammenfassen“ an. Zusammengefasst werden nur Zeilen mit demselben
Schlüssel, deren Leistung in dasselbe Abrechnungsjahr des Objekts fällt. Den
Betrag rechnet der Kern.**

1. **Was zusammengeht.** Dieselbe Kostenart, derselbe Schlüssel (bei einer
   Direktzuordnung dieselbe Wohnung oder dieselben Anteile), und der
   Leistungszeitraum jeder Zeile fällt in dasselbe Abrechnungsjahr des
   Objekts. Zeilen ohne Kostenart gehen nicht zusammen.
2. **Was getrennt bleibt, sagt warum.** Erfüllen nicht alle Zeilen einer
   Kostenart die Bedingungen, werden die zusammengefasst, die es tun, und der
   Rest bleibt getrennt, mit dem Grund: anderer Schlüssel oder anderes
   Abrechnungsjahr.
3. **Wie die Zeile entsteht.** Der Betrag ist die Summe der Beträge in ganzen
   Cent, der Leistungszeitraum reicht von der frühesten bis zur spätesten
   Grenze, die Bezeichnung ist die der Kostenart. Gerechnet wird im Kern, nicht
   in der Oberfläche (ADR 0045).
4. **Zusammengefasst wird vor dem Übernehmen.** Der Knopf ändert die Zeilen in
   der Maske. Bis zum Übernehmen lässt es sich rückgängig machen. Danach sind
   die Einzelzeilen in der Maske nicht mehr zu sehen; das Dokument mit allen
   Zeilen bleibt.
5. **Beim Lesen wird nichts zusammengefasst.** ADR 0261, Punkt 3, gilt weiter:
   eine Kostenposition je Zeile des Blattes. Die Messdienstabrechnung hat je
   Kostenart schon eine Position (ADR 0301) und braucht den Knopf nicht.

## Begründung

**Handarbeit, die eine Regel kennt.** Im Lauf hat Lasse acht Zeilen gelöscht
und eine zusammengelegt, jedes Mal mit derselben Absicht: eine Kostenart, eine
Zeile. Der Knopf macht daraus einen Klick.

**Nur im selben Abrechnungsjahr**, weil der Leistungszeitraum die Abgrenzung
steuert (ADR 0290). Eine Zeile von Dezember bis Januar, gebildet aus einer
Dezember- und einer Januar-Zeile, verteilt sich anders auf die Jahre als die
beiden einzeln. Innerhalb eines Jahres ändert sich nichts.

**Nur mit demselben Schlüssel**, weil zwei Zeilen mit verschiedenen
Schlüsseln verschiedene Mieter treffen. Zusammengefasst müsste einer der
beiden weichen.

**Nicht schon beim Lesen**, weil Lasse es so entschieden hat und weil die
Zeilen des Blattes die Grundlage der Prüfung sind: die Zeilensumme gegen den
Rechnungsbetrag (ADR 0358) prüft die gelesenen Zeilen.

## Verworfene Alternativen

**Beim Lesen zusammenfassen.** Verworfen von Lasse am 2026-10-13.

**Auch über Abrechnungsjahre und Schlüssel hinweg zusammenfassen**, und die
Abgrenzung je Teil merken. Das wäre keine Zeile mehr, sondern mehrere unter
einer Überschrift; im PDF fasst ohnehin der Kern zusammen (ADR 0371).

## Folgen

- 2026-10-15: Die Regel steht rein im Kern und ist der Oberfläche über
  `lib/rechnen.ts` zugänglich. Die Oberfläche (Nico) baut den Knopf, das
  Rückgängig und den Satz zu getrennt gebliebenen Zeilen.

## Offene Punkte

- 2026-10-15: Ob die Einzelzeilen für die Belegeinsicht des Mieters noch zu
  zeigen sind, ist eine Rechtsfrage und ungeprüft. Das Dokument bleibt
  vollständig erhalten.
