---
id: 0462
titel: Verteilerschlüssel tragen das Zeichen ihrer Art in Grau, ohne eigene Farbe
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - components/schluesselmarke.tsx
  - app/globals.css
grundlage: []
verwandt: [0307, 0145, 0334]
ersetzt: 0410
geprueft: entfaellt
---

## Kontext

Seit ADR 0410 trägt jeder Verteilerschlüssel eine Marke in der Farbe seiner
Art: getönter Grund, farbiger Rand, farbiger Text, dazu ein Zeichen. Nico am
2026-11-05 auf der Übersicht einer Abrechnung: „Warum sehen die Schlüssel
farbig aus?“ In der Kostenliste stehen zwanzig und mehr Zeilen, jede mit einer
bunten Pille. Die Liste wird unruhig, und die Pillen ziehen den Blick stärker
als die Beträge daneben.

Drei Fassungen lagen als Entwurf vor: graues Zeichen mit normalem Text, nur das
Zeichen farbig, nur Text. Nico hat die erste gewählt.

## Entscheidung

1. **Ein gewählter Schlüssel steht als Zeichen und Name**, ohne Grund, Rand
   oder eigene Farbe. Der Name hat die Farbe des übrigen Textes, das Zeichen
   ist gedämpft grau.
2. **Die fünf Arten und ihre Zeichen bleiben** wie in ADR 0410: Größe mit
   Grundriss, Personen mit Person, Verbrauch mit Zähler, je Einheit mit
   Gebäude, Vermieter mit Euro.
3. **Zeichen und Name stehen überall, wo ein Schlüssel gewählt ist**, auch im
   geschlossenen Auswahlfeld.
4. **Die Auswahl ist nach Art gruppiert**, in der Reihenfolge oben. Ein
   bekannter Schlüssel aus einer alten Abrechnung oder der bestätigten Praxis
   steht zuerst, als „Wie 2025“. Leer heißt die Auswahl „Schlüssel wählen“.
5. **Auf der Seite eines Objekts** führt der Knopf „Abrechnungen“ zur Liste der
   Abrechnungen, gefiltert auf dieses Objekt.

## Begründung

- Farbe ist im Produkt für Stufen da: Rot hält an, Taupe heißt prüfen, Grün
  heißt erledigt (ADR 0307). Je weniger andere Farben auf einer Seite stehen,
  desto deutlicher sprechen diese.
- Das Zeichen trägt die Art schon allein. ADR 0410 hat es eingeführt, damit die
  Unterscheidung auch ohne Farbsehen lesbar bleibt. Es reicht auch für alle
  anderen.
- In einer langen Kostenliste soll der Blick auf Kostenart und Betrag gehen.
  Der Schlüssel ist eine Angabe unter mehreren, kein Signal.

## Verworfene Alternativen

- **Farbige Pille wie bisher (ADR 0410):** zu unruhig in langen Listen (Nico).
- **Nur das Zeichen farbig:** ruhiger, aber noch immer fünf Farben neben den
  Stufenfarben.
- **Nur Text ohne Zeichen:** die Art ist dann nicht mehr auf einen Blick zu
  sehen. Gegen das Überfliegen der Kostenliste hatte Lasse in #1199 genau das
  bemängelt.

## Folgen

- `components/schluesselmarke.tsx`: Die Marke verliert Grund, Rand und
  Textfarbe. Das Zeichen steht in der gedämpften Textfarbe.
- `app/globals.css`: Die Töne `--schluessel-*` entfallen, sobald nichts sie
  mehr nutzt.
- Gruppierung, Reihenfolge, „Wie 2025“ und der Verweis vom Objekt bleiben
  unverändert.

## Offene Punkte

- Die Überschriften der Gruppen sind Platzhalter bis zur Durchsicht der
  Meldungen (ADR 0334). Übernommen aus ADR 0410.
