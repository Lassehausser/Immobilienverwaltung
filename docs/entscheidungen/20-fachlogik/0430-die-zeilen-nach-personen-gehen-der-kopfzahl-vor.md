---
id: 0430
titel: Die Personenzahl der Wohnung kommt aus den Zeilen nach Personen, die Kopfzahl der Abrechnung nur, wenn sich aus den Zeilen keine ergibt
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/personen-aus-abrechnung.ts
grundlage: []
verwandt: [0103, 0335, 0338]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #919. Eine eigene Abrechnung nennt die Personenzahl der Wohnung an zwei
Stellen: im Kopf („Ihre Personen 3 (99 Tage)“) und in jeder Zeile nach
Personen („1,00 Pers.“). Seit ADR 0338, Punkt 2, ging die Kopfzahl vor.

Lasse am 2026-10-27, als Entscheidung in #919: „Die Personenzahl aus dem Kopf
der eigenen Abrechnung wird gelesen, aber nur als Rückfall: wenn es in dieser
Abrechnung keine Zeile nach Personen gibt, aus der sich die Zahl ergibt
(ADR 0335). Gibt es eine, gilt die aus den Zeilen.“

## Entscheidung

**Zuerst die Zeilen nach Personen, dann die Kopfzahl.** Die Zahl aus den
Zeilen gilt unter denselben Bedingungen wie bisher: der Abrechnungszeitraum
ist ein ganzes Jahr, die Nutzung umfasst ihn ganz, und jede Zeile nach
Personen nennt dieselbe Zahl, auch mit Nachkommastellen. Ergibt sich daraus
keine Zahl, gilt die Kopfzahl für den Nutzungszeitraum, wie in ADR 0338.

Alles Übrige aus ADR 0338 bleibt.

## Begründung

Die Zeilen sind das, wonach die Abrechnung tatsächlich verteilt hat. Bei
kürzerer Nutzung sind sie aufs Jahr gerechnet (3 Personen für 99 Tage stehen
dort als 0,81) und ergeben keine Zahl; dort trägt der Kopf, wie gewollt.

## Verworfene Alternativen

- **Die Kopfzahl vor den Zeilen**, wie bis hierher (ADR 0338). Lasse hat es am
  2026-10-27 umgedreht.

## Folgen

- Fortgeschrieben in ADR 0338, Folgen.
- Tests in `tests/personenzahl-aus-abrechnung.test.ts`.

## Offene Punkte

- Wie „Personen im Objekt“ (die Personenjahre des Hauses, Notiz 40 in #919)
  beschriftet wird, liegt bei der Oberfläche.
