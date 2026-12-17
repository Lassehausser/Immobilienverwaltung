---
id: 0503
titel: Unter „Objekt anlegen“ zeigt die Karte beim Lesen einen Zähler mit laufendem Balken statt „Gesucht wird“
status: entschieden
datum: 2026-11-16
bereich: oberflaeche
betrifft:
  - components/objekt-aus-unterlagen.tsx
grundlage:
verwandt: [0212, 0326, 0501]
ersetzt:
geprueft: entfaellt
---

## Kontext

Unter „Objekt anlegen“ stand während des Lesens nur „Die Dokumente werden
gelesen.“, darunter die Zeile „Gesucht wird: …“ (ADR 0212) und die Restzeit
(ADR 0326). Im Lauf vom 2026-11-15 mit 128 Fotos lief die Zeile acht Sekunden
und stand danach über fünf Minuten auf „Gesucht wird: alle Angaben“. Eine
Zahl und eine Bewegung gab es nicht. Die Anzeige wirkte wie ein Hänger,
obwohl der Server ohne Fehler las (#1715, Notiz 5).

Die Zahl liefert der Server schon: der Lesestand trägt je Station
`insgesamt`, `gelesen` und den Zustand `lesen`, `zusammenfuegen` oder
`bereit`. Die Warteseite der Einrichtung zeigt daraus „N von M“ und beim
Zusammenfügen einen eigenen Satz.

Lasse hat am 2026-11-16 entschieden (#1715, Fragen 4 und 5): ein echter
Zähler mit laufendem Balken, „Gesucht wird“ fällt weg, und nach dem letzten
Blatt der Satz zum Zusammenfügen. Nico hat am selben Tag aus zwei Entwürfen
den Balken gewählt (Entwurf A).

## Entscheidung

1. **Unter „Objekt anlegen“ zeigt die Karte beim Lesen „N von M gelesen“.**
   Beide Zahlen kommen aus dem Lesestand der Station `stammdaten`. Die
   Oberfläche rechnet nichts. Der Satz „Die Dokumente werden gelesen.“ und
   die Zeile „Gesucht wird“ fallen dort weg.
2. **Darunter steht ein Balken, so weit gefüllt, wie gelesen ist.** Über den
   gefüllten Teil läuft ein Streifen, wie in der Leseleiste. Er läuft, bis
   die Prüfung erscheint, auch nach dem letzten Blatt.
3. **Unter dem Balken steht die Restzeit des Servers.** Steht die Station auf
   `zusammenfuegen`, steht dort stattdessen „Seiten, die zusammengehören,
   werden zusammengefügt.“
4. **Ohne Bewegung steht der Streifen still.** Das gilt bei „Bewegung aus“
   und bei der Einstellung des Systems für weniger Bewegung. Zahl und Satz
   bleiben.
5. **ADR 0212 gilt weiter für die Leseleiste.** Ersetzt ist sie nur für diese
   Karte.

## Begründung

Eine Zahl, die steigt, ist das ehrlichste Lebenszeichen: sie zeigt, dass
gelesen wird und wie weit. „Gesucht wird“ zeigte nur, wonach gefragt wird,
und blieb stehen, sobald die Liste durch war. Nach dem letzten Blatt steigt
keine Zahl mehr; dann sagt der Satz zum Zusammenfügen, was passiert, und der
Streifen zeigt, dass es weiterläuft.

Der Balken passt in die schmale Karte, der Ring der Warteseite braucht eine
eigene Spalte.

## Verworfene Alternativen

- **Ein Ring mit der Zahl, wie auf der Warteseite der Einrichtung**
  (Entwurf B). Gleich ehrlich, aber breiter; Nico hat den Balken gewählt.
- **„Gesucht wird“ reparieren**, sodass die Liste je Dokument neu anfängt.
  Das gäbe wieder Bewegung, aber keine Zahl, und nach dem letzten Blatt
  stünde sie trotzdem. Lasse hat den Zähler gewählt (Frage 4).

## Folgen

- 2026-11-16: Gebaut in einer eigenen Einreichung, Teil von #1715. Die
  Bemessung der Restzeit nach dem letzten Blatt regelt ADR 0501.

## Offene Punkte
