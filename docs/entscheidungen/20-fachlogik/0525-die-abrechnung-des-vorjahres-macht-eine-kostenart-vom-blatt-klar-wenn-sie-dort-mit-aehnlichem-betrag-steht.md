---
id: 0525
titel: Die letzte Abrechnung des Hauses macht eine Kostenart vom Blatt klar, wenn sie dort mit ähnlichem Betrag steht; der Betrag allein schlägt nie eine vor, und fehlt die Kostenart dort, ändert sich nichts
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/vorjahr-kostenart.ts
  - lib/belegvorbelegung.ts
  - lib/lesezustand.ts
  - lib/server/belegentwurf.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/server/eigene-abrechnung.ts
  - app/api/belege/[id]/abrechnung-uebernahme/route.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0097, 0279, 0306, 0484, 0485, 0486, 0492, 0495, 0516, 0517]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1744. Das System liest die Betriebskostenabrechnung des Vorjahres
(eigene Abrechnung, ADR 0279) und nutzt sie für die Umlagepraxis des Hauses
(ADR 0097). Beim Lesen der Rechnungen desselben Hauses schaut es nicht
hinein. Der Vermieter bestätigt an der Stromrechnung, dass der Strom
Allgemeinstrom ist (ADR 0516), obwohl seine eigene Abrechnung des Vorjahres
Allgemeinstrom in fast derselben Höhe führt.

Nachgezählt am Lauf vom 2026-11-10 mit dem Stand von `167be423`: 83
Positionen ohne klare Kostenart. In 14 davon hätte das Vorjahr geholfen,
jedes Mal als Vorschlag mit „prüfen“, der bestätigt wird; Strom und
Allgemeinstrom der stärkste Fall. Die Beträge einzelner Zeilen passten fast
nie zum Vorjahr, der Rechnungsbetrag schon. Der Betrag allein hätte dreimal
„Grundsteuer“ an Zeilen einer Hausgeldabrechnung vorgeschlagen, falsch.

Lasse hat am 2026-11-17 entschieden: klar nur, wenn die Kostenart vom Blatt
kommt, das Vorjahr sie führt und der Betrag passt (höchstens 25 % vom
Vorjahresbetrag); nie die Umlegbarkeit; es zählen eine selbst bestätigte und
eine ohne Klick übernommene Abrechnung; fehlt die Kostenart im Vorjahr, sagt
es die Zeile; ohne alte Abrechnung alles wie heute; die Abrechnung des
Vorjahres kommt vor den Rechnungen („das macht mehr Sinn für den Nutzer“).
Im Nachtrag desselben Tages: auch eine bloß gelesene Abrechnung zählt, wenn
ihr Haus bekannt ist; je Haus zählt nur die neueste Abrechnung, und zwar
immer, gleich für welches Jahr, auch wenn sie dieselbe Zeit wie die Rechnung
abdeckt oder später liegt. „Vorjahr“ heißt in dieser Entscheidung deshalb
immer: die letzte Abrechnung des Hauses. Welche Abrechnung zur Prüfung
vorgelegt wird, bleibt wie bisher je Wohnung (ADR 0271). Und: fehlt die
Kostenart im Vorjahr, sagt die Zeile doch nichts dazu.

Offene Fragen, die beim Bauen zu entscheiden waren, sind unten als solche
gekennzeichnet („Beim Bau festgelegt“).

## Entscheidung

**1. Welche Abrechnung zählt.** Je Haus nur die neueste erkannte eigene
Abrechnung. Sie ist das Vorjahr jeder Rechnung desselben Hauses, gleich für
welches Jahr, auch wenn sie dieselbe Zeit wie die Rechnung abdeckt oder
später liegt. Erkannt heißt eines von beiden:

- übernommen: vom Vermieter bestätigt (`vom_nutzer_geprueft`) oder ohne
  Klick übernommen (`automatisch_uebernommen_am`);
- bloß gelesen, mit bekanntem Haus: das Objekt steht am Dokument (aus der
  Zuordnung), oder die gelesene Anschrift passt sicher zu genau einem Objekt
  (dieselbe Regel wie ADR 0391 für die abgelöste Abrechnung). Ohne bekanntes
  Haus zählt sie nicht.

Eine Abrechnung im Archiv zählt nie. *Beim Bau festgelegt:*

- Die neueste ist die mit dem spätesten Jahr des Zeitraumendes, wie in der
  Umlagepraxis, bei einer bloß gelesenen des gelesenen. Ohne Zeitraumende
  zählt eine Abrechnung nicht.
- Alle Blätter des neuesten Jahres zählen zusammen; eine Abrechnung je
  Wohnung ist ein Blatt.
- Eine übernommene Abrechnung führt eine Kostenart, wenn eine ihrer Zeilen
  ihr zugeordnet ist (`eigene_abrechnung_position_kostenart`, für ältere
  Zeilen die alte Spalte); ein bloßer Vorschlag an der Zeile zählt nicht.
  Eine bloß gelesene führt die Kostenarten, die ihre Übernahme ohne Klick
  setzen würde: das eindeutig gedeutete Wort, an einer Sammelzeile jede
  erkannte Kostenart (ADR 0286), nie ein mehrdeutiges.

**2. Klar nur mit drei Dingen zusammen.** Die Kostenart einer Zeile gilt als
klar, ohne „prüfen“, wenn alles zutrifft:

- sie kommt vom Blatt (Zeile, Abschnitt, Überschrift, Betreff, Nachbarzeilen,
  Briefkopf, Messdienst, ADR 0484), auch als Vorschlag unter Vorbehalt
  (ADR 0516: Strom ergibt Allgemeinstrom), oder sie ist die gemerkte aus
  ADR 0517;
- die Abrechnung aus Punkt 1 führt dieselbe Kostenart;
- der Betrag passt (Punkt 3).

Das ist eine zweite Quelle im Sinn von ADR 0492: die Zeile trägt die
Herkunft am Feld (`kostenart_vorjahr`, mit Jahr, Betrag des Vorjahres und
Satz), und `zweite_quelle` nennt die Position.

**3. Der Betrag.** Der Rechnungsbetrag des Dokuments (brutto) gegen
`gesamt_cent` der Zeile des Vorjahres mit dieser Kostenart. Er passt, wenn
er höchstens 25 % vom Vorjahresbetrag abweicht: `4 · |R − V| ≤ V`, nur ganze
Cent, keine Division. Trägt die Rechnung mehr als eine Kostenart oder eine
Zeile ohne, zählt der Betrag nicht. *Beim Bau festgelegt:* Beide Beträge
sind größer als null. Nur eine Zeile des Vorjahres, die genau diese eine
Kostenart führt, liefert einen Betrag; eine Sammelzeile mit mehreren
Kostenarten nicht. Tragen mehrere Blätter des Jahres einen Betrag, muss er
zu jedem passen.

**4. Ohne passenden Betrag bleibt „prüfen“.** Führt das Vorjahr die
Kostenart, passt der Betrag aber nicht oder zählt nicht, bleibt die Zeile
bei „prüfen“, und `warum` sagt: „Stand auch in der letzten Abrechnung, dort
mit … €.“ Der Betrag allein schlägt **nie** eine Kostenart vor; eine
leere Kostenart bleibt leer.

**5. Mehrdeutig.** Hat eine Zeile mehrere Kandidaten vom Blatt und steht
genau einer davon im Vorjahr, wird er Vorschlag, mit „prüfen“, nie klar, auch
wenn der Betrag passt.

**6. Fehlt die Kostenart im Vorjahr.** Führt die Abrechnung aus Punkt 1 die
Kostenart der Zeile nicht, oder keinen ihrer Kandidaten, ändert sich
nichts, und die Zeile sagt nichts dazu.

**7. Nur die Kostenart, nie die Umlegbarkeit.** Rückfrage zur
Umlegbarkeit, Vertragslage und Schlüssel folgen ihren eigenen Regeln
(ADR 0495, ADR 0517 Punkt 6). Die Heizungswartung behält ihre Rückfrage.
*Beim Bau festgelegt:* Die Vorbehalte der Versicherungen (ADR 0486:
Versicherung ohne Art, Haftpflicht ohne Art, Elektronikversicherung) werden
durch das Vorjahr nie klar und behalten ihren Satz: dort ist die Kostenart
selbst die Aussage über die Umlegbarkeit.

**8. Reihenfolge in der Vorbelegung.** Das Vorjahr kommt nach dem Blatt und
nach der gemerkten Kostenart. Es ändert nur, ob eine Kostenart klar ist, und
welcher Kandidat vorgeschlagen wird, nie eine gemerkte klare Wahl: die letzte
Wahl des Vermieters gilt vor dem Vorjahr. Nicht an einem Rabatt, einer
eingeklappten Zeile, einem Ersatzteil und an Verzugskosten.

**9. Die Abrechnung vor den Rechnungen.** Was der Server bestimmt: nach dem
Lesen einer eigenen Abrechnung und nach jeder Übernahme oder Berichtigung,
mit oder ohne Klick, laufen die wartenden Rechnungen desselben Hauses noch
einmal durch die Übernahme ohne Klick. So wirkt auch eine Abrechnung, die
nach den Rechnungen kommt. Die Reihenfolge der Bildschirme in „Objekt
anlegen“ ist Sache der Oberfläche. *Beim Bau festgelegt:*

- Rechnungen werden nicht zurückgehalten, bis die Abrechnung da ist. Das
  Vorjahr macht nie etwas unklar; eine Rechnung, die vorher klar ist,
  verliert nichts.
- Im Stapel bekommt eine Abrechnung ihr Objekt vor dem Schritt, der die
  Rechnungen ohne Klick übernimmt (ADR 0485), und zählt damit schon als
  bloß gelesene mit bekanntem Haus. Sie selbst bleibt dort zu prüfen
  (ADR 0485, Punkt 8). Ohne Station werden eigene Abrechnungen schon heute
  vor den Rechnungen übernommen.

**10. Ohne alte Abrechnung** gilt alles wie bisher.

## Begründung

Die Kostenart vom Blatt und die Abrechnung des Vorjahres sind zwei
unabhängige Quellen: das eine hat der Lieferant geschrieben, das andere der
Vermieter selbst übernommen. Stimmen sie überein und liegt der Betrag in
derselben Größenordnung, ist das eine zweite Messung derselben Angabe
(ADR 0492). Der Betrag allein ist es nicht: ähnliche Beträge stehen in
jedem Haus bei verschiedenen Kostenarten, und am Lauf hätte er dreimal
Grundsteuer an Hausgeldzeilen vorgeschlagen.

Gemessen wird der Rechnungsbetrag und nicht der Betrag der Zeile, weil die
Abrechnung den Jahresbetrag einer Kostenart führt und eine Rechnung mit einer
Kostenart genau diesen trägt; einzelne Zeilen passten am Lauf fast nie. Eine
Rechnung mit mehreren Kostenarten hätte einen Betrag je Kostenart nur, wenn
ihre Zeilen ihn sauber trennen; das tun sie nicht verlässlich (ADR 0517,
Punkt 2), deshalb zählt dort nur, dass die Kostenart im Vorjahr steht.

Die Spanne von 25 % hat Lasse gewählt: sie lässt Preisänderungen und einen
verschobenen Ablesezeitraum zu, und sie wirkt nur dort, wo das Blatt die
Kostenart schon nennt. Gemessen an mehr als dem einen Lauf ist sie nicht.
Verglichen wird in ganzen Cent ohne Division (Regel 1); kein Modell
entscheidet (Regel 3).

Dass auch eine ohne Klick übernommene und eine bloß gelesene Abrechnung
zählt, anders als bei ADR 0492 Punkt 1b und ADR 0517: dort macht die
Übernahme allein eine Angabe klar, und eine Fehllesung könnte eine zweite
bestätigen. Hier macht das Vorjahr nie allein klar; es braucht immer die
Kostenart vom Blatt. Das Haus muss bekannt sein, sonst stützte die
Abrechnung eines anderen Hauses die Rechnung.

Nur die neueste Abrechnung je Haus, weil sie den letzten Stand des Hauses
zeigt: eine Kostenart, die es nicht mehr gibt, soll eine Rechnung nicht
stützen. Auf das Jahr kommt es nicht an: auch eine Abrechnung, die die Zeit
der Rechnung schon abdeckt, sagt, welche Kostenarten das Haus hat und in
welcher Höhe; die Kostenart vom Blatt braucht es trotzdem immer.

Fehlt eine Kostenart im Vorjahr, sagt das wenig: an einer Hausgeldabrechnung
fasst die eigene Abrechnung die Posten anders zusammen, und ein neuer Posten
ist im ersten Jahr normal. Ein Satz dazu wäre dort irreführend und an neuen
Posten Lärm (Lasse, 2026-11-17).

## Verworfene Alternativen

**Der Betrag als eigene Quelle für eine leere Kostenart.** Am Lauf dreimal
falsch (Grundsteuer an Hausgeldzeilen), und kein einziges Mal nötig.

**Das Vorjahr als Kandidatenliste des Hauses für jede Zeile.** Ein neuer
Hausmeister, eine neue Wärmepumpe passen nicht zum Vorjahr; eine Liste, die
vorschlägt, was letztes Jahr war, trägt den Fehler des Vorjahres weiter.

**Den Betrag der einzelnen Zeile vergleichen.** Am Lauf passte er fast nie;
die Abrechnung führt den Jahresbetrag.

**Ein Satz „Kam in der Abrechnung des Vorjahres nicht vor.“** an jeder Zeile
mit „prüfen“, deren Kostenart im Vorjahr fehlt. Am Lauf stand er vor allem an
Hausgeldzeilen und neuen Posten, wo er nichts erklärt. **Nur bei Strom und
Gas** wäre er seltener, aber auch dort ohne Wirkung auf die Zeile; verworfen.

**Rechnungen zurückhalten, bis die Abrechnung übernommen ist.** Eine klare
Rechnung würde warten, ohne dass das Vorjahr an ihr etwas ändert; bleibt die
Abrechnung liegen, bliebe auch die Rechnung liegen.

## Folgen

- Eine wiederkehrende Rechnung mit einer Kostenart, vor allem Strom, kommt
  klar an, wenn die letzte Abrechnung des Hauses vorliegt und der Betrag
  passt; die Übernahme ohne Klick sieht das.
- Die Maske zeigt heute nur `warum`. Den Satz an einer klaren Kostenart zu
  zeigen (`kostenart_vorjahr.satz`), ist Sache der
  Oberfläche, ebenso die Reihenfolge der Bildschirme in „Objekt anlegen“.
- Je Vorbelegung kommen Abfragen dazu, nebeneinander: die eigenen
  Abrechnungen des Hauses mit ihren Belegen, ihre Zeilen und Kostenarten, die
  Lesungen der bloß gelesenen und, wo eine noch kein Objekt trägt, die
  Objekte.
- Nachgerechnet am Lauf vom 2026-11-10 (Stand direkt nach dem Stapelschritt,
  mit dem Katalog der Kostenarten): von 83 unklaren Kostenarten werden 11
  klar, alle an der Jahresrechnung des Stromversorgers (348,00 € gegen
  333,60 € Allgemeinstrom in der letzten Abrechnung). Dazu wird eine
  Heizungswartung klar, die wegen ihrer Rückfrage weiter anhält. Ein
  Dokument geht dadurch noch nicht ohne Klick durch; an der Stromrechnung
  halten Rechnungsdatum und Summe an. Kein Grundsteuer-Treffer.
- An einer Hausgeldabrechnung trägt die Rechnung viele Kostenarten; das
  Vorjahr macht dort nichts klar, es schlägt höchstens unter Kandidaten vor
  und setzt den Satz aus Punkt 4.
- Keine Migration.

## Offene Punkte

- 2026-11-17: Welche Abrechnung zur Prüfung vorgelegt wird, bleibt je
  Wohnung nach ADR 0271 (Lasse). Diese Entscheidung ändert daran nichts.
