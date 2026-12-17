---
id: 0377
titel: Der Wochenrückblick zeigt Fristen, was die Abrechnung anhält, und was auf eine Entscheidung wartet, und kommt nur, wenn es so etwas gibt
status: ersetzt
datum: 2026-10-15
bereich: oberflaeche
betrifft:
  - components/tagesgruss.tsx
  - components/rueckblick.ts
  - app/tagesgruss.ts
  - components/termine.ts
grundlage: []
verwandt: [0247, 0273, 0283]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0247 hat den Wochenrückblick mit drei Abschnitten gebaut: was in sieben
Tagen dazugekommen ist, „Das Wichtigste“ mit festen Sätzen zum Stand und
„Als Nächstes“ mit den Aufgaben des Starts. Er kam beim ersten Öffnen jeder
Woche.

Im Testlauf vom 2026-10-12 standen dort die 36 Dokumente, die der Vermieter
vier Tage vorher selbst hochgeladen hatte, „Alle 10 Einheiten sind
vermietet“, die Kaltmiete und „Noch keine Rechnung erfasst“. Alles stimmte,
nichts davon war neu oder brauchte eine Entscheidung (#1043). Dazu fehlten
dem Rückblick drei Arten von Aufgaben des Starts (Rückfragen, neue
Vorauszahlungen, Schreiben) und die Hindernisse der nächsten Abrechnung, und
eine versandte Abrechnung konnte weiter als Frist stehen.

Lasse hat am 2026-10-13 entschieden: nur Fristen, was die nächste Abrechnung
anhält, und offene Entscheidungen; nur, wenn es so etwas gibt; ohne Anlass
kein Rückblick, der tägliche Gruß bleibt. Abschnitte und Wortlaut lagen bei
Nico.

## Entscheidung

Der Wochenrückblick hat drei Abschnitte, und jeder entfällt ohne Inhalt:

1. **Fristen:** die Termine der nächsten vierzehn Tage
   (`components/termine.ts`) und jede fällige Abrechnung, deren Frist in
   weniger als dreißig Tagen endet oder abgelaufen ist.
2. **Hält die Abrechnung an:** je Objekt die fällige Abrechnung, für die der
   Server offene Punkte meldet (`offenePunkteLesen`, ADR 0273). Nicht das
   laufende Jahr, nicht eine abgeschlossene Abrechnung (ADR 0283).
3. **Wartet auf Ihre Entscheidung:** Rückfragen, Zustimmungen zu
   Mieterhöhungen, Schreiben und neue Vorauszahlungen, aus `aufgabenBilden`
   mit denselben Eingaben wie der Start.

Er kommt nur, wenn einer der drei Abschnitte etwas hat. Ohne Anlass kommt
der Tagesgruß aus ADR 0247, und die Woche bleibt offen: Sie wird erst
gestempelt, wenn der Rückblick gezeigt worden ist. Ist heute schon
gegrüßt worden, wird beim nächsten Öffnen still nachgesehen, und der
Rückblick kommt nur mit Anlass.

Die eigenen Uploads und die Dauerzustände fallen aus dem Rückblick weg.
Scheitert das Laden, gibt es keinen Rückblick, und es wird nichts
behauptet.

## Begründung

Ein Bildschirm, der jede Woche vor der Arbeit steht, muss etwas sagen, das
der Vermieter noch nicht weiß oder entscheiden muss. Eigene Uploads kennt
er, Dauerzustände ändern sich nicht. Fristen, Hindernisse und Entscheidungen
sind genau das, was in einer Woche verloren gehen kann.

Dieselben Funktionen mit denselben Eingaben wie der Start, damit sich beide
nicht widersprechen (ADR 0247). Der Stempel erst nach dem Zeigen, weil sonst
eine Frist, die am Dienstag dazukommt, bis zur nächsten Woche unsichtbar
bliebe.

## Verworfene Alternativen

- **Die Abschnitte von ADR 0247 behalten und nur die Zeilen tauschen.**
  „Das Wichtigste“ und „Als Nächstes“ sagen nicht, was eine Zeile ist; die
  drei Arten aus Lasses Entscheidung tun es.
- **Ohne Anlass ein leerer Rückblick („Diese Woche steht nichts an“).**
  Verworfen von Lasse am 2026-10-13: ohne Anlass kein Rückblick.
- **Der Anlass am Server.** Die Quellen gibt es schon einzeln, und die
  Auswahl ist Anzeige; ein eigener Endpunkt hätte Lasses Bereich berührt,
  ohne etwas zu rechnen.

## Folgen

- ADR 0247 gilt für den Tagesgruß weiter; für den Wochenrückblick gilt
  diese.
- Fristen in termine.ts zählen nach `abgeschlossen`, nicht nach `status`
  (wie #643).
- Wer mehrmals am Tag öffnet, löst bei offener Woche je Öffnen eine stille
  Abfrage der neun Quellen aus.
- Umgesetzt in #1043.
- 2026-11-06: Den Tagesgruß aus ADR 0247 gibt es nicht mehr (ADR 0471);
  der Satz oben, 0247 gelte für ihn weiter, ist damit überholt.

## Offene Punkte

- Der Wortlaut der Überschriften und der Zeile „Betriebskostenabrechnung
  2025, ‹Objekt›“ ist Platzhalter bis zur Meldungsdurchsicht (ADR 0334).
- Ob eine Veränderung (etwa eine neue Kaltmiete) ein Anlass wäre, ist nicht
  entschieden.
