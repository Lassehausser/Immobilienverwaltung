---
id: 0103
titel: Eine zeitgewichtete Bezugsgroesse vom Blatt wird nie ein Stammdatum
status: entschieden
datum: 2026-09-14
bereich: fachlogik
betrifft:
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/praxis.ts
  - lib/abrechnung/abrechnung.ts
grundlage: []
verwandt: [0026, 0042, 0047, 0090, 0098, 0101]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0090 verlangt die Wohnfläche spätestens beim Rechnen und nennt als Quelle
ausdrücklich eine frühere Betriebskostenabrechnung, wenn der Mietvertrag sie
nicht führt — der verbreitete Vordruck fragt sie nicht ab. Seit ADR 0098 wird
diese Abrechnung gelesen. Die Quelle ist damit da, und die naheliegende
Umsetzung wäre, die Quadratmeterzahl vom Blatt als Wohnfläche vorzuschlagen.

Beim Messen am 2026-09-14 ist aufgefallen, dass diese Zahl nicht die Wohnfläche
sein muss. Die Legende der eigenen Abrechnungen sagt wörtlich:

> „Ihre Einheiten" der Umlageschlüssel (Fläche, Nutzeinheiten, Personen und
> Miteigentumsanteile) werden taggenau berechnet. Eine unterjährige Nutzung
> führt daher zu einer Reduktion der Einheit des jeweiligen Umlageschlüssels
> (Beispiel: halbjährige Nutzung bei 50 qm = 25 qm).

Das Blatt trägt die Zahl an zwei Stellen: im Kopf als Angabe zur Wohnung, und in
jeder Tabellenzeile als Bezugsgröße der Umlage. Die zweite ist zeitgewichtet. Wer
sie als Wohnfläche übernimmt, schreibt bei einem unterjährigen Einzug **25 statt
50 Quadratmeter** dauerhaft in die Stammdaten.

Aus dem Bestand ist nicht zu entscheiden, ob auch die Kopfangabe zeitgewichtet
ist: in keinem der neun Blätter ist jemand unterjährig ein- oder ausgezogen, und
beide Zahlen sind deshalb gleich.

## Entscheidung

**Eine Bezugsgröße aus einer Tabellenzeile wird nie ein Stammdatum.** Sie ist
eine Rechengröße der fremden Abrechnung und keine Eigenschaft der Wohnung. Sie
wird wörtlich abgelegt, angezeigt und nie in ein Feld übernommen, das die
Wohnung beschreibt.

**Als Wohnfläche vorgeschlagen wird allein die Kopfangabe des Blattes**, und
auch sie nur, wenn der Abrechnungszeitraum und das Mietverhältnis sich decken.
Deckt sich beides nicht, gibt es keinen Vorschlag.

**Ein vorhandener Wert wird nie überschrieben.** Was aus einem Blatt kommt, ist
ein Vorschlag mit Bestätigung, so wie jede andere Angabe aus einem Beleg.

**Die Software rechnet Zeit nie in Fläche.** Der Zeitanteil entsteht im
Rechenkern, wo `verteileAufZeiten` die Anteile über die Mietverhältnisse
zerlegt. Fläche bleibt Fläche.

## Begründung

Der Fehler wäre still und dauerhaft. 25 Quadratmeter für eine Wohnung sehen
plausibel aus; niemand stutzt. Danach rechnet **jede** folgende Abrechnung mit
der halben Fläche, und der Fehler wandert von der Quelle in alle Ergebnisse.

Er ist zudem von der Art, gegen die keine der vorhandenen Sicherungen hilft. Die
Verankerung aus ADR 0042 prüft, ob eine Zahl richtig **gelesen** wurde — sie ist
richtig gelesen. Die Gegenrechnung aus ADR 0037 prüft, ob die Zahlen auf dem
Blatt zusammenpassen — sie passen zusammen. Der Fehler liegt in der Bedeutung,
und Bedeutung prüft keine Arithmetik.

**Warum die Trennung von Zeit und Fläche nicht verhandelbar ist.** Die
Reduktion auf 25 Quadratmeter ist die Methode der fremden Hausverwaltung auf dem
Papier, nicht die dieser Software. Hier verteilt der Rechenkern erst auf die
Wohnungen und zerlegt dann nach Zeit über die Mietverhältnisse; was in keinen
Zeitraum fällt, trägt der Vermieter (ADR 0026). Beides zugleich zu tun — die
Fläche kürzen **und** nach Zeit zerlegen — kürzte zweimal.

**Warum die Kopfangabe und nicht ein Rückrechnen.** Aus dem Zeilenwert ließe
sich die volle Fläche zurückrechnen, wenn die Nutzungsdauer bekannt wäre. Sie
steht aber erst fest, wenn das Mietverhältnis erfasst ist — und das ist genau
der Schritt, den die Zahl erst ermöglichen soll. Die Rechnung setzte voraus, was
sie liefern sollte.

**Warum die Bedingung „Zeitraum deckt sich".** Sie ist die einzige, die ohne
Rückfrage entscheidbar ist: beide Angaben stehen auf demselben Blatt. Deckt sich
der Abrechnungszeitraum mit dem Mietverhältnis, kann keine Zeitgewichtung
stattgefunden haben. Deckt er sich nicht, ist unbekannt, ob eine stattfand — und
unbekannt heißt kein Vorschlag, dieselbe Linie wie überall sonst.

## Verworfene Alternativen

**Die Zeilenangabe nehmen, wenn die Kopfangabe fehlt.** Bequem, und der Fall
tritt häufig ein — bei einer angeschnittenen Aufnahme fehlt der Kopf zuerst.
Genau dann wäre der Vorschlag am gefährlichsten, weil niemand mehr die zweite
Zahl daneben hat.

**Aus dem Zeilenwert zurückrechnen.** Siehe oben: setzt voraus, was es liefern
soll. Dazu käme, dass die Zeitgewichtung taggenau ist und eine Rückrechnung
deshalb auf den Quadratzentimeter genau falsch würde.

**Gar keinen Vorschlag machen und immer fragen.** Sicher und teuer. ADR 0090 hat
die Abrechnung ausdrücklich als Quelle benannt, damit der Vermieter die Zahl
nicht suchen muss; sie ganz zu verwerfen nähme ihm den Nutzen und ließe das
Problem ungelöst.

**Die Zeitgewichtung übernehmen und die eigene Zeitzerlegung abschalten.** Hieße,
die Methode der fremden Abrechnung ins Datenmodell zu holen. Sie ist nicht
falsch, aber sie ist nicht unsere, und sie ließe sich für Wohnungen ohne
fremdes Blatt nicht durchhalten. Zwei Verfahren nebeneinander wären an der
ersten gemischten Abrechnung auseinandergelaufen.

## Folgen

2026-09-14: Der Fragebogen fragt beide Zahlen **getrennt** ab —
`bezugsgroesse_einheit` im Kopf und `bezugsgroesse_einheit` je Zeile. Das war
schon so gebaut; diese Entscheidung schreibt den Grund dazu, damit die Trennung
nicht bei der nächsten Vereinfachung verschwindet.

2026-09-14: `praxis.ts` rechnet ausschließlich mit der Kopfangabe. Die
Zeilenangabe bleibt Text und geht in keine Probe ein.

2026-09-14: Die Probe auf die Flächensumme schlägt nur nach oben an. Eine Summe
**unter** der Gesamtfläche ist bei zeitgewichteten Zahlen der Normalfall und
kein Befund; eine Summe darüber bleibt ein Widerspruch im Dokument.

## Offene Punkte

2026-09-14: **Ob die Kopfangabe selbst zeitgewichtet ist, ist nicht entschieden,
sondern unbekannt.** In den neun gemessenen Blättern ist niemand unterjährig
ein- oder ausgezogen, und beide Zahlen sind gleich. Die Messgröße steht fest:
das erste Blatt mit einem unterjährigen Mietverhältnis beantwortet es. Bis dahin
trägt die Bedingung „Zeitraum deckt sich" die Sicherheit allein.

2026-09-14: **Dieselbe Frage stellt sich für die Personenzahl.** Die Legende
nennt Personen ausdrücklich mit — „5,58 Pers." im Bestand ist bereits eine
zeitgewichtete Zahl und keine Kopfzahl. Für sie gilt dieselbe Regel, aber es
gibt bisher keinen Weg, aus einem Blatt eine Personenzahl vorzuschlagen; wenn er
kommt, gehört diese Entscheidung dort mitgelesen.
