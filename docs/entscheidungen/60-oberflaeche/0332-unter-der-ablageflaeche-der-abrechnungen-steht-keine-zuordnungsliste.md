---
id: 0332
titel: Unter der Ablagefläche der Abrechnungen steht keine Liste der Zuordnungen mehr; das Haus wird im nächsten Schritt vorgeschlagen und bestätigt
status: entschieden
datum: 2026-10-09
bereich: oberflaeche
betrifft:
  - app/einrichtung/upload/abrechnung/page.tsx
grundlage:
verwandt: [0065, 0204, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0204 legt fest, dass unter der Ablagefläche der Abrechnungen je
hochgeladenem Blatt eine Zeile mit dem erkannten Haus steht, oder mit dem
Vermerk, dass es im nächsten Schritt zu wählen ist. Zweck: keine stille
Zuordnung.

Im Lauf vom 2026-10-08 standen dort 24 Zeilen, alle mit „Objekt wird im
nächsten Schritt gewählt“ (Notiz 36, Issue #922). Das Haus wird erst beim
Lesen vorgeschlagen und bei der Übernahme gesetzt; vor dem ersten „Weiter“ ist
es bei jedem Blatt leer. Links stand „Dokument n“, weil das Blatt noch keine
gelesene Art hat, während die Fläche darüber denselben Namen als Dateinamen
zeigt. Lasse: die Zeilen streichen.

## Entscheidung

Unter der Ablagefläche der Abrechnungen steht keine Liste der Zuordnungen. Das
Haus wird im Prüfschritt vorgeschlagen, mit Grund (ADR 0294), und dort
bestätigt. ADR 0204 gilt im Übrigen weiter, auch „Stillschweigend zugeordnet
wird nichts“.

## Begründung

Die Liste sollte eine stille Zuordnung verhindern. Sie konnte es an dieser
Stelle nicht, weil es dort noch nichts zuzuordnen gibt: das Haus steht erst
nach dem Lesen fest. Den Zweck erfüllt der nächste Schritt, wo Haus, Grund und
Auswahl stehen und nichts ohne Bestätigung übernommen wird. Eine Liste mit
24 gleichen Zeilen und doppelten Namen ist dagegen eine Aufgabe ohne Inhalt.

## Verworfene Alternativen

**Die Liste erst zeigen, wenn ein Haus erkannt ist.** Dann stünde sie nur noch
nach dem Lesen da, also genau dann, wenn der nächste Schritt dasselbe mit Grund
zeigt.

**Die Liste lassen und nur die Namen berichtigen.** Die rechte Spalte bliebe
bei jedem Blatt gleich; die Liste sagte weiter nichts.

## Folgen

- 2026-10-09: Umgesetzt in einer eigenen Einreichung mit Code (Issue #922,
  Notiz 36): der Baustein `Zuordnungen` in
  `app/einrichtung/upload/abrechnung/page.tsx` entfällt.

## Offene Punkte
