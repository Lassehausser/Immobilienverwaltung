---
id: 0456
titel: Jede Kopfzeile der eigenen Abrechnung hat eine Stelle auf dem Blatt; Datum, Einheiten, Fläche und Personen fragen ihre Fundstelle ab, die Miteigentumsanteile teilen sich ihre, die Personen der Einheit zeigen auf ihre Kostenzeile, und ein verworfener Wert hat keinen Rahmen
status: entschieden
datum: 2026-11-03
bereich: fachlogik
betrifft:
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/verankerung.ts
  - lib/beleg/beschriftung.ts
  - lib/beleg/pruefung.ts
  - lib/personen-aus-abrechnung.ts
  - lib/server/eigene-abrechnung.ts
grundlage: []
verwandt: [0219, 0300, 0306, 0335, 0338, 0363, 0447]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1531 verlangte, erst zu messen, wo ein gelesener Wert ohne Rahmen
dasteht, und dann gezielt Fundstellen anzufragen. Gemessen wurde am
2026-11-03 über die archivierten Testläufe: 156 Dokumente aus zehn Läufen,
jedes so zusammengesetzt wie am Server (`dokumentaufbau`, Kopf und
Folgeblätter, Ortswahl aus ADR 0422).

Die erste Zählung desselben Tages war zu hoch. Sie hatte zusammengefügte
Verträge ohne die Seiten ihrer Blätter gezählt. Richtig gezählt fehlt der
Rahmen bei der Umlagevereinbarung in 14 von 306 Zeilen, nicht in 132 von 431.
Wo er sonst fehlt, fehlt er meist zu Recht, und der Server fängt es schon ab:
eine Postleitzahl, die nicht bei der Anschrift steht (ADR 0219, ADR 0390),
ein gerechneter Erhöhungsbetrag (ADR 0437), Mitvermietetes ohne Preis, das
seit ADR 0339 nicht vorgeschlagen wird.

Sichtbar bleibt eine Lücke auf dem Prüfbildschirm der eigenen Abrechnung.
Sechs Zeilen haben keine Stelle auf dem Blatt, weil der Fragebogen für ihren
Wert keine Fundstelle abfragt oder keine Feldtabelle sie sucht:

| Zeile am Bildschirm | Schlüssel | gelesen in |
|---|---|---|
| Erstellt am | `erstellt_am` | 13 von 14 |
| Einheiten im Objekt | `einheiten_gesamt` | 13 von 14 |
| Fläche der Einheit | `bezugsgroesse_einheit` | 9 von 14 |
| Personen im Objekt | `personen_gesamt` | 5 von 14 |
| Personen der Einheit | `personen_einheit` | aus den Kostenzeilen |
| Miteigentumsanteil der Einheit | `miteigentumsanteil_einheit` | selten |

Ohne Stelle leitet der Bildschirm den Zustand `ohne_aussage` ab
(`zustandAus` in `components/blattpruefer.tsx`). Eine solche Zeile wird nie
klar, auch wenn sie richtig gelesen ist. Das widerspricht ADR 0306 (Regel 9):
nur Unklares trägt „prüfen“. Zwei dieser Werte verwirft die Gegenrechnung
außerdem in einem bestimmten Fall. Dann sind Fläche oder Zahl der Einheiten
in Wahrheit Miteigentumsanteile (`pruefeEigeneAbrechnung`, ADR 0300).

## Entscheidung

1. **Der Fragebogen fragt vier Fundstellen dazu**, jede direkt hinter ihrem
   Wert: `erstellt_am_fundstelle`, `gesamt_personen_fundstelle`,
   `einheiten_gesamt_fundstelle` und `bezugsgroesse_einheit_fundstelle`.

2. **Die Feldtabelle sucht sie unter dem Schlüssel des Bildschirms.**
   - `erstellt_am` als Datum in der Schreibweise des Blattes und nur mit Tag
     klar, wie das Rechnungsdatum (ADR 0363). Steht dasselbe Datum mehrmals
     da, zeigt der Rahmen auf die Stelle neben „erstellt“, „Datum“, „den“
     oder „vom“ (ADR 0445).
   - `einheiten_gesamt` und `personen_gesamt` mit Stütze und ohne Rückfall
     auf den Wert (`kurz`). Die Zahl muss im Ausschnitt stehen. Gesucht wird
     nie nach einer „6“ irgendwo auf der Seite.
   - `bezugsgroesse_einheit` mit Stütze und dem Wert als Rückfall, wie die
     Gesamtfläche.

3. **Die Miteigentumsanteile des Hauses und der Einheit teilen sich
   `miteigentumsanteile_fundstelle`**, wie die vier Felder der Anschrift
   ihre. Jeder der beiden Werte trägt eine Stütze: Seine Zahl muss im
   Ausschnitt stehen, sonst hat er keinen Rahmen. Das gilt seit heute auch
   für die Anteile des Hauses. Bis dahin konnte ihr Rahmen auf der Zeile
   „Ihre Miteigentumsanteile 207,00“ landen. Der Anteil der Einheit sucht
   nicht nach seinem Wert allein (`kurz`).

4. **Die Personen der Einheit zeigen auf ihre Kostenzeile.** Der Wert kommt
   aus den Zeilen nach Personen (`personenDerWohnungInDenZeilen`,
   ADR 0335 Punkt 4) und nicht aus dem Kopf. Sein Rahmen ist deshalb der
   Rahmen der ersten Kostenzeile nach Personen. Das ist ein Nachschlagen,
   keine Rechnung. Ohne Wert gibt es keinen Rahmen.

5. **Ein verworfener Wert hat keinen Rahmen.** Verwirft die Gegenrechnung
   Datum, Fläche, Einheiten, Personen oder einen Miteigentumsanteil,
   enthalten die Fundstellen des Vorschlags für diesen Schlüssel nichts.
   Sonst zeigte der Bildschirm eine leere Zeile mit einem Rahmen auf eine
   Zahl, die etwas anderes ist.

6. **Schon gelesene Abrechnungen werden nicht neu gelesen.** Ohne die neuen
   Fundstellen finden sich dort nur Werte, die sich selbst suchen dürfen:
   das Datum in der Schreibweise des Blattes und die Fläche als Wert, wie
   die Gesamtfläche. Einheiten und Personen im Objekt bekommen erst mit dem
   nächsten Lesen einen Rahmen. Die Miteigentumsanteile und die Personen
   der Einheit bekommen ihn auch an gelesenen Blättern, denn sie nehmen
   eine Stelle, die schon abgelegt ist. Nachgemessen am Archiv vom
   2026-11-03: Das Datum hat in 13 von 13 Abrechnungen einen Rahmen, die
   Fläche in 7 von 9. Drei davon sind Miteigentumsanteile und verlieren ihn
   nach Punkt 5 wieder.

## Begründung

Eine Zeile, die nie klar werden kann, macht „prüfen“ wertlos. Bei jeder
eigenen Abrechnung stünden dieselben drei bis fünf Zeilen da, gleich wie gut
sie gelesen sind. Der Vermieter lernt, die Marke zu übergehen, und übergeht
sie dann auch dort, wo sie zählt.

Vier kurze Ausschnitte machen die Antwort des Modells kaum länger. Gerechnet
wird dadurch nichts (Regel 3): Der Rahmen sagt nur, wo der gelesene Wert
steht.

Die Stütze steht an jeder dieser Zahlen, weil sie kurz sind. „6“ oder „3“
steht auf jedem Blatt mehrmals. Ein Ausschnitt, der die Zahl nicht enthält,
gehört zu einer anderen Zahl. Ein falscher Rahmen ist schlechter als keiner
(ADR 0219).

Die Miteigentumsanteile brauchen keine eigene Frage. Ihr Ausschnitt trägt in
der Praxis die Zahl der Einheit, und die gemeinsame Stelle wirkt auch für
schon gelesene Blätter.

## Verworfene Alternativen

- **Die Zeilen ohne Stelle am Bildschirm als klar zeigen.** „Klar“ heißt:
  gefunden und gut lesbar. Ohne Stelle gibt es keine Messung, und die
  Oberfläche entscheidet das nicht selbst.
- **Den Wert ohne Fundstelle auf der Seite suchen**, wie die IBAN
  (`selbst`, Issue #920). Das wirkte auch für schon gelesene Blätter. Bei
  kleinen Zahlen fände es aber die erste beliebige Stelle.
- **Eine eigene Fundstelle für den Miteigentumsanteil der Einheit.** Das
  wäre eine Frage mehr an das Modell und wirkte nicht für gelesene Blätter.
  Die gemeinsame Stelle mit Stütze trägt beides.
- **Eine Fundstelle für die Kopfzahl der Wohnung (`personen_wohnung`).**
  Der Bildschirm zeigt diese Zahl nicht. Die Personen der Einheit dort sind
  die aus den Kostenzeilen.

## Folgen

- `lib/beleg/eigene-abrechnung-schema.json`: vier Fundstellen.
  `lib/beleg/verankerung.ts`: sechs Einträge in
  `FELDTABELLEN.eigene_abrechnung`, dazu die Stütze an
  `miteigentumsanteile_gesamt`. `lib/beleg/beschriftung.ts`: die
  Beschriftung des Datums. `lib/beleg/pruefung.ts`: die vier Felder im Typ
  der Rohfassung.
- `lib/personen-aus-abrechnung.ts`: welche Zeile die Personen der Einheit
  trägt. `lib/server/eigene-abrechnung.ts`: Rahmen der Personen der Einheit,
  ohne Rahmen für verworfene Werte.
- Die Oberfläche ändert sich nicht. Sie liest `fundstellen[schluessel]`
  schon heute. Ob der Nachbau in `app/anbindung/mock.ts` die neuen Rahmen
  zeigen soll, entscheidet Nico.
- Test: `lib/beleg/__tests__/fundorte-1531.test.ts` (Suche) und
  `tests/fundorte-1531-vorschlag.test.ts` (Rahmen im Vorschlag).
- Wie das Modell die vier neuen Fragen beantwortet, zeigt erst das nächste
  Lesen. Im Archiv stand bei „Einheiten im Objekt“ fünfmal „1.000,00“, also
  Miteigentumsanteile. Dort sorgt die Stütze dafür, dass kein Rahmen auf
  eine falsche Zahl zeigt. Die falsche Zahl selbst hält sie nicht auf.

## Offene Punkte

- Die übrigen Lücken aus #1531, rund 30 Stellen in 93 Verträgen: Der
  Ausschnitt des Modells weicht dort in ein, zwei Zeichen vom erkannten Text
  ab. Eine Suche, die das duldet, ist eine eigene Entscheidung.
- Die Messdienstabrechnung zeigt Zeitraum, Objekt, Brennstoff und
  CO2-Anteil ohne Zustand (`components/paketpruefung.tsx`). Fundstellen
  dafür lohnen erst, wenn der Bildschirm sie als Zeilen mit Zustand zeigt.
