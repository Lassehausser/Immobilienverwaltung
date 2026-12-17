---
id: 0426
titel: Erfasste Verursachung und umbauter Raum bekommen keinen eigenen Umlageschlüssel, das Enum bleibt bei acht Werten
status: entschieden
datum: 2026-10-28
bereich: datenmodell
betrifft:
  - supabase/migrations/0001_initial_schema.sql
  - lib/katalog.ts
  - lib/vertrag.ts
  - lib/abrechnung/umlage.ts
  - docs/fachwissen/verteilerschluessel.md
grundlage:
  - "§ 556a Abs. 1 S. 2 BGB"
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 2 Nr. 8 BetrKV"
  - "BGH, 06.04.2016, VIII ZR 78/15"
verwandt: [0020, 0101, 0127, 0241, 0418]
ersetzt: 0106
geprueft: nein
---

## Kontext

ADR 0106 hat am 2026-09-15 offengehalten, ob das Enum `umlageschluessel` zwei
Maßstäbe aufnimmt, die das Recht kennt und das Schema nicht: die **erfasste
Verursachung** (Müllschleuse oder Identchip, gezählt werden Einwürfe oder
Volumen je Wohnung) und den **umbauten Raum** als Bezugsgröße für den
Grundanteil der Heizkosten. Sie hat den Maßstab aus ADR 0101 übernommen: ein
neuer Wert erst mit einem Beleg aus dem Bestand, nicht mit einer Vermutung.

Am 2026-10-28 ist dieser Beleg gesucht worden. Gelesen wurde nur, an der
Datenbank ist nichts geändert worden.

| Quelle | Umfang | Verursachung erfasst | Heizung nach Raum |
|---|---|---|---|
| Übungsdatenbank, gelesene Aufnahmen | 222 aus 3 Konten, 69 davon mit Müll | 0 | 0 |
| Abrechnungen aus Objego | 24 | 0 | 0 |
| Fremdes Paket einer Hausverwaltung | 13 Wohnungen | 0 | 0 |
| Testdaten, Referenzfälle und Code im Repository | alles | 0 | 0 |

Müll wird im Bestand nach Personen verteilt, in Objego daneben nach
Nutzeinheiten, Miteigentumsanteilen und direkt. Der Gebührenbescheid führt eine
Restmüll- und eine Biotonne für das ganze Haus. Das Wort
„Müllmengenerfassungsanlagen“ steht 13-mal im Bestand, jedes Mal im
abgedruckten Katalog der BetrKV in der Anlage eines Mietvertrags; ein Gerät
steht in keinem Haus. Das fremde Paket zählt „Müllleerungen“ für das Haus und
verteilt sie nach Personen und Tagen.

Bei der Heizung verteilt der Messdienst den Grundanteil nach „m² Nutzfläche“.
Einige Lesungen schreiben dort „m³“ bei denselben Zahlen; das ist ein
Lesefehler und kein Rauminhalt. Der eine Treffer „umbauten Raum“ ist ein
Formularmietvertrag, der die Wahl der HeizkostenV wiedergibt.

Dazu kam eine Recherche, wie die Fälle in der Praxis aussehen.

- **Müllschleusen stehen in Großwohnanlagen der Wohnungswirtschaft.** Die
  genannten Fälle haben 150 bis rund 2.550 Wohnungen je Anlage (GEWOBA in
  Bremen-Vahr, Gartenstadt Farmsen in Hamburg, Laatzen, LEG in Dorsten).
  Der größte Anbieter nannte 2010 über 75.000 betreute Wohneinheiten. Das sind
  Selbstangaben, und sie sind alt.
- **Der Fall vor dem BGH war ein geteilter Schlüssel**, 70 % nach erfasstem
  Volumen mit Mindestmenge und 30 % nach Wohnfläche (VIII ZR 78/15, so
  wiedergegeben vom BBU).
- **Wo die Gemeinde die Schleuse betreibt, rechnet sie mit dem Haushalt
  selbst ab.** Freiburg schickt jedem Haushalt einen eigenen Bescheid mit
  Mindesteinwürfen und Nachberechnung im Folgejahr; über den Vermieter läuft
  das nicht.
- **Ein Identchip an der Tonne zählt Leerungen je Tonne, nicht je Wohnung.**
  Teilen sich die Wohnungen eine Tonne, ist pro Wohnung nichts erfasst. Hat
  jede Wohnung ihre eigene, ist das eine Zuordnung zu genau dieser Wohnung.
- **Der umbaute Raum ist erlaubt und selten.** Ratgeber nennen ihn für
  stark abweichende Raumhöhen, etwa Dach- und Atelierwohnungen. Ein
  Werkzeug, das die Heizkosten selbst rechnet (mietfuchs, Issue #322), hat
  ihn als freiwilligen Wert je Wohnung nachgerüstet, mit dem Vermerk, dass er
  nur wenige Vermieter betrifft.

Quellen der Recherche, nicht anwaltlich geprüft:
bbu.de/beitraege/muellschleuse-verursachungsgerechte-betriebskostenabrechnung,
abfallwirtschaft-freiburg.de (Infoblatt F-GEB-028, Stand 01.01.2025),
bundesbaublatt.de (Bauen im Bestand, Abfallmanagement, 10/2010),
mvwit.de/barkenberg-mietersieg-gegen-muellentsorgungskosten-der-leg,
github.com/speedone/mietfuchs/issues/322, hellohousing.de und
vis.bayern.de zur Heizkostenabrechnung.

## Entscheidung

**Das Enum `umlageschluessel` bleibt bei acht Werten.** Weder `verursachung`
noch `umbauter_raum` kommt dazu, und an der Einheit entsteht kein Feld für den
Rauminhalt.

**Eine erfasste Verursachung wird nicht auf `verbrauch` abgebildet.** Der
Klartext „nach gemessenem Verbrauch“ bleibt dem gemessenen Verbrauch
vorbehalten.

**Was die Frage wieder öffnet, ist ein Fund und keine Vermutung:** ein Haus im
Bestand eines Vermieters, in dem Müll je Wohnung erfasst wird und der
Vermieter die Mengen selbst verteilen muss, oder eine Heizkostenabrechnung,
in der der Vermieter selbst und nach Rauminhalt rechnet. Dann wird neu
entschieden, und dann mit diesem Haus als Beleg.

## Begründung

**Im Bestand steht kein Fall.** Das war der Maßstab aus ADR 0101 und 0106, und
er ist an vier Quellen gemessen: dem eigenen Bestand, Objego, dem Paket einer
fremden Hausverwaltung und dem Repository.

**Die Recherche sagt, warum das so ist, und nicht nur, dass es so ist.**
Müllschleusen kommen dort vor, wo Hunderte bis Tausende Wohnungen an einem
Standplatz hängen. Die Zielgruppe verwaltet ihre Häuser selbst und hat wenige
Wohnungen je Haus. Bei ihr gibt es die drei Lagen, die die Recherche nennt, und
keine davon braucht einen neuen Wert. Eine gemeinsame Tonne erfasst nichts je
Wohnung. Eine Tonne je Wohnung ist eine Zuordnung zu dieser Wohnung. Und wo die
Gemeinde die Schleuse betreibt, rechnet sie am Vermieter vorbei mit dem
Haushalt ab.

**Variante B hätte den gerichtlich entschiedenen Fall nicht einmal
abgedeckt.** Dort lagen 70 % auf dem Volumen und 30 % auf der Fläche. Ein Wert
`verursachung` allein bildet das nicht ab; dazu gehörte ein geteilter
Schlüssel an der Kostenposition, und den hat ADR 0101 aus eigenen Gründen
verworfen. B kostete also eine Migration, beide Textkarten und einen Zweig im
Rechenkern, und der erste echte Fall bräuchte trotzdem noch etwas anderes.

**Der umbaute Raum ist bei der Heizung schon abgedeckt, solange der Messdienst
verteilt.** Das Produkt rechnet die Heizkosten nicht selbst (ADR 0020). Der
Messdienst liefert die Beträge je Wohnung, gleich nach welcher Bezugsgröße er
den Grundanteil verteilt hat, und die Kostenposition trägt sie mit
`externe_abrechnung`. Ein eigener Wert hülfe nur einem Vermieter, der die
Heizkosten ohne Messdienst selbst verteilt, und eine solche Verteilung gibt
es im Produkt heute nicht (ADR 0241, Offene Punkte).

**Ein Feld, das bei fast allen leer bleibt, ist nicht billig.** Es erscheint im
Schema, im Vertrag, in der Einrichtung und in jeder Prüfung auf
Vollständigkeit, und ein leeres Feld neben einem gewählten Schlüssel ist genau
die Zusage ohne Deckung, die ADR 0020 an `externe_abrechnung` beschrieben hat.

## Verworfene Alternativen

**A. Beide Werte, der umbaute Raum mit einem Feld an der Einheit.** Bildet die
Rechtslage vollständig ab und deckt keinen Fall, den es im Bestand gibt. Das
Feld bliebe bei allen Einheiten leer.

**B. Nur `verursachung`.** Siehe oben: ohne geteilten Schlüssel deckt sie nicht
einmal den Fall vor dem BGH. Mit geteiltem Schlüssel wäre es ADR 0101 noch
einmal, ohne neuen Beleg.

**Die erfasste Verursachung auf `verbrauch` abbilden.** So stand es in ADR 0106
als Kandidat C. Es spart nichts, was diese Entscheidung nicht auch spart, und
der Preis ist eine Abrechnung, die gezählte Einwürfe einen gemessenen
Verbrauch nennt.

**Die Frage offen lassen.** Seit ADR 0418 kommen neue offene Fragen als Issue.
Diese hier ist beantwortbar und beantwortet; offen gehalten stünde sie
weiter in jeder Liste der offenen Rechtsfragen, ohne dass jemand etwas tun
kann.

## Folgen

2026-10-28: Am Code ändert sich nichts: keine Migration, keine neuen Typen,
kein Eintrag in `lib/vertrag.ts`, `lib/katalog.ts` oder
`lib/abrechnung/umlage.ts`.

2026-10-28: `docs/fachwissen/verteilerschluessel.md` führt im Abschnitt
„Offene Punkte“ die beiden fehlenden Maßstäbe nicht mehr als offene
Entscheidung, sondern mit Verweis hierher. Die Rechtsaussagen der Datei
bleiben, wie sie sind: die Verursachung ist zwingend, wo erfasst wird; das
Produkt bildet diesen Fall nur nicht ab.

2026-10-28: Bringt ein Vermieter eine Müllschleuse mit, deren Betreiber die
Beträge je Wohnung liefert, trägt die Kostenposition sie wie bei der Heizung
mit `externe_abrechnung`. Liefert der Betreiber nur Mengen, kann das Produkt
den Fall nicht richtig verteilen. Das ist die benannte Lücke, und sie bleibt
benannt.

## Offene Punkte

2026-10-28: Wie ein privater Betreiber einer Müllschleuse dem Vermieter die
Daten übergibt, als Mengen je Haushalt oder als fertige Beträge, hat die
Recherche nicht ergeben. Es entscheidet, ob der Fall aus der dritten Folge
heute schon abbildbar ist.
