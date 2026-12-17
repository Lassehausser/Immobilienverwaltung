---
id: 0285
titel: Wie sicher ein Wert gelesen ist, zählt je Zeile, an den Wörtern der Beschriftung und des Werts, nicht am Minimum über den ganzen Block
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/beleg/bloecke.ts
  - lib/lesezustand.ts
  - lib/server/blatt.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/feldabgleich.ts
  - lib/beleg/wiedererkennung.ts
grundlage: []
verwandt: [0037, 0091, 0092, 0202, 0206, 0216, 0279]
ersetzt: [0213]
geprueft: entfaellt
---

## Kontext

Wie sicher ein Wert gelesen ist, misst der Server an zwei Zahlen. Die eine ist
die kleinste Wortsicherheit im Ausschnitt, den das Modell zu diesem Feld
genannt hat (`Verankerung.minimum`). Die andere ist die kleinste
Wortsicherheit im **ganzen Block** des Anbieters, in dem der Wert steht
(`Fundstelle.sicherheit`). Ob ein Feld klar gelesen ist, entscheidet das
kleinere der beiden (`zustandAusMessung` in `lib/lesezustand.ts`). Seit
ADR 0206 und ADR 0216 hängt daran, ob ein Dokument ohne Prüfbildschirm
übernommen wird.

Die Regel stammt aus ADR 0092 und gilt seit dem 2026-09-28 aus ADR 0213,
Punkt 9: „Es zählt das Minimum der Wortsicherheit über den ganzen Block, nie
der Durchschnitt.“ Die Begründung damals: korrigiert wird je Block, also wird
auch je Block gemessen.

Am Testlauf vom 2026-10-04 (Issue #656) hielt genau das die eigene
Abrechnung an. Ihre Kostentabelle ist **ein** Block über zwölf Zeilen, und
ein einziges schwaches Wort darin lag bei 0,62. Damit galt der Betrag jeder
Zeile als nicht klar gelesen, obwohl die Wörter jeder einzelnen Zeile über
0,95 lagen. Bei einer Tabelle ist der Block nicht die Einheit, an der jemand
etwas korrigiert, sondern die Zeile.

Lasse hat am 2026-10-05 entschieden: die Lesesicherheit eines Betrags zählt
je Zeile, an den Wörtern des Betrags und der Beschriftung genau dieser Zeile,
nicht am Minimum über den ganzen Block.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt deshalb
ADR 0213 und führt alles andere aus ihr unverändert mit.

## Entscheidung

**Wie sicher ein Wert gelesen ist, misst der Server an den Wörtern seines
eigenen Ausschnitts: der Beschriftung und des Werts dieser Zeile. Das Minimum
über den ganzen Block zählt nicht mehr.**

1. **`Fundstelle.sicherheit` ist die kleinste Wortsicherheit in der Zeile des
   Feldes**: in den ganzen Textzeilen des Blattes, in denen die wiedergefundene
   Fundstelle steht, beschnitten auf den Block, der den Wert trägt. Bei einer
   Tabellenzeile sind das Bezeichnung, Schlüssel und Beträge dieser Zeile, bei
   einem Kopffeld Beschriftung und Wert. Der Kasten bleibt der des Blocks, denn
   er zeigt, wo das Feld steht.

   **1a. Nur, wenn diese Zeile die Beschriftung des Feldes trägt.** Steht in
   ihr nur der Wert, gilt wie bisher das Minimum über den ganzen Block. Als
   Beschriftung zählt ein Wort aus Buchstaben außerhalb des Werts, das keine
   Währung ist („EUR“, „Euro“). Ist der Wert selbst die Beschriftung der
   Zeile, wie die Bezeichnung einer Kostenart, genügt es, dass er dasteht.
   Präzisierung von Lasses Festlegung („Wörter des Betrags und der Beschriftung
   dieser Zeile“) nach der ersten Durchsicht am 2026-10-05: ohne
   Beschriftung in der Zeile gibt es keine Beschriftung, deren Wörter zählen
   könnten, und der Wert allein sagt nicht, wessen Wert er ist.
2. **Es zählt weiterhin das Minimum, nie der Durchschnitt**, nur über weniger
   Wörter: ein einziges schwaches Wort im Ausschnitt macht den Wert schwach.
3. **Das gilt für jedes Dokument gleich**: Rechnung, Messdienstabrechnung,
   Mietvertrag, Mieterhöhung, eigene Abrechnung. Es gilt überall, wo der
   Server die Sicherheit liefert. Die Schwelle (`SCHWELLE_KLAR`) bleibt, wie
   sie ist.
4. **Ohne wiedergefundenen Ausschnitt** gilt, was bisher galt: der Rückfall
   der Verankerung (der Wert selbst, bei einer Zeile ihre Bezeichnung), und ohne
   Treffer gar keine Fundstelle.

**Weiter gilt aus ADR 0213**, unverändert:

**Der Server schlägt vor, welches vorhandene Haus und welche vorhandene
Wohnung ein Vertrag meint, und nennt den Grund. Zusammengelegt ist erst, wenn
der Vermieter es bestätigt. Von mehreren Mietverhältnissen einer Wohnung ist
das mit dem jüngsten schon begonnenen Beginn das aktuelle, und es löst die
älteren ab, ohne nach dem Auszug zu fragen.**

Im Einzelnen:

**1. Das Haus wird trotz Lesefehlern wiedererkannt.** Verglichen wird die
Anschrift, die der Vertrag selbst nennt, gegen die Häuser im Bestand.

- **Die Hausnummer muss genau gleich sein**, ohne Leerzeichen und ohne
  Rücksicht auf Groß- und Kleinschreibung; 14 ist nicht 14a.
- **Die Postleitzahl muss genau gleich sein, wenn sie gelesen ist.** Ist keine
  gelesen, entscheidet der Ort, mit derselben Staffel wie der Namensteil der
  Straße. Ohne Postleitzahl und ohne Ort gibt es keinen Vorschlag.
- **Der Straßenname wird in Namensteil und Endung zerlegt.** Die Liste der
  Endungen und die Regeln der Zerlegung stehen in
  `docs/fachwissen/wohnung-wiedererkennen.md`, Abschnitt 1.
- **Eine bekannte Endung gilt als richtig gelesen.** Zwei verschiedene
  bekannte Endungen sind zwei Straßen: „Fährweg" ist nicht „Fährsteg".
- **Eine unbekannte Endung wird auf eine häufige zurückgeführt**, wenn sie
  höchstens zwei Lesefehler von ihr entfernt ist und genau eine häufige am
  nächsten liegt. Sonst gibt es keinen Vorschlag.
- **Im Namensteil sind Lesefehler nach Länge erlaubt**, gemessen am kürzeren
  der beiden: bis drei Buchstaben keiner, vier bis sechs einer, ab sieben
  zwei.
- **Ein Lesefehler** ist ein Buchstabe zu viel, einer zu wenig, einer falsch
  oder zwei benachbarte vertauscht.
- **Formen ohne abtrennbare Endung** („Am Markt", „Straße des 17. Juni") und
  **Zahlen im Straßennamen** werden nur buchstabengleich verglichen.
- **Passt mehr als ein Haus, gibt es keinen Vorschlag**, außer genau eines
  passt buchstabengleich.

**2. Die Wohnung wird über die Lage wiedererkannt.** Nur innerhalb des Hauses
aus Punkt 1 oder eines gewählten, und nur, wenn beide Seiten eine Lage haben.
Verglichen wird die gelesene Lage des neuen Vertrags gegen Bezeichnung und
Geschoss der vorhandenen Wohnung. Steht im Feld Etage der Stammdaten nur eine
Zahl, ist „2“ das 2. OG, „0“ das Erdgeschoss und „-1“ das Untergeschoss.

- Die Lage wird nach `docs/fachwissen/wohnung-wiedererkennen.md`,
  Abschnitt 2, in Gebäudeteil, Geschoss, Seite, Wohnungsnummer und Bauform
  zerlegt und Achse für Achse verglichen.
- **Jede Achse, die eine Seite nennt, muss auch die andere nennen**, mit
  demselben Wert. „UG" und „UG links" sind kein Vorschlag.
- **Ein Wort, das der Katalog nicht kennt, heißt: kein Vorschlag.**
- **Präzisiert am 2026-10-05 (E2, nach der Durchsicht):** Eine Null zählt
  kein Geschoss. „0. Dachgeschoss“ ist das Dachgeschoss, „0. UG“ das
  Untergeschoss, „0. OG“, „0. Etage“ und „0. Geschoss“ sind das Erdgeschoss,
  wie die Zahl 0 im Feld Etage. „Geschoss“ und „Etage“ direkt hinter einem
  Geschoss sagen nichts mehr („DG Geschoss-rechts“ ist „DG rechts“); folgt
  „Etage“ eine Zahl, ist es weiter ein eigenes Geschoss („EG Etage 1“ ist
  EG und 1. OG). Anlass: auf der echten Abrechnung stand „0. Dachgeschoss,
  rechts“ für die Wohnung „DG Geschoss-rechts“. Die Tabelle steht in
  `docs/fachwissen/wohnung-wiedererkennen.md`, 2.2. Souterrain bleibt ein
  eigener Schlüssel.
- **Kommt dieselbe Lage im Haus zweimal vor**, oder neben ihr eine genauere
  Fassung („UG" neben „UG links" und „UG rechts"), gibt es keinen Vorschlag.

**3. Das jüngste begonnene Mietverhältnis ist das aktuelle.** Aktuell ist von
mehreren Mietverhältnissen einer Wohnung das mit dem spätesten Beginn, der
nicht nach heute liegt. Eines mit Beginn in der Zukunft ist das kommende; bis
zu seinem Beginn bleibt das bisherige aktuell. Angezeigt wird das aktuelle
oben, darunter die übrigen nach Beginn absteigend.

**4. Das neuere löst das ältere ab, ohne Frage nach dem Auszug.** Es gilt
ein Stichtag: **der 1. Januar des Vorjahres**, gerechnet vom Tag der
Übernahme.

- **Beginnt das neuere vor dem Stichtag,** wird der ältere Vertrag nicht
  übernommen. Er bleibt als Dokument in der Dokumentenliste, gekennzeichnet
  als früherer Mietvertrag, der nicht übernommen ist, und ungeprüft. Aus ihm
  entsteht kein Mietverhältnis; er wirkt auf keine Abrechnung, keine
  Finanzzahl und keine Prüfliste. Er muss nicht bestätigt werden.
- **Beginnt das neuere am Stichtag oder danach,** wird der ältere Vertrag ein
  vollwertiges Mietverhältnis derselben Wohnung. Sein Ende setzt der Server
  auf den Tag vor dem Beginn des neueren, es sei denn, der Vertrag nennt
  selbst ein früheres. Lag Leerstand dazwischen, berichtigt der Vermieter das
  Datum.
- **Steht das ältere schon als Mietverhältnis im Bestand,** bleibt es stehen
  und bekommt sein Ende nach derselben Regel; seine offenen Stufen (Kaltmiete,
  Vorauszahlung, Personenzahl) enden mit ihm. Gelöscht wird nichts
  (ADR 0191).
- **Nennt das ältere ein Ende nach dem Beginn des neueren,** wird es auf den
  Tag davor gesetzt, und die Bestätigung nennt beide Daten („bis zum
  31.05.2026, bisher 30.11.2027“). Das ist die Folge daraus, dass ein
  gelesenes Ende weiter von selbst übernommen wird (Kontext).
- **Beginnen zwei am selben Tag, oder überschneidet sich ein weiteres,**
  stimmt der Bestand selbst nicht. Dann wird nichts gekürzt, sondern ein
  Befund gezeigt, mit Mieter und Daten.
- **Die Abweisung überlappender Mietverhältnisse** durch die Datenbank kommt
  beim Vermieter als dieser Befund an, nicht als allgemeiner Serverfehler.

**5. Bestätigt wird vor dem Anlegen, mit einem eigenen Knopf.** Der
Prüfbildschirm zeigt den Vorschlag mit seinem Grund („Straße bis auf zwei
Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.“, „Die Lage
„1. Stock links“ passt zur vorhandenen Einheit „1. OG li.“.“) und das
Ergebnis („Aktuell: Anna Beispiel, seit dem 01.06.2026. Vorher: Max Muster,
bis zum 31.05.2026.“). Der Knopf erscheint nur, wenn eine Zusammenlegung
vorgeschlagen ist.

- **Bestätigen** schickt die Wahl mit der Bestätigung zum Server. Ändert sich
  dabei ein Ende, das des Vormieters oder das eigene, legt der Server nur mit
  dieser Bestätigung an; ohne sie antwortet er mit dem Satz, der zu
  bestätigen ist. Dieselbe Form wie das Häkchen für zwei Häuser an einer
  Anschrift (ADR 0147): eine Sperre, die nur im Browser sitzt, ist keine.
- **Die älteren Mietverhältnisse** aus Punkt 4 muss der Vermieter nicht
  einzeln bestätigen; die eine Bestätigung deckt sie.
- **Trennen** legt für den Vertrag eine eigene Wohnung oder ein eigenes Haus
  an.
- **Ein früherer Vertrag** wird über einen eigenen Zugang abgelegt. Der
  Server rechnet dort selbst nach, dass der Stichtag greift, und legt sonst
  nichts ab.
- **Eine automatische Übernahme** ohne Prüfbildschirm (ADR 0203 und 0206,
  noch nicht gebaut, Issue #390) legt nie zusammen. Ein Vertrag, dessen
  Vorschlag eine Zusammenlegung enthält, geht auf den Prüfbildschirm.

**6. Jeder Vorschlag und jeder verpasste wird festgehalten.** Damit die
Schwellen aus Punkt 1 und die Gleichsetzungen des Katalogs später an echten
Fällen nachgestellt werden können.

- Festgehalten werden die gelesene Anschrift und Lage, das vorgeschlagene Haus
  und die vorgeschlagene Wohnung mit ihrer Anschrift und Lage, die Zahl der
  Lesefehler im Namensteil, die Endung wie gelesen und wie zurückgeführt, und
  der Ausgang: bestätigt, getrennt, anders gewählt oder Straße berichtigt,
  dann mit dem eingetippten Wert.
- **Ein verpasster Vorschlag** ist ein Vertrag ohne Vorschlag, bei dem der
  Vermieter ein vorhandenes Haus oder eine vorhandene Wohnung wählt. Er wird
  mit denselben Angaben festgehalten und dem Ausgang „ohne Vorschlag
  gewählt". Er ist der wertvollere Messpunkt: er zeigt, wo die Schwelle zu
  eng ist.
- Wie beim Feldabgleich (ADR 0173): nur einfügen und lesen, und ein Fehler
  beim Ablegen hält die Übernahme nicht auf.

**7. Kein Modell entscheidet.** Verglichen werden Zeichenketten gegen einen
festen Katalog, nachvollziehbar und wiederholbar. Das Modell liest Anschrift
und Lage, wie bisher; was daraus folgt, rechnet der Server (Regel 3).

**8. Bestehende Daten werden nicht nachträglich zusammengeführt.** Die Regeln
gelten ab dem Einbau für jeden neu übernommenen Vertrag.

**9. Unverändert aus ADR 0092**, außer dem Satz über das Minimum über den
ganzen Block, den Punkt 1 oben ersetzt:

- Die Datei geht als kurzlebige signierte URL heraus, nicht als gerendertes
  Bild.
- Die Brücke vom Feld zum Block läuft über denselben Zeichenvergleich wie die
  Verankerung; das Ergebnis hängt als `fundstelle` am Feld.
- Eine Schwelle zieht der Server nicht; sie steht als `SCHWELLE_KLAR` in der
  Oberfläche.
- Die Kästen gehen aufgerichtet und in Prozent der Seite heraus;
  `beleg.ausrichtung` hält die Drehung.
- Die Übernahme legt aus dem Rumpf an, aus dem, was der Vermieter bestätigt
  hat, nicht aus einem erneut eingelesenen Vorschlag.
- Das Haus findet der Vertrag über seine **eigene** Anschrift, nicht über den
  ganzen Blatttext. Geändert ist nur, wie verglichen wird (Punkt 1).

## Begründung

**Die Zeile ist die Einheit, an der gelesen und korrigiert wird.** ADR 0092
hat den Block gewählt, weil er die Einheit mit Koordinaten war und ein
Absatz meist eine Aussage trägt. Eine Tabelle ist ein Block mit vielen
Aussagen. Ein verlesenes Wort in Zeile 6 sagt nichts über den Betrag in
Zeile 1, und wer den Betrag in Zeile 1 prüft, sieht nur Zeile 1 an.

**Beschriftung und Wert, nicht der Wert allein.** Der Grund aus ADR 0092 trägt
weiter: ein sauber gelesener Betrag neben einer verlesenen Bezeichnung gehört
angesehen, weil unklar ist, wessen Betrag es ist. Deshalb zählt der ganze
Ausschnitt der Zeile und nicht nur die Ziffern.

**Eine Stelle, alle Verbraucher.** Server und Oberfläche lesen dieselbe Zahl,
`Fundstelle.sicherheit`. Wird sie je Zeile geliefert, gilt die Regel für
Lesezustand, Übernahme ohne Prüfbildschirm, Feldabgleich und Rahmenfarbe
zugleich, ohne zweite Fassung.

## Verworfene Alternativen

**Den Block behalten und nur Tabellen ausnehmen.** Eine Sonderregel je
Blockart. Der Anbieter meldet nicht verlässlich, was eine Tabelle ist, und
bei einem Absatz mit mehreren Angaben stellt sich dieselbe Frage.

**Nur die Wörter des Werts.** Verworfen, siehe Begründung: die Beschriftung
entscheidet, wessen Wert es ist.

**Den Mittelwert über den Block.** Verworfen wie schon in ADR 0092: ein
Mittelwert versteckt das eine schwache Wort, um das es geht.

**Die Zeile auch ohne Beschriftung (Fassung vor der Durchsicht).** Verworfen
am 2026-10-05, Punkt 1a. Am echten Mietvertrag aus dem Testlauf steht in § 3
eine Liste von Beschriftungen und darunter, als eigener Block, eine
Betragsspalte: „780.00 €“, „160.00 €“, „940.00 €“, je in einer Zeile. Gelesen
war als Heizkosten-Vorauszahlung 940,00, vermutlich die Summe. Der Block
dieser Spalte lag bei 0,629, die Zeile „940.00 €“ allein bei 0,997. Je Zeile
gemessen wäre ein wahrscheinlich verlesener Wert klar geworden, ohne dass
eine Beschriftung ihn trägt.

## Folgen

- 2026-10-05: `findeFundstellen` in `lib/beleg/bloecke.ts` setzt
  `sicherheit` und `woerter` aus der Verankerung des Ausschnitts statt aus der
  des Blocks. `zustandAusMessung` bleibt, wie es ist; es nimmt weiter das
  kleinere aus Verankerung und Fundstelle, und beide messen jetzt dieselben
  Wörter.
- 2026-10-05: Die Oberfläche liest `fundstelle.sicherheit` an mehreren
  Stellen (`components/blattpruefer.tsx`, `components/feldabgleich.tsx`,
  `components/pruefbildschirm.tsx`). Sie bekommt die Zeilen-Sicherheit ohne
  eigene Änderung. Die Erklärung am Feld, die vom Block spricht, ist Nicos
  Teil.
- 2026-10-05: ADR 0213 steht auf `ersetzt`. Ihre Folgen und offenen Punkte
  gelten weiter, soweit sie die Wiedererkennung betreffen.
- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“). Lasse hat diese Ausnahme für Testlauf-Einreichungen
  festgelegt.

- 2026-10-05: Gemessen an den echten Lesungen des Testlaufs vom
  2026-10-04 (zwei eigene Abrechnungen, ein Mietvertrag; 63 Fundstellen):
  mit Punkt 1a werden 28 neu klar und keine neu schwach. Vor Punkt 1a waren
  es 29; der Unterschied ist die Betragsspalte des Mietvertrags, die schwach
  bleibt. Neu klar sind die 24 Zeilen der beiden Abrechnungen und beim
  Mietvertrag die Mieterzeilen sowie E-Mail und Telefon. Die Regel wirkt auf
  jede Dokumentart, auch auf Vertrag und Rechnung; dass ein Vertrag ohne Karte
  übernommen wird (ADR 0203, 0206), wird damit häufiger.
- 2026-10-26: Beim Mietvertrag kann der Rahmen auf ein anderes Vorkommen
  zeigen als das, dessen Zeile die Sicherheit gibt; die Sicherheit bleibt
  diese (ADR 0422, Issue #1240).

## Offene Punkte

- 2026-10-05: Nennt das Modell als Ausschnitt nur einen Teil der Zeile (etwa
  nur die Bezeichnung), misst die Sicherheit nur diesen Teil. Ob der Ausschnitt
  einer Tabellenzeile ihre Beträge immer enthält, ist an den echten Blättern
  nicht gemessen.
