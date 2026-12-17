---
id: 0215
titel: Eine Zeile der alten Abrechnung darf mehreren Kostenarten zugeordnet werden, mit einem Schlüssel für alle und ohne Vorankreuzen
status: ersetzt
datum: 2026-09-28
bereich: fachlogik
betrifft:
  - lib/vertrag.ts
  - lib/server/eigene-abrechnung.ts
  - lib/beleg/praxis.ts
  - lib/umlagepraxis.ts
  - lib/umlagepruefung.ts
grundlage:
verwandt: [0035, 0097, 0098, 0100, 0189, 0192, 0214]
ersetzt:
geprueft: nein
---

## Kontext

Auf alten Betriebskostenabrechnungen stehen Sammelzeilen: „Frisch- und
Abwasser“, „Wasser/Abwasser“, „Siel-/Kanalbenutzungsgebühr“, „Heiz- und
Warmwasserkosten“, „Straßenreinigung und Müllabfuhr“, „Hausmeister/Garten/
Treppe“. Gefunden bei der Messung zu ADR 0214, auf eigenen Blättern und auf
öffentlichen Mustern und Urteilen. Meist hat der Vermieter eine Rechnung mit
Aufteilung bekommen und nur den Gesamtbetrag übernommen.

Beim Übernehmen einer alten Abrechnung (ADR 0098) trägt jede Zeile heute
genau eine Kostenart, `eigene_abrechnung_position.kostenart_id`. Seit ADR 0214
schlägt das System bei einer Sammelzeile keine Kostenart mehr vor, sondern
nennt die Kandidaten. Wählen kann der Vermieter trotzdem nur eine.

Die Folge trifft die Umlagepraxis (ADR 0097). Aus der Zeile entsteht beim
Bestätigen eine Zeile in `umlagepraxis`, also ein gemerkter Schlüssel für
genau die gewählte Kostenart. Die zweite bleibt ohne, und im nächsten Jahr
fehlt dort die Vorbelegung, obwohl der Vermieter den Schlüssel schon einmal
bestätigt hat. Geld geht dabei nicht verloren: aus der alten Abrechnung wird
nichts gebucht.

Gewünscht am 2026-09-28 als Issue #442. Die Festlegungen und die Antworten
auf vier Fragen stammen von Lasse vom selben Tag.

## Entscheidung

**1. Mehrere Kostenarten je Zeile.** Eine Zeile der eigenen Abrechnung trägt
keine, eine oder mehrere Kostenarten. Dieselbe Kostenart steht in einer Zeile
höchstens einmal.

**2. Ein Schlüssel für alle.** Verteilerschlüssel, Grundanteil und Beträge
bleiben an der Zeile. Beim Bestätigen der Praxis entsteht je gewählter
Kostenart eine Zeile in `umlagepraxis`, jede mit dem Schlüssel und dem
Grundanteil der Zeile. Der Betrag wird nicht auf die Kostenarten aufgeteilt.

**3. Nichts ist vorangekreuzt.** Bei einer Sammelzeile liefert der Server die
Kandidaten wie bisher in `kostenart_mehrdeutig` und setzt keine Kostenart.
Angeboten werden die Kandidaten oben, darunter bleibt der ganze Katalog
wählbar. Der Vermieter darf auch Kostenarten wählen, die das System nicht
vorgeschlagen hat.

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

**Warum ein Schlüssel für alle.** Die alte Abrechnung hatte für die Zeile nur
einen. Jeder zweite Schlüssel wäre erfunden und sähe aus wie ein gelesener.

**Warum der Betrag nicht aufgeteilt wird.** Eine Aufteilung stünde auf keinem
Blatt. Aus der alten Abrechnung wird nichts gebucht (ADR 0098), gemerkt wird
nur der Schlüssel, und für den braucht es keinen Betrag je Kostenart.

**Warum nichts vorangekreuzt ist.** Ein gesetzter Haken sieht aus wie eine
Antwort, und wer zwanzig Zeilen durchsieht, bestätigt ihn (ADR 0214). Dass
„Wasser/Abwasser“ beides meint, ist wahrscheinlich, aber nicht sicher: es kann
auch die Zeile eines Vermieters sein, der Regenwasser dazugerechnet hat.

**Warum der ganze Katalog wählbar bleibt.** Die Wortliste kennt nicht jede
Sammelzeile. „Hausmeister/Garten/Treppe“ trifft heute nur einen Teil, und der
Vermieter kennt seine Rechnungen besser als die Liste.

**Warum zwei Zeilen mit verschiedenem Schlüssel nichts vorbelegen.** Jede
Vorbelegung würde eine der beiden Lesarten still verwerfen. Das ist dieselbe
Linie wie bei uneinigen Blättern in `lib/beleg/praxis.ts`: wo keine klare
Antwort steht, steht keine.

**Warum jede Kostenart einzeln geprüft wird.** Die Prüfregeln (ADR 0100) sind
je Kostenart geschrieben. Eine Regel für die Kombination bräuchte eine
Rechtsaussage über Kombinationen, und die gibt es nicht.

**Warum eine Tabelle und keine Liste in einer Spalte.** Nur ein echter
Verweis lässt sich in der Zugriffsregel auf Eigentum prüfen und von der
Datenbank gegen den Katalog halten. Eine Liste von Kennungen in einer Spalte
würde beides verlieren, und `scripts/schema.mjs --pruefe` sähe sie nicht.

**Warum die alte Spalte stehen bleibt.** Die Migration wird vor dem Code
eingespielt. Zeilen, die dazwischen über den alten Weg entstehen, tragen ihre
Kostenart nur dort. Der Rückfall beim Lesen verliert sie nicht.

## Verworfene Alternativen

**Den Betrag auf die Kostenarten verteilen**, nach Rechnung oder nach Anteil.
Siehe Begründung: die Zahl stünde auf keinem Blatt.

**Je Kostenart ein eigener Schlüssel.** Die alte Abrechnung hatte einen.

**Die Kandidaten vorankreuzen.** Siehe Begründung, und ADR 0214.

**Eine Sammelposition im Katalog je Kombination**, wie `versicherung_gesamt`
(ADR 0189). Die Kombinationen sind nicht abzählbar, und die Praxis entstünde
für die Kombination statt für die Kostenarten, nach denen im nächsten Jahr
abgerechnet wird.

**Eine Liste von Kennungen in einer Spalte.** Siehe Begründung.

**Die alte Spalte in derselben Migration entfernen.** Der Code auf `main`
liest und schreibt sie bis zum Zusammenführen.

## Folgen

`AbrechnungPositionEingang` in `lib/vertrag.ts` bekommt `kostenart_codes`, die
Vorlage in `lib/umlagepraxis.ts` bekommt `kostenartCodes`. `uebernimmAbrechnung` schreibt die Zuordnungen in
die neue Tabelle; scheitert das, wird die eigene Abrechnung wie bisher wieder
gelöscht. `praxisvorschlag` liest sie von dort.

`lib/beleg/praxis.ts` fasst die Blätter mit einer Liste von Kostenarten je
Zeile zusammen. `lib/umlagepraxis.ts` bildet die Auffälligkeiten je Kostenart
und belegt eine Zeile nicht vor, deren Kostenart in einer anderen Zeile mit
anderem Schlüssel steht. Den Hinweis gibt die vorhandene Probe
`kostenart_doppelt`, die jetzt jede gewählte Kostenart einer Zeile zählt. Eine
neue Art von Auffälligkeit entsteht nicht; sie bräuchte einen Satz in der
Oberfläche. `lib/umlagepruefung.ts`
beanstandet je Kostenart. `uebernimmPraxis` nimmt eine Kostenart, die mit
gleichem Schlüssel zweimal kommt, einmal.

Nicht berührt: die Vollständigkeitsprüfung in `lib/server/pruefung.ts` und
der Vorwegabzug in `lib/server/vorwegabzug.ts`. Beide lesen die Praxis je
Kostenart, und dort ändert sich nichts.

Der festgehaltene Vorschlag aus ADR 0214 bleibt, wie er ist. Die Messgröße
„Vorschlag und Wahl gehen auseinander“ vergleicht von jetzt an mit der Menge
der gewählten Kostenarten.

Die Mehrfachauswahl auf dem Prüfbildschirm und die Anzeige in der Praxis sind
Sache der Oberfläche. Bis sie steht, bleibt dort die Einfachauswahl, und der
Server nimmt sie weiter an.

- 2026-10-05: Ersetzt durch ADR 0286. Geändert ist nur Punkt 3: bei einer
  Sammelzeile sind die erkannten Kostenarten vorangekreuzt, und die Zeile gilt
  als zugeordnet. Alles Übrige gilt dort unverändert weiter.

## Offene Punkte

- Die Spalte `eigene_abrechnung_position.kostenart_id` wird in einer späteren
  Migration entfernt, sobald der Rückfall nichts mehr findet.
- Ob die Sammelposition `versicherung_gesamt` (ADR 0189) neben der
  Mehrfachauswahl noch gebraucht wird, ist nicht entschieden.
