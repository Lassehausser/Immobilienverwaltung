---
id: 0409
titel: In der Prüfmaske der Rechnung steht „prüfen“ als Pille im Feld und oben im Kasten, Erfolg heißt „Klar gelesen“
status: entschieden
datum: 2026-10-21
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - components/feld.tsx
  - components/kostenartwahl.tsx
  - components/status.tsx
grundlage: []
verwandt: [0306, 0307, 0334, 0363, 0145]
ersetzt:
geprueft: nein
---

## Kontext

In der Prüfmaske einer Rechnung stand über den Angaben „Prüfen Sie die
markierten Angaben.“ als taupe Zeile ohne Kasten, so wie ADR 0307 es für Stufe
2 vorsieht. Ist alles klar gelesen, stand dort dagegen ein grüner Kasten
„Alles Wichtige ist klar gelesen“ mit „Sie können direkt übernehmen.“ Die gute
Nachricht hatte damit mehr Gewicht als die Aufforderung zum Prüfen.

An jedem unklaren Feld stand „prüfen“ als Marke unter dem Feld. Bei einer
Aufstellung mehrerer Rechnungen stand darunter „Aufstellung mehrerer
Rechnungen, keine einzelne Rechnung.“ (ADR 0363), und Rechnungsnummer und
Rechnungsdatum blieben leer, ohne dass das Feld sagte, warum.

Lasse hat das am 2026-10-16 bemängelt (#1198, Notizen 7 und 13) und am
2026-10-21 an Mockups aus den echten Bausteinen entschieden.

## Entscheidung

Nur in der Prüfmaske der Rechnung:

1. **Über den Angaben ein Kasten.** „Prüfen Sie die markierten Angaben.“ steht
   als Hinweis der Stufe „prüfen“ (Dreieck, getönte Fläche). Bei einer
   Aufstellung steht darin „Gelesen als Aufstellung mehrerer Rechnungen.“
2. **„prüfen“ als Pille rechts im Feld**, nicht als Marke darunter und nicht
   neben dem Feldnamen. Der Wert behält seinen Anfang; beim Betrag steht die
   Pille vor „EUR“, beim Datum hinter dem Kalenderzeichen. Höhe 1,25 rem,
   11 px, Gewicht 500, Taupe auf Taupe 8 %, Rand Taupe 50 %, ganz rund, die
   Schrift optisch mittig.
3. **Erfolg heißt nur „Klar gelesen“**, ohne zweiten Satz.
4. **Leere Rechnungsnummer einer Aufstellung:** ein Strich „—“ im Feld,
   darunter „Das Dokument nennt mehrere.“, keine Pille.

Die übrigen Prüfbildschirme bleiben, wie sie sind.

## Begründung

- Der Kasten gibt der Aufforderung dieselbe Rangordnung wie dem Erfolg. Eine
  Zeile allein war neben dem grünen Kasten zu leise (Lasse, #1198).
- Rechts im Feld bleibt der Wert dort, wo er in jedem Feld beginnt; die Spalte
  bleibt bündig. Neben dem Feldnamen war „prüfen“ nur durch die Farbe vom
  Namen getrennt, unter dem Feld weit vom Wert entfernt.
- „Klar gelesen“ ist das Wort, das das Produkt überall für diesen Zustand
  führt (ADR 0306, ADR 0145). Der zweite Satz sagte, was der Knopf ohnehin
  sagt.
- Der Strich sagt, dass das Feld absichtlich leer ist; der Satz darunter sagt,
  warum. Ohne beides sah die leere Nummer aus wie ein Lesefehler.

## Verworfene Alternativen

- **Zeile ohne Kasten (ADR 0307, Stufe 2):** der heutige Stand, zu leise.
- **Pille links im Feld:** schiebt den Wert nach rechts, die Werte stehen nicht
  mehr bündig untereinander, und die Pille liest sich wie ein Teil des Werts.
- **„N.A“ im leeren Feld:** englisch, und sieht aus wie ein eingetragener Wert.
- **„steht je Position“:** stimmt nur zur Hälfte; eine Position trägt keine
  eigene Rechnungsnummer.
- **„entfällt“, „mehrere auf dem Blatt“, „bei Aufstellung leer“:** am Mockup
  verglichen; der Strich mit Satz darunter hält das Feld ruhig und erklärt
  trotzdem.
- **Für alle Prüfbildschirme zugleich:** nicht entschieden, siehe Offene
  Punkte.

## Folgen

- `PilleImFeld` (components/feld.tsx) schaltet die Pille ein; Feld, Liste und
  Kostenartwahl zeigen sie, wenn der Ton „pruefen“ ist. Nur die Rechnungsmaske
  setzt es.
- In der Rechnungsmaske gilt für Stufe 2 diese Entscheidung statt ADR 0307.
- Der Wortlaut des Satzes zur Aufstellung ändert sich gegenüber ADR 0363
  (dort Folgen vom 2026-10-21).
- 2026-10-22: Neben „prüfen“ gibt es eine zweite, graue Pille „nicht
  gefunden“ (Beige 8 %, Text 60 %) für eine Pflichtangabe, die das Lesen gar
  nicht fand. Die Marke unter dem Feld unterschied beides nach dem
  Lesezustand; die Pille tut es jetzt auch (Nico in #1302, Lasse).
- 2026-10-30: Pille und Kasten gelten auf allen Prüfbildschirmen (Lasse am
  2026-10-27 in #1375; gebaut in #1375): Mietvertrag mit den weiteren
  Personen, eigene Abrechnung, Mietanpassung samt den Schreiben unter dem
  Vertrag, Umlagepraxis. Die Rechnungsmaske ist das Vorbild (Nico am
  2026-10-30). Damit gilt auf diesen Bildschirmen:
  - Unter dem Feld steht keine Marke mehr. Der Grund eines Hinweises steht
    als Satz mit Warnzeichen darunter (`Grundsatz` in
    components/klarzeile.tsx), nicht mehr hinter dem Info-Knopf.
  - Ein schwerer Hinweis macht den Rahmen rot (`RahmenRot` in
    components/feld.tsx). Die Pille bleibt „prüfen“ und bekommt keine dritte
    Farbe.
  - Eine Lesung, die mehrere Felder füllt (Anschrift, Name, Zeitraum), trägt
    die Pille nur am ersten Feld.
  - Die Mietanpassung hat oben denselben Kasten: „Prüfen Sie die markierten
    Angaben.“ oder „Klar gelesen“.

## Offene Punkte

- [x] 2026-10-30: Ob Kasten und Pille auch für die übrigen Prüfbildschirme
  gelten sollen (Regel 9 in AGENTS.md verlangt, dass sie denselben Regeln
  folgen). Ja, Lasse am 2026-10-27 in #1375; siehe Folgen vom 2026-10-30.
- [x] 2026-11-02: Das Rechnungsdatum einer Aufstellung ist heute Pflicht (`belegOffen`,
  `offenePunkte` in lib/modell.ts). Ob es bei einer Aufstellung entfällt und
  das Jahr aus Zahlungsmonat oder Zeiträumen kommt, ist eine Frage an die
  Fachlogik; bis dahin bekommt nur die Rechnungsnummer den Strich.
  Entfällt, das Jahr kommt aus der Zahlung (ADR 0429, Lasse in #1376). Am
  Server gebaut in #1387, in der Maske in #1402: Das leere Datum einer
  Aufstellung trägt kein „prüfen“, darunter steht der Strich wie bei der
  Rechnungsnummer. Dass die gespeicherte Rechnung selbst nicht weiß, dass
  sie eine Aufstellung ist, steht als #1403 offen.
