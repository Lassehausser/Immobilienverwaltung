---
id: 0235
titel: Die Verträge der Einrichtung stehen nach Haus und Wohnung geordnet, der neueste zuerst, und ein Lesefehler der Straße wird über die Mehrheit der Dokumente vorgeschlagen
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/server/wiedererkennung.ts
  - lib/beleg/wiedererkennung.ts
  - lib/anschrift.ts
  - lib/lesefehler.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/vertragsanpassungen.ts
  - lib/server/belege.ts
  - lib/vertragsordnung.ts
  - lib/server/vertragsordnung.ts
  - lib/server/uebernahme.ts
  - components/upload.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
grundlage: []
verwandt: [0036, 0045, 0074, 0173, 0213, 0219, 0223, 0226, 0228, 0234]
ersetzt:
geprueft: entfaellt
---

## Kontext

Auf dem Prüfbildschirm der Mietverträge
(`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`) stehen die
Dokumente in drei Gruppen: noch zu prüfen, kein Mietvertrag oder unlesbar,
erledigt. Erledigtes steht unten (Rückmeldung vom 2026-09-24). Innerhalb
jeder Gruppe gilt die Reihenfolge des Hochladens; Haus, Wohnung und
Vertragsbeginn spielen keine Rolle (Issue #522, Durchlauf am Morgen des
2026-09-30).

Gelesen ist beim Öffnen der Seite schon alles: der Weiter-Knopf der Station
wartet, bis jedes Blatt gelesen ist (Entscheidung vom 2026-09-11, Issue #311).
Es fehlt also nicht die Zeit zum Ordnen, sondern das Ordnen selbst.

Dazu kommt: jeder Vorschlag wird für sich gegen den **Bestand** gerechnet
(`zuordnungAusBestand` in `lib/server/wiedererkennung.ts`, aufgerufen je
Dokument aus `vertragsvorschlag`), nie gegen die anderen hochgeladenen
Dokumente. Vor der ersten Übernahme gibt es keinen Bestand und damit keinen
Vorschlag. Die Seite holt die Vorschläge deshalb nach jeder Übernahme neu
(`vorschlaegeNeuHolen`).

Und ein Lesefehler in der Anschrift („Barkomistraße“ statt „Brakonistraße“)
steht in einem von sechs Dokumenten desselben Hauses. Die anderen fünf lesen
richtig, und nichts nutzt das. Wird das verlesene zuerst übernommen, heißt das
Haus im Bestand danach falsch.

Folge für den Vermieter: er prüft in zufälliger Reihenfolge, springt zwischen
Häusern, sucht selbst, was zu einer Wohnung gehört. Prüft er einen alten
Vertrag vor dem heutigen, macht er Arbeit, die ADR 0213 ihm erspart: ein vor
dem Stichtag abgelöster Vertrag wird als früherer abgelegt statt übernommen.

Lasse am 2026-09-30, wörtlich: „Oder wir sortieren nach Einheit und Objekt.
In der Einheit und dem Objekt die chronologische Anordnung.“ Und: „wenn man
aus der Masse Überschneidungen hat in Adresse oder so, Signale summieren, die
ab einem gewissen Threshold falsch ausgelesene Einträge korrigieren“. Auf
Vorschlag von Claude entschieden: innerhalb der Wohnung der neueste Vertrag
zuerst; die Mehrheit nur als Vorschlag und ohne Modell.

## Entscheidung

**Der Server ordnet die Dokumente der Station „Mietverträge“ nach Haus, darin
nach Wohnung, darin nach Vertragsbeginn absteigend, und schlägt für eine
verlesene Straße die Schreibweise vor, die die Mehrheit der Dokumente
desselben Hauses liest. Die Oberfläche zeigt die Ordnung nur an.**

Im Einzelnen:

**1. Gruppiert wird über alle Dokumente zusammen mit dem Bestand.** Einbezogen
sind die gelesenen Verträge und Mieterhöhungsschreiben der Station, auch die
schon erledigten, und die Häuser und Wohnungen im Bestand. Ein erledigtes
Dokument steht über sein Mietverhältnis fest in Haus und Wohnung.

**2. Haus.** Zwei Dokumente gehören zum selben Haus, wenn ihre Anschriften
nach der einen Regel für Anschriften zueinander passen (ADR 0228, Punkt 3:
Straße gleich nach ADR 0213, Hausnummer genau gleich, kein anderer Ort). Ein
Dokument, das zu einem Haus im Bestand passt, gehört zu diesem (`findeHaus`).

**3. Wohnung.** Innerhalb eines Hauses nach denselben Zeichen, mit denen ein
Vertrag seine Wohnung im Bestand wiederfindet: über die Lage (ADR 0213,
Punkt 2), über denselben Mieter oder anschließende Zeiträume (ADR 0223). Ein
Mieterhöhungsschreiben steht bei dem Vertrag, bei dem es nach ADR 0226
vorbelegt ist.

**4. Reihenfolge in der Wohnung: der neueste Vertrag zuerst**, nach
gelesenem Beginn absteigend. Ein Vertrag ohne gelesenen Beginn steht am Ende
seiner Wohnung.

**5. Was sich nicht sicher zuordnen lässt, steht in einer Gruppe „ohne
Zuordnung“ am Ende.** Ein Dokument ohne lesbare Straße oder Hausnummer, eines,
das zu zwei Häusern passt, und eines, das weder Vertrag noch Schreiben ist
und dessen Art nicht bestätigt wurde (ADR 0234).

**6. Die Mehrheit schlägt die Schreibweise der Straße vor.** Für ein Dokument
wird eine andere Schreibweise vorgeschlagen, wenn

- seine gelesene Straße innerhalb der Toleranz von ADR 0213 zu ihr liegt,
- **mindestens zwei andere** Dokumente derselben Gruppe sie übereinstimmend
  lesen — Buchstabe für Buchstabe nach der Umformung aus
  `docs/fachwissen/anschrift.md`, mit derselben Hausnummer und, wo beide eine
  lesen, derselben Postleitzahl,
- und es keine zweite solche Schreibweise gibt.

Der Vorschlag nennt seinen Grund („5 von 6 Dokumenten lesen
Brakonistraße“). Er wird nie still übernommen; bestätigt wird wie heute im
Prüfbildschirm, am Feld der Straße.

**7. Hausnummer und Postleitzahl werden nicht über die Mehrheit
vorgeschlagen.** Beide verlangt ADR 0213 genau, und die Mehrheit ändert daran
nichts.

**8. Kein Modell** (Regel 3). Verglichen werden Zeichenketten wie in ADR 0213
und 0228, gezählt wird im Code. Es gibt keinen zweiten Modellaufruf, ADR 0036
bleibt unberührt.

**9. Die Oberfläche gruppiert und rechnet nicht.** Sie bekommt Gruppen,
Reihenfolge und Vorschläge vom Server (ADR 0045). Wie Erledigtes innerhalb
der Gruppen dargestellt wird, entscheidet sie (Nico). Vorschlag: ein Haus,
dessen Dokumente alle erledigt sind, rückt ans Ende.

**Ausdrücklich nicht Teil dieser Entscheidung:** schneller lesen, also
mehrere Dokumente zugleich an Mistral. Das bleibt bei #311 und #318.

Festgelegt beim Festhalten, zur Durchsicht durch Lasse:

- **Die eigene Schreibweise muss in der Minderheit sein.** Zur Bedingung aus
  Punkt 6 kommt: die Schreibweise des Dokuments selbst lesen weniger
  Dokumente als die vorgeschlagene. Ohne diese Zeile bekäme bei zwei gegen
  zwei jede Seite die andere vorgeschlagen.
- **Der Bestand geht vor.** Ist die Gruppe einem Haus im Bestand zugeordnet,
  schlägt ADR 0213 und 0228 schon dessen Schreibweise vor, und die Mehrheit
  schweigt. Sie spricht, solange es für die Gruppe kein Haus gibt, also vor der
  ersten Übernahme — genau dann, wenn ein verlesenes Dokument das Haus falsch
  anlegen würde.
- **Jedes gelesene Dokument zählt als Stimme**, auch ein erledigtes: gezählt
  wird die Lesung vom Blatt, nicht der Wert im Bestand.
- **Die Häuser stehen nach Straße und Hausnummer, die Wohnungen nach
  Geschoss von unten nach oben**, Wohnungen ohne erkannte Lage am Ende ihres
  Hauses.
- **Ob der Vermieter den Vorschlag der Mehrheit angenommen hat,** wird mit dem
  Zuordnungsabgleich festgehalten (ADR 0213, Punkt 6), damit die Schwelle an
  echten Fällen nachgestellt werden kann.

## Begründung

**Warum nach Haus und Wohnung.** So denkt der Vermieter über seinen Bestand,
und so steht er nach der Einrichtung da. Wer eine Wohnung vor sich hat,
prüft ihre Verträge zusammen und sieht, dass es drei Mieter nacheinander
waren; verstreut sieht er es nicht.

**Warum der neueste Vertrag zuerst.** Der heutige Mieter legt die Wohnung an.
Die älteren Verträge derselben Wohnung finden sie danach über Lage, Mieter
oder Zeitraum wieder, und wer vor dem Stichtag abgelöst wurde, wird als
früherer Vertrag abgelegt statt übernommen (ADR 0213, Punkt 4). Beginnt der
Vermieter beim ältesten, übernimmt er erst einen Vertrag, den er gar nicht
bräuchte, und der jüngere muss ihn danach ablösen.

**Warum der Server gruppiert.** Die Zuordnung zu Haus und Wohnung ist
dieselbe Regel, mit der die Übernahme später zusammenlegt. In der Oberfläche
nachgebaut, liefen beide auseinander, und die Oberfläche rechnet nicht.
Außerdem kennt nur der Server alle Lesungen zugleich.

**Warum die Mehrheit, und warum nur als Vorschlag.** Ein Lesefehler ist
zufällig, die richtige Schreibweise ist in jedem Dokument dieselbe. Lesen
mehrere Dokumente dieselbe Schreibweise, ist sie mit hoher Wahrscheinlichkeit
die auf dem Papier. Sicher ist sie nicht: eine Straße kann wirklich anders
geschrieben stehen, und ADR 0219 sagt, gelesen ist, was auf dem Blatt steht.
Deshalb Vorschlag mit Grund, und die Entscheidung beim Vermieter.

**Warum mindestens zwei andere.** Eine einzige andere Lesung gegen die eigene
ist eins gegen eins, und daraus folgt nichts. Zwei übereinstimmende sind die
kleinste Zahl, bei der ein zufälliger Lesefehler nicht mehr die einfachste
Erklärung ist.

**Warum nicht Postleitzahl und Hausnummer.** Die Postleitzahl bestätigt nach
ADR 0228 nur; eine abweichende allein macht aus einem Haus keine zwei —
getrennt wird erst, wenn auch der Ort abweicht —, und es gibt nichts zu
heilen. Und sie steht manchmal auf dem
Papier falsch: auf einem Schreiben vom 2026-09-29 waren zwei Ziffern
vertauscht, so gedruckt (ADR 0226, Kontext). Eine Mehrheit hätte den Wert
vom Blatt überstimmt. Die Hausnummer dagegen unterscheidet Nachbarhäuser
desselben Vermieters in derselben Straße (14 und 16); eine Mehrheit über sie
würde das kleinere Haus in das größere ziehen.

## Verworfene Alternativen

**Reihenfolge des Hochladens.** Der heutige Stand. Sie folgt dem Ordner auf
dem Rechner des Vermieters und sagt über die Dokumente nichts.

**Neueste Dokumente zuerst, über alle Häuser.** Würfelt die Häuser
durcheinander: der jüngste Vertrag im einen Haus steht neben dem jüngsten im
anderen, und die Verträge einer Wohnung stehen auseinander.

**Älteste zuerst in der Wohnung.** Chronologisch naheliegend, aber mehr
Arbeit: die älteren Verträge müssten übernommen werden, bevor der jüngere sie
ablöst, statt als frühere abgelegt zu werden (Begründung).

**Abgleich mit einem Sprachmodell über alle Dokumente eines Hauses.** Das ist
Issue #474, geparkt. Er berührt ADR 0036 und ist nicht gemessen; diese
Entscheidung ist die Variante ohne Modell.

**Die Mehrheit still übernehmen.** Verworfen aus demselben Grund wie jede
stille Auflösung (ADR 0074): eine Straße kann tatsächlich anders geschrieben
sein, und nur der Vermieter kann das am Blatt sehen.

## Folgen

- 2026-09-30: Gebaut wird in Einreichung B2: die Gruppen am Server, als eigene
  Antwort für die Station, mit Gruppe, Reihenfolge und dem Vorschlag der
  Mehrheit je Dokument; danach die Anzeige in der Oberfläche (Nico). Die
  Reihenfolge in `pruefen/page.tsx` (`rang`) entfällt dann.
- 2026-09-30: Keine Migration. Die Gruppen werden bei jedem Aufruf gebildet,
  wie die Vorschläge heute.
- 2026-09-30: Gebaut (Einreichung B2, Server). Die Regel rein in
  `lib/vertragsordnung.ts` (`ordneVertraege`, `mehrheitIn`, `geschossRang`),
  zusammengeholt in `lib/server/vertragsordnung.ts`, als eigene Route
  `GET /api/einrichtung/upload/mietvertraege` mit der Antwort
  `Vertragsordnung`: Häuser, darin Wohnungen, darin die Dokumente, dazu
  `ohne_zuordnung` mit Grund, `reihenfolge` flach und `mehrheit` je Dokument
  mit fertigem Satz. Haus und Wohnung im Bestand kommen aus
  `zuordnungAusBestand`, das Schreiben aus `ordneSchreibenZu` — dieselben
  Funktionen wie Vorschlag und Übernahme. Der Messwert zur Mehrheit steht im
  Zuordnungsabgleich als `art = 'mehrheit'`; dafür brauchte es doch eine
  Migration, 0066 (die Prüfregel an `zuordnungsabgleich.art`).
- 2026-09-30: **Von Lasse am 2026-09-30 bestätigt: dieselbe Straße in zwei
  Orten gilt als zwei Häuser**, wörtlich: „Dieselbe Straße in zwei Orten gilt
  als zwei Häuser, und die Hauptstraße 5 in Stuttgart und die Hauptstraße 5
  in Esslingen werden nie zusammengelegt.“ Gebaut: zwei Dokumente derselben
  Schreibweise, deren Postleitzahl und Ort beide abweichen, passen nicht
  zueinander (ADR 0228, Punkt 3) und stehen in zwei Häusern.
- 2026-09-30: Beim Bauen festgelegt, nicht von Lasse entschieden:
  - **Die Gruppe bildet sich über Anker**, wie in den Offenen Punkten
    vorgeschlagen: die Schreibweise mit den meisten Dokumenten zuerst, ein
    Dokument wird Anker, wenn es zu keinem Anker passt, und wer zu zwei
    Ankern passt, steht ohne Zuordnung. Anker ist ein Dokument und nicht die
    Schreibweise; so werden aus derselben Straße in zwei Orten zwei Häuser.
    Nachträglich von Lasse am 2026-09-30 bestätigt („ja“ auf den Satz: „Die
    Schreibweise, die die meisten deiner Verträge lesen, gibt das Haus vor;
    ein Vertrag, der nur leicht anders liest, kommt zu diesem Haus, und
    einer, der zu zwei solchen Häusern passen könnte, steht unten unter ‚ohne
    Zuordnung‘, statt geraten zu werden.“).
  - **Übereinstimmend** heißt: die größte Teilmenge der Dokumente mit dieser
    Schreibweise, deren Postleitzahlen einander nicht widersprechen, wo beide
    eine lesen. `von` im Satz zählt die Dokumente der Gruppe mit lesbarer
    Straße.
  - **Ein Schreiben steht bei dem Vertrag, bei dem `ordneSchreibenZu` es
    vorbelegt**, ein angewendetes bei seinem Mietverhältnis. Ohne Vertrag
    steht es in seiner Wohnung im Bestand, sonst am Ende seines Hauses.
  - **Verträge ohne lesbare Lage** stehen gemeinsam am Ende ihres Hauses
    (`ohne_lage`), ohne Aussage, dass es eine Wohnung ist.
  - **Die Station** ist am Server: jeder Kopf mit der geltenden Art
    Mietvertrag und jeder, der in dieser Stufe hochgeladen wurde. Das ist ein
    wenig mehr, als `station()` zeigt; die Oberfläche übergeht den Rest.
  - **Die Mehrheit steht in der Ordnung, nicht im Vertragsvorschlag**: die
    Ordnung braucht ohnehin alle Lesungen zugleich, der Vorschlag je Dokument
    hätte sie für jedes einzelne neu geholt.
  - **Die Felder für die Ordnung** kommen aus `baueVorschlag` ohne die
    Seiten; die drei Gegenproben an den Seiten (ADR 0219) laufen hier nicht.
- 2026-10-16: Punkt 7 geändert durch ADR 0390: eine fehlende Postleitzahl bei
  der Anschrift des Objekts schlägt der Server für ein neues Haus aus den
  anderen Mietverträgen derselben Anschrift vor, nur sicher gelesen, eindeutig
  und mit Fundstelle, als Vorschlag am leeren Feld. Eine gelesene
  Postleitzahl und die Hausnummer werden weiter nicht über die Mehrheit
  vorgeschlagen.

## Offene Punkte

- 2026-09-30: **Namen der Mieter** über die Mehrheit — ein im Vertrag
  verlesener Name, der in zwei Schreiben an dieselbe Person richtig steht
  (#467) — sind nicht Teil dieser Entscheidung. Siehe #474 und ADR 0226.
- 2026-09-30: **Ein verlesenes Haus im Bestand.** Ist das Haus schon mit der
  verlesenen Schreibweise angelegt und lesen die übrigen Dokumente anders,
  schweigt die Mehrheit (Bestand geht vor). Ob sie dann vorschlagen soll, das
  Haus zu berichtigen, ist offen.
- 2026-09-30: **Die Hausnummer.** Ein Lesefehler in ihr (14 als 41) trennt ein
  Dokument weiter von seinem Haus; es landet als eigenes Haus oder „ohne
  Zuordnung“. Ob eine Mehrheit bei gleicher Straße und gleicher Postleitzahl
  hier doch vorschlagen darf, wäre an echten Fällen zu messen.
- 2026-09-30: **Wie die Gruppe gebildet wird, wenn die Ähnlichkeit nicht
  durchgeht** — A passt zu B, B zu C, A nicht zu C. Vorschlag: die
  Schreibweise mit den meisten Dokumenten ist der Anker der Gruppe, und ein
  Dokument, das zu zwei Ankern passt, steht „ohne Zuordnung“. Beim Bauen zu
  bestätigen. **Erledigt am 2026-09-30:** beides von Lasse bestätigt, dass
  dieselbe Straße in zwei Orten zwei Häuser sind und die Anker-Regel (siehe
  Folgen).
