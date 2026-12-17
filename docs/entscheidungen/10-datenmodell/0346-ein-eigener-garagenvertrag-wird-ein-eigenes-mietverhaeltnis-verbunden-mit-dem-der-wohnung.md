---
id: 0346
titel: Ein eigener Garagenvertrag wird ein eigenes Mietverhältnis an einer Einheit der Art Garage, die bei keiner Verteilung zählt, und wird mit dem Mietverhältnis der Wohnung desselben Mieters verbunden
status: entschieden
datum: 2026-10-12
bereich: datenmodell
betrifft:
  - lib/abrechnung/umlage.ts
  - lib/abrechnung/abrechnung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
grundlage:
verwandt: [0126, 0181, 0339, 0341]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0341 hat am 2026-10-10 festgelegt, dass ein eigener Garagenvertrag eine
Sache mit Betrag am Mietverhältnis der Wohnung desselben Mieters wird
(Punkt 3), und dass er ohne ein solches Mietverhältnis nicht angelegt wird
(Punkt 4, Issue #981). Anlass war der Garagenvertrag aus Nicos Lauf vom
2026-10-08: „Mietvertrag für eine Garage“, 80 € einschließlich Nebenkosten,
übernommen als eigene Wohnung mit Nutzung „Wohnen“.

Beim Bauen zeigte sich, was eine Sache am Mietverhältnis der Wohnung nicht
kann. Ihr Betrag hängt an den Mietstufen der Wohnung (ADR 0181, „keine zweite
Zeitachse“). Beginnt die Garage später als die Wohnung, muss die Mietreihe der
Wohnung an diesem Tag geteilt werden; endet sie früher, noch einmal. Beginnt
sie früher als die Wohnung, gibt es für die Monate davor keine Stufe, an der
ihr Betrag hängen könnte. Eine Mieterhöhung nur für die Garage ist eine Stufe
der Wohnung. Und für die Garage an einen Nachbarn (#981) gibt es gar kein
Mietverhältnis, an das sie gehen könnte.

Lasse am 2026-10-12, nach den Fragen 23 bis 28: „Grundsätzlich sollte die
Garage als eine Art eigenes Mietverhältnis gebaut sein. Das Mietverhältnis ist
nur mit dem Wohnmietverhältnis verbunden und assoziiert, aber der Vertrag über
die Garage sollte die Flexibilität zu Preis, Anfang und Ende haben wie ein
Mietvertrag.“

## Entscheidung

**Ein eigener Garagenvertrag wird ein eigenes Mietverhältnis. Es hängt an einer
eigenen Einheit der Art Garage im selben Haus, die bei keiner Verteilung der
Betriebskosten zählt, und ist mit dem Mietverhältnis der Wohnung desselben
Mieters verbunden, wo es eines gibt.**

1. **Eigenes Mietverhältnis an eigener Einheit.** Ist ein Vertrag als Vertrag
   über eine Garage oder einen Stellplatz gelesen (die Nutzung `garage`),
   entsteht eine Einheit mit der Nutzung `garage` im selben Haus und an ihr
   ein Mietverhältnis mit eigenem Beginn, eigenem Ende und eigener Mietreihe.
   Der Betrag aus dem Vertrag ist dessen Kaltmiete. Eine Mieterhöhung für die
   Garage ist eine Stufe dieses Mietverhältnisses. Die Garage kann vor der
   Wohnung beginnen und nach ihr enden.

2. **Die Einheit zählt bei keiner Verteilung.** Eine Einheit mit der Nutzung
   `garage` nimmt an keiner Verteilung der Betriebskosten teil: nicht nach
   Einheiten, nicht nach Fläche, nicht nach Personen, nicht nach Verbrauch und
   nicht nach Miteigentumsanteilen. Sie bekommt keine
   Betriebskostenabrechnung.

3. **Betriebskosten als Pauschale.** Der Vertrag der Garage trägt ein
   Kästchen „Betriebskosten“. Ist es angekreuzt, gibt es ein Feld für den
   Betrag im Monat. Dieser Betrag ist eine Pauschale: er geht in die
   Sollmiete und wird nicht abgerechnet. Ist das Kästchen leer, sind die
   Nebenkosten in der Miete enthalten. Eine Vorauszahlung mit eigener
   Abrechnung gibt es für die Garage nicht.

4. **Verbunden mit der Wohnung desselben Mieters.** Das Mietverhältnis der
   Garage wird mit dem laufenden Mietverhältnis einer Wohnung im selben Haus
   verbunden, dessen Mieter derselbe ist. Derselbe heißt: der Nachname ist
   gleich, und der Vorname ist gleich, steht auf dem Garagenvertrag nur als
   Anfangsbuchstabe oder fehlt ganz; Vor- und Nachname werden in beiden
   Reihenfolgen verglichen (ADR 0341, Offene Punkte). Passt genau eines, ist
   die Verbindung vorgeschlagen und wird mit der Übernahme bestätigt. Passen
   mehrere, ist keine vorbelegt.

5. **Ohne Wohnung desselben Mieters ohne Verbindung.** Passt kein
   Mietverhältnis, entsteht das Mietverhältnis der Garage ohne Verbindung,
   etwa für einen Nachbarn. Liegt aber der Vertrag einer Wohnung desselben
   Mieters gelesen und noch nicht übernommen daneben, wartet der
   Garagenvertrag mit einem Hinweis, bis die Wohnung übernommen ist, und
   bekommt danach die Verbindung vorgeschlagen.

6. **Beim Ende der Wohnung wird gefragt.** Endet das Mietverhältnis der
   Wohnung, endet die verbundene Garage nicht von selbst. Gefragt wird, ob
   auch die Garage endet. Mit Ja endet ihr Mietverhältnis am selben Tag, und
   damit ihre Miete. Mit Nein läuft sie weiter.

7. **Eine Garage im Vertrag der Wohnung bleibt eine Sache.** Steht die Garage
   mit eigener Mietzeile im selben Vertrag wie die Wohnung, bleibt sie eine
   Sache am Mietverhältnis der Wohnung (ADR 0181, ADR 0339, Punkt 1). Nur
   ein eigener Vertrag über eine Garage wird ein eigenes Mietverhältnis, und
   nur für ihn wird beim Ende der Wohnung gefragt.

Das ersetzt die Punkte 3 und 4 aus ADR 0341. Die Punkte 1 und 2 dort gelten
unverändert.

## Begründung

**Eigenes Mietverhältnis, weil ein Garagenvertrag ein Mietvertrag ist.** Er
hat einen eigenen Preis, einen eigenen Beginn, ein eigenes Ende und eine
eigene Kündigung. Als Sache an den Stufen der Wohnung müsste jede dieser
Angaben die Mietreihe der Wohnung teilen, und eine Garage, die vor der Wohnung
beginnt, hätte keinen Platz. Das Mietverhältnis kann das alles schon.

**Eigene Einheit, weil ein Mietverhältnis an einer Einheit hängt.** So ist es
seit Migration 0001. Eine Garage als zweites Mietverhältnis der Wohnung wäre
eine Überschneidung zweier Mietverhältnisse in derselben Wohnung (ADR 0341,
Verworfene Alternativen).

**Keine Verteilung, weil das der Grund war, aus dem ADR 0181 diesen Weg
verworfen hat.** Als Einheit trüge die Garage bei jeder Verteilung nach
Einheiten einen vollen Anteil, so viel wie eine Wohnung (ADR 0126). ADR 0181
hat genau das benannt: jeder Schlüssel muss lernen, wen er auslässt. Das wird
hier gebaut, statt den Weg zu meiden.

**Pauschale, weil eine Vorauszahlung abgerechnet werden muss.** Für die
Abrechnung einer Garage bräuchte es eine eigene Verteilung: welche Kosten sie
trägt und nach welchem Schlüssel. Das ist ein eigener Schritt. Die Pauschale
deckt den Vertrag aus dem Lauf und die üblichen Garagenverträge.

**Fragen beim Ende, weil beides vorkommt.** Ein Mieter, der auszieht, gibt
die Garage meist mit zurück, aber nicht immer. Still mitbeenden wäre bei
einer weitervermieteten Garage falsch, still weiterlaufen lassen bei einer
zurückgegebenen. Gefragt wird nur bei einem eigenen Vertrag, weil eine Garage
im Vertrag der Wohnung mit ihm endet.

## Verworfene Alternativen

**Die Sache am Mietverhältnis der Wohnung (ADR 0341, Punkt 3).** Verworfen
von Lasse am 2026-10-12. Siehe Kontext.

**Den Garagenvertrag ohne Wohnung nicht anlegen (ADR 0341, Punkt 4).**
Entfällt: mit einem eigenen Mietverhältnis gibt es den Platz.

**Eine Vorauszahlung mit Abrechnung für die Garage.** Für später, als eigener
Wunsch. Siehe Begründung.

**Die Garage endet mit der Wohnung von selbst.** Verworfen von Lasse am
2026-10-12: es wird gefragt.

**Ein Hinweis zur Umsatzsteuer bei einer Garage an einen Nachbarn.** ADR 0181
nennt eine mögliche Steuerpflicht, ungeprüft. Verworfen von Lasse am
2026-10-12: kein Hinweis im Produkt, die Frage geht als Issue an Lasse zum
Prüfen.

## Folgen

- Migration: die Nutzung `garage` für Einheiten, und die Verbindung vom
  Mietverhältnis der Garage zu dem der Wohnung, mit Zugriffsregel in der Form
  aus ADR 0192 und Isolationstest.
- Rechenkern: Einheiten mit der Nutzung `garage` fallen vor jeder Verteilung
  heraus. `docs/fachwissen/verteilerschluessel.md` nennt es.
- Vorschlag und Übernahme: ein Vertrag mit der Nutzung `garage` legt keine
  Wohnung an, sondern Einheit und Mietverhältnis nach Punkt 1, mit der
  Verbindung nach Punkt 4.
- Fragebogen: das Kästchen „Betriebskosten“ und der Betrag der Pauschale, mit
  Fundstelle.
- Das Ende eines Mietverhältnisses mit verbundener Garage aus eigenem Vertrag
  fragt nach Punkt 6.
- Prüfbildschirm: „Garage“ wird nicht mehr still zu „Wohnen“; eine Maske für
  den Garagenvertrag mit Verbindung, Kästchen und Pauschale; die Frage beim
  Ende. Das ist Nicos Hälfte.
- Issue #981 ist mit Punkt 5 entschieden.
- 2026-10-12: **Erster Teil gebaut**, Migration 0113: die Nutzung `garage`,
  die Spalte `mietverhaeltnis.verbunden_mit` (Zugriffsregel um den dritten
  Verweis erweitert) und die Art `betriebskostenpauschale` im Katalog der
  Sachen, angenommen nur am Mietverhaeltnis einer Garage und nicht in der
  Auswahl der Maske (`GARAGENPAUSCHALE` in `lib/katalog.ts`). Die Garage
  faellt nicht im Rechenkern heraus, sondern davor, an jeder Stelle des
  Servers, die Einheiten eines Hauses fuer Abrechnung, Personenzahl,
  Verbrauch, Schluesselvorlage, Pruefung oder die Zuordnung eines Dokuments
  laedt (`ohneGaragen` in `lib/garage.ts`). So sieht der Kern sie nie, und
  mit ihr faellt ihr Mietverhaeltnis aus jeder Nachfrage. Bei den Einnahmen
  zaehlt sie mit; ohne Vorauszahlung rechnet die Einnahmenansicht sie mit
  null statt sie abzuweisen. Die Zugriffsregel prueft die Verbindung ueber
  `intern.mietverhaeltnis_gehoert_mir` (Migration 0114), weil eine Regel
  nicht in ihrer eigenen Tabelle nachsehen kann (Migration 0059). Vorschlag und Uebernahme
  aus dem Vertrag, die Frage beim Ende und der Ausschluss der Garage aus der
  Wiedererkennung eines Wohnungsvertrags folgen als zweiter Teil. Noch offen:
  die Schreibwege fuer Personenzahl und Direktzuordnung weisen eine Garage
  nicht ab; die Oberflaeche bietet sie dort nicht an.
- 2026-10-12: **Zweiter Teil gebaut**, ohne Migration. Der Vorschlag eines
  Vertrags mit der Nutzung `garage` traegt `garage`: die Verbindung
  (`verbindungDerGarage` in `lib/garage.ts`: genau ein passendes
  Mietverhaeltnis einer Wohnung im Haus, deren Mietzeit die der Garage
  beruehrt; mehrere, keines, oder `wartet` auf einen offenen Vertrag der
  Wohnung desselben Mieters) und die Pauschale aus dem Betrag, den der
  Vertrag als Betriebskosten nennt. Ein Garagenvertrag sucht seine Einheit
  nur unter den Garagen, ein Wohnungsvertrag nur unter den uebrigen
  (`bestandFuerVertrag`); damit haelt kein Wohnungsvertrag die Garage
  desselben Mieters fuer seine Wohnung oder ihr Mietverhaeltnis fuer ein
  zweites laufendes. Die Uebernahme nimmt `garage` mit `verbunden_mit` und
  `betriebskostenpauschale_cent` an; fehlt es, gilt der Vorschlag. Sie legt
  ohne Vorauszahlung und Personenzahl an, die Pauschale als Sache ab Beginn,
  und weist ab, solange der Vertrag der Wohnung desselben Mieters
  unuebernommen daliegt. Ein Garagenvertrag geht nie ohne Blick durch.
  Bekommt eine Wohnung in den Stammdaten ein Ende, fragt der Server mit
  `garage_frage`, bis `garage_endet_mit` mitkommt; mit Ja endet die Garage am
  selben Tag (`beendeMietverhaeltnis`, jetzt in `lib/server/mietende.ts`).
  Noch nicht gefragt wird, wenn das Ende auf anderem Weg entsteht: durch den
  Nachfolger bei der Uebernahme eines Vertrags oder durch den Auszug aus einer
  eigenen Abrechnung (Issue #1001). Aus der Durchsicht: ohne Angabe zur
  Verbindung gilt der Vorschlag, bei mehreren passenden muss gewaehlt werden;
  ein ausdrueckliches null wartet auf nichts; die Pauschale ist ohne Angabe
  der eingetragene Betriebskostenbetrag; eine Garage bekommt keine Vermerke,
  und Vorauszahlungen, die eine Erhoehung mitbringt, fallen weg.
- 2026-10-26: Die Suche nach der Einheit trennt seit Issue #1322 auch Wohnen
  und Gewerbe, wenn die Nutzung gelesen ist, und eine verbundene Garage hängt
  an der Person der Wohnung (ADR 0223, Folgen vom 2026-10-26).

## Offene Punkte

- 2026-10-12: Umsatzsteuer bei einer Garage an jemanden, der im Haus keine
  Wohnung mietet. Issue #991, für Lasse zum Prüfen.
- 2026-10-12: Vorauszahlung mit Abrechnung für eine Garage. Issue #992.
- 2026-10-12: Zahlungen verbundener Mietverhältnisse gemeinsam abgleichen;
  oft überweist der Mieter Wohnung und Garage in einer Zahlung. Issue #993.
