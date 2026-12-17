---
id: 0261
titel: Die Rechnung wird aus der Lesung vorbelegt; bei einer Kostenart steht der ganze Rechnungsbetrag darin, und der Absender ist, wer die Forderung stellt
status: ersetzt
datum: 2026-10-02
bereich: produkt
betrifft:
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - lib/server/bestaetigen.ts
  - lib/server/feldabgleich.ts
  - lib/beleg/rechnung-schema.json
  - lib/vertrag.ts
grundlage: []
verwandt: [0015, 0045, 0159, 0173, 0214, 0230, 0254, 0255, 0259, 0260]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-02 hat Lasse acht echte Unterlagen als Rechnungen
hochgeladen (Issue #584, Notiz 11, Befunde B-belege-5 und B10). Die App hatte
jede gelesen, und trotzdem stand auf dem Prüfbildschirm einer Rechnung nichts
davon: Kostenart, Betrag und Zeitraum waren leer. Bei einer Hausgeldabrechnung
wären zwölf Zeilen abzutippen gewesen, deren Wortlaut und Beträge die Lesung
schon kannte.

Am Code nachgesehen: Die Seite füllt das Formular nur aus den bestätigten
Positionen (`kostenposition`), und die gibt es vor der Bestätigung nicht. Die
gelesenen Positionen liegen in `beleg_extraktion.vorschlag.positionen`; weder
der Server noch die Anbindung bilden sie auf das Formular ab. Die Kopfwerte
(Lieferant, Nummer, Datum, Rechnungsbetrag) kommen dagegen an, weil das Lesen
sie in Spalten von `beleg` schreibt.

Eine Entscheidung, ob Positionen aus der Lesung vorbelegt werden dürfen, gibt
es nicht. ADR 0159 (inzwischen durch ADR 0254 ersetzt) hat geregelt, dass jede
Position hereinkommt, und ADR 0254, woher der Schlüssel vorbelegt wird. Über
Kostenart, Betrag und Zeitraum schweigen beide.

Lasse hat am 2026-10-02 entschieden (Entscheidung 6 des Laufs):

- Die gelesene Kostenart, der Betrag und der Zeitraum stehen vorausgefüllt da.
- Eine Kostenart steht allein und trägt den Gesamtbetrag in voller Höhe. Erst
  wenn der Vermieter selbst eine zweite hinzufügt, wird aufgeteilt.
- Ein Bescheid, den ein Versorger im Auftrag der Stadt verschickt, hat als
  Absender die Stadt mit dem Zusatz „(über den Versorger)“.

## Entscheidung

**Der Server legt zu jeder gelesenen Rechnung eine Vorbelegung des Formulars
vor, gebildet aus der Lesung. Kostenart nach der Wortliste, Betrag und Zeitraum
vom Blatt; liest die Lesung höchstens eine Zeile, steht darin der ganze
Rechnungsbetrag. Die Vorbelegung ist ein Vorschlag und bestätigt nichts.**

Im Einzelnen:

1. **Der Server bildet sie, die Oberfläche zeigt sie.** Die Umrechnung der
   gelesenen Beträge in Cent, die Wahl des Betrags und die Kostenart entstehen
   am Server. Die Vorbelegung hat dieselbe Form wie der Entwurf
   (ADR 0255, Punkt 4), damit die Rechnungsseite ein einziges Formular aus
   einer einzigen Form füllt.
2. **Vorrang.** Ist der Beleg bestätigt, gelten seine Positionen. Liegt ein
   Entwurf vor, gilt der Entwurf. Erst wenn beides fehlt, gilt die
   Vorbelegung. Was der Vermieter einmal gespeichert hat, überschreibt keine
   Lesung.
3. **Je gelesener Zeile eine Position**, in der Reihenfolge des Blattes, mit
   dem Wortlaut der Zeile, dem Leistungszeitraum und dem Betrag, wie er auf dem
   Blatt steht. Bei einer Hausgeldabrechnung ist das die Spalte „Ihr Anteil“
   (ADR 0230). Auch Zeilen, die nie umgelegt werden, kommen herein; ob eine
   Zeile umlagefähig ist, sagt ihre Kostenart, nicht die Vorbelegung. Eine
   Heizkostenzeile des Hausgelds kommt ebenfalls herein. Ob sie zählt,
   entscheidet die Abrechnung (ADR 0259).
4. **Die Kostenart kommt aus der Wortliste** (`lib/beleg/zuordnung.ts`,
   ADR 0214), nicht aus einem Modell. Ist die Zeile unbekannt oder mehrdeutig,
   bleibt die Kostenart leer, und die Position trägt den Satz aus ADR 0214,
   Punkt 5. Ein falscher Vorschlag ist schlechter als keiner.
5. **Höchstens eine gelesene Zeile: der ganze Rechnungsbetrag.** Liest die
   Lesung keine oder genau eine Zeile, steht in der einen Position der
   Rechnungsbetrag des Blattes (`bruttobetrag`), nicht der Betrag der Zeile.
   Fehlt der Rechnungsbetrag, gilt der Betrag der Zeile.
6. **Mehrere gelesene Zeilen: jede mit ihrem Betrag.** Der Server gleicht
   nichts an und verteilt keinen Rest. Treffen die Zeilen den Rechnungsbetrag
   nicht, ist das ein Hinweis, wie bisher.
7. **Ohne Lesung, ohne Kosten: keine Vorbelegung.** Ein Beleg, der nicht
   gelesen ist, und eine Art, die nie Kosten trägt (ADR 0040, ADR 0250,
   ADR 0260), bekommt keine. Die Messdienstabrechnung hat ihren eigenen Weg
   über das geprüfte Paket (ADR 0179) und bleibt davon unberührt.
8. **Vorbelegt heißt nicht geprüft.** Zahlen macht weiterhin nur die
   Bestätigung durch den Vermieter (harte Regel 8). Der Feldabgleich
   (ADR 0173) hält bei der Bestätigung die Vorbelegung als vorgeschlagenen
   Wert fest. So wird messbar, wie oft sie stimmt.
9. **Der Absender ist, wer die Forderung stellt.** Das Lesen trägt als
   Lieferanten den Aussteller ein. Verschickt ein Versorger einen Bescheid im
   Auftrag einer Gemeinde, steht dort „<Gemeinde> (über <Versorger>)“. Der
   Fragebogen (`lib/beleg/rechnung-schema.json`) sagt das, und Titel und
   Absender der Seite folgen dem Lieferanten wie bisher.

Wie das Formular aussieht, gehört der Oberfläche (ADR 0053, Ordner
`60-oberflaeche`): die Überschrift in der Einzahl, kein Unterkasten bei einer
Kostenart und das Aufteilen erst nach „Weitere Kostenart“. Diese Entscheidung
legt nur fest, was der Server dafür liefert.

## Begründung

**Abtippen, was schon gelesen ist, prüft nichts.** Wer zwölf Zeilen einer
Hausgeldabrechnung von Hand überträgt, vergleicht nicht. Er schreibt ab, und
die Tippfehler sind seine. Steht die Lesung im Formular, wird aus dem Abtippen
ein Vergleich mit dem Blatt daneben (ADR 0252). Genau das soll die Prüfung
sein.

**Am Server, weil dort die Regeln wohnen.** Die Umrechnung in Cent
(`euroZuCent`, harte Regel 1), die Wortliste (ADR 0214) und die Wahl zwischen
Zeilen- und Rechnungsbetrag sind Regeln. In der Oberfläche stünden sie ein
zweites Mal und liefen auseinander. Die Oberfläche rechnet nie (ADR 0045).

**Bei einer Zeile der Rechnungsbetrag, weil der bezahlt wird.** Liest die
Lesung eine einzige Zeile, ist deren Betrag oft der Nettobetrag oder ein
Teilbetrag. Bei der Wasserrechnung des Testlaufs standen netto 58,93 € auf der
Zeile, bezahlt wurden 63,06 €. Umgelegt wird, was die Rechnung kostet. Bei
mehreren Zeilen gibt es diese eine richtige Zahl nicht, deshalb bleibt dort
jede Zeile, wie sie gelesen wurde.

**Die Form des Entwurfs, weil es dasselbe Formular ist.** Ein zweites Format
hieße zwei Wege, das Formular zu füllen. Einer davon würde vergessen, sobald
die Bestätigung ein Feld dazubekommt (Zusage `EntwurfWieBestaetigung`,
ADR 0255).

**Der Aussteller, weil ihm die Forderung gehört.** Ein Gebührenbescheid ist
eine Forderung der Gemeinde, auch wenn der Versorger ihn druckt und kassiert.
Mit dem Versorger allein stünde im Titel eine Firma, der der Vermieter nichts
schuldet. Mit der Gemeinde allein verlöre er die Stelle, deren Briefkopf er
in der Hand hält.

## Verworfene Alternativen

**Die Oberfläche bildet `beleg.vorschlag` selbst ab.** Das wäre der kürzeste
Weg, denn der Vorschlag kommt schon ungetypt an. Er zöge aber die Umrechnung in
Cent und die Wortliste in die Oberfläche, an einen zweiten Ort.

**Die gelesenen Zeilen gleich als `kostenposition` anlegen, als unbestätigt
markiert.** Dann müsste jeder Leser von `kostenposition` das Merkmal kennen,
und einer, der es nicht kennt, rechnet mit einer Lesung. ADR 0255 hat dasselbe
für den Entwurf verworfen.

**Die Kostenart von einem Modell zuordnen lassen.** Zuordnen dürfte es nach
harter Regel 3. Der Katalog behält aber gerade die mehrdeutigen Namen dem
Vermieter vor, und ein zuversichtliches Modell überginge das (Kopf von
`lib/beleg/zuordnung.ts`).

**Bei einer Zeile den gelesenen Zeilenbetrag nehmen.** Er ist der wörtlichere
Wert, aber oft der falsche, siehe die Wasserrechnung.

**Bei mehreren Zeilen den Rest zum Rechnungsbetrag in die letzte Zeile
legen.** Das sähe vollständig aus und verdeckte genau die Lücke, die ADR 0155
als Lücke der Erfassung sichtbar halten will.

## Folgen

- Der Server liefert die Vorbelegung zum Beleg, in der Form von `Belegentwurf`
  und je Position mit dem Satz aus ADR 0214, wo keine Kostenart vorgeschlagen
  ist. Die Rechnungsseite liest sie, wenn weder Positionen noch Entwurf
  vorliegen. Das ist ein Auftrag an die Oberfläche (Issue #584).
- Der Feldabgleich der Rechnung kennt die Vorbelegung als vorgeschlagenen Wert.
- Der Fragebogen ändert die Beschreibung von `lieferant`. Vor dem
  Zusammenführen wird am Schmutzwasser-Bescheid des Testlaufs gemessen, dass
  der Lieferant als „<Gemeinde> (über <Versorger>)“ gelesen wird, und an einer
  gewöhnlichen Handwerkerrechnung, dass sich dort nichts ändert.
- Gelesene Belege bekommen die Vorbelegung sofort, ohne neues Lesen. Der neue
  Absender kommt erst mit dem nächsten Lesen.
- 2026-10-06: Punkt 7 gilt für die Messdienstabrechnung nicht mehr. Sie wird
  seit ADR 0301 ebenfalls vorbelegt, je Wohnung und Nutzungszeitraum, und
  anders als hier mit dem Schlüssel `externe_abrechnung` (Issue #685).
- 2026-10-07: Punkt 3 gilt für Zeilen eines Abschnitts, den das Blatt nicht
  als umlegbar führt, eingeschränkt: sie kommen herein wie jede andere, aber
  mit dem Schlüssel `nicht_umlagefaehig` vorgeschlagen und als eingeklappt
  gekennzeichnet (ADR 0319, Issue #789). Die Vorbelegung trägt dazu die
  Prüfwerte gegen Zwischensumme und Rechnungsbetrag, gerechnet am Server; der
  offene Punkt zum Hinweis „Die Positionen ergeben …“ ist damit für die
  Vorbelegung beantwortet, für die geänderte Maske nicht.
- 2026-10-13: Der Zusatz „(über …)“ am Absender bleibt gespeichert, wie er
  bestaetigt ist; im Dokument an den Mieter steht er nicht (ADR 0347,
  Punkt 7). Punkt 3 gilt weiter: die Kostenposition bleibt je Zeile der
  Rechnung, zusammengefasst wird erst in der Abrechnung (ADR 0347).

## Offene Punkte

- Der Hinweis „Die Positionen ergeben …, die Rechnung nennt …“ wird heute von
  der Seite selbst addiert (`app/(anwendung)/belege/[id]/page.tsx`). Nach
  ADR 0045 gehört er an den Server, wie die Summe aus Issue #511.
- Ob eine Position, deren Kostenart der Vermieter in der Vorbelegung
  geändert hat, die Wortliste für dieses Haus lehren soll, ist nicht
  entschieden. ADR 0214, Punkt 3 hält Vorschläge bisher nur zur Auswertung
  fest.
