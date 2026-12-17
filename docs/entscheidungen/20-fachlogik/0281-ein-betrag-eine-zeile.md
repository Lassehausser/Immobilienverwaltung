---
id: 0281
titel: Ein Mietbetrag, der im gelesenen Text nicht steht, eine Stelle zweimal belegt oder die Summe anderer ist, wird nicht vorbelegt
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/server/vertragsvorschlag.ts
grundlage: []
verwandt: [0083, 0084, 0125, 0155, 0257, 0275]
ersetzt: [0219]
geprueft: entfaellt
---

## Kontext

Am 2026-10-04 hat Lasse die Einrichtung mit echten Unterlagen durchlaufen
(Issue #653). Ein Mietvertrag führt in § 3 eine Tabelle: links die Zeilen
untereinander (Wohnung, Garage/Stellplatz, Einbauküche, Heizkosten-
Vorauszahlung, sonstige Betriebskosten-Vorauszahlungen, zusammen), rechts in
einer eigenen Spalte die Beträge „780.00 € / 160.00 € / 940.00 €“. Gemeint
ist: Miete 780 €, Vorauszahlung 160 € (die Heizung darin), zusammen 940 €.

Gelesen und vorgeschlagen wurden 780 € Kaltmiete, 160 € Vorauszahlung
Betriebskosten, 940 € Vorauszahlung Heizkosten, dieselben 160 € noch einmal
als Garage und eine Gesamtmiete von 1.880 €, die auf keiner Seite steht. Die
Summenprobe meldete den Widerspruch (2.040 gegen 1.880), sagte aber nicht,
welcher Wert falsch war, und der Vorschlag blieb. Wer die Tabelle nicht
nachliest, legt eine Heizkostenvorauszahlung von 940 € an.

Nachgemessen an der abgelegten Verankerung: die 160 € der Vorauszahlung und
die der Garage liegen an **derselben** Stelle, mit derselben Sicherheit
(0,63), und „160.00“ steht im ganzen Dokument genau einmal. Die Ausschnitte
beider Zeilen („b) Garage/Stellplatz 160.00 €“) stehen so nicht auf der
Seite; gefunden hat die Verankerung den Wert über den Rückfall. Die
Gesamtmiete ist gesucht und nicht gefunden.

ADR 0219 regelte beides anders. Punkt 2: ein Betrag trägt keine Stütze im
Ausschnitt und wird weder verworfen noch berichtigt. Punkt 8: derselbe Betrag
aus derselben Stelle ist ein schwerer Befund, der beide Felder nennt, wobei
dieselbe Stelle nur über die Ausschnitte festgestellt wird und nie über den
Wert allein. Hier standen die Ausschnitte nicht auf dem Blatt, also gab es
keinen Befund.

Lasse hat am 2026-10-04 entschieden: eine Gegenprobe — ist ein Wert gleich
der Summe der anderen, ist er die Summe und keine eigene Zeile; ein nicht
verankerter Wert wird nicht vorbelegt; derselbe Betrag aus demselben
Betragsblock in zwei Zeilen: die schwächer verankerte bleibt leer, mit
Befund. Am 2026-10-05 dazu, nach der ersten Durchsicht: bei gleicher Stärke
behält die feste Zeile den Betrag vor der mitvermieteten Sache, von
Betriebs- und Heizkosten behalten die Betriebskosten den Betrag als
gemeinsamen, zwei Sachen bleiben beide stehen; als Summe gilt ein Betrag nur,
wenn die Kaltmiete unter den Summanden ist; und ein Betrag gilt erst als
nicht gefunden, wenn er auch als Zahl nicht im Text steht. Und: steht beim
Betrag von Betriebs- und Heizkosten „je“ oder „jeweils“, behalten beide ihn. Den Sollwert hat er am selben Tag bestätigt: vorgeschlagen 780 € und
160 €, keine Heizkosten, keine Garage, keine 1.880 €.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt deshalb ADR
0219 und führt mit, was von ihr unverändert gilt.

## Entscheidung

**Von den gelesenen Mietbeträgen eines Vertrags wird nicht vorbelegt, was im
gelesenen Text nicht steht, was dieselbe Stelle ein zweites Mal belegt, oder
was die Summe anderer ist. Jedes geleerte Feld bekommt einen Befund.**

Mietbeträge sind Kaltmiete, Vorauszahlung Betriebskosten, Vorauszahlung
Heizkosten und die Beträge der mitvermieteten Sachen. Die Kaution gehört nicht
dazu, die Gesamtmiete nur für die Summenprobe. Geprüft wird beim Vorschlag,
nach festen Regeln und ohne Modell, in dieser Reihenfolge:

**1. Nicht gefunden, nicht vorbelegt.** Ein Mietbetrag, den die Verankerung
beim Lesen gesucht und nicht gefunden hat **und** der auch als Zahl in keiner
Schreibweise im Text der Seiten steht („600 €“, „600,-- €“, „EUR 600.00“ und
„600,00 €“ sind derselbe Betrag; Tausender auch mit geschütztem oder
schmalem Leerzeichen und Apostroph), bleibt leer (leichter Befund
`vertrag_betrag_unverankert`, `nicht_gelesen`, „im gelesenen Text nicht
gefunden“). Eine Gesamtmiete, für die das gilt, zählt nicht in der
Summenprobe. Ohne abgelegte Verankerung oder ohne Text der Seiten wird
nichts geschlossen. Als Geld zählt eine Zahl im Text nur, wenn sie
Nachkommastellen trägt („600,00“, „600,--“) oder eine Währung unmittelbar
davor oder dahinter steht („600 €“, „EUR 600“), und nie, wenn sie Teil eines
Datums ist („16.04.2024“, „16.04.“), vor einer Einheit steht („85 qm“, „4
Zimmer“) oder hinter einer Kennung („Nr. 160“, „§ 3“).

**2. Ein Betrag, eine Zeile.** Tragen zwei Zeilen denselben Betrag, sind beide
an genau derselben Stelle verankert, und steht dieser Betrag im Text des
ganzen Dokuments genau einmal (als ganze Zahl), stammen beide aus derselben
Stelle. Die schwächer verankerte bleibt leer. Bei gleicher Stärke:

- eine feste Zeile (Kaltmiete, Vorauszahlungen) und eine mitvermietete
  Sache: die Sache bleibt leer;
- Betriebs- und Heizkostenvorauszahlung: die Betriebskosten behalten den
  Betrag, die Heizkosten bleiben leer, und der Vorschlag sagt „Betriebs- und
  Heizkosten sind ein gemeinsamer Betrag“ — es sei denn, im Ausschnitt steht
  „jeweils“ als eigenes Wort oder „je“ unmittelbar vor dem Betrag („je
  80,00“, „je € 80“), gleich ob groß oder klein: dann behalten beide den
  Betrag, nicht gemeinsam, nur mit Befund. „je Monat“, „je Wohnung“, „je
  nach“, „je qm“ zählen nicht;
- jedes andere Paar (zwei Sachen, oder etwa Kaltmiete und Vorauszahlung):
  beide bleiben stehen, nur mit Befund.

Der Befund (`vertrag_betrag_doppelt`, schwer) hängt an jeder geleerten
Zeile; ist eine Sache geleert, die im Vorschlag dann nicht mehr steht, auch an
der Zeile, die den Betrag behält. Steht der Betrag zweimal im Dokument, sind
es zwei Zeilen, und es bleibt beim Befund aus Punkt 8 von ADR 0219.

**3. Die Summe ist keine Zeile.** Ist ein Mietbetrag genau (in Cent) die
Summe der Kaltmiete (über null) und eines oder mehrerer anderer Mietbeträge,
ist er die Gesamtmiete und bleibt leer (leichter Befund
`vertrag_betrag_ist_summe`, `werte_widersprechen`). Eine geleerte Zeile ist
kein Summand mehr, eine Leerung zieht also keine weitere nach sich. Eine
Einmalzahlung (ADR 0257) ist weder Summe noch Summand. Steht keine
Gesamtmiete auf dem Blatt, rechnet die Summenprobe mit der Summe.

**Weiter gilt aus ADR 0219**, unverändert:

- **Ein Wert braucht eine Stütze auf dem Blatt** (Punkt 1), wo die
  Schreibweise sicher zu vergleichen ist: Postleitzahl und Hausnummer im
  Ausschnitt der Anschrift, IBAN, E-Mail, Telefon. Eine Zahl steht nur als
  ganze Zahl da.
- **Ein Datum trägt diese Stütze nicht** (Punkt 2). Ein Datum, dessen
  Ausschnitt kein passendes enthält, wird zur Prüfung vorgelegt und weder
  verworfen noch berichtigt. Für Beträge gilt das ebenso, soweit es um den
  eigenen Ausschnitt geht; was gar nicht auf dem Blatt steht, regelt Punkt 1
  oben.
- **Ein Hinweis sagt nur, was festgestellt ist** (Punkt 3).
- **Eine Personenzahl nur mit eigener Fundstelle** (Punkt 4).
- **Die Anmerkung des Modells ist beim Vertrag ein leichter Befund** (Punkt 5).
- **Die Befristung ist eine eigene Angabe** (Punkt 6).
- **Die Währung ist eine eigene Angabe**, die Zeichen an den Mietbeträgen
  entscheiden, und die Kaution wird für sich beurteilt (Punkt 7).
- **Derselbe Betrag aus derselben Stelle, festgestellt über die Ausschnitte,
  ist ein schwerer Befund, der beide Felder nennt** (Punkt 8), wo Punkt 2
  oben nicht greift. Ausgenommen die Gesamtmiete als einziger anderer Betrag.
  Die Summenprobe nennt jeden Summanden, und „in einem Betrag“ gilt auch am
  Vordruck ohne Heizkostenzeile mit angekreuzter Zentralheizung.
- **Der Rahmen liegt am Wert** (Punkt 9).
- **Ein zweites Schreiben in einer Datei wird genannt, nicht getrennt**
  (Punkt 10).
- **Die Proben tragen eine Kennung und eine Herkunft nach ADR 0155**
  (Punkt 11).

## Begründung

**Ein Betrag, der nirgends steht, ist nicht gelesen.** Das ist der Gedanke von
ADR 0219, zu Ende gedacht. Punkt 2 dort nahm Beträge von der Stütze aus, weil
ihre Schreibweisen zu viele sind, um sie am eigenen Ausschnitt zu prüfen. Das
gilt weiter. Ein Betrag, den die Verankerung weder über den Ausschnitt noch
über den Wert selbst irgendwo findet und der auch als Zahl nicht im Text
steht, ist aber kein Fall verschiedener Schreibweisen, sondern einer, den das Modell gebildet hat — im Lauf eine
Gesamtmiete als Summe seiner eigenen falschen Zeilen.

**Der Wert allein ist eine Stütze, wenn er genau einmal dasteht.** ADR 0219
schloss die Suche nach dem Wert aus, weil zwei echte Zeilen mit „80,00“ beim
Suchen dieselbe Stelle ergeben. Steht der Wert im ganzen Dokument genau
einmal, gibt es diese zweite Zeile nicht: zwei Felder mit diesem Betrag
können nur von derselben Stelle stammen.

**Warum bei Gleichstand eine feste Regel.** Zwei Felder an derselben Stelle
haben immer dieselbe Sicherheit, weil sie an der Stelle hängt; die
„schwächer verankerte“ entscheidet in diesem Fall nie. Im Lauf vom
2026-10-04 war die Garage falsch, und im Fall vom 2026-09-29 (dieselbe 50,00
als Vorauszahlung und als sonstige Miete) war es laut dem Kommentar in
`summenprobe` die sonstige Miete. Eine Vorauszahlung steht auf fast jedem
Vertrag, eine mitvermietete Sache nicht. Ein Betrag, der zugleich als
Betriebs- und als Heizkostenvorauszahlung gelesen ist, ist meist die
gemeinsame Vorauszahlung, die der Vordruck in einer Zeile führt; dafür gibt es
das Kästchen „gemeinsamer Betrag“ (Issue #215). Für zwei Sachen oder
Kaltmiete und Vorauszahlung gibt es keine solche Lesart; dort entscheidet der
Vermieter am Blatt.

**Warum erst als Zahl gesucht wird.** Die Verankerung sucht Zeichen: „600,00
EUR“ findet sie nicht, wo „600,00 €“ steht. Ein Betrag, der so verfehlt
wird, ist gelesen und darf nicht leer werden (Durchsicht vom 2026-10-05).

**Warum die Summe die Kaltmiete enthalten muss.** Eine Gesamtmiete enthält
immer die Kaltmiete. Ohne diese Bedingung würde etwa eine Vorauszahlung von
100 € neben Garage und Stellplatz zu je 50 € als Summe geleert. Mit ihr trifft
die Regel den Fall aus dem Lauf genauso (940 = 780 + 160). Beim Bauen
vorgeschlagen und von Lasse am 2026-10-05 festgelegt.

**Warum leeren und nicht nur melden.** Der schwere Befund aus ADR 0219 hat im
Lauf nicht verhindert, dass 940 € als Heizkostenvorauszahlung vorbelegt
waren. Ein leeres Feld fragt der Prüfbildschirm nach; ein falsch gefülltes
bemerkt niemand (derselbe Grund wie bei der Postleitzahl in ADR 0219).

## Verworfene Alternativen

**Beim Befund aus ADR 0219 bleiben.** Er nennt beide Felder und lässt beide
gefüllt. Im Lauf griff er nicht einmal, weil die Ausschnitte nicht auf dem
Blatt standen.

**Bei Gleichstand beide Zeilen leeren.** Sicher, aber gegen den bestätigten
Sollwert: die Vorauszahlung von 160 € wäre leer gewesen. Auch für Paare, für
die es keine Regel gibt, verworfen: dort bleiben beide stehen, mit Befund, und
ein falsch geleertes Feld fiele so wenig auf wie ein falsch gefülltes.

**Bei Gleichstand nach der Beschriftung im Ausschnitt entscheiden.** Im Lauf
nannten beide Ausschnitte die Garage; das hätte die Garage behalten und die
Vorauszahlung geleert, also das Falsche.

**Die Summenregel ohne die Kaltmiete** („Summe von zwei oder mehr anderen
gelesenen Beträgen“, die Fassung vom 2026-10-04). Zufällige Summen aus
Nebenbeträgen leerten richtige Zeilen; Lasse hat am 2026-10-05 die engere
Fassung gewählt.

**Den Formularkatalog aus ADR 0084 bauen**, der die Beträge nach Zeile
zuordnet. Der richtige Weg für verrutschte Betragsspalten, aber er ist nicht
gebaut, und die Regeln hier wirken an jedem Vordruck.

## Folgen

- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md`, die Lasse für Einreichungen aus einem Testlauf
  festgelegt hat.
- 2026-10-05: Gebaut in `bereinigeMietbetraege`
  (`lib/beleg/vertragsangaben.ts`), aufgerufen in `baueVorschlag`
  (`lib/server/vertragsvorschlag.ts`). Der Vorschlag rechnet danach mit der
  bereinigten Fassung: die Summenprobe läuft neu, sobald etwas geleert ist,
  die geleerte Sache steht nicht in `mietsachen`, und die beim Lesen
  abgelegten Betragsbefunde zu geleerten Feldern fallen weg. Zwei Kennungen
  kommen dazu, `HERKUNFT` hat zwei Einträge mehr.
- 2026-10-05: Die Übernahme liest die gelesenen Beträge aus demselben
  Vorschlag (`ladeVertragsfelder`). Ein geleertes Feld gilt dort als nicht
  gelesen; trägt der Vermieter einen Betrag ein, ist nichts ersetzt
  (ADR 0275).
- 2026-10-05: Die Übersicht der Verträge (`vertragsordnung.ts`) baut den
  Vorschlag ohne Seiten. Dort greift nur Punkt 3; sie liest ohnehin keine
  Beträge.

- 2026-10-05: Der Feldabgleich (ADR 0173) legt an einem geleerten Betrag den
  gelesenen Wert als `gelesen` ab und das leere Feld als `vorgeschlagen`
  (`gelesen_vor_bereinigung` am Feld des Vorschlags). So bleibt etwa
  „940 gelesen, 0 eingetragen“ messbar.
- 2026-10-05: **Bekanntes Restrisiko der Summenregel:** Kaltmiete 100 €,
  Vorauszahlung Betriebskosten 250 €, Heizkosten 150 € — 250 = 100 + 150, die
  Betriebskosten werden geleert, obwohl sie stimmen. Der Befund nennt die
  Rechnung; der Vermieter trägt den Betrag nach.
- 2026-10-05: **Folge der Regel Betriebs-/Heizkosten:** „Vorauszahlung je
  80,00 € für Betriebs- und Heizkosten“, einmal im Text, behält wegen „je“
  beide Beträge (Festlegung von Lasse, 2026-10-05). Steht das Wort nicht im
  Ausschnitt, obwohl je Zeile gemeint ist, wird es weiter ein gemeinsamer
  Betrag; der Befund an den Heizkosten sagt es. Geprüft wird das Wort, ohne
  Modell. Präzisiert nach der zweiten Durchsicht am selben Tag: „je“ nur
  unmittelbar vor dem Betrag, „jeweils“ überall; sonst hätte „240,00 EUR je
  Monat“ die Vorauszahlung verdoppelt.
- 2026-10-05: Die Zahlensuche ist nach der zweiten Durchsicht enger: ohne
  diese Grenzen hielten „85 qm“, „Wohnung Nr. 160“ oder ein Datum
  „16.04.2024“ einen erfundenen Betrag fest. Eine Zahl ohne Währung und ohne
  Nachkommastellen zählt deshalb nie.

- 2026-10-10: **Punkt 1 kennt eine weitere Schreibweise**: „1.458.- €“, ein
  Punkt statt eines Kommas vor dem Strich, ist derselbe Betrag wie
  „1.458,- €“. Bisher wurde ein so geschriebener Betrag als nicht gefunden
  geleert (Issue #937, eine Pacht von 1.458 €). Berichtigung der Umsetzung,
  ADR 0341.
- 2026-10-10: **Eine vierte Regel nach Punkt 3** (ADR 0344): ist eine der
  beiden Vorauszahlungen als Summe geleert, gilt die andere als nicht klar
  gelesen, mit Hinweis. Ein gemeinsamer Betrag nimmt das Betriebskostenfeld,
  sonst das Heizkostenfeld, und nichts wird zusammengezählt.
- 2026-10-10: **Punkt 7 der fortgeführten Liste gilt für den Vorschlag nicht
  mehr** (ADR 0343): in einem Vertrag in Mark bekommen Kaltmiete,
  Vorauszahlungen und die Beträge der Sachen die Umrechnung als Vorschlag am
  leeren Feld, wo das Markzeichen an der Zahl steht. Ohne Eingabe wird
  weiterhin nichts übernommen.
- 2026-10-10: **Eine vereinbarte Mehrwertsteuer** lässt die Summenprobe netto
  gegen netto rechnen (ADR 0341).
- 2026-10-11: **Punkt 3 hat eine Ergaenzung** (ADR 0344, Folge vom
  2026-10-11): eine Vorauszahlung, die der gelesenen Gesamtmiete gleicht,
  waehrend daneben ein weiterer Mietbetrag steht, ist die Gesamtmiete, wenn
  keine Kaltmiete gelesen ist. Die Kaltmiete und die Sachen werden so nie
  geleert. Und die drei
  Regeln laufen jetzt auch bei einem Vertrag in Mark, in Pfennig, fuer die
  Vorschlaege aus ADR 0343.
- 2026-10-16: Die Zeile „Ein zweites Schreiben in einer Datei wird genannt,
  nicht getrennt“ (Punkt 10) fortgeschrieben durch ADR 0392: getrennt wird die
  Datei weiter nicht, aber jeder Brief ergibt eine eigene Mietanpassung.
- 2026-10-26: Teilen sich die Kaltmiete und eine Sache, die die vermietete
  Einheit selbst nennt (Gewerbeanteil, Pachtsache), einen Betrag, fällt die
  Sache ohne Hinweis weg (ADR 0421, Punkt 6, Issue #1317).

## Offene Punkte

- 2026-10-05: **Hinweise an einer mitvermieteten Sache sind im
  Prüfbildschirm nicht zu sehen.** Er zeigt Befunde nur an den Feldern seiner
  Zeilenliste, und `mietsache.N` steht in keiner. Unsichtbar bleiben damit:
  zwei Sachen mit demselben Betrag an derselben Stelle (beide bleiben), eine
  Sache, die im gelesenen Text nicht steht (sie verschwindet), und eine Sache,
  die die Summe ist. Sichtbar ist nur der Fall, in dem der Befund auch an
  einer festen Zeile hängt. Die Anzeige baut Nico; Sachen werden ohnehin noch
  nicht übernommen (#484).
- 2026-10-05: **Die Summenregel hängt an der Reihenfolge**, wenn zwei
  Summen aufeinander aufbauen (etwa Kaltmiete 100, A 200, B 300 = 100 + 200,
  C 400 = 100 + 300): je nachdem, welche zuerst geprüft wird, wird B oder C
  geleert. Konstruiert, an keinem Vertrag gesehen.
- 2026-10-05: **Englische Schreibweise** („1,050.00“) und Beträge in Worten
  findet die Zahlensuche nicht. Ist dann auch die Verankerung leer, wird ein
  richtiger Betrag geleert, mit Hinweis.

- 2026-10-05: **Die Kaution** steht außerhalb dieser Regeln, auch wenn sie
  nirgends auf dem Blatt steht.
- 2026-10-05: **Verrutschte Betragszeilen** (offener Punkt aus ADR 0219)
  bleiben ohne Formularkatalog; diese Regeln fangen nur die Fälle, die sich
  an Summe und Stelle zeigen.
