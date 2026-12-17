---
id: 0174
titel: Die Heizungsart wird in der Einrichtung verlangt
status: ersetzt
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/feld.tsx
verwandt: [0149, 0166, 0170]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0170 hat Wohnfläche und Personenzahl in der Einrichtung zur Pflicht
gemacht und dabei einen offenen Punkt hinterlassen: die Heizungsart wird vom
Abschluss beanstandet, aber von keinem Schritt verlangt.

Der Grund dafür steht in ADR 0149 und ist gut: die Angabe steht in keinem
Mietvertrag, sie war früher vorbelegt **und** Pflicht zugleich, und wer
durchklickte, hatte hinterher eine Gasheizung im Bestand, die er nie gewählt
hatte. Die Antwort damals war, die Pflicht zu streichen und die leere Spalte
zu erlauben.

Seit ADR 0166 wird die Frage nur noch an einer Stelle gestellt — im
Objektformular. Aus dem Prüfbildschirm ist sie entfallen, weil sie zum Objekt
gehört und nicht zum Vertrag. Damit gilt: wird sie dort nicht verlangt, wird
sie nirgends verlangt, und der Vermieter erfährt es am Ende.

Entscheidung des Projektinhabers vom 2026-09-22: „Heizungsart auch Pflicht
machen."

## Entscheidung

**Die Heizungsart ist Pflichtfeld im Schritt „Objekt" — aber eine Ebene
tiefer als die Anschrift.**

`PFLICHTFELDER` bleibt genau die Anschrift. Daneben steht
`fehlendeEinrichtungspflicht`, das die Anschrift **und** die Heizungsart
verlangt; die beiden Einrichtungsseiten benutzen dieses. Der Fehlertext lautet
„Ohne sie ist offen, ob Heizkosten umzulegen sind."

**Die erste Zeile der Liste heißt „Bitte wählen" statt „Weiß ich noch
nicht".** Der Unterschied zwischen leer und „Keine gemeinsame Heizung" bleibt
— nur das zweite ist eine Aussage, wie in ADR 0149 festgelegt.

**`Liste` bekommt einen Fehlertext**, wie ihn `Feld` längst hat: rot unter dem
Bedienelement, mit `aria-invalid` und `aria-describedby`, und er verdrängt die
Hilfszeile.

**ADR 0149 bleibt unberührt.** `null` ist in der Spalte weiter erlaubt und
heißt weiter „noch nicht gewählt". Verschärft ist der geführte Ablauf.

## Begründung

**Zwei Ebenen, weil es zwei Aussagen sind.** `PFLICHTFELDER` ist ein
Datenvertrag: „die Pflichtfelder der Maske sind die des Servers", seit
ADR 0123, und `tests/objektformular.test.ts` hält ihn fest. Die Heizungsart
dort hineinzuschreiben hätte den Vertrag gebrochen und einen Test in fremdem
Eigentum rot gemacht — für eine Aussage, die gar nicht über den Server handelt.
`fehlendeEinrichtungspflicht` ist die Absprache über den geführten Ablauf.
Dasselbe Muster wie bei der Wohnfläche in ADR 0170.

**Die Sorge von ADR 0149 war die Vorbelegung, nicht die Pflicht.** Der Schaden
entstand, weil ein Wert dastand, den niemand gewählt hatte, und die Pflicht
ihn durchwinkte. Eine Pflicht **ohne** Vorbelegung hat diesen Fehler nicht:
sie verlangt eine Wahl und rät nicht.

**„Weiß ich noch nicht" wäre jetzt ein falsches Angebot.** Wer es wählt, kommt
nicht weiter. Eine Zeile, die einen Ausweg verspricht und keinen hat, ist
schlechter als eine, die sagt, was zu tun ist.

**Eine Frage, die nirgends verlangt wird, wird am Ende verlangt.** Genau das
war der Zustand, den ADR 0170 für zwei andere Angaben beendet hat. Die dritte
denselben Weg gehen zu lassen wäre inkonsequent.

## Verworfene Alternativen

**Sie im Prüfbildschirm wieder mitfragen.** ADR 0166 hat sie dort mit Grund
entfernt: sie gehört zum Objekt und würde bei vier Verträgen desselben Hauses
viermal gestellt.

**Sie am Abschluss stehen lassen und die Schritte lassen.** Der Vermieter
müsste dann zwei Schritte zurück für eine Angabe, die er beim Beschreiben des
Objekts in einem Zug beantwortet hätte.

**Die Heizungsart in `PFLICHTFELDER` aufnehmen.** Der erste Versuch, und er
hat vier Testfälle in `tests/objektformular.test.ts` rot gemacht — zu Recht:
dort steht die Zusicherung, dass Maske und Server dieselben Pflichtfelder
haben. Die Datei liegt außerdem in fremdem Eigentum. Der Test hatte recht, die
Änderung war an der falschen Ebene.

**ADR 0149 ablösen.** Sie hat in ihrer Sache recht: die Spalte darf leer sein,
und die Vorbelegung war der Fehler. Geändert ist nur, was der geführte Ablauf
verlangt.

## Folgen

- `Pflichtfeld` bleibt `Adressfeld`; neu ist `Einrichtungspflichtfeld`.
  `tests/objektformular.test.ts` ist unberührt und grün — die Zusicherung, die
  er schützt, gilt weiter.
- Beide Einrichtungsseiten (`/einrichtung/objekt` und
  `/einrichtung/upload/objekte`) rufen jetzt `fehlendeEinrichtungspflicht`;
  der Sprung ins erste offene Feld findet damit auch die Heizungsart.
- `Liste` trägt jetzt `fehler`. Alle übrigen Listen im Produkt sind unberührt;
  wer eine rot machen will, hat das Mittel.
- Ein Objekt aus der Vertragsübernahme entsteht weiter ohne Heizungsart
  (ADR 0166). Der Schritt „Objekt" verlangt sie danach.
- **2026-09-23:** Ersetzt durch ADR 0184. Die Heizungsart steht auf der
  Heizkostenabrechnung und wird seit ADR 0179 von dort vorgeschlagen; die
  Pflicht im Schritt „Objekt" ist entfallen (Issue #353).

## Offene Punkte

- **2026-09-22:** Der Verbrauchsanteil bleibt frei (ADR 0128) und wird auch
  vom Abschluss nicht beanstandet. Das ist absichtlich so und hier nicht
  angetastet.
