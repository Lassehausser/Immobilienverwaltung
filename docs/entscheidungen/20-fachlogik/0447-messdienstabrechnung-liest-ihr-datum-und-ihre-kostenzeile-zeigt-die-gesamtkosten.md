---
id: 0447
titel: Die Messdienstabrechnung liest ihr Ausstellungsdatum als Rechnungsdatum und eine Rechnungsnummer nur, wo eine dasteht; eine Kostenzeile zeigt die Zeile der Gesamtkosten, wenn Wortlaut und Betrag auf den Cent übereinstimmen, sonst hat die Summe keinen Rahmen
status: entschieden
datum: 2026-10-30
bereich: fachlogik
betrifft:
  - lib/beleg/messdienst-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/beschriftung.ts
  - lib/beleg/verarbeitung.ts
  - lib/server/belege.ts
  - lib/belegvorbelegung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0015, 0045, 0056, 0301, 0306, 0355, 0363, 0445]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1407, Testlauf Abrechnung vom 2026-10-28 (Nico). Auf der Prüfseite
einer Messdienstabrechnung fehlen zwei Dinge:

1. **Rechnungsdatum und Rechnungsnummer werden nicht gelesen.** Der
   Fragebogen der Messdienstabrechnung (ADR 0056) fragt im Kopf nur den
   Lieferanten. Die Maske zeigt das Datum als „nicht gelesen“, obwohl es im
   Kopf des Blattes steht („erstellt am 14.09.2026“). Seit #1468 fragt die
   Maske die Nummer beim Messdienst nicht mehr; eine Messdienstabrechnung
   trägt meist keine.
2. **Die Kostenzeilen der Maske haben keinen Rahmen.** Die Position
   „Heizkosten 4.410,35 €“ ist die Summe aller Beträge je Wohnung dieser
   Kostenart (ADR 0301). Als Zahl steht sie nicht unbedingt auf dem Blatt.
   Die Fundstellen des Messdienstes heißen `gesamtkosten.N`,
   `einheitsbetrag.N` und so weiter, nicht `position.N.betrag`. Welche
   Position zu welcher Zeile der Gesamtkosten gehört, kann die Oberfläche
   nicht ableiten, ohne zu rechnen (ADR 0045).

Das Issue begründet das Datum auch mit dem Abflussprinzip: ohne Datum gelte
der Beleg als im Zeitraum. **Das trifft beim Messdienst nicht zu.** Ohne
Zahlungsangabe entscheidet bei Hausgeld und Messdienst der
Abrechnungszeitraum des Blattes, und zwar vor dem Rechnungsdatum
(`lib/abfluss.ts`, Punkt 4, ADR 0355). Die zitierte Stelle gilt nur für ein
ungeprüftes Blatt, bei dem auch kein Zeitraum gelesen ist. Das Datum wird
also gelesen, weil es auf dem Blatt steht und die Maske danach fragt, nicht
weil die Abrechnung es braucht.

Lasse am 2026-10-30 hat zwischen zwei Wegen für die Kostenzeile gewählt:
die Zeile der Gesamtkosten zeigen, wenn Kostenart und Betrag
übereinstimmen, sonst keinen Rahmen an der Summe (Weg A), statt die Zeilen
je Wohnung zu zeigen (Weg B).

## Entscheidung

1. **Der Fragebogen der Messdienstabrechnung fragt im Kopf
   `rechnungsdatum` und `rechnungsnummer`**, jeweils mit Fundstelle.
   - Das Datum ist das Datum, an dem die Abrechnung erstellt oder
     ausgestellt ist („erstellt am“, „Datum“, „Rechnungsdatum“). Nicht der
     Abrechnungszeitraum, nicht ein Ablesedatum und nicht eine Frist.
   - Die Nummer nur, wenn das Blatt eine ausdrücklich als Rechnungsnummer
     beschriftete Nummer trägt. Liegenschafts-, Nutzer-, Kunden-,
     Abrechnungs- und Gerätenummern gehören nicht dorthin. Steht keine da,
     bleibt das Feld leer.
2. **Beides geht in den Kopf des Belegs**, wie beim Fragebogen der
   Rechnung, und wird verankert wie dort: das Datum in der Schreibweise des
   Blattes und nur mit Tag als klar (ADR 0363). Für den Ort des Rahmens
   gelten die Beschriftungen aus ADR 0445: „erstellt“, „Datum“ und „vom“
   beim Datum, „Rechnungsnummer“ bei der Nummer.
3. **Eine fehlende Rechnungsnummer ist kein Mangel.** Kein Befund, keine
   Frage an den Vermieter, kein Pflichtfeld. Ein fehlendes Datum ist in der
   Gegenrechnung ebenfalls kein neuer Befund; ob die Maske es verlangt,
   entscheidet die Maske.
4. **Je Position einer vorbelegten Messdienstabrechnung nennt der Server den
   Schlüssel ihrer Fundstelle** (`fundstelle_schluessel`, etwa
   `gesamtkosten.2`) **genau dann, wenn**
   - die Zeile der Gesamtkosten denselben Wortlaut trägt wie die Kostenart
     der Position, ohne Rücksicht auf Groß- und Kleinschreibung und
     Leerzeichen am Rand, und zwar die erste solche Zeile, wie bei der
     Summenprobe in `pruefeMessdienst`, und
   - ihr Betrag auf den Cent gleich dem Betrag der Position ist.

   Sonst fehlt das Feld, und die Summe bekommt keinen Rahmen. Der Wortlaut
   wird verglichen, nicht gedeutet (ADR 0015). Verglichen wird nur, nicht
   gerechnet: der Betrag der Position ist der, den die Vorbelegung ohnehin
   bildet.
5. **Die Oberfläche schlägt nur nach.** Sie nimmt den Schlüssel und sucht
   ihn in den Fundstellen des Belegs. Fehlt er, zeigt sie keinen Rahmen.

## Begründung

Ein Rahmen sagt „diese Zahl steht hier“. An einer Zeile der Gesamtkosten
ist das nur wahr, wenn dort dieselbe Zahl steht. Fasst das Blatt Heizung und
Warmwasser in einer Zeile zusammen, rundet es anders oder ist es ein
Einzelblatt, dann steht die Summe nirgends. Ein Rahmen wäre dann genau der
falsche Rahmen, den das Issue verbietet.

Dieselbe Zuordnung wie die Summenprobe, weil es dieselbe Frage ist: welche
Zeile der Gesamtkosten gehört zu dieser Kostenart. Eine zweite Regel dafür
könnte der ersten widersprechen.

Die Nummer eng, weil der Messdienst viele Nummern druckt und keine davon
eine Rechnungsnummer ist. Eine falsch gelesene Liegenschaftsnummer im Feld
„Rechnungsnummer“ wäre schlechter als ein leeres Feld.

## Verworfene Alternativen

**Die Zeilen je Wohnung zeigen (Weg B).** Beim Drüberfahren über eine
Position würden alle Beträge dieser Kostenart markiert. Das zeigt mehrere
Stellen für eine Zahl, die selbst nirgends steht. Lasse hat Weg A gewählt.

**Die Fundstellen des Messdienstes zusätzlich unter `position.N.betrag`
führen.** Die Maske bräuchte dann nichts Neues. Die Reihenfolge der
Positionen entsteht aber in der Vorbelegung und nicht in der Lesung. Die
Fundstellen müssten sie nachbilden, und zwei Stellen hielten dieselbe
Reihenfolge.

**Die Zuordnung über die gedeutete Kostenart.** „Heizung“ und „Heizkosten“
fänden sich dann. Die Deutung ist nach ADR 0015 ein Vorschlag mit
Bestätigung und keine Tatsache über das Blatt; ein Rahmen darf nicht an ihr
hängen.

**Die Rechnungsnummer als Pflicht.** Nico in #1407, 2026-10-30: meist steht
keine da.

## Folgen

- Eine Messdienstabrechnung, die vor dieser Entscheidung gelesen wurde, hat
  weder Datum noch Nummer in der Lesung. Erst eine neue Lesung bringt sie.
  Der Schlüssel an der Position braucht keine neue Lesung; er entsteht aus
  den Gesamtkosten, die schon gelesen sind.
- In welches Jahr eine Messdienstabrechnung fällt, ändert sich nicht (siehe
  Kontext).
- Die Anzeige zieht Nico nach: den Rahmen an der Kostenzeile über
  `fundstelle_schluessel` und das Zurücknehmen der Marke „nicht gelesen“ am
  Datum.

## Offene Punkte

- Von Claude getroffen, zur Bestätigung: die enge Abgrenzung der
  Rechnungsnummer (Punkt 1), die erste Zeile gleichen Wortlauts bei zwei
  gleich lautenden Zeilen (Punkt 4) und der Feldname
  `fundstelle_schluessel`, wie im Issue vorgeschlagen.
- Ob die Maske beim Messdienst das Datum überhaupt verlangen soll, da es die
  Abrechnung nicht braucht: nicht entschieden.
- An einer echten Messdienstabrechnung nicht nachgemessen; die Fälle in den
  Tests sind nachgebaut.
