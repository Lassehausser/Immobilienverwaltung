---
id: 0327
titel: Die Einrichtung zeigt, was eingerichtet ist, und fragt nicht, was erst die Abrechnung braucht; was offen bleibt, steht danach auf der Startseite, und kein Verweis führt aus der Einrichtung hinaus
status: entschieden
datum: 2026-10-09
bereich: produkt
betrifft:
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - components/willkommen.tsx
  - components/start-uebersicht.tsx
  - components/knopf.tsx
  - app/(anwendung)/start/page.tsx
grundlage:
verwandt: [0217, 0227, 0273, 0303, 0320]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-10-08 (Einrichtung vom leeren Konto aus, Issues #904 bis
#923) zeigte die Einrichtung an zwei Stellen etwas, das nicht zu ihr gehört.

Am Abschluss stand nach ADR 0273, Punkt „Drittens“, die Liste dessen, was der
Abrechnung noch fehlt: „Noch 15 Angaben fehlen für die Abrechnung“, davon
elfmal „Wurde die Vorauszahlung vollständig gezahlt?“ (ADR 0303) und viermal
„In diesem Zeitraum liegt keine Rechnung.“ Gefragt hatte die Einrichtung
nichts davon vorher (Notiz 47, Issue #916).

Am Ende der Vertragsprüfung stand nach ADR 0227, Punkt 5, die Meldung „Ein
Schreiben braucht Ihre Entscheidung“ mit „Jetzt prüfen“. Der Verweis führte auf
die Dokumentseite im Rahmen der Anwendung, und von dort gab es keinen Weg zurück
in die Einrichtung (Notiz 35, als „wichtig“ markiert, Issue #906).

Lasse hat beide Fragen am 2026-10-09 beantwortet. Zum Abschluss (Frage G, nur
den Kasten streichen, Übersicht und Bestätigung bleiben): „das hat dort keine
daseinsberechtigung. Das ziel des onboardings ist es das Produkt so wiet zu
bekommen und mit daten zu füttern dass der nutzer danach den eindruck hat er
hat die grundlage geschaffen um darauf seine Immobilienverwaltung aufzubauen.“
Zur Meldung (Frage D, streichen oder mit Rückweg behalten): „weg 1“, streichen.

## Entscheidung

**1. Der Abschluss der Einrichtung zeigt die Angaben und die Bestätigung, keine
Liste offener Punkte.** ADR 0273, Punkt „Drittens“, gilt für den Abschluss nicht
mehr, für die Startseite weiter. Die Einrichtung schließt weiter mit offenen
Punkten ab (ADR 0273, Punkt „Erstens“).

**2. In der Einrichtung steht keine Meldung zu Schreiben, die eine Entscheidung
brauchen.** ADR 0227, Punkt 5 („Jetzt prüfen“ und „Später“), gilt in der
Einrichtung nicht. Was ins Archiv eingeordnet ist, darf dort als Satz ohne
Verweis stehen. Die Schreiben, die eine Entscheidung brauchen, stehen nach der
Einrichtung als Aufgabe auf der Startseite.

**3. Kein Verweis führt aus der Einrichtung in die Anwendung, ohne dass die
Einrichtung offen bleibt.** Ein Verweis zum Ansehen öffnet die Seite der
Anwendung in einem neuen Tab. Knöpfe, die die Einrichtung bewusst verlassen,
etwa am Ende der Einrichtung, sind davon nicht betroffen.

**4. Was nach der Einrichtung offen ist, verspricht die Begrüßung nur, wenn die
Startseite es zeigt.**

## Begründung

Die Einrichtung soll die Grundlage schaffen und mit dem Gefühl enden, dass sie
geschaffen ist. Fragen, die erst die Abrechnung braucht, gehören in deren Lauf:
gezahlte Vorauszahlungen fragt die Abrechnung nach ADR 0303 ohnehin, und
Rechnungen kommen vor der Abrechnung. Am Abschluss gestellt, wirken sie wie ein
Prüfen-Müssen von Dingen, die der Vermieter nie gesehen hat.

Ein Verweis ohne Rückweg ist eine Sackgasse in dem Teil des Produkts, den jeder
Vermieter als Erstes durchläuft. Der neue Tab lässt die Einrichtung stehen, wo
sie war, ohne dass jede Seite der Anwendung einen Rückweg kennen muss.

## Verworfene Alternativen

**Nur die Zahlungsfragen aus dem Kasten nehmen** und „kein Mietverhältnis“,
„keine Vorauszahlung“, „keine Personenzahl“ samt den Karten zum Ergänzen am
Abschluss lassen. Frage G stellte den ganzen Kasten zur Wahl, und die drei
Punkte stehen auf der Startseite mit denselben Karten.

**Die Meldung zu Schreiben mit Rückweg behalten** (Weg 2 in #906), mit einem
verallgemeinerten `?zurueck=`. Lasse hat Weg 1 gewählt; ein Rückweg müsste an
jeder Seite der Anwendung gebaut werden, die aus der Einrichtung erreichbar
ist.

**Einen Rückweg statt des neuen Tabs** für die übrigen Verweise. Aus demselben
Grund: er hinge an jeder Zielseite, der neue Tab an keiner.

## Folgen

- 2026-10-09: Gebaut. Der Abschluss ohne Kasten und die Begrüßung in PR #929
  (#916); keine Meldung in der Vertragsprüfung, offene Schreiben als Aufgabe auf
  der Startseite und `Textverweis` mit neuem Tab aus der Einrichtung in PR #925
  (#906). Beide Issues schließen erst nach der Nachprüfung gegen die Testfälle
  (Ablauf 9 und 6).

## Offene Punkte

- [ ] 2026-10-09: Wo vor der Abrechnung nach fehlenden Rechnungen gefragt wird
  (Lasse: „Rechnungen auch vor dem ertsellen der bKA“), ist nicht entschieden.
- [ ] 2026-10-09: Die Startseite zeigt aus der Liste nach ADR 0273 nur drei
  Arten (kein Mietverhältnis, keine Vorauszahlung, keine Personenzahl). Ob sie
  alle zeigen soll oder die übrigen nur im Lauf der Abrechnung erscheinen, ist
  nicht entschieden (#916, Befund B14).
