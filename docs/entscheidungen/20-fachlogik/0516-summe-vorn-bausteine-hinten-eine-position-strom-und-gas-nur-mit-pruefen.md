---
id: 0516
titel: Nennt eine Seite den Rechnungsbetrag in einer Zeile und eine spätere dieselben Kosten aufgeschlüsselt, ist es eine Position mit ihren Bausteinen zum Aufklappen; Strom und Gas ergeben ihre Kostenart nur mit „prüfen“
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/beleg/summe-und-bausteine.ts
  - lib/beleg/seiten.ts
  - lib/beleg/pruefung.ts
  - lib/belegvorbelegung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/beleg/zuordnung.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0088, 0214, 0358, 0475, 0484, 0486]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1726. Die Jahresrechnung eines Stromversorgers, vier Fotos, im Lauf vom
2026-11-15. Seite 1 nennt den Verbrauch in Euro (333,60 € brutto) und den
Rechnungsbetrag, Seite 2 die Zahlungen des Jahres (348,00 €), Seite 3 Grund-
und Verbrauchspreis je Zeitraum netto (zusammen 280,34 €, mit Umsatzsteuer
333,60 €), Seite 4 den neuen Abschlag. Jede Seite für sich war bis auf Seite 2
richtig gelesen.

Die Vereinigung der Seiten (ADR 0088) hängt die Zeilen aller Seiten
aneinander, und die frühere Seite gewinnt. Daraus wurden elf Positionen mit
zusammen 613,94 €: die Summe und daneben ihre zehn Bausteine. Der Nettobetrag
kam von der Zahlungsübersicht auf Seite 2 (292,44 €). Keine Zeile bekam eine
Kostenart, weil „Strom“ in der Wortliste absichtlich fehlte; das Übernehmen
wäre am Server abgewiesen worden.

Am 2026-11-16 hat Lasse entschieden: eine Position „Allgemeinstrom“ über den
Rechnungsbetrag, die Bausteine aufklappbar darunter, „Allgemeinstrom“ nur als
Vorschlag mit „prüfen“, weil Strom auch zu einer Wohnung oder einer
Wärmepumpe gehören kann. Am 2026-11-17 dazu (Fragen 1, 3 und 7): erkannt wird
das an den Beträgen, für jede Rechnung dieser Form, und nicht an der Sparte;
Bausteine verschiedener Kostenarten bleiben getrennt; repariert wird nur die
Vereinigung, nicht das Lesen der Zahlungsseite; Gas bekommt denselben
Vorschlag wie Strom, „Heizung“ mit „prüfen“.

## Entscheidung

1. **Erkannt an den Beträgen.** Vor der Vereinigung eines Schreibens wird das
   Muster gesucht (`summeUndBausteine`): die erste Seite mit Zeilen trägt genau
   eine Zeile, deren Betrag ihr Rechnungsbetrag ist; eine spätere Seite trägt
   mindestens zwei Zeilen mit lesbarem Betrag, denselben Rechnungsbetrag, und
   ihre Zeilen ergeben ihren Netto- oder ihren Rechnungsbetrag. Nur das erste
   Paar zählt. Eine Mietanpassung mit mehreren Schreiben ist nicht betroffen.
2. **Eine Position mit Bausteinen.** Liegt das Muster vor, hängen die Zeilen
   der späteren Seite als Bausteine an der einen Zeile und werden keine
   Positionen. In der Vorbelegung stehen sie als `einzelzeilen` an der
   Position, wie die Zeilen einer Handwerkerrechnung (ADR 0475). Die Maske
   klappt diese schon auf; an der Oberfläche ist nichts zu bauen. Stehen die
   Bausteine netto, trägt jeder seinen Anteil am Rechnungsbetrag, ohne Rest
   verteilt wie bei Netto-Zeilen (ADR 0358, Punkt 6).
3. **Der Nettobetrag kommt von der Seite mit den Bausteinen.** Er geht vor
   der Vereinigung an die erste Seite, wenn diese keinen nennt, und gilt damit
   vor dem einer Seite dazwischen. Wie die Zahlungsseite gelesen wird, bleibt
   unverändert.
4. **Verschiedene Kostenarten bleiben getrennt.** Ergeben die Bausteine über
   die Wortliste mehr als eine Kostenart, etwa Trinkwasser und Schmutzwasser,
   ist es keine Position: die Summenzeile fällt weg, die Bausteine bleiben
   Positionen.
5. **Strom und Gas nur mit „prüfen“.** „Strom“, „Stromverbrauch“,
   „Strombezug“ und „Stromlieferung“ ergeben „Allgemeinstrom“; „Erdgas“,
   „Erdgasverbrauch“, „Erdgaslieferung“, „Gasverbrauch“, „Gaslieferung“ und
   „Gasbezug“ ergeben „Heizung“. Alle stehen unter `kostenart_vorbehalt`
   (ADR 0486): die Zeile trägt „prüfen“ und einen Satz, wofür der Strom oder
   das Gas sein kann (`kostenart_strom_ohne_art`, `kostenart_gas_ohne_art`).
   „Gas“ allein steht nicht in der Liste.

## Begründung

Das Muster ist eine Aussage über Beträge, nicht über Wörter: dieselbe Summe
zweimal, einmal als Zeile, einmal als Aufschlüsselung. So greift es bei jedem
Versorger und jeder Sparte, ohne dass eine Liste von Seitenüberschriften
gepflegt werden muss. Geprüft werden nur Gleichheiten ganzer Cent; gerechnet
wird über `lib/abrechnung/geld.ts`, gedeutet über die Wortliste (Regel 1 und
3).

Die Bedingung ist eng mit Absicht. Eine Rechnung, deren erste Seite zwei
Zeilen trägt, oder deren Folgeseite nicht aufgeht, bleibt wie bisher. Dann
sagt die Summenprobe dem Vermieter, dass etwas nicht stimmt, statt dass hier
still Zeilen verschwinden.

Strom und Gas ohne Vorbehalt wären falsch, sobald der Zähler zu einer Wohnung,
einer Werkstatt oder einer Etagenheizung gehört. Am 2026-11-16 war eine
zweite Stromrechnung mit „Werkstatt“ beschriftet (#1782); dieser Strom trägt
der Vermieter selbst. Klar wird die Kostenart erst über eine zweite Quelle,
etwa eine bestätigte Rechnung desselben Vertrags (#1745) oder die
Abrechnung des Vorjahres (#1744).

Die Gaswörter stehen auf keinem Blatt des Bestands; sie sind aus Lasses
Entscheidung gesetzt, nicht gemessen (ADR 0214). Ein Wort, das falsch trifft,
trägt hier nur einen Vorschlag mit „prüfen“.

## Verworfene Alternativen

**Die Summenzeile verwerfen und die Bausteine als Positionen behalten.** Zehn
Positionen ohne Kostenart für eine einzige Leistung; der Vermieter müsste jede
einzeln zuordnen. Bleibt nur für Bausteine verschiedener Kostenarten (Punkt 4).

**An Seitenüberschriften erkennen** („Ihr Rechnungsbetrag“, „im Detail“).
Jeder Versorger schreibt anders; die Beträge sind bei allen dieselben.

**Die Zahlungsseite anders lesen lassen.** Gehört zum Lesen und ist ein
eigener Schritt (#1782, Punkt 3). Hier genügt, dass die Seite mit den
Bausteinen den Nettobetrag stellt.

**Ein eigenes Feld `bausteine` in der Vorbelegung.** Die Maske hätte ein
neues Aufklappen gebraucht. `einzelzeilen` gibt es schon, mit Netto und
Anteil am Rechnungsbetrag.

## Folgen

- Eine Rechnung dieser Form kommt als eine Position an. Der Vermieter prüft
  die Kostenart und übernimmt mit einem Klick.
- `GeprueftePosition` trägt `bausteine` und `bausteineBasis`. In der
  gespeicherten Lesung bleiben sie erhalten; eine neue Spalte gibt es nicht.
- Die Lesungen von vor dieser Entscheidung ändern sich erst, wenn das
  Dokument neu zusammengefügt wird.

## Offene Punkte

- Die Handschrift „Allgemeinstrom“ auf dem Blatt stützt den Vorschlag noch
  nicht; die Texterkennung las sie als „Allgemeinsam“.
