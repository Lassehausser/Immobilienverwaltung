---
id: 0490
titel: Ein quer fotografiertes Blatt wird nach dem Lesen aus den Kästen seiner Zeilen aufgerichtet, je Seite und in einer eigenen Angabe neben EXIF; Bild und Rahmen drehen mit, und der Vermieter kann die Drehung einer Seite selbst setzen
status: entschieden
datum: 2026-11-11
bereich: betrieb
betrifft:
  - lib/beleg/ausrichtung.ts
  - lib/server/aufrichten.ts
  - lib/server/belege.ts
  - lib/server/blatt.ts
  - lib/server/anzeige.ts
  - lib/server/anzeige-pdf.mjs
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - supabase/migrations/0158_beleg_inhaltsdrehung.sql
  - app/api/belege/[id]/drehung/route.ts
grundlage: []
verwandt: [0057, 0092, 0138, 0187, 0464]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-11-10 standen im Viewer eine Versicherungsrechnung und
eine Zimmereirechnung um 90 Grad gedreht (#1648, Notizen 16 und 18): „Das
Dokument ist um 90 grad falsch gederht im viewer“. Insgesamt standen so 6 von
347 Anzeigebildern des Laufs quer, alle aus einer Fotoserie desselben Ordners,
dazu ein schon entferntes Dokument.

Die Fotos sind quer aufgenommen, und die Datei sagt das richtig: 4032 mal 3024
Bildpunkte, ohne Drehung in EXIF. Schief ist das Blatt im Bild, nicht die
Datei. Gedreht wurde bisher nur nach EXIF (`beleg.ausrichtung`, Migration
0038; die Anzeigefassung eines HEIC richtet libheif selbst auf, ADR 0187,
`giltAlsAufgerichtet`). Der Lesedienst meldet keine Drehung der Seite, nur
ihre Maße.

Gelesen wurde trotzdem gut; nur die Kästen verraten die Drehung. Eine
waagerechte Zeile wie die Rechnungsnummer hat dort einen Kasten von 1,19
breit und 22,62 hoch, also hoch und schmal. `dreheKasten`
(`lib/beleg/ausrichtung.ts`) dreht Kästen schon mit.

Lasse am 2026-11-10: „ja zu deinem Vorschlag“: quer fotografierte Blätter
aufrichten, Sollwert „alle sechs quer fotografierten Blätter stehen in der
Anzeige aufrecht“, und kein anderes der 347 Anzeigebilder wird gedreht.

## Entscheidung

1. **Nach dem Lesen wird die Drehung je Seite aus den Kästen der Lesung
   abgeleitet** (`drehungAusKaesten`): von den einzeiligen Kästen mit
   mindestens acht Zeichen sind mindestens fünf da und mindestens zwei Drittel
   mindestens doppelt so hoch wie breit. Die Richtung kommt aus der
   Reihenfolge der Zeilen: liest der Dienst sie von rechts nach links, steht
   der Kopf rechts, und die Seite wird um 270 Grad gedreht (90 gegen den
   Uhrzeigersinn), von links nach rechts um 90; eine Richtung muss mindestens
   doppelt so oft vorkommen wie die andere. Eine reine Funktion, kein Modell.
2. **Gedreht wird nur eine Seite, die quer angezeigt wird.** Ein hochkant
   fotografiertes Blatt, auf dem eine Tabelle quer gedruckt ist, steht als
   Blatt aufrecht und bleibt so.
3. **Die eigene Drehung der Datei zählt vorher.** Gemessen wird in der Lage,
   in der die Seite heute angezeigt wird: nach EXIF, wo der Browser dreht,
   ungedreht, wo die Anzeigefassung schon aufgerichtet ist. Nichts dreht
   zweimal.
4. **Die Drehung ist eine eigene Angabe am Blatt**, je Seite der Datei:
   `beleg.inhaltsdrehung` (Migration 0158), getrennt von `beleg.ausrichtung`.
   Die Anzeigefassung zeigt die Seite gedreht, und die Rahmen der Fundstellen
   drehen mit: die eigene Drehung und die nach dem Inhalt zusammen. Die
   Drehung steht erst am Blatt, wenn die gedrehte Fassung abgelegt ist; gibt
   es keine, bleiben Bild und Rahmen ungedreht. Eine gedrehte Fassung trägt
   ihre Drehung im Namen, damit nie eine alte, ungedrehte für sie gehalten
   wird. Ein JPEG, PNG oder WebP, das der Browser
   sonst selbst zeigt, bekommt eine Fassung nur, wenn es gedreht ist.
5. **Der Notweg:** liegt die Erkennung daneben, setzt der Vermieter die
   Drehung einer Seite selbst, `PUT /api/belege/[id]/drehung` mit
   `{ seite_in_datei, grad }`; `grad` ist die ganze Drehung dieser Seite, und
   `seite_in_datei` muss eine Seite der Datei sein. Eine von Hand gesetzte
   Drehung bleibt: das nächste Lesen setzt sie nicht neu
   (`beleg.inhaltsdrehung_von_hand`). Die Blattansicht nennt je Seite ihre
   Drehung (`drehung`), damit ein Knopf „Drehen“ die nächste schicken kann.

## Begründung

**Die Kästen sagen es schon.** Ein quer liegendes Blatt hat lauter senkrechte
Zeilen, ein aufrechtes lauter waagerechte; dazwischen gibt es kaum etwas. An
den 345 gelesenen Seiten des Laufs trennt die Regel ohne Ausnahme (Folgen).
Ein zweiter Aufruf beim Anbieter, ein Bildverfahren oder ein Modell kostet
Geld oder eine Abhängigkeit und wüsste nicht mehr.

**Nur quer liegende Seiten**, weil „quer fotografiert“ heißt: das Telefon lag
quer und das Blatt hochkant. Am 2026-11-10 gab es auch den anderen Fall, ein
hochkant fotografiertes Blatt mit einer quer gedruckten Tabelle. Es steht im
Viewer wie das Papier im Ordner; der Befund des Laufs hat es nicht als
gedreht gezählt, und der Sollwert schließt jedes andere Bild aus.

**Eine eigene Spalte und nicht `ausrichtung`.** `ausrichtung` ist EXIF und
sagt, wie die Datei zu drehen ist; für HEIC ist sie fest 1, weil libheif
selbst aufrichtet. Stünde die Drehung nach dem Inhalt dort, wüsste niemand
mehr, ob eine Fassung sie schon enthält. Je Seite und nicht je Datei, weil in
einem PDF eine einzelne Seite quer liegen kann: am 2026-11-10 die dritte
Seite eines Mietvertrags.

**Nach dem Lesen und nicht beim Hochladen**: vorher gibt es keine Kästen. Das
Lesen hat die Bytes der Datei ohnehin im Speicher; die gedrehte Fassung
entsteht daraus ohne zweites Herunterladen.

## Verworfene Alternativen

**Vor dem Lesen aufrichten.** Es gibt vorher nichts, woran die Drehung zu
erkennen wäre, und der Dienst liest das Blatt quer genauso gut.

**Die Drehung in `ausrichtung` schreiben.** Siehe Begründung: zwei Bedeutungen
in einer Spalte, und ein HEIC drehte zweimal.

**Eine Drehung je Datei.** Trifft das PDF mit einer queren Seite nicht.

**Auch auf dem Kopf (180 Grad) erkennen.** Die Reihenfolge der Zeilen sagte es,
aber an einem Blatt auf dem Kopf scheitert schon das Lesen, und im Lauf kam es
nicht vor. Der Notweg nimmt auch 180.

**Nur den Notweg, ohne Erkennung.** Dann dreht jeder Vermieter jedes quer
fotografierte Blatt selbst, sechsmal je Stapel wie am 2026-11-10.

## Folgen

2026-11-11: Gebaut. Die Erkennung in `lib/beleg/ausrichtung.ts`
(`drehungAusKaesten`, `mitDrehung`), angestoßen in `lieseBeleg` nach einer
gelungenen Lesung (`richteAufNachDemLesen`, `lib/server/aufrichten.ts`);
geschrieben wird nur, wenn sich etwas ändert. Die Blattansicht
(`lib/server/blatt.ts`) gibt jeder Seite die eigene Drehung und die nach dem
Inhalt; die Fassungen heißen gedreht `<beleg>-<seite>-d<grad>.webp`
(`anzeigepfad`) und entstehen nach dem Lesen im Hintergrund; erst danach
steht die Drehung am Blatt. Nach der ersten Durchsicht (2026-11-11): die
Drehung von Hand bleibt (`inhaltsdrehung_von_hand`, ebenfalls Migration
0158), der Notweg prüft die Seite gegen die Seitenzahl der Datei und eine
Kennung, und ohne gedrehte Fassung wird nichts gesetzt. Das Aufräumen beim
Entfernen findet die Fassungen über die Kennung des Belegs wie bisher. Der
Notweg protokolliert `beleg.gedreht`.

2026-11-11: **Geprüft an den gesicherten Lesungen vom 2026-11-10**, mit der
echten Funktion über die jüngste Lesung jedes Blattes: 345 gelesene Seiten,
gedreht werden genau sechs, je um 270 Grad: 2f426a27, 2bca0309, 60b75605,
e4884c4c, 2dbec6a2 (je Seite 1) und 3268d6bb (Seite 3). **Sechs von sechs,
kein anderes.** Zwei der 347 Anzeigebilder haben keine Lesung (1dd8b046,
3e1c19d5) und werden nicht gedreht. Nicht gedreht wird auch 8522b8bd, ein
hochkant fotografiertes Blatt mit quer gedruckter Tabelle (Punkt 2): **1 von
186 Blättern** des gesicherten Bestands. Nach dem
Drehen liegen über `dokumentaufbau` und `anteilVon` 235 der 240 Zeilenrahmen
der sechs Seiten waagerecht, die ersten Zeilen 3 bis 6 Prozent unter dem
oberen Rand; drei der Seiten sind mit gedrehtem Anzeigebild und Rahmen
angesehen, die Rahmen liegen auf dem Text.

## Offene Punkte

- 2026-11-11: Blätter, die vor dieser Entscheidung gelesen wurden, richtet erst
  ihr nächstes Lesen auf, oder der Notweg. Im Testbetrieb ist der Bestand
  wegwerfbar; die sechs Blätter vom 2026-11-10 stehen erst nach einem neuen
  Lauf aufrecht.
- 2026-11-11: Den Knopf „Drehen“ im Viewer baut die Oberfläche (Nico).
- 2026-11-11: Dass der Lesedienst ein HEIC in der aufgerichteten Lage liest,
  nimmt `giltAlsAufgerichtet` seit ADR 0187 an; die Erkennung hier baut darauf
  auf. Im gesicherten Bestand vom 2026-11-10 spricht nichts dagegen: von den
  134 übrigen HEIC-Blättern liegen bei 130 die Zeilen überwiegend waagerecht,
  drei haben keine Zeile, eines ist das Blatt mit der quer gedruckten Tabelle.
