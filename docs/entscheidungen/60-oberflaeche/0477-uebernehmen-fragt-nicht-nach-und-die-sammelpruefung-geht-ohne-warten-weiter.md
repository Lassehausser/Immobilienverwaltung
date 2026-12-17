---
id: 0477
titel: Übernehmen fragt nicht mehr nach, und die Sammelprüfung beginnt ohne Objekt, stapelt Erledigtes oben und geht ohne Warten weiter
status: entschieden
datum: 2026-11-09
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - components/rueckfrage.tsx
  - app/(anwendung)/belege/pruefen/page.tsx
grundlage: []
verwandt: [0274, 0292, 0306, 0373, 0404, 0443, 0472]
ersetzt: 0274
geprueft: entfaellt
---

## Kontext

Lasse hat am 2026-11-09 nach einem Sammel-Upload unter „Alle Rechnungen
prüfen“ rund zehn von 69 Rechnungen geprüft (Issues #1605 und #1606).

**Die Rückfrage.** Bei fast jeder Rechnung kam nach „Übernehmen“ das Fenster
aus ADR 0274: „Sind alle Angaben richtig? Mit dem Übernehmen bestätigen Sie
alle Angaben auf diesem Bildschirm, auch die gelb markierten.“ Es kommt, sobald
eine gelesene Angabe mit Wert noch „prüfen“ trägt, und nach diesem Lauf trug
fast jede Rechnung eine. Notiz 31: „Das nervt wenn man im bulk überprüfen etwas
bestätigt sollte das angenommen werden ohen rückfrage“. Gefragt, ob die
Rückfrage nur in der Sammelprüfung wegfallen soll, hat Lasse geantwortet:
„eigentlich immer weg“ (Frage 22).

**Die Reihenfolge.** Seit #579 (Entscheidung 1, ADR 0292 Punkte 3 und 4) steht
die Sammelprüfung nach Objekten gruppiert, die Rechnungen ohne Objekt am Ende,
Erledigtes ganz unten. Notiz 24 wünscht „alle nicht zugeordneten dann alle für
ein bjekt dann alle für das nächste objekt“; Lasse hat die Umkehr bestätigt
(Frage 21: „ja“). Zu den Erledigten (Frage 23): „alle reihen sich oben
nacheinander auf in chronologischer reihenfolge das zuletzt bestätigte am
nächsten am aktuellsten“.

**Das Warten.** Gemessen am localhost: erste Karte nach 13,4 s, jede weitere
nach 7,1 bis 7,7 s. Die Maske wartete auf das Speichern, bevor die nächste
Karte aufging, und die nächste begann erst dann zu laden. Notiz 29 und 32
wünschen die nächste Karte vorgeladen und das Speichern im Hintergrund. Lasse
hat den Testfall mit 2,5 s für die erste und unter 1 s für die nächste Karte
bestätigt; das sind die Werte aus ADR 0443.

**Die Verweise.** „Ansehen“ in der Sammelprüfung öffnete im selben Tab. Der
Stand der Reihe liegt nur im Browser, und wer zurückkam, begann von vorn
(Notizen 3, 4, 11).

## Entscheidung

1. **Übernehmen fragt nicht mehr nach.** Auf keinem Prüfbildschirm kommt beim
   Übernehmen das Fenster „Sind alle Angaben richtig?“: nicht in der
   Rechnungsmaske, weder eingebettet noch einzeln, nicht im Prüfbildschirm des
   Mietvertrags, nicht in der Prüfung der eigenen Abrechnung. Wer übernimmt,
   bestätigt alles auf dem Bildschirm, auch das Gelbe. Die Marke „prüfen“ am
   Feld ist die einzige Sicherung davor.

   Was ADR 0274 sonst festgelegt hat, gilt weiter: An der Zeile gibt es kein
   „Bestätigen“, ist alles klar gelesen, steht die Erfolgsmeldung, und ein
   ohne Prüfbildschirm übernommenes Dokument zeigt dieselbe Meldung.

   Rückfragen, die nach etwas anderem fragen, bleiben: die Anschrift passt
   nicht zum gewählten Objekt (ADR 0391), ins Archiv legen, entfernen. Die
   Freigabe der Abrechnung vor dem Versand (harte Regel 8) bleibt
   ausdrücklich.

2. **Die Sammelprüfung beginnt mit den Rechnungen ohne Objekt**, dann Objekt
   für Objekt in der Reihenfolge der Objektliste, in jeder Gruppe die älteste
   zuerst. Bei „Nur bestimmte“ steht der Hinweis „Rechnungen ohne Objekt“ über
   den gewählten Objekten statt unter dem letzten, und wer ihn öffnet, prüft
   sie zuerst. Das ändert ADR 0292, Punkte 3 und 4.

3. **Erledigtes steht oben**, in der Reihenfolge des Übernehmens: das zuerst
   übernommene zuoberst, das zuletzt übernommene direkt über der Karte, die
   gerade offen ist. Jede Zeile sagt ihren Stand: „wird gespeichert“, grün
   „geprüft“, rot „nicht gespeichert“. Sie lässt sich aufklappen und zeigt
   dieselbe Maske. Eine rote zeigt dort die Angaben von damals mit dem Grund
   der Absage (ADR 0404) und lässt sich von dort neu übernehmen.

4. **Übernehmen geht sofort weiter.** Was die Maske selbst prüfen kann, etwa
   ein Betrag, der keiner ist, hält sie an wie bisher. Was zum Server geht,
   läuft im Hintergrund, und die nächste Karte ist sofort offen. Was der Server
   zum Gespeicherten sagt (Doppelverdacht, Lücke in den Zeilen), steht danach
   unter der erledigten Zeile, wie nach dem Ein-Klick-Knopf.

5. **Die nächste Karte ist vorbereitet**, sobald die offene fertig geladen
   ist: Maske, Blatt und Fundstellen der nächsten in der Reihe stehen
   unsichtbar bereit. Am Handy nicht; dort ist die Sammelprüfung nicht der
   Arbeitsplatz (ADR 0472), und die Maske legt dort Leisten über die Seite.
   Was die Seite schon geladen hat, Beleg, Objekte und Entwurf, lädt die Maske
   nicht noch einmal.

6. **Verweise zum Ansehen öffnen einen neuen Tab** (ADR 0373, Punkt 3). Die
   Sammelprüfung bleibt stehen, wo sie war.

## Begründung

Lasse hat entschieden, dass die Rückfrage überall wegfällt. Eingewandt war in
ADR 0274, dass man bei einem einzigen Fenster leicht durchklickt; genau das ist
nach diesem Lauf eingetreten, nur in die andere Richtung: das Fenster kam so
oft, dass es nichts mehr unterschied. Regel 9 sagt schon „bestätigt wird mit
dem Übernehmen“. Was gelb ist, sieht der Vermieter am Feld, bevor er den Knopf
drückt.

Die Arbeit liegt bei den Rechnungen ohne Objekt: sie brauchen eine Zuordnung,
bevor sie in eine Abrechnung gehen. Am Ende der Reihe kamen sie zuletzt oder
gar nicht dran.

Oben gestapelt bleibt das Erledigte im Blick, ohne zu scrollen, und die
zuletzt übernommene Rechnung steht dort, wo man gerade hinsah. Ob das Speichern
geklappt hat, sagt ihre Zeile.

Das Warten kam nicht vom Rechnen, sondern von der Reihenfolge der Anfragen: die
Karte wartete auf das Speichern der vorigen, und die Maske lud eine ganze
Belegliste, um einen Beleg zu finden. Im Hintergrund speichern hat ADR 0404
schon gebaut, für den Fall, dass der Vermieter die Maske verlässt; die
Sammelprüfung nutzt denselben Weg.

## Verworfene Alternativen

**Die Rückfrage nur in der Sammelprüfung weglassen** und in der Einzelmaske
und im Vertragsprüfbildschirm behalten. So gefragt (Frage 22); Lasse:
„eigentlich immer weg“.

**Statt des Fensters ein Satz am Knopf**, etwa „Mit dem Übernehmen bestätigen
Sie auch die gelb markierten Angaben“. Lasse hat ihn nicht verlangt. Nicht
gebaut; ob er kommt, entscheidet Nico an seinen Bildschirmen.

**Erledigtes unten lassen**, wie in #579. Dann steht die zuletzt übernommene
Rechnung am anderen Ende der Seite, und ob sie gespeichert ist, sieht man
nicht.

**Die zuletzt übernommene direkt über der offenen, die übrigen unten** (Lesart
zu Frage 23). Lasse: „nee alle reihen sich oben nacheinander auf“.

**Auf das Speichern warten und nur schneller speichern.** Der Server ist mit
#1226 von 27 auf 12 bis 15 Runden gegangen und liegt im Median bei rund 2 s;
ADR 0443 verlangt für „Speichern und weiter“ höchstens 2 s im 95. Perzentil.
Warten bliebe spürbar, auch wenn der Server weiter schneller wird.

**Alle Karten vorladen.** Die Seite holte bis hierher den Entwurf aller 69
Rechnungen auf einmal, und genau das hielt die erste Karte auf. Vorbereitet
wird nur die nächste.

## Folgen

2026-11-09 `components/__tests__/klar-gelesen-fertig.test.ts` prüft für jeden
Prüfbildschirm, dass die Rückfrage „Sind alle Angaben richtig?“ nicht mehr
dasteht, statt dass sie dasteht.
`components/__tests__/rechnungen-sammelpruefung.test.ts` prüft die Reihenfolge
aus Punkt 2 und die Erledigten oben statt der Reihenfolge aus #579.

2026-11-09 `components/rueckfrage.tsx` bleibt der Baustein für die übrigen
Rückfragen, ohne eigenen Standardsatz.

2026-11-16 Für die Dokumente ohne Objekt gilt statt Punkt 6 ADR 0504,
Punkt 4: sie öffnen im selben Tab, mit „Zurück zu Rechnungen prüfen“.
