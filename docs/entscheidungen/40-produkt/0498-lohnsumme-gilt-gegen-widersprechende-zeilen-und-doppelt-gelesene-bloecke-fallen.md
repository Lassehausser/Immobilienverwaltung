---
id: 0498
titel: Widersprechen die Lohnkosten an den Zeilen der gelesenen Lohnsumme, gilt die Summe; ein doppelt gelesener Block von Zeilen fällt als „doppelt gelesen“
status: entschieden
datum: 2026-11-14
bereich: produkt
betrifft:
  - lib/lohnkosten.ts
  - lib/beleg/zeilen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0379, 0475, 0484]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Nachprüfung von #1602 am 2026-11-14 hat die gespeicherten Lesungen des
Laufs vom 2026-11-10 mit den echten Funktionen nachgestellt (`pruefe`, dann
`vorbelegungAus`). Zwei Sollwerte scheiterten an Lesefehlern, die die
Vorbelegung bis dahin ungeprüft übernahm.

**Lohnkosten am Durchlauferhitzer.** Auf dem Blatt steht „Lohnanteil 131,55 €
zuzüglich 19 % MwSt“. Gelesen ist die Lohnsumme 156,54 € mit dieser
Fundstelle. An der Monteurzeile hat das Modell aber 70,70 € als Lohnkosten
eingetragen, und das ist der Stundensatz. Nach ADR 0379, Punkt 2, gelten
Zeilenwerte vor der Summe. Herausgekommen ist 70,70 € statt 156,54 €.

**Zeilen eines Abfallbescheids, zweimal gelesen.** Das Modell hat dieselben
Gebühren aus der Übersicht und noch einmal aus der Aufschlüsselung gelesen:
84,48 / 102,20 / 67,20 / 34,25 €, jeweils zweimal. Die Positionen ergaben
576,26 € statt 288,13 €. Ein zweiter Bescheid desselben Absenders zeigte
dasselbe Muster. Die Rechnung stand dadurch mit „prüfen“ da
(`lib/lesezustand.ts`, Summe geht nicht auf). Richtig war sie trotzdem nicht.

## Entscheidung

1. **Lohnsumme gegen Zeilen.** Ergeben die Lohnkosten an den Zeilen nicht die
   gelesene Lohnsumme, gilt die Summe. Sie wird nach den bisherigen Regeln für
   „nur die Summe“ zugeordnet: bei einer Position diese, bei mehreren
   derselben Kostenart im Verhältnis ihrer Beträge, nie über dem Betrag einer
   Position. Lässt sie sich so nicht zuordnen, bleiben die Zeilenwerte wie
   bisher. Ergeben die Zeilen die Summe, ändert sich nichts.
2. **Doppelt gelesene Zeilen.** Ein neuer Wegfallgrund `doppelt`, im Dokument
   „doppelt gelesen“. Er greift nur, wenn alle drei Bedingungen gelten:
   - Die Zeilen gehen nach allen übrigen Gründen aus ADR 0475 und ADR 0484
     nicht auf.
   - Die übrigen Zeilen teilen sich in zwei gleich lange, aufeinanderfolgende
     Blöcke mit genau denselben Beträgen.
   - Jeder Block geht für sich auf.

   Es bleibt der Block, an dem mehr Zeilen einen Leistungszeitraum tragen.
   Bei Gleichstand bleibt der zweite. Die Zeilen des anderen Blocks fallen und
   stehen unter „Nicht übernommen“.

Gerechnet wird dabei nichts Neues: Es wird verglichen und addiert, und
verteilt wird mit `verteileOhneRest` (Regel 1).

## Begründung

Die Summe trägt eine eigene Fundstelle, die den Lohn ausdrücklich nennt. Ein
Zeilenwert kann dagegen jede Zahl der Zeile sein: Stundensatz, Menge oder
Einzelpreis. Wo beide da sind und sich widersprechen, ist die ausdrücklich
genannte Summe der bessere Beleg. Wo sie nicht zuzuordnen ist, bleibt es beim
Bisherigen; eine Schätzung kommt nicht dazu (ADR 0379, „nie geschätzt“).

Zwei Blöcke mit denselben Beträgen, die je für sich aufgehen, entstehen nicht
zufällig. Die Bedingungen sind so eng gewählt, dass eine echte Rechnung mit
wiederholten Beträgen nicht fällt, solange ihre Zeilen schon aufgehen. Der
Block mit Zeitraum trägt mehr vom Blatt, deshalb bleibt er.

## Verworfene Alternativen

- **Die Lesung neu holen.** Das Modell liest dieselbe Seite oft gleich
  (ADR 0497). Ob es den Fehler bei einer neuen Lesung nicht macht, ist nicht
  belegt, und jede Lesung kostet.
- **Bei Widerspruch gar keine Lohnkosten.** Dann ginge der richtig gelesene
  Wert verloren, und der Vermieter müsste ihn von Hand eintragen.
- **Doppelte Zeilen nur als „prüfen“ zeigen.** So war es bisher. Der
  Vermieter sah acht Karten und musste vier selbst entfernen.

## Folgen

- 2026-11-14: Nachgestellt an den 41 Kostendokumenten des Laufs vom
  2026-11-10. Durchlauferhitzer jetzt mit Lohnkosten 156,54 €. Beide
  Abfallbescheide gehen auf: 288,13 € statt 576,26 €, 191,49 € statt
  382,98 €. Positionen über dem Rechnungsbetrag: von 3 Dokumenten auf 1. Es
  bleibt eine Wasserrechnung, deren Lesung den Abwasserteil zusätzlich trägt;
  sie steht weiter mit „prüfen“ da.
- Die Lohnkosten von Zeilen netto bei einer Summe brutto kommen jetzt aus
  der Summe, also brutto.
- 2026-11-16: Punkt 1 ergänzt durch ADR 0499: ein Rundungscent je Zeile mit
  Lohnkosten ist kein Widerspruch (#1710).
- 2026-11-16: Punkt 1 ergänzt durch ADR 0500: gilt die Summe, geht sie nur auf
  die Zeilen mit Lohnkosten (#1714).

## Offene Punkte

- [x] Lasse bestätigt die Regel mit der Freigabe der Pull Request (2026-11-15, #1710: „#1708 und #1709 sind ohne diese Änderung freigegeben“).
