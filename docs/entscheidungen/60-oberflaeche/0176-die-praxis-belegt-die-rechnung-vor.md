---
id: 0176
titel: Die bestätigte Praxis belegt den Schlüssel der Rechnung vor, nennt ihre Herkunft und ihre Abweichung, und „nicht umlagefähig" ist ein Eintrag der Auswahl
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/(anwendung)/belege/[id]/page.tsx
  - components/positionstabelle.tsx
  - components/umlagepraxis.tsx
grundlage: []
verwandt: [0021, 0045, 0097, 0146]
geprueft: nein
---

## Kontext

ADR 0097 hat entschieden, dass aus der bestätigten Praxis des Objekts
vorbelegt wird — mit sichtbarer Herkunft, Datum und einem Weg zum Beleg —,
und ADR 0146 hat den Server dafür fertig gemacht: Die geltende Praxis ist
lesbar, und der Wechsel des Schlüssels an einer Kostenposition hat seinen
Zugang. Auf der Rechnungsseite stand trotzdem wörtlich „Wählen Sie selbst.
Eine Vorbelegung sähe aus wie eine Entscheidung." — der Satz aus ADR 0021,
der für den Katalog gilt und nicht für die Praxis. Issue #110 blieb offen:
Der Vermieter bestätigte im Schritt Umlage, dass sein Objekt den Müll nach
Personen verteilt, und beim Erfassen der Müllrechnung stand das Feld leer.

Dazu ein Kästchen in der Positionstabelle, das nicht tat, was es versprach:
„umlagefähig" wieder anzuhaken schickte keinen Schlüssel, und der Server
wies es ab, weil es keine Position ohne Schlüssel gibt.

Und ADR 0146 ließ ausdrücklich offen, ob ein Widerspruch zwischen Praxis und
Rechnung dem Vermieter gezeigt wird.

## Entscheidung

**Die Praxis belegt vor, der Katalog nie.** Liegt für das gewählte Objekt,
die Kostenart und das Jahr der Leistung eine bestätigte Praxis mit
Bestätigungsdatum vor, steht ihr Schlüssel im Feld — beim Wählen der
Kostenart und beim Laden der Praxis, sobald das Objekt feststeht. Ein Feld,
in dem schon etwas steht, wird nicht überschrieben: Ein gesetzter Schlüssel
ist eine Entscheidung des Vermieters. Ohne Praxis bleibt der Katalogwert ein
Hinweis, wie ADR 0021 es verlangt.

**Das Stichjahr ist das Jahr der Leistung**, aus der ersten Position mit
Datum. Ohne Datum das laufende Jahr, wie der Server es ohne Angabe nimmt.

**Die Vorbelegung nennt ihre Herkunft in einem Satz am Feld**: den Schlüssel,
woher er stammt (aus der eigenen Abrechnung, dem Vorjahr, dem Katalog
übernommen, vom Vermieter gewählt), das Bestätigungsdatum und seit wann er
gilt. Darunter die Begründung von damals und, wenn es ihn gibt, ein Verweis
auf das Dokument, aus dem die Praxis stammt. Eine Zeile ohne
Bestätigungsdatum belegt nicht vor.

**Eine Abweichung wird genannt, nicht gesperrt.** Weicht der gewählte
Schlüssel von der Praxis ab, steht darunter in Taupe: abweichend, erlaubt,
ändert die Praxis nicht, gerechnet wird mit dem, was hier steht. Keine
Begründung wird verlangt — ADR 0146, dritte Festlegung.

**In der Positionstabelle ist „nicht umlagefähig" ein Eintrag der Auswahl**,
wie auf der Rechnungsseite, und das Kästchen entfällt. Die Spalte
„Umlagefähig" zeigt den Stand als Marke: umlagefähig, nicht umlagefähig, ohne
Schlüssel. Ein Weg zurück heißt, einen Schlüssel zu wählen — genau das, was
der Server verlangt.

## Begründung

Vorbelegen aus der Praxis, weil ADR 0097 es entschieden hat und der Server die
vier Angaben seit ADR 0146 liefert, die dafür Bedingung sind. Die Rechnungsseite
hat sechs Tage lang das Gegenteil behauptet, weil sie den Satz aus ADR 0021
trug, der für den Katalog gilt.

Nur mit Bestätigungsdatum, weil eine Vorbelegung ohne sichtbare Quelle von
einer Modelllesung nicht zu unterscheiden ist — der Zustand, den ADR 0021
beendet hat. Übungsbestände von vor dem 2026-09-20 tragen solche Zeilen.

Ein gesetzter Schlüssel bleibt, weil sonst das Öffnen einer alten Rechnung
ihre Entscheidung überschriebe. Die Praxis füllt, sie ersetzt nicht (ADR 0146,
erste Festlegung).

Die Abweichung nennen, weil der Vermieter sonst zwei Aussagen im System hat,
die niemand nebeneinanderlegt: Die Praxis sagt Personen, die Rechnung
Wohnfläche, und die Abrechnung rechnet mit der Rechnung. Nicht sperren, weil
eine Rechnung abweichen darf und das keine Grundsatzentscheidung ist.

Die Auswahl statt des Kästchens, weil das Kästchen eine Handlung anbot, die
der Server nicht annehmen kann. Lasse hat beide Wege angeboten — Auswahl oder
Absage anzeigen —; die Auswahl ist der, den die Rechnungsseite schon geht.

## Verworfene Alternativen

**Die Praxis auch in der Positionstabelle vorbelegen.** Dort steht der
Schlüssel, der an der Position gespeichert ist; eine leere Auswahl heißt, dass
die Rechnung keinen trägt. Sie aus der Praxis zu füllen hieße, an zwei Orten
vorzubelegen, und die Tabelle kennt die Herkunft nicht. Ausgefallen.

**Die Absage des Servers am Kästchen anzeigen.** Ehrlich, aber ein Kästchen,
das regelmäßig eine Absage auslöst, ist ein Kästchen, das nicht da sein
sollte. Ausgefallen.

**Die Abweichung als Auffälligkeit mit Haken.** Ausgefallen: ADR 0097 macht
die Liste der Auffälligkeiten zur Sache des Kerns, und der führt sie dort
nicht. Ein Hinweis in der Oberfläche ist keine Auffälligkeit.

**Bei Abweichung die Praxis fortschreiben.** Ausgefallen: Die Praxis ändert
sich nur durch eine Bestätigung mit Begründung im Schritt Umlage (ADR 0097).

## Folgen

`components/umlagepraxis.tsx` exportiert die Herkunftstexte; die
Rechnungsseite benutzt dieselben Worte. Ein Wort je Sache.

`Positionsaenderung` bleibt unverändert: `{ umlagefaehig: false }` setzt
„nicht umlagefähig", `{ umlageschluessel }` einen Schlüssel. `{ umlagefaehig:
true }` schickt die Oberfläche nicht mehr.

Der Mock liefert die Praxis aus dem Browserbestand, wie der Server; ohne
bestätigte Zeile wird auch dort nicht vorbelegt.

2026-11-16: Der Wortlaut am Feld (Satz zur Herkunft, Begründung von damals, Satz zur Abweichung) ist durch ADR 0506 ersetzt: ein Satz ohne Datum und ohne Begründung, der Abweichungssatz nur bei Abweichung. Alles Übrige gilt weiter.

## Offene Punkte

2026-09-22: **Der Praxis-Bildschirm zeigt nicht, welche Rechnungen von der
Praxis abweichen.** Die Abweichung steht an der Rechnung; eine Übersicht je
Objekt fehlt. Aus ADR 0146 übernommen.

2026-09-22: **Eine Rechnung mit Positionen in zwei Jahren** nimmt die Praxis
des ersten Datums. Ob je Position das eigene Jahr gelten soll, ist nicht
entschieden; der Fall ist selten.
