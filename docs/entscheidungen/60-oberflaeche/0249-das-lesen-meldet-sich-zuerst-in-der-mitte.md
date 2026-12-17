---
id: 0249
titel: Das Lesen meldet sich zuerst groß in der Mitte und zieht dann nach unten
status: ersetzt
datum: 2026-10-02
bereich: oberflaeche
betrifft:
  - components/leseleiste.tsx
  - app/globals.css
verwandt: [0168, 0212]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0168 wartet kein Knopf mehr auf das Lesen. Was läuft, sagt die
Leseleiste: ein Streifen am unteren Rand, in kleiner Schrift, mit Ring,
Zähler und darunter „Gesucht wird: …" oder dem jüngsten Fund (ADR 0212).

Der Projektinhaber meldete am 2026-10-02 mit einem Bildschirmfoto der Leiste
(„Wird gelesen — 1 von 2", darunter „Kaution: 1.560,00 EUR"), sie solle in
die Mitte und größer sein, damit der Vermieter nicht verwirrt ist und
versteht, was gerade gemacht wird.

Dagegen steht, was ADR 0168 begründet: der Vermieter soll während des Lesens
weiterarbeiten, und das Lesen kann bei mehreren Dokumenten Minuten dauern.
Ein großes Feld, das so lange in der Mitte liegt, verdeckt genau die Felder,
an denen er weiterarbeiten soll, und liest sich wie der Wartebildschirm, den
ADR 0168 abgeschafft hat.

## Entscheidung

**Beginnt ein Lesen, erscheint die Leiste zuerst groß in der Mitte des
Bildschirms und sagt in einem Satz, was passiert und dass man weitermachen
kann. Nach einigen Sekunden zieht sie an den unteren Rand und läuft dort in
der bisherigen Form weiter.**

- In der Mitte: größerer Ring, die Überschrift in Überschriftengröße, darunter
  der Satz „Wir lesen Ihre Dokumente und tragen die Angaben für Sie ein. Sie
  können währenddessen weitermachen." und die Zeile „Gesucht wird" bzw. der
  jüngste Fund wie bisher.
- Sie steht dort sechs Sekunden, solange das Lesen läuft. Endet das Lesen
  früher, geht sie sofort nach unten und zeigt dort die Bilanz.
- Der Wechsel ist eine Bewegung von der Mitte an den Rand, damit der Blick
  ihr folgt und der Vermieter weiß, wo er sie wiederfindet. Bei reduzierter
  Bewegung springt sie.
- Jedes neue Lesen beginnt wieder in der Mitte.
- Auch in der Mitte fängt nur die Scheibe selbst Klicks ab, der Rand um sie
  herum nicht. Es gibt keinen Knopf, der weggeklickt werden muss.

## Begründung

Der Wunsch und ADR 0168 widersprechen sich nur, wenn die Leiste die ganze
Zeit in der Mitte liegt. Verstanden werden muss der Vorgang einmal, am
Anfang; danach genügt es, ihn im Blick zu behalten. Die Mitte erklärt, der
Rand begleitet.

Sechs Sekunden reichen, um Überschrift und Satz zu lesen, und sind kurz
genug, dass niemand darauf wartet, dass sie geht.

Die Bewegung an den Rand ist der eigentliche Hinweis: eine Meldung, die in
der Mitte verschwindet und unten wieder auftaucht, ist für den Blick eine
neue Meldung. Eine, die hinunterzieht, ist dieselbe.

## Verworfene Alternativen

**Die ganze Zeit groß in der Mitte.** Was der Projektinhaber zuerst wörtlich
gewünscht hatte. Verdeckt über die ganze Dauer des Lesens die Mitte der
Seite und nimmt zurück, was ADR 0168 gewonnen hat.

**Unten bleiben, nur größer und mit Erklärsatz.** Verdeckt nichts, wird aber
am unteren Rand leicht übersehen — und übersehen zu werden war der Anlass.

## Folgen

2026-10-02 `components/leseleiste.tsx` kennt zwei Lagen, Mitte und Rand; die
Bewegung dazwischen läuft über `document.startViewTransition`, wo der Browser
sie kennt, sonst springt die Leiste.
