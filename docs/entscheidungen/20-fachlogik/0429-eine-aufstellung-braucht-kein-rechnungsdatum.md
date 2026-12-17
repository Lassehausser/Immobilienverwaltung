---
id: 0429
titel: Eine Aufstellung mehrerer Rechnungen braucht kein Rechnungsdatum; ihr Jahr kommt aus der Zahlung
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/server/bestaetigen.ts
  - lib/abfluss.ts
grundlage: []
verwandt: [0253, 0355, 0363, 0409]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1376, aus #1198 abgetrennt. Eine Aufstellung sammelt mehrere
Rechnungen oder Zahlungen auf einem Blatt (ADR 0363, Punkt 1). Oft trägt sie
kein eigenes Datum. Bis hierher war das Rechnungsdatum beim Bestätigen
Pflicht, für jede Rechnung, und ohne Datum ließ sich eine Aufstellung nicht
fertig prüfen.

Lasse am 2026-10-28 (Wunschrunde, Frage 5): ja zu „Bei einer Aufstellung ist
das Datum keine Pflicht; das Jahr kommt wie bei jeder Rechnung zuerst aus der
Zahlung und sonst aus den Zeiträumen der Positionen“.

Punkt 2 weicht von dieser Fassung ab. **Von Claude getroffen, zur Bestätigung
durch Lasse.**

## Entscheidung

1. **Bei einer Aufstellung ist das Rechnungsdatum keine Pflicht.** Ob das
   Blatt eine ist, sagt die jüngste Lesung (`aufstellung`, ADR 0363); gelesen
   wird sie beim Bestätigen nur, wenn das Datum fehlt. Steht ein Datum da,
   muss es eines sein.
2. **Ihr Jahr kommt aus der Zahlung, wie bei jeder Rechnung** (ADR 0355):
   Zahlungsdatum, sonst Monat der Zahlung. Fehlt beides, hält die Abrechnung
   an und fragt nach dem Monat. Die Zeiträume der Positionen ordnen eine
   Aufstellung **nicht** ein.

## Begründung

Zu Punkt 2: beim Abflussprinzip zählt, wann gezahlt wurde, nicht wann
geleistet wurde. Den Leistungszeitraum als Rückfall nimmt ADR 0355 nur für
Hausgeld und Messdienst, deren Vorschüsse in genau diesem Zeitraum gezahlt
sind. Für eine Aufstellung gilt das nicht.

Dazu kommt, dass die Regel in `lib/abfluss.ts` nicht weiß, ob ein Blatt eine
Aufstellung ist. Ein Rückfall auf die Zeiträume für jedes Blatt ohne
Rechnungsdatum hätte auch eine gewöhnliche Rechnung ohne jede Angabe
eingeordnet, und für die ist festgelegt, dass die Abrechnung anhält (ADR 0253,
Punkt 3; drei Tests). Nur für Aufstellungen hieße: die Markierung an jedem
Beleg speichern, also eine Migration.

Beim Leistungsprinzip braucht es ohnehin kein Rechnungsdatum: dort ordnet
der Leistungszeitraum.

## Verworfene Alternativen

- **Der Leistungszeitraum als Rückfall für jedes Blatt ohne Rechnungsdatum.**
  Gebaut und wieder herausgenommen, siehe oben.
- **Die Markierung „Aufstellung“ am Beleg speichern** und den Rückfall nur
  dort. Eine Migration für einen Rückfall, der beim Abflussprinzip fachlich
  nicht trägt.

## Folgen

- Die Oberfläche verlangt das Rechnungsdatum bei einer Aufstellung nicht mehr
  (`belegOffen` in `app/anbindung/typen.ts`, Nicos Hälfte), und ADR 0409
  verliert den offenen Punkt dazu.
- Tests in `tests/aufstellung-ohne-datum.test.ts`.

## Offene Punkte

- Ob die Einordnung einer einzelnen Zahlung beim Abflussprinzip so richtig
  ist, ist Rechtsfrage und ungeprüft (#583).
