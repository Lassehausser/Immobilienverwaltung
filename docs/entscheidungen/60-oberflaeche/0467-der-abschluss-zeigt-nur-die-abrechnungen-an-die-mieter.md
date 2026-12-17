---
id: 0467
titel: Der Abschluss zeigt nur die Abrechnungen an die Mieter, ohne Einnahmenbestätigung und ohne Wegweiser zum Berichtigen
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
grundlage: []
verwandt: [0077, 0282, 0061, 0243]
ersetzt: 0093
geprueft: entfaellt
---

## Kontext

Im Schritt Abschluss standen bis zum 2026-11-05 vier Teile untereinander: die
Überschrift „Bereit zum Versand?“ mit einem Kasten zum Stand, die Liste
„Abrechnungen an die Mieter“, der Abschnitt „Einnahmen im Zeitraum“ mit dem
Haken nach ADR 0093 und ganz unten der Wegweiser „Etwas berichtigen?“ nach
ADR 0282.

Nico hat den Schritt am 2026-11-05 im Testlauf durchgesehen. Zum Wegweiser
fragte er, was das überhaupt sei und warum man ihn brauche. Zu den Einnahmen
fragte er, ob sie hier überhaupt relevant seien, und sagte: „wenn die Bank
angebunden ist und wir wissen das es eingegangen ist dann sollte das immer
wegfallen.“ Danach entschied er: „mach 2 einfach weg und mach die einnahmen
dann auch raus“.

## Entscheidung

1. **Der Abschluss zeigt eine Überschrift und darunter die Abrechnungen an die
   Mieter.** Die Überschrift heißt „Abrechnungen an die Mieter“, solange noch
   eine Abrechnung zu erstellen ist, „Bereit zum Versand?“, sobald alle
   erstellt sind, und „Abgeschlossen“ danach. Der Kasten zum Stand darüber
   entfällt.
2. **Der Abschnitt „Einnahmen im Zeitraum“ entfällt.** Der Abschluss fragt
   nicht mehr, ob die Einnahmen wie erwartet eingegangen sind.
3. **Der Wegweiser „Etwas berichtigen?“ entfällt.** Wie man berichtigt, steht
   im Info-Knopf an der Überschrift: oben in den Schritt gehen, dort
   berichtigen, danach hier eine berichtigte Abrechnung erstellen; die vorige
   bleibt im Bestand und gilt, bis die berichtigte freigegeben ist.

## Begründung

Der Abschluss hat eine Aufgabe: die Abrechnungen erstellen, ansehen,
freigeben und versenden. Was daneben stand, zog den Blick davon ab, und
beide Abschnitte warfen beim Vermieter die Frage auf, was sie dort sollen.

Die Einnahmen fragen etwas anderes als die Abrechnung. Ob die Miete
eingegangen ist, ändert an der Betriebskostenabrechnung nichts; die
Vorauszahlungen, die sie braucht, stehen schon im Schritt Kosten. Mit der
Bankanbindung nach ADR 0061 weiß das System ohnehin, was eingegangen ist,
und die Frage fällt dann in jedem Fall weg.

Der Weg zum Berichtigen bleibt, wie ADR 0282 ihn beschreibt: zurück in den
Schritt, dort ändern, dann eine neue Fassung beim Mieter. Die Schrittleiste
steht über jeder Seite des Laufs. Dass man sie dafür benutzt, sagt jetzt der
Info-Knopf statt eines eigenen Abschnitts mit Auswahl und Knopf.

## Verworfene Alternativen

**Die Einnahmen nur ausblenden, solange keine Bank angebunden ist, und sonst
zeigen.** Umgekehrt zu Nicos Regel: mit Bank ist die Frage beantwortet, ohne
Bank stellt sie der Abschluss zur falschen Zeit.

**Den Wegweiser behalten und nur umbenennen.** Er bliebe ein eigener Abschnitt
für einen seltenen Fall, unter der Liste, die jeder braucht.

## Folgen

2026-11-05: Gebaut in PR #1564. Die Aufrufe `abrechnungEinnahmenLaden` und
`abrechnungEinnahmenBestaetigen` bleiben in der Anbindung und am Server; die
Seite ruft sie nicht mehr.

2026-11-05: Diese Entscheidung weicht von zwei Entscheidungen im Bereich
Produkt ab. ADR 0077 sagt: „Am Ende der Abrechnung hakt er ab, dass er
erhalten hat, was er erhalten sollte.“ ADR 0282 hat „Den Block ersatzlos
streichen“ verworfen, weil der Vermieter sonst nicht von selbst auf den
Rücksprung komme. Beide gehören Lasse und bleiben hier unverändert.

## Offene Punkte

2026-11-05: Lasse entscheidet, ob ADR 0077 (Einnahmen bestätigt der
Vermieter) und ADR 0282 (Wegweiser im Abschluss) dafür fortgeschrieben oder
ersetzt werden, und ob die Spalten aus Migration 0030 bleiben.
