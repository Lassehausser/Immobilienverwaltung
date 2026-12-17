---
id: 0352
titel: Ein Dokument, das mit Objekt hochgeladen wird, durchläuft die Erkennung trotzdem; nennt es sicher ein anderes Haus als seine Objektanschrift, wird es diesem zugeordnet, mit Hinweis und Weg zurück
status: entschieden
datum: 2026-10-13
bereich: fachlogik
betrifft:
  - lib/server/belege.ts
  - lib/server/belegentwurf.ts
  - lib/anschrift.ts
  - lib/beleg/objektzuordnung.ts
grundlage:
verwandt: [0065, 0228, 0292, 0294, 0350]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit #1055 (ADR 0350) hat die leere Karte „Letzte Rechnungen“ auf der Seite
eines Objekts einen Knopf „Rechnung hochladen“, und die Rechnung wird gleich an
diesem Objekt abgelegt. Die Erkennung, zu welchem Haus ein Dokument passt
(ADR 0294, `objektfrageAus`), läuft aber nur für Dokumente ohne Objekt. Lädt
der Vermieter von der falschen Objektseite hoch, liegt die Rechnung still im
falschen Haus, und das fällt erst in der Abrechnung auf. ADR 0350 hat das als
offenen Punkt an Lasse gegeben (#1036, „Noch offen“ 1).

Lasse hat am 2026-10-13 entschieden (Frage 3 der Wunschrunde): Ist die
Anschrift sicher gelesen und passt sie zu einem anderen Objekt, wird die
Rechnung mit einem Hinweis diesem Objekt zugeordnet, ohne dass der Vermieter
etwas tun muss.

Dagegen stand ein Einwand: Die Erkennung sucht ohne gekennzeichnete Anschrift
jede Anschrift im Text, auch die des Empfängers. Wohnt der Vermieter in einem
seiner Häuser, steht diese Anschrift auf vielen Rechnungen an ihn. Nennt eine
Rechnung ihr Objekt nicht (die Haftpflicht aus dem Lauf vom 2026-10-12 war so
ein Blatt), wäre das eigene Haus die einzige Anschrift im Text und „sicher“
erkannt. Die von der richtigen Objektseite hochgeladene Rechnung würde still
umgehängt. Lasse hat am 2026-10-13 die zwei Sicherungen dagegen angenommen
(Frage 25).

## Entscheidung

**1. Ein Dokument, das mit Objekt hochgeladen wird, durchläuft die Erkennung
wie eines ohne.** Das Objekt bleibt die Vorgabe des Vermieters, solange die
Erkennung nichts anderes sicher sagt.

**2. Umgehängt wird nur bei einer gekennzeichneten Objektanschrift.** Das ist
die Anschrift, die das Dokument ausdrücklich als die seines Objekts nennt: in
einem Feld der Lesung, im Urteil des Textmodells (ADR 0322) oder hinter einer
Beschriftung wie „Verbrauchsstelle:“ oder „Liegenschaft:“ (`genannteObjektanschrift`).
Eine Anschrift, die nur irgendwo im Text steht, etwa die des Empfängers, reicht
dafür nicht.

**3. Passt diese Anschrift sicher zu einem anderen Objekt** (`objekt_fall`
`sicher`, ADR 0294), ordnet der Server das Dokument diesem Objekt zu, ohne
Rückfrage. Bei `nicht_sicher`, `mehrere`, `keines` oder `unbekannt` bleibt es
beim vorbelegten Objekt.

**4. Der Server merkt sich die Wahl des Vermieters.** Das umgehängte Dokument
trägt einen Hinweis, welches Objekt vorbelegt war und welches erkannt wurde,
mit einem Weg zurück: „Zurück zu ‹Objekt›“ stellt die Vorgabe wieder her, und
danach hängt die Erkennung das Dokument nicht noch einmal um.

**5. Nur ungeprüfte Dokumente.** Was der Vermieter geprüft oder übernommen
hat, hängt die Erkennung nie um.

## Begründung

Ein Klick auf eine Objektseite ist eine Absicht, aber kein Blick auf die
Rechnung. Er ist leicht auf der falschen Seite getan. Eine ausdrücklich
genannte Objektanschrift auf dem Blatt ist dagegen der Beleg, nach dem ADR 0065
jede Rechnung ohne Objekt zuordnet. Gegen sie verliert die Vorgabe.

Die Empfängeranschrift sagt, wohin die Post ging, nicht wofür die Leistung
war. Für ein Dokument ohne Objekt ist sie als Vorschlag erträglich, weil der
Vermieter ihn sieht und bestätigt. Hier würde sie still eine richtige Wahl
überschreiben.

Lasse will keinen Pflichtklick: Der Hinweis informiert, der Weg zurück ist
für den seltenen Fall, dass die Erkennung irrt.

## Verworfene Alternativen

**Das vorbelegte Objekt gilt ohne Erkennung** (Stand nach #1055). Eine
Rechnung im falschen Haus fällt dann erst in der Abrechnung auf.

**Nur einen Hinweis zeigen und den Vermieter wählen lassen** (Empfehlung in
#1036). Lasse wollte die sichere Erkennung ohne Handlung des Vermieters.

**Umhängen bei jeder sicher erkannten Anschrift, auch ohne Kennzeichnung.**
Dann hängt die Empfängeranschrift eines selbst bewohnten Hauses richtig
abgelegte Rechnungen um (siehe Kontext).

## Folgen

- Das Dokument braucht ein Feld für das vorbelegte Objekt, damit Hinweis und
  Weg zurück wissen, wohin. Neue Spalte, also Migration.
- Die Liste der Dokumente und die Rechnungsseite zeigen den Hinweis mit dem
  Knopf (Nico). Der Satz ist ein Platzhalter (ADR 0334).
- Der offene Punkt 1 in ADR 0350 ist damit beantwortet. Die Datei gehört der
  Oberfläche; der Verweis dort kommt mit Nicos nächster Einreichung.
- 2026-10-14: Gebaut mit Migration 0122 (`beleg.objekt_vorbelegt_id`, beim
  Hochladen mit Objekt gesetzt). Umgehängt wird nach dem Lesen, vor der
  Übernahme ohne Karte (`objektNachDemLesen` in `rechnungenNachDemLesen`),
  damit die Kostenzeilen nicht im falschen Haus entstehen. Die Liste trägt
  `objekt_umgehaengt_von`; der Weg zurück ist
  `POST /api/belege/[id]/objekt-zurueck`. Wurde die Rechnung im neuen Haus ohne
  Karte übernommen, nimmt er die Übernahme zuerst zurück; eine geprüfte
  ändert der Vermieter wie jede andere in der Rechnungsmaske.

## Offene Punkte

- 2026-10-13: Ob eine nicht gekennzeichnete, aber sicher erkannte andere
  Anschrift wenigstens einen Hinweis ohne Umhängen geben soll. Heute nicht.
