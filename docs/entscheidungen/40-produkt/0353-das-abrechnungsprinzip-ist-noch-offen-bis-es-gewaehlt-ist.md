---
id: 0353
titel: Ein Haus aus einem Vertrag hat kein Abrechnungsprinzip, bis der Vermieter es wählt; die erste Abrechnung fragt danach und rechnet erst dann
status: entschieden
datum: 2026-10-13
bereich: produkt
betrifft:
  - lib/modell.ts
  - lib/rechnen.ts
  - lib/server/uebernahme.ts
  - lib/server/stammdaten.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/finanzen.ts
  - lib/server/bestaetigen.ts
  - lib/server/belegzahlung.ts
  - lib/katalog.ts
grundlage:
verwandt: [0128, 0149, 0253, 0290, 0318, 0337, 0348]
ersetzt:
geprueft: entfaellt
---

## Kontext

Lasse hat am 2026-10-13 entschieden, dass das Abrechnungsprinzip keine
Vorwahl hat (#1044, Frage 32 des Testlaufs Abrechnung vom 2026-10-12: „Ja zu
Teil 2“). ADR 0348 hat das für die Oberfläche festgehalten: Wer ein Haus von
Hand anlegt, muss wählen, die Antworten stehen ohne Untertitel da.

ADR 0348 nennt einen offenen Punkt: Ein Haus, das aus einem Mietvertrag
entsteht, bekommt weiter „Wann bezahlt wurde“ (`abfluss`). Die Spalte ist
`not null default 'abfluss'`, und die Übernahme eines Vertrags setzt das
Prinzip nicht. In der Einrichtung entstehen fast alle Häuser so. Die Vorwahl,
die Lasse abgeschafft hat, gilt dort also still weiter.

Lasse hat am 2026-10-13 entschieden (Fragen 4 und 5 der Wunschrunde): Ein
Haus aus einem Vertrag bleibt „noch offen“; die erste Abrechnung fragt und
wartet auf die Antwort. Der Beginn des Abrechnungsjahres wird nicht
mitbehandelt.

## Entscheidung

**1. Das Abrechnungsprinzip kennt den Zustand „noch offen“.** Fehlt es, heißt
das nie „Wann bezahlt wurde“ und nie „Wann geleistet wurde“.

**2. Ein Haus, das aus einem Vertrag entsteht, ist beim Prinzip „noch
offen“.** Die Vertragsprüfung und die Kurzabfrage fragen nicht danach. Wer
ein Haus von Hand anlegt, wählt weiter beim Anlegen (ADR 0348).

**3. Die erste Abrechnung des Hauses fragt danach, ohne Vorwahl, und hält an,
bis gewählt ist.** Ohne Prinzip steht nicht fest, welche Rechnungen in das Jahr
gehören; eine Abrechnung ohne Antwort rechnete still mit einer. Anders als bei
der Eigentümergemeinschaft (ADR 0337) ist das ein Hindernis nach ADR 0318:
es fehlt etwas zum Abrechnen. Die Antwort gilt für das ganze Haus und wird am
Haus gespeichert.

**4. Die Finanzen halten nicht an.** Solange das Prinzip offen ist, ordnen sie
Rechnungen danach zu, wann bezahlt wurde. Sie zeigen, was ein Haus gekostet
hat, und dafür ist der Zahltag der natürliche Maßstab; eine Übersicht, die
wegen einer Frage zur Betriebskostenabrechnung leer bleibt, hilft niemandem.

**5. Der Bestand bleibt, wie er ist.** Ein gespeichertes Prinzip wird nicht auf
„noch offen“ gesetzt. Ein bewusst gewähltes lässt sich vom Vorgabewert nicht
unterscheiden, und die Testkonten werden vor jedem Lauf geleert.

**6. „Der häufigste Fall.“ fällt auch am Schlüssel Wohnfläche weg** (#1044).

**7. Der Beginn des Abrechnungsjahres bleibt, wie er ist.** Er ist mit dem
1. Januar vorbelegt und wird seit ADR 0335 aus den eigenen Abrechnungen
gelesen; die Vorbelegung greift nur, wenn es keine gibt (Lasse, 2026-10-13,
Frage 5).

## Begründung

Eine Vorwahl, die nur auf dem einen Weg verschwindet, auf dem fast niemand
geht, ist keine abgeschaffte Vorwahl. Die Antwort steht nicht im Mietvertrag
und meist auch nicht in den alten Abrechnungen (Notiz 27 des Laufs vom
2026-10-12). In der Einrichtung zu fragen hieße, eine Frage zu stellen, deren
Zweck der Vermieter dort noch nicht sieht. Bei der ersten Abrechnung ist der
Zweck klar, und dort wird die Antwort gebraucht.

Die Abrechnung hält an, die Eigentümergemeinschaft nicht. Der Unterschied ist
ADR 0318: Anhalten darf nur, was zum Abrechnen fehlt. Aus der
Eigentümergemeinschaft rechnet die Abrechnung nichts, aus dem Prinzip die
Zuordnung jeder Rechnung.

## Verworfene Alternativen

**Die Einrichtung fragt je Haus.** Eine zusätzliche Frage in einem Schritt, in
dem der Vermieter sie noch nicht braucht und oft nicht beantworten kann.

**Bei der Abrechnung fragen, aber nicht anhalten.** Dann rechnet sie bis zur
Antwort mit einem Prinzip, also doch mit einer Vorwahl.

**Den Bestand auf „noch offen“ setzen**, wie ADR 0337 Punkt 6 es bei der
Eigentümergemeinschaft tat. Dort war ein Ja immer bewusst gesetzt; hier ist
auch „Wann bezahlt wurde“ oft bewusst gewählt (Grünleswiesen 21, Lasse
2026-10-12: „Abfluss dass muss möglich sein“).

## Folgen

- Die Spalte `objekt.abrechnungsprinzip` darf leer sein und hat keinen
  Vorgabewert mehr. Migration, Typen neu erzeugen.
- Jede Stelle, die das Prinzip liest, braucht eine Regel für „leer“, und keine
  darf es mit `?? 'abfluss'` zu einer Antwort machen: die Abrechnung und der
  Entwurf der Prüfung zählen bei „leer“ keine Rechnung zu und halten an; die
  Finanzen nach Punkt 4.
- Neues Hindernis der Abrechnung mit einem Weg zur Antwort; Satz und Weg als
  Platzhalter an die Oberfläche (ADR 0334).
- Das Objektformular, die Übersicht des Hauses und der Abschluss der
  Einrichtung zeigen „noch offen“ (Nico). ADR 0348 bleibt für das Anlegen von
  Hand; ihr offener Punkt zum Haus aus einem Vertrag ist hiermit beantwortet.
- 2026-10-13: Gebaut mit Migration 0118. Das Hindernis heisst
  `abrechnungsprinzip_offen`, beantwortet ueber
  `PUT /api/objekte/[id]/abrechnungsprinzip` mit `{ abrechnungsprinzip }`.
  Ohne Prinzip faellt kein Beleg in ein Jahr (`belegImAbrechnungszeitraum`);
  die Entwurfsliste nennt die Jahre nach beiden Regeln, ohne Zeile, damit die
  Abrechnung sich oeffnen laesst. `keine_rechnung` steht dann nicht daneben.
