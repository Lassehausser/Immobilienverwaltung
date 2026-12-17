---
id: 0460
titel: Der Zeichenvergleich übergeht die Formelschreibweise der Texterkennung, und ein langer Ausschnitt, der nirgends wörtlich steht, findet seine Stelle mit wenigen abweichenden Zeichen, nie mit einer anderen Ziffer und nur, wenn der gelesene Wert dort steht
status: entschieden
datum: 2026-11-03
bereich: fachlogik
betrifft:
  - lib/beleg/verankerung.ts
  - lib/beleg/bloecke.ts
grundlage: []
verwandt: [0042, 0219, 0363, 0422, 0434, 0456]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1531. Die Messung vom 2026-11-03 über die archivierten Testläufe
(156 Dokumente aus zehn Läufen, zusammengesetzt wie am Server) zeigte rund 30
Werte im Mietvertrag und einige in Rechnung und Mietanpassung, die einen
Ausschnitt haben und trotzdem keinen Rahmen. Der Rahmen hängt am
Zeichenvergleich: Der Ausschnitt des Modells muss wörtlich im Seitentext der
Texterkennung stehen. Bis auf Leerraum, Groß- und Kleinschreibung, die
Auszeichnung des Markdown und den Tausenderpunkt muss jedes Zeichen gleich
sein.

Woran es scheiterte, Fall für Fall angesehen:

1. **Die Texterkennung streut Formelschreibweise ein.** Auf 1.044 Seiten
   standen 440 Formelklammern „\( … \)“, 110 „\frac“, dazu „\bullet“,
   „\text{…}“ und hochgestellte Fußnoten „^{1}“. Das Modell schreibt sie
   nicht ab. „als Vermieter, \(\bullet\) vertreten durch …“ fand den
   Ausschnitt „als Vermieter, vertreten durch …“ nicht, ein Zeitraum mit
   „pro Jahr/365^{1}“ den seinen ebenso wenig.
2. **Das Modell schreibt ein, zwei Zeichen anders ab.** „Generalbevollmächtigter“
   gegen „Generalbevollmichtigter“ der Erkennung, „die Kosten des Betriebs“
   gegen „die Kosten a) des Betriebs“, „Wir bitten Sie, unserem …“ gegen
   den Satz ohne Komma.
3. **Das Modell erfindet etwas.** „5.2 die Kosten des Betriebs …“, wo auf
   dem Blatt „4.“ steht. Ein gerechneter Erhöhungsbetrag (ADR 0437), dessen
   Satz „von derzeit 970 € auf künftig 1.160 €“ fast wörtlich dasteht. Ein
   Zustimmungsdatum zum Satz „Wir bitten Sie, unserem
   Mieterhöhungsverlangen zuzustimmen“, in dem kein Datum steht.

Fall 1 und 2 sollen ihre Stelle finden, Fall 3 nicht. Lasse hat am
2026-11-03 nach einer Erklärung der drei Fälle und der Sicherungen
entschieden: „Aufräumen und Toleranz“.

## Entscheidung

1. **Die Vergleichsform übergeht die Formelschreibweise der
   Texterkennung**, auf beiden Seiten des Vergleichs wie die übrige
   Auszeichnung: Formelklammern und Befehle mit Rückstrich, geschweifte
   Klammern, Dollar und Dach. Ein hoch- oder tiefgestellter Teil in
   geschweiften Klammern fällt **samt Inhalt** weg, sonst stünde aus
   „365^{1}“ die Zahl „3651“ da. Der Inhalt einer Formel ohne geschweifte
   Klammern bleibt: „\(70\%\)“ wird „70%“.

2. **Steht ein Ausschnitt auf keiner Seite wörtlich**, wird er ein zweites
   Mal gesucht, mit wenigen abweichenden Zeichen. Gefunden ist die Stelle
   nur, wenn alles zugleich gilt:
   1. Der Ausschnitt hat mindestens **30 Zeichen**, gezählt in der
      Vergleichsform.
   2. Höchstens **6 von 100 Zeichen** weichen ab (eingefügt, weggelassen
      oder ersetzt), abgerundet.
   3. **Die Ziffern sind dieselben**, in derselben Reihenfolge. Eine Zahl
      wird nie ungefähr gefunden.
   4. **Der gelesene Wert steht an der Stelle**, wenn er im Ausschnitt
      wörtlich steht. Ein Betrag steht dort als Zahl (ADR 0434), ein Datum
      in einer Schreibweise des Blattes (ADR 0363), gleich, ob es im
      Ausschnitt stand.

3. **Die Reihenfolge der Suche** ist: der Ausschnitt wörtlich auf allen
   Seiten, dann der Wert, der sich selbst sucht (die IBAN, Issue #920),
   dann der Ausschnitt mit wenigen Abweichungen auf allen Seiten, zuletzt
   der Betrag als Zahl. Eine ungefähre Stelle auf Seite 1 schlägt nie die
   genaue auf Seite 3. Das gilt für den Rahmen (`findeFundstellen`) und für
   die Verankerung beim Lesen (`verankereGelesenes`).

4. **An der ungefähren Stelle gilt alles wie an der genauen.** Die
   Sicherheit ist die der Wörter dort. Steht derselbe Text mehrmals da,
   wählt die Beschriftung den Ort (ADR 0422), und die Seite eines anderen
   Schreibens zählt nicht. Der Weg heißt `unscharf`, damit sich zählen
   lässt, wie oft er trägt.

## Begründung

Fall 1 ist kein Lesefehler, sondern Schreibweise. Die Formelzeichen sind
Auszeichnung wie die Tabellenstriche, die der Vergleich seit jeher übergeht.
Der Schritt ist symmetrisch und macht nichts gleich, was verschieden ist.
Nur die Fußnote verliert ihre Ziffer, und eine Fußnotenziffer ist kein Wert.

Fall 2 ist meist ein schlecht erkanntes Wort. Die Sicherheit der Wörter
dort ist dann ohnehin niedrig: Beim Vermieter mit „Generalbevollmichtigter“
liegt sie bei 0,34, das Feld steht also auf „prüfen“. Der Rahmen zeigt dem
Vermieter, wo er nachsehen soll. Bisher bekam er dort gar keinen.

Die vier Bedingungen trennen Fall 2 von Fall 3:
- Bei einem kurzen Ausschnitt ändert ein Zeichen die Bedeutung. Ein „x“
  vor dem falschen Kästchen ist ein anderer Stellplatz. Ab 30 Zeichen
  bleibt bei 6 von 100 höchstens ein Zeichen je 17 frei.
- Eine Ziffer trägt den Wert. Wer sie toleriert, verwechselt
  Abschnitt 4 und 5 oder 970 € und 990 €.
- Ein Satz, aus dem ein Wert gerechnet oder geraten ist, steht oft fast
  wörtlich da. Der Wert selbst steht dort nicht, und daran ist er zu
  erkennen.

## Verworfene Alternativen

- **Ziffern mit tolerieren.** Das ergäbe in der Messung zwei Rahmen mehr,
  beide mit Ziffern, die so nicht auf dem Blatt stehen: eine Zeile der
  Umlagevereinbarung mit der Nummer „15.“, die das Blatt nicht trägt, und
  eine Befristung, deren Ausschnitt andere Ziffern nennt als der Absatz.
- **Jede ungefähre Stelle grundsätzlich auf „prüfen“ setzen.** Die
  Sicherheit der Wörter sagt das schon, wo die Abweichung ein schlecht
  gelesenes Wort ist. Weicht das Modell nur im Komma ab, wäre „prüfen“
  falsch.
- **Die Toleranz in jede Suche einbauen**, auch beim Wiederfinden der
  Blöcke. Ein Block trägt seinen eigenen Text, dort gibt es nichts zu
  tolerieren, und jeder Treffer mehr dort verschiebt Rahmen, die heute
  stimmen.
- **Das Modell um einen wörtlicheren Ausschnitt bitten.** Das wirkt nur für
  neue Lesungen und macht die Antwort länger. Ob es überhaupt trägt, wäre
  erst zu messen.

## Folgen

- `lib/beleg/verankerung.ts`: `FORMEL` und `formelzeichen` in der
  Vergleichsform, `verankereUnscharf` mit den vier Bedingungen, der Weg
  `unscharf`, der zusätzliche Durchgang in `verankereGelesenes`.
  `lib/beleg/bloecke.ts`: der Durchgang `unscharf` in `findeFundstellen`,
  mit Ortswahl.
- Nachgemessen am Archiv vom 2026-11-03, alle Rahmen aller 156 Dokumente
  vorher und nachher: **16 neue Rahmen, keiner verloren, keiner verschoben,
  keine Sicherheit verändert.** Neu sind im Mietvertrag Vermieter (3),
  Umlagevereinbarung (4), Verteilerschlüssel (1), Zubehör (1),
  Befristung (1) und Personenzahl (1), in der Rechnung der Zeitraum von
  vier Zeilen und in einer Mietanpassung die Zustimmung, die ohne Wert
  gelesen ist. Der gerechnete Erhöhungsbetrag und das Zustimmungsdatum ohne
  Datum im Satz bleiben ohne Rahmen.
- Die Verankerung von vier Rechnungszeilen geht jetzt über den Ausschnitt
  statt über den Wert allein, weil die Fußnote nicht mehr stört. Ihr Rahmen
  bleibt derselbe.
- Laufzeit: Die Vergleichsform einer Seite wird für die ungefähre Suche
  gemerkt. Eine Vorprüfung verwirft Stellen, an denen zu wenige Stücke
  des Ausschnitts wörtlich stehen: Ein abweichendes Zeichen zerstört
  höchstens eines. Ein Suchschritt kostet damit 0,06 ms statt 0,48 ms.
  Der Unterschied über das ganze Archiv lag innerhalb der Schwankung
  der Messung.
- Test: `lib/beleg/__tests__/unscharf-0460.test.ts`. Jede der drei
  Sicherungen (Länge, Ziffern, Datum) ist einzeln abgeschaltet worden,
  und je ein Test schlug an.

## Offene Punkte

- 30 Zeichen und 6 von 100 sind Startwerte aus 156 Dokumenten unserer
  eigenen Testkonten. Mit den Unterlagen der Testnutzer ist nachzumessen,
  wie oft der Weg `unscharf` trägt (`scripts/positionen.mjs`).
- Das Zustimmungsdatum der Mietanpassung hat weder Datumsform noch Stütze
  in der Feldtabelle. Steht der Ausschnitt einmal wörtlich da, bekommt ein
  geratenes Datum den Rahmen des Satzes „Wir bitten Sie, … zuzustimmen“.
  Das ist ein Fall für die Feldtabelle, nicht für diese Suche.
