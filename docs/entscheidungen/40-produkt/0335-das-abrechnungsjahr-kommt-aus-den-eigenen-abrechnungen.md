---
id: 0335
titel: Das Abrechnungsjahr eines Hauses kommt aus seinen eigenen Abrechnungen, eine sicher erkannte Wohnung wird an der Abrechnung eingetragen, und ihre Vorauszahlung steht als Vergleich neben der eingetragenen
status: entschieden
datum: 2026-10-10
bereich: produkt
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/server/offene-punkte.ts
  - lib/server/abrechnung.ts
grundlage:
verwandt: [0166, 0206, 0271, 0273, 0283, 0323, 0325, 0327]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-10-08 (Einrichtung vom leeren Konto aus, Issues #904 bis
#923) stand am Abschluss bei allen vier Häusern „Abrechnungsjahr beginnt am
01.01. (Kalenderjahr)“. Die hochgeladenen eigenen Abrechnungen laufen in
Haus A vom 01.03. bis 28.02. (alle 14) und in Haus D vom 01.08. bis 31.07.;
nur Haus B und Haus C rechnen nach Kalenderjahr (Issue #919, Notiz B10).

Das ist so entschieden gewesen: ADR 0166 lässt ein in der Vertragsprüfung
neu angelegtes Haus mit dem Kalenderjahr entstehen und fragt das
Abrechnungsjahr im Objektformular. Seit ADR 0198 wird der Schritt „Objekte“
übersprungen, wenn alle Häuser vollständig sind; die Frage kam also nie. Und
kein Weg setzte das Abrechnungsjahr aus einer eigenen Abrechnung, obwohl jede
ihren Zeitraum nennt. Folge: Für Haus A nannte die Software als fällige
Abrechnung den 01.01. bis 31.12.2025 statt des 01.03.2025 bis 28.02.2026, und
die Summen „laut Vertrag“ bezogen sich auf dieses falsche Fenster.

Zwei weitere Befunde desselben Laufs hängen an denselben Abrechnungen:

- **18 von 20 eigenen Abrechnungen trugen keine Wohnung** (B11). Das war
  gewollt: eine ohne Karte übernommene Abrechnung trägt nie eine Einheit
  (ADR 0271, Punkt 2). Folge, nirgends benannt: weder Vorauszahlung noch
  Personenzahl der Abrechnung ließen sich einem Mietverhältnis zuordnen.
- **Die Vorauszahlungen im System wichen an mehreren Wohnungen stark von
  denen der Abrechnungen ab** (B12). Die Ursachen waren Lesefehler am Vertrag
  (Mark als Euro, die Heizkosten- statt der Betriebskostenzeile) und fehlende
  Erhöhungsschreiben. Lasse: „Vielleicht kann man das irgendwie verbessern
  indem wir die Zahlen aus den BKAs nutzen um die auf den aktuellen stand zu
  bekommen.“ ADR 0325 schließt nur aus einer ausdrücklich angekündigten
  Änderung auf eine Stufe, nie aus einer Jahressumme.

Lasse hat am 2026-10-09 entschieden, dass das Abrechnungsjahr sich nach den
Abrechnungen richtet („Wie die abrechnungen muss es ja sein“), und am
2026-10-10 die Einzelheiten (Fragen 1, 2, 3 und 6 der Runde zu Bündel B):
eintragen statt vorschlagen, volle Abrechnungen zählen, die sicher erkannte
Wohnung wird eingetragen, die Vorauszahlung der Abrechnung ist ein Vergleich
(„ja da kommt später noch als weiteres signal die Kontoanbindung dazu“).

## Entscheidung

**1. Das Abrechnungsjahr eines Hauses trägt der Server aus dessen eigenen
Abrechnungen ein, ohne Rückfrage.** Maßgeblich ist der Abrechnungszeitraum
der Abrechnung, nicht der Nutzungszeitraum eines Mieters.

- **Es zählen Abrechnungen über volle zwölf Monate.** Ihr erster Tag ist der
  Beginn des Abrechnungsjahres.
- **Die jüngste gilt.** Beginnen volle Abrechnungen desselben Hauses an
  verschiedenen Tagen und überschneiden sich nicht, hat das Haus sein
  Abrechnungsjahr gewechselt; maßgeblich ist die mit dem spätesten Ende.
- **Überschneiden sich zwei volle Abrechnungen mit verschiedenem Beginn,**
  kann nicht beides stimmen. Dann wird nichts eingetragen, und am Haus steht
  ein Hinweis mit beiden Zeiträumen.
- **Eine kürzere Abrechnung zählt nur, wenn es keine volle gibt,** und dann
  mit ihrem Ende: der Tag danach ist der Beginn des Abrechnungsjahres. Ein
  Rumpfjahr nach dem Kauf endet am gewohnten Tag und beginnt an einem
  beliebigen.
- **Ein von Hand gesetzter Beginn wird nie überschrieben.** Das Haus hält
  fest, woher sein Beginn stammt: Vorgabe, Abrechnung oder Hand. Die Vorgabe
  bleibt das Kalenderjahr (ADR 0166), bis eine Abrechnung etwas anderes sagt.
- **Hat das Haus in der Anwendung schon eine Abrechnung,** gleich in welchem
  Zustand, ändert der Server den Beginn nicht mehr. Ein verschobenes Jahr
  würde sie aus ihrem Zeitraum lösen.

Der Server prüft das bei jeder Übernahme einer eigenen Abrechnung, mit oder
ohne Karte, über alle eigenen Abrechnungen des Hauses. Jede Änderung steht im
Protokoll. Am Haus und am Abschluss der Einrichtung steht, dass der Beginn aus
den Abrechnungen stammt; ändern kann der Vermieter ihn dort wie bisher.

**2. Eine sicher erkannte Wohnung wird an der eigenen Abrechnung
eingetragen, auch ohne Karte.** Sicher heißt: nach derselben Regel, nach der
die Karte die Wohnung vorwählt (Issue #892, `einheit_vorschlag`). Ist sie
nicht sicher, bleibt die Wohnung leer wie bisher. Das ändert ADR 0271,
Punkt 2, „Eine solche trägt nie eine Einheit“: eine ohne Karte übernommene
Abrechnung mit eingetragener Wohnung wird von einer neueren derselben Wohnung
abgelöst, wie eine mit Karte übernommene. Ohne Wohnung gilt Punkt 2 dort
unverändert.

**3. Die Vorauszahlung einer eigenen Abrechnung steht als Vergleich neben
der eingetragenen, nie als Wert.** Trägt eine eigene Abrechnung eine Wohnung
und eine Vorauszahlung, nennt der Server für das Mietverhältnis, dessen
Mietzeit den Nutzungszeitraum umfasst, beide Summen über diesen Zeitraum: was
die Abrechnung nennt, und was die eingetragenen Stufen dafür ergeben. Weichen
sie ab, steht ein Hinweis am Mietverhältnis. Er sperrt nichts und verlangt
nichts. Eine Stufe entsteht daraus nicht; ADR 0325 gilt unverändert: nur eine
ausdrücklich angekündigte Änderung wird als Stufe vorgeschlagen.

Verglichen werden Summen über denselben Zeitraum, nicht Monatsbeträge. Ein
Monatsdurchschnitt verwischt eine Erhöhung im Jahr (5 × 200 € und 7 × 240 €
sind im Schnitt 223,33 €, ein Betrag, der nie gezahlt wurde).

**4. Die Personenzahl des Hauses aus einer eigenen Abrechnung heißt nicht
mehr wie eine Kopfzahl.** Die Summe in der Spalte der Gesamteinheiten
(„9,25“) sind Personen aufs Jahr gerechnet. Der Server liefert daneben die
Zahl der Wohnung aus derselben Abrechnung, und die Anzeige sagt, dass beide
aufs Jahr gerechnet sind. Der Wortlaut ist offen (Meldungsdurchsicht).

## Begründung

Der Zeitraum steht auf jeder eigenen Abrechnung als eine der sichersten
Angaben des Blattes. Ihn noch einmal zu erfragen, wäre eine Bestätigung von
klar Gelesenem (AGENTS.md, Regel 9), und erfragt wurde er im Lauf ohnehin
nie. Eine Rückfrage braucht es nur, wo die Abrechnungen einander
widersprechen.

Die volle Abrechnung zählt vor der kürzeren, weil Rumpfjahre am Anfang und am
Ende eines Besitzes vorkommen und an einem beliebigen Tag beginnen. Ihr Ende
liegt dagegen fast immer auf der gewohnten Grenze.

Die Hand geht vor, weil ein Vermieter, der den Beginn selbst gesetzt hat,
etwas weiß, das die Abrechnungen nicht zeigen, etwa einen geplanten Wechsel.
Eine schon angelegte Abrechnung geht vor, weil ein verschobenes Jahr ihren
Zeitraum bedeutungslos machte.

Die Wohnung wird eingetragen, weil die Regel, nach der sie sicher erkannt
ist, schon die Vorwahl der Karte trägt. Ohne Wohnung bleiben die Abrechnungen
für Personenzahl und Vorauszahlung wirkungslos: ADR 0323 hat im Lauf kein
einziges Mal gegriffen.

Die Vorauszahlung wird nur verglichen, weil eine Jahressumme nicht sagt, wann
sich der Betrag geändert hat. Ein Vergleich zeigt dem Vermieter die
Lesefehler am Vertrag, ohne dass die Software etwas rät. Fünf der sechs
Abweichungen im Lauf waren solche Lesefehler.

## Verworfene Alternativen

**Das Abrechnungsjahr nur vorschlagen.** Ein Vorschlag, den der Vermieter
bestätigen muss, ist eine Frage nach klar Gelesenem. Lasse: „ja eintragen“.

**Die Frage im Schritt „Objekte“ wieder stellen.** Der Schritt wird
übersprungen, weil dort nichts fehlt (ADR 0198), und die Einrichtung fragt
nicht, was erst die Abrechnung braucht (ADR 0327). Die Antwort liegt
außerdem schon in den Unterlagen.

**Bei abweichenden Abrechnungen immer fragen.** Ein Haus, das sein
Abrechnungsjahr gewechselt hat, hätte dann für immer einen Widerspruch. Ein
Wechsel lässt sich daran erkennen, dass sich die Zeiträume nicht
überschneiden.

**Aus den Jahressummen eine Stufe der Vorauszahlung bilden.** Verworfen
schon in ADR 0325 und im Testfall (Ablauf 22: „aus Jahressummen allein wird
nicht geschlossen“). Eine Summe zeigt nicht, ab wann ein Betrag galt.

**Monatsdurchschnitt statt Summe vergleichen.** Lesbarer, aber bei einer
Erhöhung im Jahr ein Betrag, der nie gezahlt wurde.

## Folgen

- Das Haus braucht eine Angabe, woher der Beginn des Abrechnungsjahres
  stammt. Bestehende Häuser mit einem anderen Beginn als dem 01.01. sind von
  Hand gesetzt; alle anderen gelten als Vorgabe.
- `faelligesJahr` und die Abrechnung rechnen unverändert, nur mit dem
  richtigen Beginn.
- Die Anzeige am Abschluss und am Haus nennt die Herkunft; das ist eine
  Aufgabe für die Oberfläche.
- Vergleich und Personenzahl der Wohnung sind neue Felder der Antwort. Ihr
  Wortlaut ist offen und kommt als Platzhalter in die Meldungsdurchsicht.
- 2026-10-10: „Sicher“ in Punkt 2 heißt beim Bau die strenge Lesart, mit der
  die Ablösung noch nicht übernommene Blätter liest (`waehleEinheitStreng`,
  ADR 0271, Issue #740), und nicht die großzügigere Vorwahl der Karte: nur aus
  der Bezeichnung, die das Blatt nennt, nie die einzige vermietete Wohnung
  ohne Bezeichnung. Die Durchsicht des Baus fand, dass die Regel der Karte
  ohne Blick die Abrechnung eines Vormieters an eine fremde Wohnung schreiben
  kann; Lasse am 2026-10-10 mitgeteilt. Eine solche Abrechnung mit Wohnung
  wird außerdem weiter von jeder neueren desselben Hauses ohne Wohnung
  abgelöst, sonst bliebe sie offen.

## Offene Punkte

- 2026-10-10: Die Kontoanbindung wird ein weiteres Signal für die
  Vorauszahlung (Lasse zu Frage 6). Ob sie den Vergleich ergänzt oder
  ersetzt, ist nicht Teil dieser Entscheidung.
- 2026-10-10: Ob die Messdienstabrechnung den Abrechnungszeitraum ebenso
  liefern darf. Sie rechnet oft nach Kalenderjahr, auch wo der Vermieter
  anders abrechnet; deshalb hier nicht.
