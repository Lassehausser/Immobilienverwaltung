---
id: 0267
titel: „prüfen“ steht nur, wo sich etwas ändern lässt, und beide Prüfbildschirme folgen denselben Regeln, auch nach der Übernahme
status: entschieden
datum: 2026-10-04
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - components/klarzeile.tsx
  - components/abgleich-absender.tsx
  - components/abgleich-vermieter.tsx
  - components/kostenartwahl.tsx
  - components/aenderungskarte.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
verwandt: [0098, 0216, 0251, 0256, 0257, 0268]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0251 hat am 2026-10-02 vier Regeln für den Prüfbildschirm des Mietvertrags
festgelegt. Regel 2 lautet: das Feld, „oder Text, wo nichts übernommen wird“,
darunter links die Marke, rechts „Bestätigen“.

Beim Durchgehen am selben Tag und an den beiden folgenden fand der
Projektinhaber Stellen, an denen diese Regel in die Irre führte oder nicht
reichte:

- Die Anschrift stand bei einem vorhandenen Objekt mit „prüfen“ da, ohne Feld.
  Übernommen wird dann die Anschrift des Objekts, der gelesene Wert spielt
  keine Rolle. „Ich kann es nicht bearbeiten, obwohl ich es noch prüfen muss.“
- Nach der Übernahme ließ sich ein bemerkter Fehler nicht mehr berichtigen.
- Die Vorauszahlung Betriebskosten stand klar gelesen als fertige Zeile da.
  Ob Betriebs- und Heizkosten in einem Betrag stehen, fragte niemand.
- Der Prüfbildschirm der alten Betriebskostenabrechnung folgte keiner der
  Regeln: „Sachen sind nicht auf der gleichen Höhe, zu viel Text, die beiden
  Prüfbildschirme sind nicht einheitlich.“ Dort stand „prüfen“ an Flächen und
  Personenzahlen, die sich nirgends ändern ließen. Kein Weg führte durch eine
  Abrechnung, in der zwei Kostenarten dieselbe Bezeichnung trugen.
- „Es darf nicht passieren, dass uns Daten fehlen oder der User nicht durch
  kommt.“ Ein gelesener, aber nicht übernommener Vertrag oder eine solche
  Abrechnung fiel beim Weitergehen still heraus.

## Entscheidung

**Eine Marke steht nur an einer Angabe, die sich auf diesem Bildschirm ändern
lässt.** Das ändert Regel 2 aus ADR 0251. Wird eine Angabe nicht übernommen
oder ist ihr Feld gerade folgenlos, steht sie als Text da, ohne Marke und ohne
„Bestätigen“. Ein Hinweis zu ihr steht hinter dem Info-Knopf. Was sonst
„prüfen“ zeigt, bekommt ein Feld, und sein Wert geht beim Übernehmen mit.

Dazu gilt:

1. **Beide Prüfbildschirme folgen denselben Regeln**, der des Mietvertrags
   und der der alten Betriebskostenabrechnung:
   - fertige Zeile mit Haken und Stift,
   - Feld mit Marke und „Bestätigen“,
   - Angaben paarweise in zwei Spalten,
   - Hinweise hinter dem Info-Knopf,
   - keine Sammelliste, kein „Seite N“.
2. **Nach der Übernahme zeigt der Prüfbildschirm, was gespeichert ist**, mit
   einem Stift zum Berichtigen. Wo der Server die gespeicherten Werte noch
   nicht liefert, steht kein Haken an einem leeren Wert, und die Lücke ist als
   Issue gestellt.
3. **Ein Widerspruch zu den eigenen Angaben fragt im Fenster** (ADR 0251),
   jetzt auch beim Absender der Abrechnung. Es gibt drei Antworten:
   - „Das bin ich oder meine Gesellschaft“, dann wird das Profil angepasst,
   - „Jemand, der für mich schreibt“,
   - „Der Messdienst“, dann geht die Datei zu den Rechnungen.
4. **Eine Angabe, deren Bedeutung der Vermieter festlegt, wird immer
   bestätigt**, auch klar gelesen. Als Erstes die Vorauszahlung
   Betriebskosten, an der die Frage hängt, ob die Heizkosten darin stehen.
5. **Lehnt der Server etwas ab, das der Bildschirm nicht ändern kann, bekommt
   es ein Feld.** Als Erstes die Bezeichnung einer Kostenart, die fehlt oder
   doppelt steht.
6. **„Weiter“ fragt einmal nach, wenn ein gelesenes Dokument noch nicht
   übernommen ist.** Das ist eine Nachfrage, keine Sperre: Kein Dokument ist
   Pflicht.

## Begründung

Eine Marke ist eine Aufforderung. Steht sie, wo sich nichts tun lässt, kann
der Vermieter ihr nicht folgen, und der Bildschirm wird nie fertig.

Zwei Prüfbildschirme mit verschiedenen Regeln lehren den Vermieter zweimal,
was ein Haken, ein gelber Rahmen und „prüfen“ bedeuten. Bei der Abrechnung
war jede Abweichung als Fehler gelesen worden, wie schon beim Vertrag
(ADR 0251).

Ein Bildschirm, der nach der Übernahme gesperrt ist, macht aus einem
bemerkten Fehler einen dauerhaften.

Was der Server ablehnt und der Bildschirm nicht ändern lässt, ist eine
Sackgasse. Dass sie selten ist, macht sie nicht harmlos: Wer sie trifft,
kommt nicht weiter.

Eine Nachfrage beim Weitergehen statt einer Sperre: Ein unvollständiger
Vertrag oder eine falsche Datei darf nicht die Einrichtung aufhalten. Still
herausfallen darf aber nichts.

## Verworfene Alternativen

**Die Marke behalten und die Angabe schreibgeschützt lassen.** Das war der
Zustand, der die Rückmeldung ausgelöst hat.

**Nicht änderbare Angaben ganz weglassen.** Die Anschrift und der Absender
sind Anhaltspunkte, an denen der Vermieter erkennt, ob es das richtige
Dokument ist.

**„Weiter“ sperren, solange ein Dokument offen ist.** Hielte die ganze
Einrichtung an einer Datei fest, die vielleicht gar nicht dazugehört.

**Den Prüfbildschirm der Abrechnung lassen, wie er war.** ADR 0251 ließ das
offen. Er war der Teil der Einrichtung, an dem der Projektinhaber am
2026-10-03 am deutlichsten hängenblieb.

## Folgen

2026-10-04 Gebaut in #603, #620, #623 und #625:
- `components/klarzeile.tsx` trägt `Lesezeile` (Text ohne Marke) neben `Klarzeile`.
- `components/abgleich-vermieter.tsx` stellt `ProfilAusName` für beide Fenster.
- `components/kostenartwahl.tsx` zeigt das Gewählte im Feld statt als Kärtchen.

2026-10-04 Gestellt als Issues an den Kern:
- #621: gespeicherte Werte der Abrechnung nach der Übernahme lesen und die Kostenart berichtigen.
- #622: die Antwort zum Absender am Server speichern.
- #624: Vollständigkeit beim Abschluss am Server prüfen.

2026-10-04 Punkt 4 ist durch ADR 0274 geändert: Die Vorauszahlung
Betriebskosten bleibt offen mit „prüfen“, bestätigt wird sie mit dem
Übernehmen und der Rückfrage, nicht mehr mit einem eigenen Knopf. Ohne Feld
und ohne Marke bleibt es dabei: „prüfen“ steht nur, wo sich etwas ändern
lässt.

2026-10-10 Punkt 4 gilt in der Einrichtung nicht mehr (ADR 0333): Dort wird
die Vorauszahlung Betriebskosten nach ihrer Lesesicherheit markiert wie jede
Angabe, das Häkchen „Betriebs- und Heizkosten in einem Betrag“ bleibt
bedienbar. Auf der Seite eines Dokuments gilt Punkt 4 weiter.

## Offene Punkte

2026-10-04 Nach der Übernahme einer Abrechnung zeigt der Bildschirm das
Gelesene, nicht das Gespeicherte, und berichtigen lässt sich dort nichts. Das
bleibt so, bis #621 erledigt ist.

2026-10-04 Die Antwort „Jemand, der für mich schreibt“ gilt nur, solange die
Seite offen ist (#622).
