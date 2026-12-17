---
id: 0286
titel: Bei einer Sammelzeile sind die erkannten Kostenarten vorangekreuzt, und eine solche Zeile gilt als klar gelesen
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/beleg/zuordnung.ts
  - lib/lesezustand.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0098, 0100, 0214, 0216, 0268, 0279]
ersetzt: [0215]
geprueft: entfaellt
---

## Kontext

ADR 0215 lässt eine Zeile der eigenen Abrechnung mehrere Kostenarten tragen
(Sammelzeile, etwa „Frisch- und Abwasser“ oder „Heizung/Wasser“) und legt in
Punkt 3 fest: „Nichts ist vorangekreuzt.“ Der Server nennt die erkannten
Kandidaten in `kostenart_mehrdeutig` und setzt keine Kostenart.

Am Testlauf vom 2026-10-04 (Issue #656) stand auf der echten Abrechnung eine
solche Zeile, Heizung und Wasser zusammen. Die Wortliste erkannte beide. Weil
nichts gesetzt war, galt die Zeile als offene Wahl. Nach ADR 0216 hielt das
die Übernahme ohne Prüfbildschirm an, und in der Umlage musste der Vermieter
zwei Kostenarten ankreuzen, die das System schon gefunden hatte.

Lasse hat am 2026-10-05 entschieden: bei einer Sammelzeile werden die
erkannten Kostenarten vorangekreuzt, und eine solche Zeile gilt für „sicher
gelesen“ (ADR 0279) als klar.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt deshalb
ADR 0215 und führt ihre übrigen Punkte unverändert mit.

## Entscheidung

**Nennt eine Zeile mehrere Kostenarten, die die Wortliste jede für sich
erkennt, setzt der Server diese Kostenarten. Die Zeile gilt damit als
zugeordnet.**

Punkt 3 von ADR 0215 lautet damit:

**3. Die erkannten Kostenarten sind vorangekreuzt.** Bei einer Sammelzeile
setzt der Server jede Kostenart, die die Wortliste an einer eigenen Stelle der
Zeile erkennt (`kostenart_codes` am Vorschlag). Die Kandidaten stehen wie
bisher auch in `kostenart_mehrdeutig`. Angeboten werden sie oben, darunter
bleibt der ganze Katalog wählbar. Der Vermieter darf abwählen und Kostenarten
wählen, die das System nicht vorgeschlagen hat.

- **Eine Sammelzeile ist mehr als ein mehrdeutiges Wort.** Steht in der Zeile
  ein einzelnes Wort, das bekanntermaßen mehreres meinen kann („Versicherung“,
  „Wartung“), ist das eine offene Wahl und keine Sammelzeile. Dort wird nichts
  vorangekreuzt, wie bisher. Kommt ein solches Wort neben einer erkannten
  Kostenart vor, wird ebenfalls nichts vorangekreuzt: welche seiner Lesarten
  gemeint ist, sagt die Zeile nicht.
- **Für „durchweg klar“ (ADR 0216) und „sicher gelesen“ (ADR 0279) ist eine
  vorangekreuzte Sammelzeile zugeordnet.** Sie hält die Übernahme ohne
  Prüfbildschirm nicht an.

**Weiter gilt aus ADR 0215**, unverändert:

**1. Mehrere Kostenarten je Zeile.** Eine Zeile der eigenen Abrechnung trägt
keine, eine oder mehrere Kostenarten. Dieselbe Kostenart steht in einer Zeile
höchstens einmal.

**2. Ein Schlüssel für alle.** Verteilerschlüssel, Grundanteil und Beträge
bleiben an der Zeile. Beim Bestätigen der Praxis entsteht je gewählter
Kostenart eine Zeile in `umlagepraxis`, jede mit dem Schlüssel und dem
Grundanteil der Zeile. Der Betrag wird nicht auf die Kostenarten aufgeteilt.

**4. Dieselbe Kostenart in zwei Zeilen.** Steht eine Kostenart im selben Haus
und Jahr in zwei Zeilen mit **verschiedenem** Schlüssel oder Grundanteil,
werden beide Zeilen nicht vorbelegt. Der vorhandene Hinweis, dass eine
Kostenart zweimal in der Abrechnung steht, nennt sie, und der Vermieter
entscheidet. Bei gleichem Schlüssel ist nichts zu
entscheiden: beide Zeilen werden vorbelegt, und die Übernahme der Praxis nimmt
die Kostenart einmal. Dieselbe Kostenart zweimal mit verschiedenem Schlüssel
weist die Übernahme wie bisher ab.

**5. Jede Kostenart wird geprüft, als stünde sie allein.** Beanstandung,
„neue Kostenart“ und „Schlüssel gewechselt“ gelten je gewählter Kostenart und
nennen sie. Eine umlagefähige und eine nicht umlagefähige Kostenart dürfen in
einer Zeile stehen; die nicht umlagefähige bekommt ihre gewohnte Warnung, eine
Sonderregel gibt es nicht. Ein geteilter Schlüssel (Grundanteil) ist nur
darstellbar, wenn jede gewählte Kostenart einen Verbrauchsanteil kennt.

**6. Die Einigkeit der Blätter gilt für die ganze Auswahl.** Wo mehrere
Blätter eines Hauses dieselbe Zeile tragen, wird die Menge der gewählten
Kostenarten verglichen, nicht jede einzeln. Sind sich die Blätter uneins, gilt
dieselbe Regel wie bisher bei einer einzelnen Kostenart.

**7. Die Vollständigkeitsprüfung bleibt, wie sie ist.** Sie erwartet jede
Kostenart der Praxis, also bei einer Sammelzeile auch jede gewählte. Wer die
Rechnung im neuen Jahr wieder auf eine Kostenart bucht, bekommt für die andere
die bekannte Warnung und kann sie bestätigen.

**8. Datenmodell.** Die Zuordnung steht in einer eigenen Tabelle
`eigene_abrechnung_position_kostenart`: Zeile, Kostenart, Eigentümer. Die
Zugriffsregel hat die Form aus ADR 0192 und prüft beim Schreiben Zeile und
Kostenart auf Eigentum (ADR 0035). Beide Verweise bekommen einen Index. Die
Migration überträgt jede vorhandene `kostenart_id`. Die Spalte bleibt stehen,
wird vom Code nicht mehr geschrieben und nur noch als Rückfall gelesen, für
Zeilen ohne Eintrag in der neuen Tabelle.

**9. Übergang an der Grenze.** Die Übernahme nimmt die Kostenarten einer Zeile
als Liste `kostenart_codes`. Das bisherige `kostenart_code` bleibt erlaubt und
gilt als Liste mit einem Eintrag. Beides zugleich ist ein Fehler im Rumpf.
Die Vorlage der Praxis liefert die Liste als `kostenartCodes`. Ihr bisheriges
`kostenartCode` bleibt und trägt den Code nur bei genau einer Kostenart, sonst
null.

## Begründung

**Das System hat die Kostenarten schon gefunden.** Die Wortliste erkennt jede
an ihrer eigenen Stelle der Zeile, nachvollziehbar und ohne Modell (Regel 3).
Sie trotzdem nicht zu setzen, verlangt vom Vermieter zwei Haken, deren
Antwort feststeht, und hält eine Übernahme an, die sonst sicher wäre.

**Vorangekreuzt ist nicht bestätigt.** Die Wahl wird wie jede andere
Kostenart einer Zeile in der Umlage bestätigt (ADR 0216, ADR 0268), und dort
lässt sie sich ändern. Aus dem Lesen entsteht damit keine Praxis (ADR 0097).

**Ein mehrdeutiges Wort bleibt eine Frage.** ADR 0214 hat gemessen, dass
Wörter wie „Versicherung“ mehreres meinen. Dort ist die Zeile nicht mehreres
zugleich, sondern eines, von dem nicht feststeht, welches. Das zu setzen wäre
geraten.

## Verworfene Alternativen

**Weiter nichts vorankreuzen und die Zeile nur für „sicher gelesen“ zählen
lassen.** Dann bliebe die Arbeit in der Umlage, und Vorschlag und Gespeichertes
sagten verschiedenes über dieselbe Zeile.

**Auch die Lesarten eines mehrdeutigen Worts vorankreuzen.** Verworfen, siehe
Begründung.

## Folgen

- 2026-10-05: `sammelzeile()` in `lib/beleg/zuordnung.ts` nennt die erkannten
  Kostenarten einer Sammelzeile, oder keine. Der Abrechnungsvorschlag trägt sie
  je Zeile als `kostenart_codes`. Die Übernahme ohne Prüfbildschirm speichert
  sie (ADR 0279), und `unklaresDerAbrechnung` zählt eine Zeile mit gesetzten
  Kostenarten als zugeordnet.
- 2026-10-05: Die Oberfläche kreuzt `kostenart_codes` vor, statt die Zeile
  leer zu lassen. Das ist Nicos Teil.
- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“). Lasse hat diese Ausnahme für Testlauf-Einreichungen
  festgelegt.

## Offene Punkte

- 2026-10-05: Die offenen Punkte von ADR 0215 gelten weiter.
