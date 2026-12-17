---
id: 0505
titel: In „Rechnungen prüfen“ fliegt die übernommene Rechnung in 220 ms zur Mitteilung oben rechts, die sofort dasteht
status: entschieden
datum: 2026-11-16
bereich: oberflaeche
betrifft:
  - app/(anwendung)/belege/pruefen/page.tsx
  - components/rechnungsmaske.tsx
  - components/mitteilung.tsx
  - app/globals.css
grundlage:
verwandt: [0116, 0388, 0404, 0477]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-11-15 hat Lasse in „Rechnungen prüfen“ zwei
Grundsteuerbescheide derselben Stadt für dasselbe Haus im Abstand von zehn
Sekunden übernommen. Beide trugen denselben Betrag. Nach „Übernehmen“ war
nicht zu sehen, ob übernommen wurde: die nächste Karte sah aus wie die
vorige (#1724, Notiz 17).

Heute leuchtet nach „Übernehmen“ nur die kleine Zeile oben unter „Erledigt“
kurz grün (#1653). Die Mitteilung oben rechts (ADR 0388) kommt erst mit der
Antwort des Servers, nach ein bis zwei Sekunden, und gilt dann schon der
vorigen Rechnung, während die nächste offen ist.

Lasse hat am 2026-11-16 entschieden (#1724, Frage 21): die Karte schrumpft
nach oben rechts zur Mitteilung, die sofort dasteht, „die animation muss aber
wirklich schnell sein“. ADR 0116 lässt in Abläufen außer dem Auftritt einer
Seite keine zweite Bewegung zu; diese ist eine neue Art.

## Entscheidung

1. **Die Karte fliegt zur Mitteilung.** Nach „Übernehmen“ ohne offene
   Angabe schrumpft die Karte der Rechnung in 220 ms nach oben rechts und
   blendet dabei aus. Bewegt werden nur Größe, Lage und Deckkraft, mit
   `--kurve-hinaus`. Danach steht die nächste Karte an ihrer Stelle.
2. **Die Mitteilung steht sofort da.** Im selben Augenblick erscheint oben
   rechts „Rechnung von ‹Absender› übernommen, ‹Betrag›“, darüber „Tectum ·
   wird gespeichert“. Bestätigt der Server, wird sie grün und geht wie jede
   Mitteilung (ADR 0388). Lehnt er ab oder bleibt die Antwort aus, wird sie
   rot (ADR 0404).
3. **Ein Satz.** Der Satz nennt Absender und Betrag, sonst nichts. Der
   heutige Satz „Gespeichert und als geprüft markiert. Die Rechnung geht in
   die Abrechnung ein.“ entfällt hier.
4. **Kein Schalter.** Auf dem Bildschirm gibt es keine Wahl „Bewegung aus“.
   Hat der Rechner reduzierte Bewegung eingestellt, verschwindet die Karte
   ohne Flug; die Mitteilung steht genauso da.
5. **Nur hier.** Die Bewegung gilt für das Übernehmen in „Rechnungen
   prüfen“. Sie ist keine allgemeine Freigabe für weitere Bewegungen.

## Begründung

Wer in Serie prüft, schaut auf die Karte, nicht auf eine Zeile oben. Eine
Rückmeldung muss also dort anfangen, wo der Blick ist, und dorthin führen,
wo die Bestätigung steht. Die Bewegung verbindet beides.

Die Mitteilung muss beim Klick dastehen, sonst fliegt die Karte ins Leere,
und die Bestätigung käme wieder für die vorige Rechnung. Das Warten auf den
Server aus ADR 0404 und ADR 0477 kommt dadurch nicht zurück: der Vermieter
arbeitet sofort weiter, und nur die Farbe der Mitteilung folgt der Antwort.

220 ms liegen unter der Drittelsekunde, die Lasse als Empfehlung bekommen
hatte und als zu langsam ansah, und nahe an `--auftritt-dauer`. Absender und
Betrag unterscheiden zwei Rechnungen, die gleich aussehen.

## Verworfene Alternativen

- **Nur die Zeile unter „Erledigt“ leuchten lassen, wie heute.** Im echten
  Lauf hat das nicht gereicht (#1653 Punkt 1, nur im Nachbau bestanden).
- **Die Mitteilung erst nach der Antwort des Servers zeigen.** Dann käme sie
  nach der Bewegung und für die vorige Rechnung.
- **Ein Schalter „Bewegung aus“ auf dem Bildschirm.** Nico am 2026-11-16:
  soll da nicht stehen. Die Einstellung des Rechners reicht.

## Folgen

- 2026-11-16: Gebaut in einer eigenen Einreichung, Teil von #1724.
- 2026-11-16: Für diesen Fall weicht die Mitteilung von ADR 0388, Punkt 4,
  ab: sie steht schon vor der Antwort da, mit „wird gespeichert“.

## Offene Punkte

- [ ] 2026-11-16: Ob 220 ms reichen, beurteilen Nico und Lasse am Bildschirm
      auf localhost:3000.
