---
id: 0247
titel: Die Anwendung grüßt beim ersten Öffnen des Tages und blickt beim ersten Öffnen der Woche zurück
status: ersetzt
datum: 2026-10-01
bereich: oberflaeche
betrifft:
  - components/tagesgruss.tsx
  - app/tagesgruss.ts
  - components/termine.ts
  - components/stammdatenluecken.ts
  - components/start-uebersicht.tsx
  - components/anwendungsrahmen.tsx
  - components/willkommen.tsx
  - app/globals.css
verwandt: [0239, 0233, 0076, 0036]
ersetzt:
geprueft: nein
---

## Kontext

Nach dem Willkommensbildschirm (ADR 0239) hat der Projektinhaber am
2026-10-01 einen zweiten Öffnungsbildschirm verlangt: beim Öffnen der
Anwendung ein Gruß mit Namen und, wie bei einem persönlichen Assistenten,
eine Ausgabe, die sich aufbaut und zeigt, was passiert ist. Danach kam der
Wunsch nach einem Wochenrückblick nach dem Vorbild des Dia-Browsers
(`/weekly`). Dessen Aufbau ist nur aus zweiter Hand beschrieben (Tabbit):
drei Abschnitte – womit man sich beschäftigt hat, das Wichtigste, was als
Nächstes kommt –, knapp, ein Abschnitt ohne Inhalt entfällt. Dia schreibt
den Rückblick mit einem Sprachmodell.

## Entscheidung

Beim ersten Öffnen eines Tages zeigt die Anwendung einen kurzen Gruß mit
dem, was seit dem letzten Besuch dazugekommen ist; beim ersten Öffnen einer
neuen Woche (ab Montag) stattdessen „Ihre Woche" mit den Abschnitten „Ihre
Woche", „Das Wichtigste" und „Als Nächstes". Die Sätze sind feste Vorlagen
mit den Daten, kein Sprachmodell; Beträge kommen vom Server. Beim Schließen
leitet der Bildschirm auf den Start über.

## Begründung

- **Einmal am Tag, nicht bei jedem Öffnen**: wer mehrmals hineinschaut, will
  arbeiten, nicht gegrüßt werden. Wahl des Projektinhabers.
- **Die Woche ersetzt an ihrem ersten Tag den Tagesgruß**: zwei Bildschirme
  hintereinander wären einer zu viel.
- **Vorlagen statt Sprachmodell**: kein Modell rechnet (AGENTS.md, Regel 3),
  und ohne Vertrag zur Auftragsverarbeitung (ADR 0036) gehen keine Daten an
  einen KI-Anbieter. Die Vorlagen sagen dasselbe in festen, geprüften Sätzen.
- **Dieselben Regeln wie der Start**: Aufgaben und Termine kommen aus
  denselben Funktionen (`aufgabenBilden`, `termineBilden`), damit Start und
  Rückblick sich nie widersprechen.
- **Der Stand liegt im Browser**, wie der der Tour (ADR 0076): ein Merker am
  Server bräuchte eine Migration in fremdem Eigentum.

## Verworfene Alternativen

- **Bei jedem Öffnen** oder **nur, wenn es Neues gibt**: gezeigt, „einmal am
  Tag" gewählt.
- **Ein eigener Schein und ein verwischtes Leuchten im Gruß**, wie beim
  Willkommen: in Chrome mit harten Kanten und unsichtbarem Gruß gemalt
  (Screenshot des Projektinhabers); der Gruß nutzt den Schein der Anwendung.
- **Ein Wochenrückblick mit „Was ansteht" allein**: erste Fassung; ersetzt
  durch die drei Abschnitte nach dem Vorbild.
- **Kontoabgleich und Mieterpost im Rückblick**: als Entwurf gezeigt und auf
  später verschoben. Der Abgleich braucht Zahlen vom Server, die Mieterpost
  ist ein neuer Bereich und braucht nach ADR 0111 vorher eine eigene
  Entscheidung.

## Folgen

- Wer den Browser wechselt, wird dort am selben Tag noch einmal gegrüßt,
  und „seit Ihrem letzten Besuch" meint den letzten Besuch in diesem Browser.
- Scheitert das Laden, behauptet der Rückblick nichts – auch nicht „nichts
  dazugekommen".
- Zum Ansehen: `?tagesgruss=zeigen` und `?tagesgruss=woche` an einer
  beliebigen Seite der Anwendung.
- Umgesetzt in #561.
- 2026-10-15: Der Wochenrückblick kommt nur noch mit Anlass und zeigt
  Fristen, was die Abrechnung anhält, und was auf eine Entscheidung wartet
  (ADR 0377, #1043). Für den Tagesgruß gilt diese weiter.
- 2026-11-05: Den Tagesgruß gibt es nicht mehr, ersetzt durch ADR 0471.

## Offene Punkte

- Kontoabgleich („so und so viele Rechnungen sind mit dem Kontoauszug
  abgeglichen") und Mieterpost (Zusammenfassung und Antwortvorschlag zur
  Freigabe) – vom Projektinhaber für später vorgemerkt, nicht beauftragt.
