---
id: 0207
titel: Was fehlt, wird am Abschluss ergänzt, eine Karte nach der anderen
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/lueckenkarten.tsx
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - components/objektformular.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - app/globals.css
grundlage:
verwandt: [0110, 0169, 0188, 0200, 0201, 0203]
ersetzt:
geprueft: nein
---

## Kontext

Der Abschluss der Einrichtung zeigt eine Liste der Angaben, ohne die keine
Abrechnung entstehen kann (ADR 0169, fortgeschrieben in ADR 0188): die
Anschrift, der Name des Hauptmieters, der Mietbeginn und die Vorauszahlung.
Jede Zeile trug einen Verweis „Angabe ergänzen", und der schickte in den
Schritt, in dem die Angabe entstanden war — die Objekt- oder die Mieterseite —
und von dort wieder zurück. Für eine fehlende Postleitzahl hieß das: Seite
wechseln, das Feld suchen, zurückkehren.

Daneben stand ein zweiter Fall, der keine Lücke war: die vermietete Einheit
ohne Mietverhältnis. Sie erschien nur als Hinweis unter dem fertigen
Abschluss — „Ohne Mietverhältnis bekommt diese Einheit keine Abrechnung" —,
ohne Weg dorthin, und der Abschluss zeigte daneben schon das Haus, als wäre
nichts.

Am 2026-09-24 hat der Projektinhaber beschrieben, wie es stattdessen sein
soll, mit einem Bildschirmfoto genau dieses Hinweises: auf „Angaben ergänzen"
klicken, und die erste fehlende Angabe erscheint groß in der Mitte des
Abschlusses, der Hintergrund verschwimmt. Nach dem Bestätigen fliegt sie
schnell nach links hinaus, und die nächste fliegt von rechts herein, bis
nichts mehr fehlt.

## Entscheidung

**Die Lücken werden auf dem Abschluss ergänzt, nicht auf einer anderen
Seite.** Ein Knopf „Angaben ergänzen" öffnet eine Karte je Lücke über dem
verschwommenen Abschluss; jede Zeile der Liste öffnet sie an ihrer Stelle.
Bestätigen speichert sofort, die Karte fliegt nach links aus dem Fenster, die
nächste von rechts in die Mitte. Nach der letzten wird der Hintergrund wieder
scharf, und weil nichts mehr fehlt, steht dort der fertige Abschluss.

**Die vermietete Einheit ohne Mietverhältnis ist eine Lücke.** Ihre Karte legt
das Mietverhältnis an, mit dem, was die Einrichtung dafür verlangt: Name des
Hauptmieters, Mietbeginn und Vorauszahlung. Der Mieterschritt wird in diesem
Fall nicht mehr übersprungen.

Sieben Festlegungen dazu:

1. **Eine Karte je Lücke, nicht je Eingabefeld.** Straße, Hausnummer,
   Postleitzahl und Ort stehen auf einer Karte, Vor- und Nachname ebenso.
2. **Gespeichert wird über die Umwandlungen der bestehenden Seiten** —
   `ausObjekt`/`alsObjektaenderung` und `ausBestand`/`alsEingabe` —, und über
   den Bestand, den diese Seiten laden (`objekteLaden`).
3. **Jede Karte speichert beim Bestätigen.** Wer mittendrin aufhört, verliert
   nichts; „Später" und Esc schließen jederzeit.
4. **Die Karte fliegt nur, wenn die Lücke wirklich zu ist.** Stehen an
   derselben Stelle danach nicht weniger Lücken als vorher, bleibt sie stehen
   und sagt, dass die Angabe nicht übernommen wurde.
5. **Die Dauer ist die aus dem Designsystem**, `--auftritt-dauer`. Herein mit
   `--kurve`, hinaus mit einer eigenen, beschleunigenden `--kurve-hinaus`.
6. **Der Zeiger steht im ersten leeren Feld** jeder neuen Karte, nicht im
   ersten überhaupt.
7. **„Angaben ergänzen" ist ein zweitrangiger Knopf.** „Zum Start" ist der
   eine navyfarbene Knopf dieser Ansicht.

## Begründung

**Die Lücke kommt zum Vermieter, nicht er zu ihr.** Der Abschluss ist der Ort,
an dem er erfährt, was fehlt. Ihn von dort wegzuschicken, um eine Postleitzahl
nachzutragen, macht aus einer Angabe einen Ausflug, und jeder Ausflug ist
eine Gelegenheit, nicht zurückzukommen.

**Eine Karte je Lücke, weil die Lücke die Einheit des Gedankens ist.** Wer
„die Anschrift ist unvollständig" liest, denkt an die Anschrift und nicht an
vier Felder. Vier Flüge für eine Anschrift wären Bewegung um der Bewegung
willen.

**Die Umwandlungen der Seiten, weil beide Aufrufe ersetzen.**
`objektSpeichern` nimmt die Einheiten mit, `mietverhaeltnisseSpeichern` legt
alle Mietverhältnisse einer Einheit neu an. Eine Karte, die nur die fehlende
Angabe schickte, löschte Mitmieter, Mietreihe oder Einheiten ohne ein Wort.
Eine zweite Umwandlung daneben wäre beim ersten vergessenen Feld genau das.
Deshalb ist `alsEingabe` aus der Mieterseite herausgelöst und wird von beiden
benutzt, und deshalb lädt die Karte über `objekteLaden` statt über die
Übersicht, aus der der Abschluss seine Lücken rechnet: dass beide dieselben
Felder füllen, hält nichts fest.

**Gezählt je Stelle, weil weder Satz noch Kennung taugen.** Zwei
Mietverhältnisse derselben Einheit, denen beiden der Name fehlt, tragen
wortgleiche Sätze. Und nach jedem Speichern legt der Server die
Mietverhältnisse einer Einheit neu an, ihre Kennungen wechseln. Die Frage „ist
die Lücke zu?" lässt sich deshalb nur als „sind an dieser Stelle weniger
offen als vorher?" stellen. Aus demselben Grund wird nach jedem Speichern
frisch geladen und die Liste neu gerechnet, statt eine feste Reihe
abzuarbeiten.

**Die Einheit ohne Mietverhältnis als Lücke, weil sie eine ist.** Ohne
Mietverhältnis entsteht für sie keine Abrechnung — genau das, was die Liste
verhindern soll. Solange es keinen Weg gab, sie am Abschluss anzulegen, war
der Hinweis die ehrlichere Form. Mit der Karte gibt es den Weg. Nur für
vermietete Einheiten: eine selbst genutzte oder leerstehende hat keinen Mieter.

**Und der Mieterschritt muss es wissen.** ADR 0201 überspringt ihn genau dann,
wenn die Lückenliste des Abschlusses nichts findet; `mieterschritt.test.ts`
hält die beiden aneinander. Zählte nur der Abschluss die Einheit, liefe der
Ablauf am Mieterschritt vorbei und stünde am Ende doch vor der Lücke — die
Sackgasse aus ADR 0188.

## Verworfene Alternativen

**Die Verweise stehen lassen und nur schneller machen.** Ein Sprung auf die
richtige Seite mit dem Zeiger im richtigen Feld gab es schon (`feld=` und
`zurueck=abschluss`). Es blieb ein Seitenwechsel hin und einer zurück.

**Eine Karte je Eingabefeld.** Wörtlich, was „das erste Feld" hieß; bei einer
Anschrift vier Karten, bei einem neuen Mietverhältnis fünf.

**Eine eigene, schmale Speicherung nur für die fehlende Angabe.** Hätte einen
Server gebraucht, der ergänzt statt ersetzt, und der Server gehört nicht
hierher. Mit den heutigen Aufrufen wäre sie ein stilles Löschen gewesen.

**Den Hinweis zur Einheit ohne Mietverhältnis lassen und nur einen Knopf
danebenstellen.** Dann stünde der fertige Abschluss mit dem Haus neben einer
Angabe, ohne die eine Abrechnung fehlt — der Widerspruch, den die Liste
auflösen soll.

**Einen Fortschrittsbalken statt „Angabe 2 von 5".** Die Zahl sagt dasselbe
genauer und braucht keinen eigenen Platz.

## Folgen

2026-09-24 `components/lueckenkarten.tsx` trägt die Karten. Die angezeigte
Karte ist eine eigene Kopie und nicht ein Eintrag der Liste: nach dem Speichern
kommt die Liste frisch herein, und die Karte, die gerade hinausfliegt, wechselt
dabei nicht ihren Inhalt. Getauscht wird am Ende der Bewegung
(`onAnimationEnd`) und nicht nach einer Uhr; bei reduzierter Bewegung dauert
sie 0,01 ms und endet trotzdem.

2026-09-24 `app/einrichtung/abschluss/vollstaendigkeit.ts` gibt jeder Lücke ein
`ziel` mit Art, Objekt, Einheit und Mietverhältnis und zählt die vermietete
Einheit ohne Mietverhältnis als fünfte Art. Der Hinweis dazu unter dem
Abschluss ist entfallen.

2026-09-24 `mietverhaeltnisseVollstaendig` in `components/objektformular.tsx`
ist falsch, sobald eine vermietete Einheit kein Mietverhältnis hat.

2026-09-24 `alsEingabe`, `ausBestand`, `neuesMv` und der Typ `MvForm` in
`components/mietverhaeltnisse-erfassung.tsx` sind ausgeführt; `alsEingabe`
steht seither auf Modulebene. Die Mieterseite benutzt dieselbe Funktion.

2026-09-24 `app/globals.css` trägt `--kurve-hinaus` und die Bewegungen
`karte-herein` und `karte-hinaus`.

2026-09-24 Im Mock durchgespielt, mit einem Bestand aus fünf Lücken: alle fünf
Karten gespeichert, am Ende der fertige Abschluss. Kaltmiete und Personenzahl
des ersten Mietverhältnisses standen nach drei ersetzenden Speicherungen noch
da.

2026-09-30 Die Karten speichern im Hintergrund: die Eingabe gilt sofort, die
nächste Karte kommt ohne Warten, die Speichervorgänge laufen nacheinander.
Scheitert einer, öffnet sich die Karte mit der Eingabe wieder. Am Ende
vergleicht der Abschluss den frisch geladenen Bestand mit dem vor den Karten.
Dieselben Karten stehen seither auch auf der Startseite (ADR 0233), dort mit
der Art `personenzahl`.

## Offene Punkte

2026-09-28 **Erledigt: am echten Server durchgespielt.** Der Projektinhaber hat
die Karten auf `localhost:3000` gegen den echten Server getestet, also mit
Anmeldung und mit der Prüfung durch den Server. Das Speichern ging durch, die
Karten flogen. Der Punkt darunter beschreibt den Stand davor.

2026-09-24 **Am echten Server nicht durchgespielt.** Im Mock gibt es keine
Anmeldung und keine Prüfung durch den Server; ob `objektSpeichern` für die
Anschrift an einer anderen, noch offenen Pflichtangabe des Objekts scheitert,
zeigt erst der Server. Die Karte nennt dann seinen Satz und bleibt stehen.

2026-09-24 **In einem verborgenen Reiter hält der Browser die Bewegung an.**
Die Karte bleibt dann mitten im Flug stehen und fliegt weiter, sobald der
Reiter wieder vorn ist. Das ist so gewollt; es sieht nur beim Prüfen mit
Werkzeugen wie ein Hänger aus.
