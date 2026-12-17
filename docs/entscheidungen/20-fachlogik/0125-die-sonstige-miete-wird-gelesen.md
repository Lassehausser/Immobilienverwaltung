---
id: 0125
titel: Die sonstige Miete wird gelesen, damit die Summenprobe stimmt — gespeichert wird sie noch nicht
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/synonyme.json
grundlage: []
verwandt: [0072, 0083, 0084, 0114]
ersetzt:
geprueft: entfaellt
---

## Kontext

Zu vielen Wohnungen gehört eine Garage oder ein Stellplatz. Die Miete dafür
steht auf demselben Blatt, in einer eigenen Zeile, und sie steckt in der
Gesamtmiete.

Der Fragebogen `mietvertrag-schema.json` kannte diese Zeile nicht. Er las
Kaltmiete, beide Vorauszahlungen und die Gesamtmiete — sonst nichts an
Beträgen. Was zwischen ihnen stand, fiel weg.

Das ist kein fehlender Wert, sondern ein **falscher Befund**. Die Summenprobe
aus ADR 0084 hält Kaltmiete plus Vorauszahlungen gegen die Gesamtmiete und
verlangt Gleichheit auf den Cent. Auf einem Vertrag mit Garage geht sie nicht
auf:

    a) Wohnung                                        620,00
    c) Sonstiges (Garage)                              50,00
    d) Heizkosten-Vorauszahlung                        70,00
    e) Betriebskosten-Vorauszahlung                   110,00
    zusammen                                          850,00

620 + 70 + 110 sind 800, als Gesamtmiete stehen 850 da. Die Software meldete
einen **schweren** Befund und deckelte die Konfidenz des Blattes auf 0,49 —
auf einem Vertrag, an dem nichts falsch ist. Der Vermieter sucht dann einen
Fehler, den nicht er gemacht hat und nicht das Blatt, sondern der Fragebogen.

Die zweite Wirkung trifft die Rückrechnung. Wurde die Kaltmiete nicht gelesen,
schlägt ADR 0084 die Differenz aus Gesamtmiete und Vorauszahlungen vor. Mit
Garage ist diese Differenz 670,00 statt 620,00: ein Vorschlag, der plausibel
aussieht und um die Garagenmiete zu hoch ist. Aufgenommen aus dem Testdurchlauf
vom 2026-09-18, Nachtrag zu Issue #96.

Und der Vordruck, an dem ADR 0084 überhaupt gemessen wurde — Verlag für
Hausbesitzer, Fassung 07/2009 — **führt diese Zeile**. Sie war in jenem Fall
leer, sonst wäre es damals aufgefallen. `synonyme.json` beschreibt sie seit dem
2026-09-11: „Die Zeilen darunter sind Geschäftsräume, Sonstiges (Garage,
Stellplatz), die Heizkosten-Vorauszahlung und die Betriebskosten-Vorauszahlung“.
Die Beobachtung lag ein Vierteljahr vor dem Schaden, im selben Verzeichnis.

## Entscheidung

**Erstens: der Fragebogen bekommt ein Feld `sonstige_miete`** samt Fundstelle.
Es nimmt jeden weiteren monatlichen Mietbestandteil auf, der in der Gesamtmiete
steckt und keine Vorauszahlung ist — Garage, Stellplatz, Möblierungszuschlag,
und die Zeile für Geschäftsräume, solange daneben eine eigene Zeile für die
Wohnung steht. Der Normalfall ist `null`.

**Zweitens: die Summenprobe rechnet damit**, in beiden Richtungen. Kaltmiete
plus sonstige Miete plus Vorauszahlungen gegen die Gesamtmiete; und bei
fehlender Kaltmiete wird die sonstige Miete aus der Differenz herausgerechnet.
Der Befundtext nennt ausdrücklich, was addiert wurde, sonst sucht der Vermieter
an der falschen Zeile.

**Drittens: die Warmmietenschwelle trägt sie nicht mit.** Der Vorschlag für
eine fehlende Kaltmiete entsteht weiterhin nur, wenn mindestens eine
**Vorauszahlung** gelesen wurde. Steht auf dem Blatt nur Gesamtmiete und
Garage, ist die Differenz Kaltmiete plus beide Vorauszahlungen und damit wieder
eine Warmmiete — kein Vorschlag.

**Viertens: gespeichert wird der Betrag nicht.** Er geht nicht in
`AUS_DER_PRUEFUNG` und erscheint in keinem Feld der Stammdatenmaske. Statt
dessen gibt es einen **leichten** Befund, der ihn nennt und sagt, dass der
Abgleich der Zahlungseingänge deshalb eine zu niedrige Miete erwartet.

## Begründung

Das Lesen und das Speichern sind zwei Fragen, und nur die erste ist hier
entscheidbar.

Die erste ist reine Messbarkeit: die Zeile steht auf dem Blatt, die Probe
braucht sie, ohne sie ist die Probe falsch. Ein Feld dafür kostet nichts und
ist unabhängig davon richtig, wie ein Stellplatz später im Datenmodell
aussieht.

Die zweite ist offen und gehört nach Issue #96: ist ein Stellplatz eine eigene
Einheit mit eigener Nutzungsart, oder ein Merkmal einer Wohnung? Davon hängt
ab, ob das Enum `nutzungsart` wächst oder eine Spalte dazukommt, und welche
Kostenart mit welchem Schlüssel daran hängt. Beides jetzt zu entscheiden hieße,
es zu raten.

Der leichte Befund ist der Preis dafür, dass die zweite Frage offen bleibt. Ohne
ihn verschwände der Betrag spurlos, und der Einnahmenabgleich aus ADR 0119
würde Monat für Monat eine Abweichung in Höhe der Garagenmiete zeigen, ohne
ihren Grund zu nennen. Eine gemeldete Lücke ist besser als eine stille.

Er deckelt die Konfidenz nicht. Das Blatt ist in Ordnung; was fehlt, fehlt in
der Software.

## Verworfene Alternativen

**Die sonstige Miete in die Kaltmiete rechnen.** Damit ginge die Summenprobe
auf und der Vermieter bekäme eine Kaltmiete, die 50,00 zu hoch ist — in der
Zeitreihe, im Einnahmenabgleich und in der Kappungsgrenze nach § 558 BGB.
Genau der Fehler, den Issue #96 als eine der drei schlechten Möglichkeiten
beschreibt, nur diesmal von der Software gemacht statt vom Vermieter.

**Eine Toleranz in die Summenprobe legen.** Der Gedanke war, Abweichungen unter
einem Schwellenbetrag durchgehen zu lassen. Er macht die stärkste Probe des
Vertrags stumpf, um einen Fall zu decken, der einen Namen hat. Und die
Rückrechnung bliebe trotzdem falsch.

**Auf Issue #96 warten und bis dahin nichts tun.** Die Entscheidung über das
Datenmodell steht aus, aber der falsche Befund steht heute da, auf jedem
Vertrag mit Stellplatz. Die beiden hängen nicht zusammen: die Probe wird
richtig, ohne dass eine einzige Tabelle sich ändert.

**Den Betrag doch speichern, vorläufig als Teil der Kaltmiete mit Merker.** Ein
vorläufiges Feld, das später wandert, ist eine Migration mehr und eine
Fehlerquelle in der Zwischenzeit — und es nähme #96 die Antwort vorweg, ohne
sie zu treffen.

## Folgen

- **2026-09-19** Die Summenprobe schlägt auf Verträgen mit Garage oder
  Stellplatz nicht mehr fälschlich an. Vorher: schwerer Befund und Konfidenz
  ≤ 0,49 auf einem richtigen Blatt.
- **2026-09-19** Der zurückgerechnete Kaltmietvorschlag ist um die sonstige
  Miete niedriger und damit richtig.
- **2026-09-19** Ein leichter Befund nennt den Betrag und seine Folge für den
  Einnahmenabgleich. Er verschwindet, sobald Issue #96 entschieden ist.
- **2026-09-19** `GepruefterMietvertrag` führt `sonstigeMieteCent`. Kein
  Verbraucher außerhalb der Prüfung liest das Feld.
- **2026-09-19** Noch am selben Tag überholt: ADR 0126 führt den Betrag in
  `kaltmiete_zeitraum.sonstige_miete_cent` und in den Einnahmenabgleich. Damit
  ist die Bedingung erfüllt, die die vierte Festlegung oben selbst genannt hat
  — der leichte Befund ist entfallen, `sonstigeMieteCent` geht jetzt über
  `AUS_DER_PRUEFUNG` an die Stammdatenmaske, und `sonstigeMieteBezeichnung`
  kommt dazu. Die ersten drei Festlegungen gelten unverändert: das Lesen, die
  Summenprobe in beide Richtungen und die Warmmietenschwelle.
- **2026-09-29** Der Befund der Summenprobe nennt jetzt jeden Summanden mit
  seinem Betrag, nicht nur die Arten: „Kaltmiete (300,00 Euro), Vorauszahlung
  Betriebskosten (50,00 Euro) und sonstige Miete (50,00 Euro) ergeben zusammen
  400,00 Euro; …“. Anlass war ein Vertrag, auf dem die sonstige Miete keine
  Zeile am Bildschirm hatte und der Vermieter die zweiten 50 nicht finden
  konnte. ADR 0219.

## Offene Punkte

- ~~**2026-09-19** Issue #96: wo der Betrag hingehört.~~ **Erledigt am
  2026-09-19 mit ADR 0126**, aber nur zur Hälfte: entschieden ist das **Geld**
  — der Betrag steht an der Mietstufe, die Bezeichnung am Mietverhältnis, und
  er geht in den Einnahmenabgleich. Offen bleibt die **Sache**: eine eigene
  Nutzungsart für Stellplätze und die Frage, welche Kostenart mit welchem
  Schlüssel an einer Tiefgarage hängt. Das bleibt bei Issue #96.
- **2026-09-19** Mehrere solcher Zeilen auf einem Blatt. Der Fragebogen
  verlangt, die größte einzutragen und die übrigen in die Anmerkung zu
  schreiben. Das ist eine Notlösung: die Summenprobe stimmt dann nicht. Ob der
  Fall vorkommt, ist ungemessen — mit einer Liste statt eines Betrages wäre er
  sauber, und eine Liste kostet den Fragebogen eine Verschachtelung mehr.
  Empfehlung: erst messen.
- **2026-09-19** Der Vordruck des Verlags für Hausbesitzer führt eine eigene
  Zeile für Geschäftsräume. Sie hier mitzuführen ist richtig für die Summe und
  verliert die Information, dass ein Teil gewerblich ist — was für den
  Vorwegabzug zählt (Issue #158). Erst zu klären, wenn ein gemischter Vertrag
  gemessen vorliegt.
