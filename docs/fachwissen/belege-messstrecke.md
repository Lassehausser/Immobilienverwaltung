# Messstrecke der Belegextraktion

Stand 2026-09-01. Noch nicht gelaufen: es liegen keine Belege vor.

Wie gut liest das Modell die eigenen Rechnungen? Diese Datei hält das Verfahren
und das Ergebnis fest. Sie ist die Grundlage, auf der ADR 0036 die Anbieterwahl
später bestätigt oder verwirft.

Das Muster stammt von `referenzfaelle.md`: erst von Hand notieren, dann die
Maschine dagegenhalten. Eine Abweichung ist ein Befund und keine Toleranz.
Entweder liest das Modell falsch, oder der Sollwert stimmt nicht. Beides will
angesehen werden.

## Was gemessen wird und was nicht

**Nur Rechnungen.** Keine Mietverträge. Eine Handwerkerrechnung trägt
Firmendaten, ein Mietvertrag trägt Namen, Unterschrift und oft eine
Bankverbindung. ADR 0016 Stufe A schließt hochgeladene Verträge ausdrücklich
aus; Verträge kommen erst dazu, wenn die Ablage steht und der Anbieter
feststeht.

**Zehn bis fünfzehn Belege**, gemischt aus den drei Eingangswegen, damit die
Auswertung sagen kann, welcher davon Mühe macht:

| Quelle | Was das ist |
|---|---|
| `foto` | mit dem Handy abfotografiert, schräg, mit Schatten, wie im Alltag |
| `scan` | über den Drucker eingescannt, gerade und sauber |
| `digital` | als PDF zugeschickt, mit Textebene |

Belege mit mehreren Kostenarten auf einer Rechnung gehören ausdrücklich dazu,
etwa eine Stadtwerkerechnung mit Wasser, Entwässerung und Grundgebühr. Nach
`docs/schema-README.md` ist die Aufteilung eines Belegs auf mehrere
Kostenpositionen der Kern des Datenmodells und zugleich der häufigste
Modellierungsfehler in selbstgebauten Werkzeugen. Wenn die Extraktion irgendwo
scheitert, dann hier.

## Wo die Dateien liegen

Unter `testdaten/messstrecke/`, **nicht eingecheckt**. `.gitignore` schließt
`/testdaten/`, `*.pdf` und seit dem 2026-09-01 auch Bilddateien aus.

```
testdaten/messstrecke/
  sollwerte.json
  rechnung-01.jpg
  rechnung-02.pdf
  ...
```

## Format der Sollwertdatei

Von Hand geschrieben, beim Ansehen des Belegs. Nicht aus einer früheren
Modellausgabe übernommen: dann prüfte die Messung sich selbst.

```json
[
  {
    "datei": "rechnung-01.jpg",
    "quelle": "foto",
    "soll": {
      "dokumentart": "rechnung",
      "lieferant": "Stadtwerke Musterstadt GmbH",
      "rechnungsnummer": "2025-004711",
      "rechnungsdatum": "2025-03-14",
      "bruttobetrag": "1.284,90",
      "positionen": [
        {
          "bezeichnung": "Trinkwasser Grundpreis",
          "betrag": "84,00",
          "leistungszeitraum_von": "2024-01-01",
          "leistungszeitraum_bis": "2024-12-31"
        },
        {
          "bezeichnung": "Trinkwasser Verbrauch 412 m³",
          "betrag": "812,40",
          "leistungszeitraum_von": "2024-01-01",
          "leistungszeitraum_bis": "2024-12-31"
        }
      ]
    }
  }
]
```

Beträge stehen als **Zeichenkette**, genau in der Schreibweise des Belegs. Nie
als Zahl. Eine Fließkommazahl ist der eine Weg, auf dem ein Geldbetrag an
AGENTS.md Regel 1 vorbeikäme; verglichen wird über ganze Cent, mit derselben
Funktion `euroZuCent`, die auch die Erfassung benutzt.

Ein Feld, das in `soll` fehlt, wird nicht geprüft. So lässt sich mit den
wichtigen Feldern anfangen und später verfeinern.

## Erst ansehen, dann messen

Der erste Handgriff nach dem Eintragen des Schlüssels braucht noch keine
Sollwerte. Eine Datei hinhalten und zusehen, was zurückkommt:

```bash
npm run messe:belege -- --lies testdaten/messstrecke/rechnung-01.jpg
```

Ausgegeben werden Dokumentart, die gelesenen Felder, die Positionen mit ihrer
Fundstelle, die Anmerkung des Modells und die Gegenrechnung. Nichts wird
bewertet, nichts gespeichert. Hält das Modell das Blatt nicht für eine Rechnung,
sagt es das und liest keine Zahlen.

## Welche Dateiformate durchgehen

Stand 2026-09-01, aus der Anbieterdokumentation.

Mistral nimmt **PDF, PNG, JPEG, TIFF, BMP, GIF, WEBP und AVIF** an, dazu DOCX
und PPTX. Höchstens 50 MB und 1000 Seiten je Datei.

**HEIC nicht** — und genau das fotografiert ein iPhone standardmäßig. Es ist die
einzige Lücke; alles andere, was ein Handy, ein Drucker oder ein Mailanhang
liefert, geht direkt durch. Ein allgemeiner Umwandler ist deshalb nicht nötig,
genau einer schon.

Die Messstrecke wandelt HEIC mit `sips` um, das macOS mitbringt. Das ist eine
Hilfe für die Messung und **nicht der Produktweg**: dort wandelt der Browser vor
dem Upload um, so steht es in ADR 0001. Die Bibliothek dafür ist noch nicht
gewählt, weil nur Safari HEIC von sich aus decodiert.

Die Umwandlung legt eine Kopie neben die Datei und lässt das Original liegen.
Nach ADR 0032 ist der Beleg der Nachweis, und ein Nachweis wird nicht
überschrieben.

**Der Satz „HEIC nicht" ist seit dem 2026-09-02 fraglich und nicht berichtigt.**
Die heutige Formatliste der Anbieterdokumentation führt `.heic` und `.heif`
ausdrücklich auf; eine zweite Seite derselben Dokumentation führt eine kürzere
Liste ohne beide. Die Dokumentation widerspricht sich also. Bis das an einer
echten Datei geprüft ist, bleibt die Umwandlung stehen — sie schadet nicht.
Stimmt die neue Liste, entfällt sie und mit ihr die offene Frage nach einer
Umwandlungsbibliothek für den Browser.

## Ausgangswert der Verankerung, 2026-09-02

Vor der Schemaänderung aus ADR 0042 gemessen, an den 124 bereits abgelegten
Antworten. Kostet nichts und braucht keine Sollwerte: geprüft wird, ob sich ein
gelesener Feldwert im erkannten Text der Seite wiederfinden lässt.

Zu diesem Zeitpunkt fragte das Schema die Fundstelle nur an den Positionen ab.
Gesucht wurde deshalb über den Wert selbst.

| | |
|---|---|
| Rechnungen unter den 124 Aufnahmen | 78 |
| gelesene Felder | 616 |
| davon im Text wiedergefunden | **497, also 80,7 %** |
| gar nicht gelesene Felder | 114 |

Ein Feld, das das Modell nicht gelesen hat, zählt nicht als Fehlschlag. Nicht
gelesen und nicht wiedergefunden sind zwei verschiedene Befunde.

Die 119 Fehlschläge im Einzelnen:

| Feld | Fehlschläge |
|---|---|
| `rechnungsdatum` | 61 |
| `position.betrag` | 20 |
| `nettobetrag` | 14 |
| `bruttobetrag` | 11 |
| `ust_satz` | 7 |
| `lieferant` | 6 |

**Das Rechnungsdatum ist strukturell nicht über den Wert zu finden.** Das Schema
lässt es auf JJJJ-MM-TT umrechnen, auf dem Blatt steht `14.03.2025`. Ohne die
Fundstelle geht das nicht, und genau deshalb fragt das Schema sie seit ADR 0042
auch an den Kopffeldern ab. Ohne das Datum gerechnet liegt die Quote bei 89,5 %.

Ein zweiter Befund aus derselben Messung, der in den Vergleich eingebaut wurde:
**das Modell gibt Beträge ohne Tausenderpunkt zurück**, `1477,46` gegen
`1.477,46` auf dem Blatt. Ohne diesen Schritt fanden zwölf von fünfundzwanzig
Rechnungen ihren eigenen Gesamtbetrag nicht wieder.

## Lauf gegen das neue Schema, 2026-09-02

Gefahren nach ADR 0040, 0042 und 0056, gegen dieselben 124 Aufnahmen, mit
`mistral-ocr-4-1` und Körnung `word`. 124 Modellaufrufe, rund 62 US-Cent. Die
Antworten des vorigen Laufs liegen unter `testdaten/belege/_roh-vor-0042/`.

### Verankerung

Die belastbare Zahl ist die auf dem **festen Schnitt**: nur die Belege, die in
*beiden* Läufen als `rechnung` gelesen wurden. Ohne diese Einschränkung
verglichen sich 78 Rechnungen mit 48, und die Verbesserung wäre zum Teil nur
der Umzug der schwierigen Fälle in neue Fächer.

| | Belege | verankert |
|---|---|---|
| vorher, altes Schema | 46 | 307/372 = **82,5 %** |
| nachher, neues Schema | 46 | 306/338 = **90,5 %** |

**Plus 8,0 Prozentpunkte.** Über alle 124 Aufnahmen gerechnet steigt der Anteil
von 0,580 auf 0,706, und die Zahl der **mehrdeutigen Felder fällt von 1,34 auf
0,41 je Beleg** — eine Fundstelle ist spezifischer als ein bloßer Wert und
trifft deshalb seltener drei Stellen zugleich.

Je Dokumentart im neuen Lauf:

| Art | Aufnahmen | verankert |
|---|---|---|
| `rechnung` | 48 | 88,2 % |
| `leistungsnachweis` | 16 | 91,7 % |
| `versicherungsbeitrag` | 12 | 98,0 % |
| `sonstiges` | 10 | 100 % |
| `eigene_abrechnung` | 9 | 97,1 % |
| `gebuehrenbescheid` | 7 | 100 % |
| `unlesbar` | 6 | — |
| `informationsblatt` | 6 | 100 % |
| `messdienstabrechnung` | 5 | 92,5 % |
| `abschlagsrechnung` | 2 | 91,7 % |
| `eigene_notiz`, `lieferschein`, `mahnung` | je 1 | — |

### Die Dokumentarten treffen

| | vorher | nachher |
|---|---|---|
| `rechnung` | 78 | 48 |
| `sonstiges` | 32 | **10** |
| `unlesbar` | 11 | **6** |

**`sonstiges` ist von 32 auf 10 gefallen und `unlesbar` von 11 auf 6.** Das ist
der eigentliche Beleg dafür, dass die Fächer die Wirklichkeit treffen: 22
Aufnahmen, die vorher „nichts von alledem" waren, haben jetzt eine Art.

Zwei Zahlen stechen heraus. **`eigene_abrechnung`: neun Aufnahmen** — genau die
Zahl, die `belegarten.md` vorhergesagt hat. Fünf davon wurden vorher als
`rechnung` gelesen, mit der eigenen GbR als Lieferant. Aus ihnen entsteht jetzt
keine Kostenzeile mehr. Und **`messdienstabrechnung`: fünf**, davon vier vorher
als `rechnung`.

Die Liste „anzusehen" ist von 118 auf 82 gefallen, weil ein richtig erkanntes
Protokoll oder Sperrfach kein Fall zum Ansehen mehr ist.

### Was dabei schlechter wurde

Sechs Aufnahmen sind von `rechnung` nach `sonstiges` gewandert und eine nach
`unlesbar`. Ob das Verluste sind oder Berichtigungen, ist ohne Sollwerte nicht
zu sagen — es kann beides sein. In der Gegenrichtung sind zwei von `unlesbar`
nach `rechnung` gegangen.

Bei acht Belegen ist der Lieferant anders gelesen worden, meist ausführlicher
(„TGA SÜDWEST" wurde zu „KONZMANN TGA SÜDWEST"). Ein Fall geht in die andere
Richtung: aus „Erika und Max Mustermann GbR · Dieter Beispiel" wurde
„objego", also der Name der Software statt des Absenders.

### Was das nicht sagt

Die Verankerungsquote misst, ob sich ein gelesener Wert im erkannten Text
wiederfindet — **nicht, ob es der richtige Wert ist**. Ein Betrag, der sauber
verankert und trotzdem aus der falschen Zeile gegriffen ist, zählt hier als
Treffer. Dafür braucht es die von Hand notierten Sollwerte, und die gibt es
weiterhin nicht.

## Die Einordnung allein, 2026-09-09

Der offene Punkt aus ADR 0073: trifft die Einordnung ebenso gut, wenn sie nicht
mehr im Rechnungsfragebogen sitzt, sondern als eigener Durchgang läuft?

Die Vermutung, die dagegen sprach, stand in der Entscheidung selbst. Im
zusammengelegten Schema suchte das Modell beim Lesen gleichzeitig nach
Lieferant, Betrag und Positionen — und keinen zu finden ist selbst ein Hinweis
darauf, dass keine Rechnung vorliegt. Ein Durchgang, der nur fragt „was ist
das", verliert diese Nebenbeobachtung.

Gefahren mit `mistral-ocr-4-1` gegen dieselben 124 Aufnahmen, mit
`einordnung-schema.json` und Körnung `page`. 124 Modellaufrufe. Verglichen wird
gegen die abgelegten Antworten des Laufs vom 2026-09-02.

| | |
|---|---|
| Verglichen | 124 |
| Gleich eingeordnet | **99, also 79,8 %** |
| `sonstiges` und `unlesbar` zusammen | **16 → 4** |

| Art | im Verbund | allein |
|---|---|---|
| `rechnung` | 48 | **53** |
| `leistungsnachweis` | 16 | **18** |
| `versicherungsbeitrag` | 12 | 12 |
| `eigene_abrechnung` | 9 | **11** |
| `messdienstabrechnung` | 5 | **8** |
| `gebuehrenbescheid` | 7 | 7 |
| `informationsblatt` | 6 | 5 |
| `abschlagsrechnung` | 2 | 3 |
| `sonstiges` | 10 | **2** |
| `unlesbar` | 6 | **2** |

**Die Vermutung war falsch.** Die Einordnung allein trifft nicht schlechter,
sondern deutlich besser: die beiden unklaren Fächer fallen von sechzehn auf
vier. Gewonnen haben die Fächer, auf die es ankommt. Nur ein einziges Blatt
wandert in die falsche Richtung — IMG_9509, `rechnung` → `unlesbar`.

Zwei Bewegungen wiegen schwerer als ihre Zahl. **Drei zusätzliche
Messdienstpakete**: auf dieser Art stehen nach `belegarten.md` 52 Prozent der
umlagefähigen Jahreskosten, und sie ist die einzige mit einer eigenen
Gegenrechnung. **Zwei zusätzliche `eigene_abrechnung`**: das ist der
Doppelbuchungsschutz aus ADR 0040, und jede nicht erkannte davon ist ein Betrag,
der zweimal in der Abrechnung landet.

### Was diese Zahl nicht sagt

Welche Seite recht hat. Von Hand notierte Sollwerte gibt es weiterhin nicht, und
eine Übereinstimmung von 79,8 Prozent beweist nichts über die Richtigkeit —
beide Läufe können dasselbe falsch gelesen haben.

Belastbar ist nur die Richtung, und sie ist es aus einem Grund: ein Modell, das
seltener „weiß nicht" sagt, könnte auch schlicht mehr raten. Dann müssten die
Zugewinne breit über alle Fächer streuen und gerade auch dort landen, wo sie
nicht hingehören. Sie tun es nicht — `versicherungsbeitrag` und
`gebuehrenbescheid` stehen unverändert, und die Bewegung geht fast vollständig
aus `sonstiges` und `unlesbar` in Fächer mit klaren Merkmalen.

### Die 25 Abweichungen

Aus `sonstiges` heraus, mit der Stelle, an der die Art erkannt wurde:

| Blatt | vorher → nachher | erkannt an |
|---|---|---|
| IMG_9466 | `sonstiges` → `rechnung` | „Mietrechnung" |
| IMG_9467 | `sonstiges` → `rechnung` | „Mietrechnung / Datum" |
| IMG_9545 | `sonstiges` → `rechnung` | „Mietrechnung" |
| IMG_9523 | `sonstiges` → `rechnung` | „Folgenden Beträge führt die EnBW für Sie ab:" |
| IMG_9475 | `sonstiges` → `leistungsnachweis` | „Service-Checkliste" |
| IMG_9508 | `sonstiges` → `eigene_abrechnung` | „Gesamtabrechnung des Gebäudes" |
| IMG_9442 | `sonstiges` → `eigene_abrechnung` | „Kategorie Verwendungszweck \| Miete …" |
| IMG_9554 | `sonstiges` → `informationsblatt` | „Hinweise zur Kündigung" |
| IMG_9454 | `sonstiges` → `informationsblatt` | „Telef. bei ZUBW angerufen 31.08.26" |
| IMG_9465 | `sonstiges` → `rechnung` | „Rechnungen durchst. 1.7.2026 bis 30.6.2027" |

Aus `unlesbar` heraus:

| Blatt | vorher → nachher | erkannt an |
|---|---|---|
| IMG_9474 | `unlesbar` → `leistungsnachweis` | „Unterschrift Monteur / Unterschrift Kunde" |
| IMG_9500 | `unlesbar` → `leistungsnachweis` | „Unterschrift Monteur und Kunde …" |
| IMG_9481 | `unlesbar` → `rechnung` | „Vers. Bes" |
| IMG_9486 | `unlesbar` → `rechnung` | „Elektriker Nero" |
| IMG_9444 | `unlesbar` → `sonstiges` | „Le Lund Max Mustermann GbR" |

Zwischen belegten Fächern, und das sind die, die angesehen gehören:

| Blatt | vorher → nachher | erkannt an |
|---|---|---|
| IMG_9501 | `eigene_abrechnung` → `messdienstabrechnung` | „Rechnung Abrechnung 2023/24" |
| IMG_9504 | `eigene_abrechnung` → `messdienstabrechnung` | „Abrechnung aller Nutzer" |
| IMG_9505 | `leistungsnachweis` → `messdienstabrechnung` | „Information zur Abrechnung aller Nutzer 2024/2025" |
| IMG_9510 | `informationsblatt` → `eigene_abrechnung` | „Übersicht CO₂-Kostenanteile aller Nutzer" |
| IMG_9446 | `informationsblatt` → `eigene_abrechnung` | „Anteilige Lohnkostenabrechnung" |
| IMG_9453 | `informationsblatt` → `sonstiges` | „Ihre anteilige Lohnkostenabrechnung" |
| IMG_9515 | `rechnung` → `abschlagsrechnung` | „Abschlagsübersicht" |
| IMG_9546 | `rechnung` → `messdienstabrechnung` | „Mietrechnung / Datum" |
| IMG_9549 | `messdienstabrechnung` → `rechnung` | „Dienstleistungsrechnung / Datum" |
| IMG_9509 | `rechnung` → `unlesbar` | — |

**IMG_9446 und IMG_9453 tragen fast denselben Text und werden verschieden
eingeordnet**, einmal `eigene_abrechnung` und einmal `sonstiges`. Es sind zwei
Ausfertigungen desselben Anschreibens — „Anteilige Lohnkostenabrechnung" gegen
„Ihre anteilige Lohnkostenabrechnung", darunter derselbe Absatz. Nachgesehen im
erkannten Seitentext beider Antworten; dass es zwei Aufnahmen **desselben
Blattes** wären, ist damit nicht belegt und auch nicht nötig.

Das ist der ehrlichste Befund des Laufs. Zwei fast gleiche Blätter fallen in
zwei verschiedene Fächer, und eines davon ist ein Sperrfach — der Unterschied
entscheidet darüber, ob aus dem Blatt eine Kostenzeile entstehen darf. Keine
Trefferquote zeigt so etwas; sichtbar wird es nur, weil hier zwei Läufe
nebeneinanderstehen.

Nachzumessen mit:

```bash
node scripts/messe-einordnung.mjs testdaten/belege
```

Die Antworten liegen unter `_roh-einordnung/` und werden nicht noch einmal
geholt; ein zweiter Lauf kostet nichts.

## Welche Modellfassung

`mistral-ocr-4-1`, festgenagelt im Skript. Veröffentlicht am 2026-07-16,
allgemein verfügbar seit dem 2026-08-31. Bewusst nicht der Alias
`mistral-ocr-latest`: der zeigt heute auf dieselbe Fassung, verschiebt sich aber
still, sobald Mistral die nächste veröffentlicht. Eine Messung, deren Modell
sich zwischen zwei Läufen ändert, misst nichts. ADR 0032 nennt den Versionswechsel
ausdrücklich den Normalfall und nicht die Ausnahme.

Wird die Fassung gewechselt, gehört das hier mit Datum vermerkt und die Messung
noch einmal gefahren.

## Was der Vergleichslauf ausgibt

```bash
npm run messe:belege
```

Je Beleg die Trefferquote über die geprüften Felder, die Abweichungen im
Einzelnen und die **Gegenrechnung**: addieren sich die gelesenen Positionen auf
den gelesenen Gesamtbetrag? Am Ende die Bilanz, aufgeschlüsselt nach
Eingangsweg, dazu Laufzeit und ein Überschlag der Kosten.

Die Gegenrechnung ist der wichtigere der beiden Werte. Sie braucht keine
Sollwerte und funktioniert später auch im Betrieb, an Belegen, die niemand von
Hand notiert hat. Genau dieses Signal soll `beleg.ocr_konfidenz` tragen: nicht
die Selbstauskunft des Modells, sondern eine Rechnung, die aufgeht oder nicht.
Die Messstrecke sagt vorher, wie oft sie hält.

## Lauf gegen die offiziellen Musterdateien, 2026-09-01

Vor der Messung an eigenen Belegen steht die Prüfung gegen die Musterdateien der
Standards. Sie kostet nichts, braucht kein Modell und deckt genau die Fälle ab,
an die niemand von selbst denkt.

```bash
node scripts/pruefe-musterrechnungen.mjs
```

Quellen, beide nicht eingecheckt (65 MB, `/testdaten/` ist ausgeschlossen):
der [ZUGFeRD-Korpus](https://github.com/ZUGFeRD/corpus) und die
[KoSIT-Testsuite für XRechnung](https://github.com/itplr-kosit/xrechnung-testsuite).
Wie sie in den Ordner kommen, sagt das Skript, wenn sie fehlen.

| Gruppe | gelesen | mit Zeilen im XML |
|---|---|---|
| corpus CII | 27/27 | 27 |
| corpus UBL | 28/28 | 28 |
| corpus FX (ZUGFeRD-PDF) | 26/26 | 26 |
| corpus ZUGFeRDv2 (PDF) | 91/91 | 80 |
| KoSIT business-cases | 72/72 | 72 |
| KoSIT technical-cases | 14/14 | 14 |
| **Gesamt** | **258/258** | **247** |

Gegenrechnung: **242 von 247** gehen auf.

### Was der erste Lauf gefunden hat

Vier Fehler, alle in Code, der gegen selbst gebaute Beispiele grün war. Das ist
der Grund, warum es diesen Abschnitt gibt.

**Der Nutzungsrechte-Vorspann.** Die Musterdateien beginnen mit einem Kommentar
von mehreren tausend Zeichen. Die Erkennung sah nur die ersten 4000 Zeichen an
und traf davon nur den Kommentar. 26 von 27 CII-Rechnungen wurden abgelehnt, und
jedes ZUGFeRD-PDF galt als „verschlossen", obwohl das XML herausgelöst war.

**Die Zeilen sind netto.** Die Gegenrechnung prüfte, ob sich die Zeilen auf den
*Brutto*betrag addieren. Die meisten deutschen Rechnungen weisen die Zeilen netto
aus und schlagen die Steuer am Ende auf: 208 von 247 gingen nicht auf, samt und
sonders um genau die Umsatzsteuer. Der Fehler betraf nicht nur E-Rechnungen,
sondern ebenso den Modellweg.

**Abschläge und Zuschläge auf Belegebene.** Die Kette lautet Zeilensumme minus
Abschläge plus Zuschläge ergibt den Nettobetrag. Ohne sie gingen 37 Rechnungen
nicht auf, alle mit Rabatt, Korrektur oder Teilzahlung.

**Ein Faktor hundert in einem Geldpfad.** Ein Abschlagsbetrag wurde über eine
Zeichenkette zurückverwandelt, und die Ersetzung griff bei Beträgen unter einem
Euro nicht. Aus −0,10 € wurden 10,00 €. Gefunden an einem Rechnungsrabatt in
`EN16931_Rechnungskorrektur.cii.xml`.

Für jeden der vier steht seitdem ein Test in `lib/beleg/__tests__/`.

### Die fünf, die weiterhin nicht aufgehen

| Datei | Warum |
|---|---|
| `not_validating_full_invoice_...ubl.xml` | heißt so, weil sie absichtlich ungültig ist. Wird zu Recht beanstandet |
| `zugferd_2p0_EXTENDED_Kostenrechnung.pdf` | Profil EXTENDED, Zeilensumme 388,55 gegen Netto 403,55 |
| `zugferd_2p0_EXTENDED_Warenrechnung.pdf` | dasselbe, 445,99 gegen 448,99 |
| `zugferd_2p1_EXTENDED_Kostenrechnung.pdf` | dasselbe Dokument in Fassung 2.1 |
| `zugferd_2p1_EXTENDED_Warenrechnung.pdf` | dasselbe |

Nicht behoben, und zwar bewusst. EXTENDED ist das seltenste Profil, und die
Fehlerrichtung ist die sichere: der Beleg bekommt einen Befund „die Zeilensumme
passt zu keinem von beiden" und wird dem Vermieter vorgelegt. Es entsteht keine
stille falsche Zahl. Wenn eine solche Rechnung tatsächlich auftaucht, ist der
Fall hier nachzutragen und nicht vorher zu raten.

Die elf Belege ohne Zeilen im XML sind kein Fehler, sondern die Profile MINIMUM
und BASIC WL. Für sie greift der gemischte Weg aus ADR 0038.

## Ergebnis der Messung an eigenen Belegen

Noch keines. Sobald der erste Lauf vorliegt, gehört hierher eine Tabelle mit
Datum, Modellfassung, Zahl der Belege und Trefferquote je Eingangsweg — und die
Belege, an denen es gescheitert ist, mit dem Grund.

Als Maßstab, ab wann es reicht, ist nichts festgelegt und soll auch nichts
geraten werden. Die Frage ist nicht „wie viel Prozent", sondern: fällt eine
falsch gelesene Zahl bei der Prüfung durch den Vermieter auf? Ein falscher
Lieferantenname fällt auf. Ein um eine Stelle verschobener Betrag, der die
Gegenrechnung trotzdem aufgehen lässt, fällt nicht auf. Solche Fälle wiegen
schwerer als die Quote.

## Grundlage und Prüfstatus

Diese Datei trägt keine Rechtsaussage und deshalb keinen Prüfstatus nach
`README.md`. Sie hält eine Messung fest, keine Norm. Die rechtliche Seite der
Übertragung an einen Anbieter steht in ADR 0036 und ist dort **ungeprüft**.
