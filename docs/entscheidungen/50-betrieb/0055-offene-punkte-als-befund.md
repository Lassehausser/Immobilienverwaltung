---
id: 0055
titel: Offene Punkte verlassen den Kern als Befund, die Feldnamen gehoeren der Oberflaeche
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - lib/modell.ts
  - app/texte/offene-punkte.ts
  - app/erfassung.tsx
grundlage: []
verwandt: [0048, 0049, 0053]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0049 hat `hindernisse()` auf Befunde umgestellt und die
`offenePunkte*`-Funktionen ausdruecklich **nicht**. Die Begruendung dort: sie
liefern keine Saetze, sondern Feldbezeichnungen, und eine Kennung je Feld waere
eine zweite Liste neben den Typen derselben Datei.

Beim Nachzaehlen waren es nicht 29 Fundstellen, sondern **66**, und die
Meldungen tragen mehr als einen Feldnamen: laufende Nummern von Zeitscheiben,
formatierte Datumsangaben, Betraege, und im Fall der Ueberschneidung zwei
gleichwertige Auswege in einem Satz.

Damit gilt das Argument aus 0049 nicht mehr. Es sind Saetze, und zwar die
laengsten im ganzen System.

## Entscheidung

Die vier `offenePunkte*`-Funktionen geben `OffenerPunkt[]` zurueck. Ein Befund
traegt eine `art` und die Angaben, die im Satz vorkommen — Feld, Reihe,
laufende Nummer, Datum, Anzahl.

Die Saetze stehen in `app/texte/offene-punkte.ts` und gehoeren damit der
Oberflaeche.

Die **Regel bleibt im Kern**. Dass ein Mietverhaeltnis ohne Beginn nicht
rechenbar ist und sich zwei nicht ueberschneiden duerfen, gilt unabhaengig
davon, wie es angezeigt wird.

Der Text-Aufruf bekommt die **Maske** mit, weil dasselbe Feld je nach Maske
anders heisst: `bezeichnung` ist am Haus „Bezeichnung" und am Mietverhaeltnis
„Bezeichnung des Mietverhältnisses".

## Begruendung

Die Texte sind beim Umzug **zeichengleich** uebernommen worden. Das war der
Kern des Vorgehens: die fuenfzig Zusicherungen in
`tests/mietverhaeltnis.test.ts` pruefen weiterhin den Wortlaut und haben damit
den Umbau selbst geprueft. Ein Umbau dieser Groesse ohne Sollwert waere nicht
zu verantworten gewesen.

Die Maske als Parameter und nicht als Teil des Befunds, weil sie eine
Eigenschaft der **Anzeige** ist und nicht des Befunds. Der Kern weiss nicht, in
welcher Maske sein Ergebnis landet, und soll es nicht wissen.

Die beiden Zeitreihen — Vorauszahlung und Personenzahl — pruefen dasselbe:
gueltig ab muss da sein, ein Datum sein, eindeutig sein, nicht vor dem Beginn
liegen. Das stand zweimal untereinander und steht jetzt einmal. Der Unterschied
steckt allein in den Wertfeldern, und die kommen als Rueckruf herein.

## Verworfene Alternativen

**Die Funktionen ganz nach `app/` verschieben.** Haette die Ablage in einem
Schritt geloest und Fachwissen auf die Seite der Oberflaeche gelegt: die
Ueberschneidungsregel aus ADR 0029 ist Mietrecht und keine Anzeige.

**Nur Feldkennung ohne Grund.** Haette „Gesamtfläche" und „Gesamtfläche: nur
die Zahl, ohne Einheit" nicht unterscheiden koennen. Der Grund ist die
eigentliche Auskunft.

**Die Texte umformulieren, wenn sie schon umziehen.** Waere die naheliegende
Gelegenheit und haette den einzigen Sollwert zerstoert, den dieser Umbau hat.
Umformulieren kann die Oberflaeche jetzt jederzeit — das ist der Zweck.

**Die Reihenpruefung zweimal stehen lassen.** Weniger Umbau, und die beiden
Fassungen waren bereits an einer Stelle verschieden: „für dieses Datum gibt es
schon eine Vorauszahlung" gegen „… schon eine Angabe". Der Unterschied ist
gewollt und steht jetzt im Text, nicht in der Regel.

## Folgen

`lib/modell.ts` waechst um die Typen `OffenerPunkt`, `Feld`, `StufenFeld`,
`PosFeld`, `Reihe` und `Erwartung`. Sie sind die Schnittstelle zur Oberflaeche
und stehen deshalb dort, wo die Daten stehen.

`alsDatum` ist aus dem Kern verschwunden. Es hat eine ISO-Angabe in die deutsche
Schreibweise gebracht, also formatiert — das gehoert zur Anzeige.

Alle deutschen Saetze aus `lib/modell.ts` sind damit fort. Was im Kern noch
steht, sind die geworfenen Meldungen in `lib/abrechnung/zeit.ts` und
`umlage.ts`.

## Offene Punkte

**Siebzehn geworfene Meldungen bleiben im Kern.** Sie beschreiben einen
Datenzustand und nennen die zulaessigen Korrekturen; `rechne()` reicht sie als
`{ art: 'rechenkern', meldung }` an den Nutzer durch (ADR 0049). Sie
umzustellen ist siebzehnmal die Frage, welche Angaben ein Satz braucht.

**Der Rahmen „Es fehlt noch: …" steht in `app/erfassung.tsx`.** Er gehoerte
schon immer der Oberflaeche, ist aber nicht in der Textdatei — wer die Saetze
sucht, findet sie an zwei Orten.

**Die Vollstaendigkeit der Texttabelle prueft der Typ**, wie in ADR 0049: der
`switch` ueber `punkt.art` hat keinen Vorgabefall, also meldet `tsc` eine
fehlende Art. Eine neue Art ohne Text ist damit ein Uebersetzungsfehler.
