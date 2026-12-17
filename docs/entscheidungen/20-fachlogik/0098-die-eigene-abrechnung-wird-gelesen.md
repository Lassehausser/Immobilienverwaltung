---
id: 0098
titel: Die eigene Betriebskostenabrechnung wird gelesen, und eine Kostenzeile entsteht aus ihr nie
status: entschieden
datum: 2026-09-14
bereich: fachlogik
betrifft:
  - lib/beleg/weiche.ts
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/schemata.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/verarbeitung.ts
  - lib/beleg/gruppierung.ts
  - lib/server/dokument.ts
  - lib/server/belege.ts
grundlage: []
verwandt: [0015, 0040, 0042, 0073, 0078, 0083, 0085, 0092, 0097]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0040 führte am 2026-09-01 das Sperrfach ein und begründete es gemessen: die
eigene ausgehende Abrechnung enthielt im Bestand 345,20 € Heizungswartung und
382,03 € Gebäudeversicherung, die beide zusätzlich als Eingangsrechnung
vorlagen. Ohne Sperrfach wird beides doppelt gebucht. Neun Aufnahmen fielen in
dieses Fach, fünf davon waren vorher als Rechnung gelesen worden, mit der
eigenen GbR als Lieferant.

Die Formulierung lautete „aus einem solchen Dokument darf nie eine Kostenzeile
entstehen", und sie ist richtig. Umgesetzt wurde sie als **gar nicht lesen**:
`schemaFuer` in `lib/beleg/weiche.ts` gibt für jedes Sperrfach `null` zurück, und
damit endet das Blatt nach dem ersten Durchgang mit der Herkunft
`nur-eingeordnet`.

ADR 0040 hat den Unterschied am 2026-09-02 in seinen Offenen Punkten selbst
benannt und schärfer gefasst:

> Namen, Verteilerschlüssel und Bezugsgrößen ja — eine Kostenzeile daraus
> niemals.

Daran ist seither nichts geschehen. `lib/beleg/feldverzeichnis.ts` trägt seit
damals bei `eigene_abrechnung` die beiden Kann-Felder `verteilerschluessel` und
`bezugsgroessen` mit ihrer Begründung, und gefragt wird nach ihnen nie. Das
Verzeichnis beschreibt eine Absicht, das fehlende Schema verhindert sie.

Mit ADR 0097 hängt daran jetzt etwas: die bestätigte Praxis des Hauses ist die
einzige Quelle, aus der vorbelegt werden darf, und die alte Abrechnung ist die
einzige Quelle, aus der sie beim Einrichten stammen kann.

## Entscheidung

**Die eigene Abrechnung bekommt einen eigenen Fragebogen** und wird im zweiten
Durchgang gelesen, so wie Mietvertrag und Mietanpassung. `schemaFuer` bekommt
dafür einen Zweig **vor** der Sperrfachprüfung, nicht statt ihrer.

**Sie bleibt Kategorie `sperrfach`.** Die Sperre hängt an der Kategorie und nicht
am fehlenden Schema: `istKostenbeleg` in `lib/server/belege.ts` fragt die
Kategorie. Solange sie `sperrfach` heißt, bleibt `kostenbeleg` falsch, und die
sechs Filterstellen der Oberfläche sowie der Schutz aus ADR 0078 bleiben
unberührt.

**Lesen heißt nie buchen.** Aus einer eigenen Abrechnung entsteht keine
`kostenposition`. Ein Test hält fest, dass `istKostenbeleg` für diese Art falsch
liefert — der Wächter darf nicht davon abhängen, dass jemand die Regel kennt.

**Der Absender wird mitgefragt.** Eine Abrechnung, deren Absender nicht der
Vermieter ist, erhebt einen schweren Befund, und ihre Übernahme wird abgewiesen.
Die Einordnung ist bis heute der einzige Anhaltspunkt dafür, dass ein Blatt eine
eigene Abrechnung ist; der Absender ist der zweite und unabhängige.

**Je Wohnung ein Blatt.** Sechs Abrechnungen eines Hauses sind sechs Dokumente
und nicht ein Dokument mit sechs Seiten. Eine abweichende Wohnungs- oder
Mieterkennung ist ein Widerspruch, der jedes Anschlussmerkmal schlägt.

## Begründung

Der Unterschied zwischen Lesen und Buchen ist der ganze Inhalt dieser
Entscheidung, und er liegt bereits im Code vor, nur ungenutzt. Die Kategorie
trennt beides sauber: sie steuert, ob aus einem Blatt Geld werden darf, und sagt
nichts darüber, ob es gelesen wird. Genau deshalb ist der Zweig in `schemaFuer`
die richtige Stelle und eine Änderung der Kategorie die falsche — die zweite
würde die Sperre aufheben, um das Lesen zu erlauben.

Der Absender trägt die zweite Hälfte der Sicherung. Im Bestand ist die
Verwechslung mit der Messdienstabrechnung gemessen, und sie geht in beide
Richtungen. Die gefährliche Richtung ist die zur Messdienstabrechnung: jene
trägt Kategorie `traegt_kosten`, und damit **kann** aus dem Blatt eine
Kostenzeile werden — dieselbe Doppelbuchung, eine Dokumentart daneben. Ein
Sperrfach, das allein auf dem Urteil eines Modells über die Dokumentart ruht,
ist eine Sperre mit einem einzigen Riegel. Der Empfänger steht im Rechnungsschema
seit dem 2026-09-04 für genau diesen Zweck.

Sechs Blätter statt einem sind teurer und liefern etwas, das ein einzelnes Blatt
nicht kann: die Summe der Beträge je Wohnung muss über alle Blätter dem
Gesamtbetrag der Kostenart entsprechen. Das ist dieselbe Probe, mit der
`pruefeMessdienst` die ausgelassene Wohnung fängt, und dieselbe Begründung — eine
fehlende Zeile fällt sonst niemandem auf, weil das Ergebnis für jede einzelne
Wohnung plausibel bleibt. Bei sechs Uploads ist das fehlende Blatt der
wahrscheinlichste Einzelfehler, und diese Probe ist das einzige, was ihn fängt.

Der Riegel gegen das Zusammenkleben gehört in dieselbe Einreichung wie das
Aufdrehen des Sperrfachs und nicht danach. Sechs Abrechnungen eines Hauses
tragen fast denselben Text und sehr wahrscheinlich dieselbe Fußzeile; die
Fußzeile genügt heute als Anschlussmerkmal. Ohne den Riegel macht das Aufdrehen
den Zustand schlechter als vorher: entweder meldet das Produkt fünfmal eine
Kopie, wo keine ist, oder fünf Wohnungen verschwinden still in einem
zusammengeführten Dokument.

## Verworfene Alternativen

**Die Kategorie auf `traegt_kosten` ändern.** Der kürzeste Weg zum Lesen und der
schlechteste: `istKostenbeleg` fragt die Kategorie, an sechs Filterstellen hängt
sie, und ADR 0078 hat die Sperre ausdrücklich an den Server gelegt, damit keine
Liste sie nachbauen muss. Eine Kategorieänderung hebt die Doppelbuchungssperre
auf, um ein Leseproblem zu lösen.

**Die eigene Abrechnung mit dem Rechnungsschema lesen.** Spart eine Datei und
stellt die falschen Fragen. ADR 0085 hat für die Mietanpassung gemessen, was
dabei herauskommt: ein Fragebogen, der die falsche Frage stellt, bekommt eine
Antwort mit Konfidenz 1, die falsch ist. Weder Gegenrechnung noch Verankerung
fangen das. Das Rechnungsschema kennt einen Endbetrag; eine Abrechnung hat
keinen, sie hat Beträge je Wohnung und je Kostenart.

**Nur ein Blatt je Haus verlangen.** Billiger und im Ergebnis fast so gut: aus
einem Blatt stehen Schlüssel, Gesamtkosten und Bezugsgrößen des ganzen Hauses
schon da. Es verliert genau die Summenprobe und damit die einzige Sicherung
gegen eine ausgelassene Wohnung.

**Die Werte schon im ersten Durchgang mitnehmen** und den zweiten sparen.
Widerspricht ADR 0073 im Kern: die Einordnung fragt, was für ein Blatt vorliegt,
und keinen einzigen Wert. Wer beides in einem Durchgang fragt, hat wieder den
Zustand, den ADR 0073 beendet hat.

**Den Riegel gegen das Zusammenkleben später nachziehen.** Wäre die kleinere
Einreichung und hinterließe zwischen beiden einen Zustand, in dem korrekt
hochgeladene Blätter still verloren gehen.

## Folgen

2026-09-14: Jede so eingeordnete Aufnahme kostet ab jetzt einen zweiten
Modellaufruf. Im gemessenen Bestand sind das neun bis elf von 124 Aufnahmen.

2026-09-14: Der erklärende Befund aus `stelleWeiche` („abgelegt und eingeordnet,
daraus entsteht keine Kostenzeile") entfällt für diese Art, weil `schemaFuer`
nicht mehr `null` liefert. Er kommt stattdessen aus `pruefeVollstaendigkeit`,
wo er wortgleich steht — das war beim Schreiben dort bereits vorgesehen.

2026-09-14: Zwei Zusagen in den Tests wandern. `schemaFuer('eigene_abrechnung')`
ist nicht mehr `null`, und `pruefeVollstaendigkeit` liefert für diese Art nicht
mehr `gesperrt`, sobald sie Pflichtfelder trägt. Beides ist die beabsichtigte
Wirkung und keine Anpassung an einen Fehlschlag.

2026-09-14: Der dritte Parameter von `pruefeVollstaendigkeit` wird scharf. Sobald
`eigene_abrechnung` ein eigenes Schema führt, muss jeder Aufrufer sagen, ob er
aus dem eigenen Schema kommt; sonst meldet der erste Durchgang das Blatt als
vollständig, obwohl er dessen Felder gar nicht kennt.

2026-09-14: Kein Geld tragendes Feld darf unter `muss`. Das Feldverzeichnis hält
für Sperrfächer fest, dass sie keinen Betrag verlangen, und das bleibt so —
Gesamtkosten und Beträge je Wohnung sind Kann-Felder.
- 2026-10-07: Das Feld `dokumentart` im Fragebogen der eigenen Abrechnung
  sperrt nicht mehr (ADR 0321, Punkt 3). Die Gegenprobe gegen die
  Messdienstabrechnung hält der Absender: gesperrt wird nur, wenn ein
  Messdienst schreibt.

## Offene Punkte

2026-09-14: **Die Abrechnung eines Verwalters an den Vermieter hat weiterhin
keine eigene Art.** Sie wird als `rechnung` gelesen. Das steht seit ADR 0073 als
offener Punkt und wird hier nicht geschlossen: sie ist ein eingehender Beleg und
trägt Kosten, sie gehört also nicht in dieses Fach.

2026-09-14: **Die Probe gegen `objekt.gesamtflaeche_m2` trägt schwächer als
gedacht.** Jene Spalte ist die Umlagefläche und nicht die Gebäudefläche —
gewerbliche oder nicht umgelegte Flächen dürfen abweichen, so steht es seit
Migration 0001 im Schemakommentar. Die Summe der Wohnungsflächen darf sie
deshalb überschreiten, und eine einzelne Wohnung ebenfalls. Die Probe bleibt
ein Hinweis und wird nie eine Sperre. Innerhalb **eines** Blattes gilt die
Zusage dagegen unverändert: dort ist die genannte Gesamtfläche die
Verteilungsgrundlage, und die verteilten Anteile müssen zu ihr passen.

2026-09-14: **Die Wortmuster für die Wohnungskennung sind noch nicht gemessen.**
Sie entstehen an den neun echten Aufnahmen und nicht am Schreibtisch, nach dem
Vorbild der Synonymliste mit ihrem Feld `gesehen`. Bis dahin greift der Riegel
nur dort, wo eine Kennung erkannt wird.
