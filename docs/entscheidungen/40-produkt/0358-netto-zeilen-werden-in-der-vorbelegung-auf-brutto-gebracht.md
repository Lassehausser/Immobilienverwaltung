---
id: 0358
titel: Die Rechnung wird aus der Lesung vorbelegt; sind ihre Zeilen netto ausgewiesen, bringt der Server sie auf den Rechnungsbetrag, und der Restcent geht an die Zeile mit dem größten abgeschnittenen Bruchteil
status: entschieden
datum: 2026-10-14
bereich: produkt
betrifft:
  - lib/belegvorbelegung.ts
  - lib/abrechnung/geld.ts
  - lib/server/belegentwurf.ts
  - lib/server/bestaetigen.ts
  - lib/server/feldabgleich.ts
  - lib/zeilensumme.ts
  - lib/beleg/rechnung-schema.json
  - lib/vertrag.ts
grundlage: []
verwandt: [0004, 0025, 0045, 0155, 0159, 0173, 0214, 0230, 0255, 0301, 0319, 0347]
ersetzt: 0261
geprueft: entfaellt
---

## Kontext

Am 2026-10-12 hat Lasse die Rechnung des Schornsteinfegers übernommen (Issue
#1039, Punkt 4). Sie führt zwei Leistungen ohne Umsatzsteuer auf, 84,92 € und
32,94 €, und darunter den Rechnungsbetrag mit Umsatzsteuer, 140,25 €. Lasse:
„Keine Mehrwertsteuer enthalten. Und deshalb ist die Summe der aufgeführten
Leistungen nicht die Bruttosumme, auf der Rechnung kriege ich also eine
Fehlermeldung.“

Das Lesen erkennt den Fall: es hält fest, dass die Zeilen netto stehen. Die
Vorbelegung nimmt diese Angabe aber nicht auf. Nach ADR 0261, Punkt 6, steht bei
mehreren Zeilen jede mit ihrem Betrag, „der Server gleicht nichts an und
verteilt keinen Rest“. Übernommen wurden 117,86 €, die Maske meldete eine
Abweichung, der Server nach dem Speichern „Es fehlen 22,39 €“, und in der
Abrechnung fehlten 22,39 € Umsatzsteuer. Die Lücke ließ sich in der Maske nicht
lösen, ohne die Beträge selbst umzurechnen.

Die Begründung von ADR 0261 für Punkt 6 trägt hier nicht. Bei mehreren Zeilen,
die den Rechnungsbetrag verfehlen, gibt es die eine richtige Zahl je Zeile
nicht, und ein angeglichener Rest verdeckte die Lücke, die ADR 0155 sichtbar
halten will. Bei Netto-Zeilen gibt es sie: die Summe ist der Rechnungsbetrag,
und die Zeilen tragen ihn im Verhältnis ihrer Beträge.

Lasse hat am 2026-10-13 entschieden, brutto umzulegen, so wie die Rechnung
kostet („ja“; ob das für den Vermieter gilt, hängt am Vorsteuerabzug, eine
ungeprüfte Rechtsfrage). Im Lauf wurden die Zeilen von Hand auf 101,05 € und
39,20 € gesetzt. Am 2026-10-14, auf die Fragen dazu:

- Der Restcent geht an die Zeile, bei der beim Abschneiden am meisten
  weggefallen ist: „ja“. Aus 84,92 € und 32,94 € werden so 101,05 € und
  39,20 €, Lasses Werte.
- Von Hand getippte Netto-Beträge werden nicht umgerechnet, sondern gemeldet:
  „ja“.

Diese Entscheidung ersetzt ADR 0261. Was dort galt und hier nicht geändert
wird, steht unten noch einmal, mit den Änderungen, die dort unter Folgen
nachgetragen sind (ADR 0301, ADR 0319), damit diese Entscheidung allein gilt
(ADR 0097).

## Entscheidung

**Der Server legt zu jeder gelesenen Rechnung eine Vorbelegung des Formulars
vor, gebildet aus der Lesung. Kostenart nach der Wortliste, Betrag und Zeitraum
vom Blatt; liest die Lesung höchstens eine Zeile, steht darin der ganze
Rechnungsbetrag; stehen die Zeilen netto, ergeben sie zusammen den
Rechnungsbetrag. Die Vorbelegung ist ein Vorschlag und bestätigt nichts.**

Im Einzelnen:

1. **Der Server bildet sie, die Oberfläche zeigt sie.** Die Umrechnung der
   gelesenen Beträge in Cent, die Wahl des Betrags und die Kostenart entstehen
   am Server. Die Vorbelegung hat dieselbe Form wie der Entwurf
   (ADR 0255, Punkt 4).
2. **Vorrang.** Ist der Beleg bestätigt, gelten seine Positionen. Liegt ein
   Entwurf vor, gilt der Entwurf. Erst wenn beides fehlt, gilt die
   Vorbelegung. Was der Vermieter einmal gespeichert hat, überschreibt keine
   Lesung.
3. **Je gelesener Zeile eine Position**, in der Reihenfolge des Blattes, mit
   dem Wortlaut der Zeile, dem Leistungszeitraum und dem Betrag, wie er auf dem
   Blatt steht. Bei einer Hausgeldabrechnung ist das die Spalte „Ihr Anteil“
   (ADR 0230). Auch Zeilen, die nie umgelegt werden, kommen herein; ob eine
   Zeile umlagefähig ist, sagt ihre Kostenart. Zeilen eines Abschnitts, den das
   Blatt nicht als umlegbar führt, kommen mit dem Schlüssel
   `nicht_umlagefaehig` vorgeschlagen und eingeklappt (ADR 0319). Eine
   Heizkostenzeile des Hausgelds kommt ebenfalls herein; ob sie zählt,
   entscheidet die Abrechnung (ADR 0259). Zusammengefasst wird erst in der
   Abrechnung (ADR 0347).
4. **Die Kostenart kommt aus der Wortliste** (ADR 0214), nicht aus einem
   Modell. Ist die Zeile unbekannt oder mehrdeutig, bleibt die Kostenart leer,
   und die Position trägt den Satz aus ADR 0214, Punkt 5.
5. **Höchstens eine gelesene Zeile: der ganze Rechnungsbetrag.** Liest die
   Lesung keine oder genau eine Zeile, steht in der einen Position der
   Rechnungsbetrag des Blattes, nicht der Betrag der Zeile. Fehlt der
   Rechnungsbetrag, gilt der Betrag der Zeile.
6. **Mehrere gelesene Zeilen: jede mit ihrem Betrag, außer sie stehen
   netto.**
   - Stehen die Zeilen, wie sie gelesen sind, mit ihrem Betrag, gleicht der
     Server nichts an und verteilt keinen Rest. Treffen sie den
     Rechnungsbetrag nicht, ist das ein Hinweis, wie bisher.
   - **Hält die Lesung fest, dass die Zeilen ohne Umsatzsteuer stehen, und ist
     der Rechnungsbetrag bekannt,** wird der Rechnungsbetrag im Verhältnis der
     Zeilenbeträge auf die Zeilen verteilt. Jede Zeile bekommt ihren Anteil auf
     ganze Cent abgeschnitten; die Cent, die dann zum Rechnungsbetrag fehlen,
     bekommen der Reihe nach die Zeilen mit dem größten abgeschnittenen
     Bruchteil, je einen Cent, bei Gleichstand die frühere auf dem Blatt. Die
     Zeilen ergeben danach genau den Rechnungsbetrag. Gerechnet wird in
     `lib/abrechnung/geld.ts` (ADR 0004). Der gelesene Netto-Betrag jeder Zeile
     bleibt in der Lesung erhalten.
7. **Ein von Hand getippter Netto-Betrag wird nicht umgerechnet.** Was der
   Vermieter in die Maske schreibt, bleibt stehen. Ergeben seine Zeilen genau
   den Betrag der Rechnung ohne Umsatzsteuer, sagt der Hinweis zur Lücke das,
   statt nur den fehlenden Betrag zu nennen.
8. **Ohne Lesung, ohne Kosten: keine Vorbelegung.** Ein Beleg, der nicht
   gelesen ist, und eine Art, die nie Kosten trägt (ADR 0040, ADR 0250,
   ADR 0260), bekommt keine. Die Messdienstabrechnung wird je Wohnung und
   Nutzungszeitraum vorbelegt, mit dem Schlüssel `externe_abrechnung`
   (ADR 0301).
9. **Vorbelegt heißt nicht geprüft.** Zahlen macht weiterhin nur die
   Bestätigung durch den Vermieter (harte Regel 8). Der Feldabgleich
   (ADR 0173) hält bei der Bestätigung die Vorbelegung als vorgeschlagenen
   Wert fest.
10. **Der Absender ist, wer die Forderung stellt.** Das Lesen trägt als
    Lieferanten den Aussteller ein. Verschickt ein Versorger einen Bescheid im
    Auftrag einer Gemeinde, steht dort „<Gemeinde> (über <Versorger>)“.

Wie das Formular aussieht, gehört der Oberfläche (ADR 0053, Ordner
`60-oberflaeche`). Diese Entscheidung legt nur fest, was der Server dafür
liefert.

## Begründung

Bei Netto-Zeilen gibt es die richtige Zahl: der Vermieter zahlt den
Rechnungsbetrag, und jede Leistung trägt ihren Teil davon. Die Vorbelegung
muss dafür nichts raten. Sie nimmt die Angabe, die das Lesen schon macht, und
erspart dem Vermieter eine Umrechnung, die er sonst von Hand machen müsste,
mit dem Taschenrechner, an einer Stelle, an der jede Division durch den
Rechenkern laufen soll (Regel 1).

Hier kann der Rest nicht beim Vermieter bleiben wie beim Verteilen auf Mieter
(ADR 0025): die Zeilen sind die Rechnung, und eine Rechnung über 140,25 € mit
Zeilen über 140,24 € meldete eine Lücke, die es nicht gibt. Der Cent geht
dorthin, wo beim Abschneiden am meisten weggefallen ist, weil das die Zeile ist,
deren genauer Anteil am nächsten am nächsten Cent liegt. So wird keine Zeile
mehr als einen Cent von ihrem genauen Anteil verschoben, und das Ergebnis hängt
nicht an der Reihenfolge, außer bei Gleichstand. Es trifft auch die Werte, die
Lasse von Hand eingetragen hat.

Ein getippter Betrag bleibt stehen, weil das System nicht wissen kann, ob er
netto gemeint ist. Eine stille Umrechnung dessen, was der Vermieter eben
geschrieben hat, wäre schlimmer als die Lücke, die er sieht.

## Verworfene Alternativen

**Bei Netto-Zeilen den Steuersatz je Zeile aufschlagen.** Genauer, wenn jede
Zeile ihren Satz trägt. Das Blatt nennt ihn oft nur unten, und die Summe der
aufgeschlagenen Zeilen trifft den Rechnungsbetrag nicht immer auf den Cent.
Das Verhältnis der Zeilen trifft ihn immer.

**Den Rest in die letzte oder die größte Zeile legen.** Einfacher. Die letzte
hängt an der Reihenfolge des Blattes, die größte verschiebt im Fall des Laufs
die größere Zeile auf 101,06 € statt 101,05 €.

**Den Rest beim Vermieter lassen, wie in ADR 0025.** Siehe Begründung.

**Auch getippte Netto-Beträge umrechnen.** Siehe Begründung.

**Den Rest bei allen Zeilen angleichen**, auch ohne Netto-Angabe. Verworfen
wie in ADR 0261: es verdeckte die Lücke einer unvollständig gelesenen Rechnung
(ADR 0155).

## Folgen

- `lib/abrechnung/geld.ts` bekommt eine Verteilung ohne Rest nach dem größten
  Bruchteil, ausdrücklich nicht für die Umlage auf Mieter (dort gilt
  ADR 0025). Ihre Tests laufen mit `npm run pruefe:geld`; darunter 14.025 Cent
  im Verhältnis 8.492 : 3.294 mit 10.105 und 3.920 Cent.
- `lib/belegvorbelegung.ts` nimmt die Netto-Angabe der Lesung auf. Die
  Prüfwerte der Vorbelegung gegen Rechnungsbetrag und Zwischensumme gelten mit
  den gebrachten Beträgen.
- Der Hinweis zur Lücke (`lib/zeilensumme.ts`) kennt den Fall „die Zeilen
  ergeben den Betrag ohne Umsatzsteuer“. Wortlaut als Platzhalter
  (ADR 0334).
- Im lokalen Testfall gilt Ablauf C6: Schornsteinfeger übernommen mit
  140,25 € brutto, keine Meldung über die Summe.
- Schon gelesene Rechnungen bekommen die gebrachten Beträge mit der nächsten
  Vorbelegung, ohne neues Lesen, solange weder Entwurf noch Bestätigung
  vorliegt (Punkt 2).
- ADR 0261 steht auf `ersetzt`.

- 2026-10-14: Der Zusatz „(über …)“ am Lieferanten steht nur noch, wenn die
  Fundstelle „im Auftrag“, „namens“ oder „für die Stadt“ trägt; eine
  Dienststelle derselben Stadt, ein Vermittler und eine Web-Adresse gehören
  nicht in den Namen (ADR 0363, Punkt 9). Eine Aufstellung mehrerer Rechnungen
  trägt in der Vorbelegung das Kennzeichen `aufstellung` und weder Nummer noch
  Datum (ADR 0363, Punkt 1).
- 2026-11-09: Punkt 6 gilt nur noch für Rechnungen mit mehreren Gewerken;
  eine Handwerkerrechnung mit einem Gewerk ist eine Position (ADR 0475,
  Punkt 3). Unter jedem gebrachten Betrag steht der Satz zur Umrechnung.

## Offene Punkte

- Ob die Umsatzsteuer für einen Vermieter mit Vorsteuerabzug umlagefähig ist,
  ist Rechtsfrage und ungeprüft.
- Zeilen mit verschiedenen Steuersätzen auf einem Blatt bekommen ihren Anteil
  nach dem Verhältnis der Netto-Beträge, nicht nach ihrem Satz. Ob das
  genügt, ist nicht gemessen.
- Der Hinweis „Die Positionen ergeben …“, den die Maske selbst addiert, gehört
  an den Server (aus ADR 0261 übernommen); für die Vorbelegung ist er
  beantwortet, für die geänderte Maske nicht.
- Ob eine Position, deren Kostenart der Vermieter in der Vorbelegung
  geändert hat, die Wortliste für dieses Haus lehren soll, ist nicht
  entschieden (aus ADR 0261 übernommen).
