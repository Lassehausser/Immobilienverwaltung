---
id: 0442
titel: Feedback geht über einen Knopf an ein gewähltes Element oder allgemein, liegt in einer Tabelle und meldet sich täglich nur mit der Zahl, wöchentlich mit einem Lebenszeichen
status: entschieden
datum: 2026-10-29
bereich: produkt
betrifft:
  - supabase/migrations/
  - tests/isolation.test.ts
  - app/api/
  - .github/workflows/
grundlage: []
verwandt: [0005, 0192, 0334, 0438, 0440, 0441]
ersetzt:
geprueft: entfaellt
---

## Kontext

Tester, die allein weiterarbeiten (ADR 0438), haben keinen Weg, uns im System
zu sagen, was sie stört. Was sie außerhalb sagen, bleibt ohne Ort: welche
Seite, welches Feld, was davor geschah.

Issue #1429 beschreibt den Ablauf, wie Lasse ihn am 2026-10-29 vorgegeben hat.
Am selben Tag dazu (Antworten 17 und 18):

- Der Knopf heißt „Feedback“. Danach öffnet sich ein Textfeld, oder man fährt
  mit der Maus über die Oberfläche, die Elemente werden umrandet und
  hervorgehoben, ein Klick öffnet das Textfeld am Element.
- Eine tägliche Prüfung meldet sich nur, wenn Feedback da ist, und einmal pro
  Woche, dass sie noch läuft.

## Entscheidung

**Feedback entsteht über einen Knopf auf jeder Seite, an einem gewählten
Element oder allgemein, und liegt in einer Tabelle.**

1. **Zwei Wege nach dem Knopf.**
   - Allgemein: ein Textfeld, sofort.
   - An einem Element: Fährt die Maus über die Oberfläche, wird das Element
     darunter umrandet und hervorgehoben (Knopf, Feld, Karte, Abschnitt, nicht
     jedes Wort). Ein Klick wählt es, **ohne es auszulösen**, und öffnet das
     Textfeld dort. Escape bricht ab. Auf Tablet und Handy wählt das Antippen.
2. **Was gespeichert wird:** der Text, die Seite, das Element (Beschriftung,
   Art, Lage), die Fenstergröße, der Zeitpunkt und ein Verweis auf das letzte
   Ereignis der Klickspur (ADR 0441). So ist zu sehen, was davor geschah. Ein
   Bildschirmfoto gibt es in der ersten Fassung nicht.
3. **Ablage:** eine eigene Tabelle. Ein Konto darf nur eigene Zeilen anlegen,
   lesen geht nur mit dem Dienstschlüssel. Zugriffsregel in der Form aus
   ADR 0192, Isolationstest im selben Commit (Regel 6).
4. **Meldung.** Eine Prüfung auf GitHub läuft jeden Tag und zählt neues
   Feedback. Ist es mehr als null, legt sie eine Benachrichtigung auf GitHub
   an, **mit der Zahl und ohne den Text**. Einmal pro Woche meldet sie sich
   auch ohne neues Feedback, damit ihr Schweigen etwas heißt. Gelesen wird der
   Text mit einem Skript am eigenen Rechner.
5. **Wortlaut** nach ADR 0334. Den Knopf benennt Lasse („Feedback“), die
   übrigen Sätze schreiben Lasse und Nico. Im Code stehen bis dahin
   Platzhalter.

## Begründung

Am Element, weil „das hier“ mit einem Rahmen eindeutig ist und ein Satz ohne
Ort nicht. Allgemein, weil nicht jedes Feedback an einem Element hängt.

Ohne Auslösen, weil ein Klick auf „Freigeben“, der als Wahl gemeint war, keine
Abrechnung freigeben darf.

Nur die Zahl auf GitHub, weil im Text Personenbezug stehen kann: ein Mieter,
eine Anschrift, ein Betrag. Der Text bleibt in der Datenbank der Tester.

Das wöchentliche Lebenszeichen, weil eine Prüfung, die nur bei Feedback
spricht, auch dann schweigt, wenn sie kaputt ist.

## Verworfene Alternativen

**Jedes Feedback als Issue mit Text.** Personenbezug auf GitHub.

**Eine Mail je Feedback.** Lasse, Antwort 18: tägliche Prüfung.

**Ein Bildschirmfoto mit dem Feedback.** Der Browser fragt jedes Mal um
Erlaubnis, oder es braucht eine fremde Bibliothek (ADR 0005). Die Klickspur
zeigt, was davor geschah.

## Folgen

Die tägliche Prüfung braucht einen Zugang zur Datenbank der Tester. Er darf
nur zählen, nicht lesen. Der Dienstschlüssel gehört nicht in diese Prüfung.

Feedback gehört zu jeder Sicherung (ADR 0440) und zu jedem Löschen eines
Kontos (#1427).

## Offene Punkte

Die Sätze um den Knopf herum: Überschrift des Textfelds, Bestätigung nach dem
Senden.
