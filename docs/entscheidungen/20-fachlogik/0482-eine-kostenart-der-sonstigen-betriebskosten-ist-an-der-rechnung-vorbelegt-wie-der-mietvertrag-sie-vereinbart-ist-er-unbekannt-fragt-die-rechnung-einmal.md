---
id: 0482
titel: Eine Kostenart der sonstigen Betriebskosten ist an der Rechnung vorbelegt, wie der Mietvertrag der betroffenen Mieter sie vereinbart; ist er unbekannt, fragt die Rechnung einmal, und die Antwort gilt auch der Abrechnung
status: entschieden
datum: 2026-11-10
bereich: fachlogik
betrifft:
  - lib/umlagevereinbarung.ts
  - lib/vertragsklausel.ts
  - lib/server/umlagevereinbarung.ts
  - lib/server/belegentwurf.ts
  - lib/lesezustand.ts
  - lib/vertrag.ts
  - components/rechnungsmaske.tsx
grundlage:
  - "§ 556 Abs. 1 BGB"
  - "§ 2 Nr. 17 BetrKV"
  - "BGH, Urteil vom 05.10.2022 – VIII ZR 117/21"
verwandt: [0317, 0433, 0476, 0306, 0334]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1604, aus dem Testlauf „Objekt anlegen“ vom 2026-11-09. Beim Prüfen der
Rechnungen über Rohrreinigung und Rauchwarnmelder stand jedes Mal dieselbe
Frage: darf das umgelegt werden? Bei diesen Kostenarten hängt die Antwort am
Mietvertrag. Die Verträge liegen im System, und seit ADR 0433 steht am
Mietverhältnis, wie der Vertrag die Umlage vereinbart, mit der Einzelliste in
`mietverhaeltnis_kostenart`. Gefragt wird das aber erst beim Erstellen der
Abrechnung. Die Prüfmaske der Rechnung zeigt die Rückfrage aus dem Katalog
(ADR 0317) und schlägt bei der Rohrreinigung pauschal „nicht umlegbar“ vor
(ADR 0476, Punkt 1), ohne den Vertrag anzusehen.

Lasse am 2026-11-09: „Wir kennen die mietverträge also sollte das system das
wissen was drinne steht oder nicht“. Der Vorschlag im Issue: die Kostenarten
mit eigener Vertragsklausel aus dem Vertrag vorbelegen, bei unbekannter
Vereinbarung einmal fragen und die Antwort merken. Am 2026-11-10 hat Lasse
entschieden, dass dieselbe Einreichung auch die Anzeige baut.

Recherchiert, nicht anwaltlich geprüft
(`docs/fachwissen/rohrreinigung-und-ersatzteile.md`, `docs/fachwissen/umlage.md`):
sonstige Betriebskosten nach § 2 Nr. 17 BetrKV sind nur umlegbar, wenn der
Vertrag sie einzeln nennt. Ein Verweis auf die Betriebskostenverordnung im
Ganzen nennt sie nicht. ADR 0433 hat genau das offen gelassen und warnt bei
`pauschal` in der Abrechnung nicht.

Die Einzelheiten unten hat Claude getroffen, nach dem Vorschlag im Issue.
**Von Claude getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

**Bei einer Kostenart der sonstigen Betriebskosten belegt die Prüfmaske der
Rechnung „umlegbar“ oder „nicht umlegbar“ aus den Mietverträgen der
Mietverhältnisse vor, die die Position trifft. Ist ein Vertrag dazu unbekannt,
fragt die Position einmal. Die Antwort steht am Mietverhältnis und gilt für
jede weitere Rechnung und für die Abrechnung.**

1. **Welche Kostenarten.** Jede, die der Katalog unter § 2 Nr. 17 BetrKV
   führt und die nicht nie umlagefähig ist. Heute sind das die Wartung der
   Rauchwarnmelder, die Rohrreinigung und die sonstigen Betriebskosten. Die
   Menge kommt aus `betrkvZiffer` im Katalog, nicht aus einer eigenen Liste.
   Dieselbe Ziffer nimmt `inEinzelliste` (ADR 0433, Punkt 3) schon aus.
2. **Welche Mietverhältnisse.** Bei einer Direktzuordnung die der Einheit,
   sonst alle des Hauses. Gezählt werden nur die, die im Leistungszeitraum
   laufen, und ohne Zeitraum die am Rechnungsdatum. Ohne Haus oder ohne ein
   solches Mietverhältnis bleibt die Vorbelegung, wie sie ist.
3. **Je Mietverhältnis eins von drei.**
   - *vereinbart*: die Einzelliste nennt die Kostenart. Dazu der Wortlaut vom
     Blatt und der Vertrag (`mietverhaeltnis.beleg_id`).
   - *nicht vereinbart*: die Einzelliste nennt sie nicht, der Vertrag
     verweist nur pauschal auf die Verordnung, oder er vereinbart keine
     Umlage.
   - *unbekannt*: kein Vertrag gelesen, oder die Lesung war leer
     (ADR 0433, Punkt 2).
   Eine Antwort des Vermieters an diesem Mietverhältnis und dieser Kostenart
   (`quelle = 'vermieter'`) geht vor: „umlegen“ zählt wie vereinbart,
   „nicht umlegen“ wie nicht vereinbart.
4. **Der Vorschlag an der Position.** Sind alle vereinbart: umlegbar, mit dem
   Standardschlüssel der Kostenart. Ist keines unbekannt und mindestens eines
   nicht vereinbart: nicht umlegbar. Bei einer Mischung ist das die sichere
   Antwort, wie in ADR 0476, und der Satz nennt, welche Wohnungen sie nicht
   vereinbaren. Bei einer Kostenart mit Rückfrage (ADR 0317) ist das deren
   Antwort, bei der Wartung der Rauchwarnmelder der Schlüssel „nicht
   umlagefähig“.
5. **Die eine Frage.** Ist ein Mietverhältnis unbekannt, steht an der
   Position eine Frage mit den Knöpfen „Umlegen“ und „Nicht umlegen“, wie am
   Hindernis aus #1597. Sie nennt die Wohnungen, deren Vertrag nicht bekannt
   ist, und gilt für alle zugleich. Die Antwort geht je Mietverhältnis an
   `mietverhaeltnis_kostenart` mit `quelle = 'vermieter'`, auf demselben Weg
   wie die Antwort auf das Hindernis (`POST /api/mietverhaeltnisse/[id]/umlage`,
   ADR 0433, Punkt 4). Danach setzt die Maske, was der Server für beide
   Antworten vorab bestimmt hat. Selbst bestimmt sie nichts.
6. **Die Abrechnung hält sich an die Antwort.** Ein Mietverhältnis, an dem der
   Vermieter „nicht umlegen“ gesagt hat, trägt die Kostenart nicht, auch wenn
   seine Vereinbarung unbekannt oder pauschal ist. Gefragt wird in der
   Abrechnung weiter nur, was ADR 0433 dort fragt. Die Antwort an der
   Rechnung nimmt der Server bei unbekannter Vereinbarung für jede Kostenart
   nach Punkt 1 an.
7. **Klar gelesen.** Beantwortet der Vertrag die Rückfrage, ist sie klar und
   trägt kein „prüfen“ (Regel 9, ADR 0306). Eine offene Frage nach Punkt 5
   trägt „prüfen“.
8. **Der Satz** kommt vom Server, aus dem Katalog der Meldungen (ADR 0334),
   und nennt die Herkunft: laut Mietvertrag vereinbart, nicht vereinbart,
   oder nicht bekannt. Der Weg zum Vertrag ist ein Verweis auf das Dokument.

## Begründung

**Die Antwort steht schon im System.** Seit ADR 0433 trägt jedes übernommene
Mietverhältnis seine Vereinbarung. Sie erst in der Abrechnung zu nutzen, heißt
Monate später nach etwas zu fragen, das beim Prüfen der Rechnung klar war.

**Pauschal ist bei Nr. 17 nicht vereinbart.** Das sagt die Recherche zur
Rohrreinigung und zum Rauchwarnmelder. Die Abrechnung bleibt dabei, wie
ADR 0433 sie gebaut hat. Hier wird nur ein Vorschlag gemacht, den der
Vermieter umstellen kann. Das ist dieselbe Abwägung wie dort: das System
fragt oder schlägt vor, es sperrt nichts.

**Eine Frage für alle unbekannten Wohnungen.** Ein kleiner Vermieter nimmt für
ein Haus fast immer dieselbe Vorlage. Eine Frage je Wohnung an jeder Rechnung
wäre bei fünf Einheiten fünfmal dasselbe. Gemerkt wird trotzdem je
Mietverhältnis, damit ein später gelesener Vertrag die Antwort ablöst
(ADR 0433, Punkt 4).

**Die Maske bestimmt nichts selbst.** Welche Antwort die Position nach der
Frage trägt, hängt an allen Mietverhältnissen. Das ist eine Ableitung, und die
gehört an den Server (Regel 3 von der anderen Seite gesehen). Darum kommen
beide Ausgänge mit der Vorbelegung.

## Verworfene Alternativen

**Pauschal auch in der Abrechnung als nicht vereinbart.** Das hätte bei den 24
pauschalen Verträgen der Übungsdatenbank für jede Wartung der Rauchwarnmelder
ein neues Hindernis erzeugt. Es ist eine Änderung an ADR 0433, Punkt 5, und
gehört in eine eigene Entscheidung, wenn die Rechtsfrage geklärt ist.

**Bei einer Mischung „umlegbar“ vorschlagen.** Dann trügen Mieter mit
pauschalem Vertrag die Kosten in der Abrechnung ohne jede Frage, weil
ADR 0433 dort bei `pauschal` nicht fragt.

**Je Wohnung eine eigene Frage.** Siehe Begründung.

**Eine Liste der Kostenarten mit eigener Klausel neben dem Katalog.** Eine
zweite Stelle für eine Aussage, die die Ziffer schon trägt.

## Folgen

2026-11-10: `nichtVereinbart` liest die Antworten des Vermieters bei jeder Art,
und `ladeVereinbarungen` lädt die Zeilen aller Mietverhältnisse, nicht nur die
mit `einzeln` und `keine`. Das ändert nur etwas, wo eine Antwort nach Punkt 5
steht.

2026-11-10: Der feste Vorschlag „nicht umlegbar“ an der Rohrreinigung
(ADR 0476, Punkt 1) bleibt, wo nichts über die Verträge bekannt ist.

2026-11-10: Die Anzeige hat Claude gebaut (Lasse, 2026-11-10, Weg 1). Nico
sieht sie durch.

2026-11-12: Der Weg der Antwort aus Punkt 5 ist seit ADR 0495, Punkt 4 die
Rechnung selbst (`POST /api/belege/[id]/vertragsfrage`). Der Server schreibt
nur, wenn die Frage gestellt ist: nicht an einer Position mit
`nicht_umlagefaehig`, bei einer Kostenart mit Rückfrage erst nach der Antwort
„umlagefähig“. Die Vorbelegung trägt die Frage an jeder Position mit
unbekanntem Vertrag, außer bei `nicht_umlagefaehig`; bei einer Kostenart mit
Rückfrage erscheint sie erst nach „umlagefähig“ (`frage.nach_rueckfrage`). Der
Weg über das Mietverhältnis bleibt offen, bis die Anzeige umgestellt ist. Im
Objekt mit einer Einheit gibt es die Frage nicht (ADR 0496, Punkt 4).

2026-11-13: Die Anzeige ist umgestellt (#1696, #1697). Der Weg über das
Mietverhältnis nimmt bei unbekannter Vereinbarung keine Antwort mehr an
(`frage_erledigt`); die Antwort aus Punkt 5 schreibt allein die Rechnung
(ADR 0495, abgehakter Offener Punkt).

## Offene Punkte

- 2026-11-10: Anwaltlich zu klären, wie in ADR 0433: ob ein Pauschalverweis
  die sonstigen Betriebskosten deckt. Fällt die Antwort anders aus, ändert
  sich Punkt 3.
- 2026-11-10: Ändert der Vermieter in der Maske Kostenart, Schlüssel oder
  Einheit, bleibt der Satz zur Kostenart der Vorbelegung, und die
  Mietverhältnisse werden nicht neu bestimmt. Bei einer anderen Kostenart
  verschwindet er.
- 2026-11-10: Bei einer Mischung, die der Vermieter auf „umlegbar“ stellt,
  fragt die Abrechnung bei `einzeln` und `keine` noch einmal (ADR 0433), bei
  `pauschal` nicht.
