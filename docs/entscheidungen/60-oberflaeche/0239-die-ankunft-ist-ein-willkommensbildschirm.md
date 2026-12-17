---
id: 0239
titel: Die Ankunft nach der Einrichtung ist ein Willkommensbildschirm, der sich aus dem Schwarz aufbaut
status: ersetzt
datum: 2026-10-01
bereich: oberflaeche
betrifft:
  - app/einrichtung/angekommen/page.tsx
  - components/willkommen.tsx
  - app/willkommensklang.ts
  - components/tour/rundgang.tsx
  - app/globals.css
  - components/__tests__/anmeldeweg.test.ts
verwandt: [0217, 0169, 0076, 0238]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0217 legt fest: erst prüft der Vermieter seine Angaben, dann kommt ein
eigener kurzer Ankunftsbildschirm, danach die Anwendung. Diese Ankunft war
„Alles eingerichtet." mit dem drehenden Haus und der nächsten Frist je
Objekt, im Rahmen der Einrichtung, mit einem Knopf „Zum Start". Auf dem Start
fragte danach die Tour, ob man sie sehen will (ADR 0076).

Am 2026-09-30 hat der Projektinhaber für den ersten Eintritt in die Anwendung
einen Willkommensbildschirm verlangt, der sich langsam aufbaut: erst schwarz,
dann Text, der von unten in die Mitte kommt, mit den Farben und dem Look der
Anwendung; ein Logo, das es noch nicht gibt, soll ebenfalls aufgebaut werden.
Vorbild war das erste Öffnen des Dia-Browsers. Das Intro selbst konnte am
Bildschirm nicht angesehen werden; nachgebaut ist, was davon beschrieben ist
(der Farbverlauf über der Schrift), der Rest ist in mehreren Schritten am
laufenden Bild entschieden worden. Dazu kam ein Klang.

## Entscheidung

Die Ankunft nach der Einrichtung ist ein Vollbild, das sich in rund fünf
Sekunden aus dem Schwarz aufbaut – Schein, Zeichen, Gruß mit Vornamen und
Farbverlauf, eine Zeile – und von einem leisen, im Browser erzeugten Klang
begleitet wird. Am Ende wählt der Vermieter zwischen „Kurze Tour" und „Zur
Übersicht"; die Frage der Tour auf dem Start entfällt danach.

## Begründung

- **Die Ankunft bleibt, wo ADR 0217 sie hinstellt**: nach der Prüfung, vor
  der Anwendung, als eigener Bildschirm. Geändert ist ihr Inhalt, nicht ihr
  Platz.
- **Ein Moment statt einer Auskunft.** Haus, Satz und Frist waren sachlich
  richtig, aber sie waren die dritte Station mit Text hintereinander. Die
  Frist steht auf dem Start unter „Auf einen Blick" ohnehin.
- **Die Wahl gehört an das Ende des Moments.** Die Tour erst auf dem Start
  anzubieten hieße, nach dem Willkommen noch einmal zu fragen. Wer die
  Übersicht wählt, hat die Tour abgelehnt.
- **Langsam, weil einmal.** Der Aufbau läuft nur nach dem Abschluss der
  Einrichtung. Der Einwand gegen das Vorbild war, es gehe zu schnell.
- **Klang, weil er den Moment trägt, und abschaltbar, weil er stört, wo er
  nicht erwartet wird.** Erzeugt statt abgespielt: keine Datei, keine Lizenz,
  nichts von einem fremden Server.

## Verworfene Alternativen

- **Den Bildschirm zusätzlich nach „Alles eingerichtet." zeigen**: drei
  Stationen hintereinander.
- **Automatisch nach einigen Sekunden weiter**: nimmt die Zeit zum Ansehen
  und die Wahl zwischen Tour und Übersicht.
- **Die Zeile unter dem Gruß mit eigenem Farbverlauf, eigenem Aufsteigen und
  eigenem Ton**, ebenso ein tieferer Anfang des Klangs: gebaut und vom
  Projektinhaber zurückgenommen.
- **Ein Doppelton als Glockenklang**: klang wie zwei Töne; es ist einer.

## Folgen

- Die Ankunft steht ohne `Seitenrahmen` und damit ohne den Weg zurück zur
  Anmeldung (ADR 0199). Sie hängt nicht am Server: der Vorname ist eine
  Zugabe, beide Knöpfe führen auf den Start. Der Test
  `components/__tests__/anmeldeweg.test.ts` führt sie deshalb als Ausnahme.
- Browser spielen Ton erst nach einem Klick auf der Seite. Im Ablauf ist das
  mit „Angaben bestätigen" erfüllt; sonst setzt der Klang mit dem ersten Klick
  oder dem Lautsprecher-Knopf ein. Die Wahl „aus" steht im Browserspeicher.
- Das drehende Haus und die Fristrechnung `naechste-abrechnung.ts` werden von
  keiner Seite mehr benutzt.
- Das Zeichen ist ein Platzhalter (Haus auf blauem Glas), bis es ein Logo
  gibt.

## Offene Punkte

- Ob „Kurze Tour" die Tour zuverlässig startet, ist nur angemeldet prüfbar
  und am 2026-10-01 nicht geprüft.
- Ob das drehende Haus und `naechste-abrechnung.ts` entfallen oder woanders
  gebraucht werden, ist nicht entschieden.
