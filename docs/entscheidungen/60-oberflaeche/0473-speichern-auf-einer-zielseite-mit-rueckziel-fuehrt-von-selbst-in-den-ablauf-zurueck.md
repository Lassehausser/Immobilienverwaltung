---
id: 0473
titel: Speichern auf einer Zielseite mit Rückziel führt von selbst in den Ablauf zurück
status: entschieden
datum: 2026-11-09
bereich: oberflaeche
betrifft:
  - app/rueckziel.ts
  - app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx
grundlage: []
verwandt: [0373, 0174]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0373 legt fest: Führt ein Verweis aus einem Ablauf auf eine andere Seite,
trägt er sein Rückziel mit (`?rueckziel=`), und nach der erledigten Handlung
bringt ein Knopf den Vermieter dorthin zurück (Punkt 2). Der Knopf steht oben
auf der Zielseite („Zurück zur Abrechnung“).

Nico hat am 2026-11-09 die Seite „Wassermengen“ aus Schritt 1 der Abrechnung
heraus ausgefüllt. Nach „Wassermengen speichern“ stand nur „Gespeichert“ da;
zurück musste er selbst finden. Seine Festlegung: „wenn man in einem flow auf
einen screen geleitet wird wo man was ausfüllen muss dann sollte der
speichern knopf einen immer wieder in den flow leiten“.

## Entscheidung

**Hat eine Zielseite ein Rückziel und speichert der Vermieter dort mit
Erfolg, führt die Seite ihn von selbst dorthin zurück.** Kein zweiter Klick
auf „Zurück zur Abrechnung“.

1. **Nur nach Erfolg.** Lehnt der Server ab, bleibt der Vermieter auf der
   Seite und sieht den Fehler am Feld.
2. **Nur mit Rückziel.** Ohne `?rueckziel=` (der Vermieter kam nicht aus
   einem Ablauf) bleibt die Seite stehen wie bisher.
3. **Wo mehrere Schritte zu speichern sind, nach dem letzten.** Eine Seite,
   die mehrere Dinge nacheinander abarbeitet (etwa die Sammelprüfung der
   Rechnungen), führt zurück, wenn nichts mehr offen ist, nicht nach jedem
   einzelnen.
4. **Der Knopf aus ADR 0373 bleibt.** Er ist der Weg zurück ohne Speichern.
5. **Ein Baustein.** Alle Zielseiten nehmen dafür denselben Baustein, damit
   kein Rückziel ungeprüft an den Router geht (`gueltigesRueckziel` aus
   `app/rueckziel.ts`).

Die Seite „Wassermengen“ führt nach dem Speichern auch ohne Rückziel in die
Abrechnung: man erreicht sie nur aus ihr.

## Begründung

Wer aus einem Ablauf kommt, will zurück, sobald die Angabe sitzt. Der Knopf
oben ist ein zusätzlicher Schritt, den man erst suchen muss, und nach dem
Speichern steht er außerhalb des Blicks. Den Erfolg sieht der Vermieter
trotzdem: Die Frage im Ablauf ist danach weg oder beantwortet.

## Verworfene Alternativen

- **Nur den Knopf nach dem Speichern größer oder näher zeigen.** Bleibt ein
  Klick mehr, und Nico hat ausdrücklich den Sprung verlangt.
- **Auch ohne Rückziel zurückspringen, an eine geratene Stelle.** Wer eine
  Seite aus dem Menü öffnet, will dort weiterarbeiten.

## Folgen

- 2026-11-09: Gebaut zuerst an der Seite „Wassermengen“ (#1589), dann an
  allen Zielseiten mit Speichern, die einen Verweis mit Rückziel haben.
