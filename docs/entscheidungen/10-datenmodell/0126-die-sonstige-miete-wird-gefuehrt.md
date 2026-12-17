---
id: 0126
titel: Die sonstige Miete wird geführt — der Betrag an der Mietstufe, die Bezeichnung am Mietverhältnis
status: ersetzt
datum: 2026-09-19
bereich: datenmodell
betrifft:
  - supabase/migrations/0044_sonstige_miete.sql
  - lib/abrechnung/abrechnung.ts
  - lib/mietanpassung.ts
  - lib/vertrag.ts
  - lib/server/einnahmen.ts
  - lib/server/stammdaten.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/mietvertrag-schema.json
grundlage: []
verwandt: [0077, 0084, 0095, 0119, 0125]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0125 hat die Zeile für Garage oder Stellplatz **lesbar** gemacht, damit die
Summenprobe des Mietvertrags aufgeht. Gespeichert wurde der Betrag dort
ausdrücklich nicht: offen war, wo er hingehört. Statt dessen stand ein leichter
Befund da, der ihn nannte.

Issue #96 stellt dazu zwei Fragen. Erstens, ob ein Stellplatz eine eigene
Einheit ist oder ein Merkmal einer Wohnung. Zweitens, welche Kosten an ihm
hängen und wie sie verteilt werden.

Beim Nachsehen am Code zerfällt die erste Frage noch einmal, und die beiden
Hälften sind verschieden dringend.

**Das Geld.** Was der Mieter monatlich zahlt. Das braucht der Abgleich der
Zahlungseingänge aus ADR 0077 und ADR 0119: er hält die Sollmiete gegen den
tatsächlichen Eingang. Fehlt die Garagenmiete in der Sollmiete, meldet er Monat
für Monat eine Abweichung in genau ihrer Höhe — und der Vermieter sieht eine
Abweichung, die es nicht gibt.

**Die Sache.** Die Garage als Einheit im Haus. Die braucht nur die
Betriebskostenabrechnung, und auch die erst, wenn Kosten anfallen, die auf
Garagen zu verteilen sind. Der Rechenkern erfährt von jeder Einheit heute
**drei** Dinge: Kennung, Wohnfläche, Miteigentumsanteil
(`EinheitFuerUmlage` in `lib/abrechnung/umlage.ts`). Keine Nutzungsart. Eine
Garage als eigene Einheit wäre für die Umlage von einer Wohnung nicht zu
unterscheiden: bei `wohnflaeche` bekäme sie einen Anteil nach ihren
Quadratmetern, bei `einheiten` einen vollen Anteil wie jede Wohnung — an
Müllabfuhr, Hausreinigung, Versicherung. Ohne dass etwas anschlägt, denn die
Summe stimmt.

Entscheidung des Projektinhabers vom 2026-09-19: das Geld jetzt, die Sache
nicht.

## Entscheidung

**Erstens: der Betrag steht an der Mietstufe.** Neue Spalte
`kaltmiete_zeitraum.sonstige_miete_cent`, `not null default 0`. Er ändert sich
mit der Zeit wie die Grundmiete und nicht unbedingt gleichzeitig mit ihr.
Dieselbe Form hat `vorauszahlung_zeitraum` seit jeher: zwei Beträge je Stufe.

**Zweitens: die Bezeichnung steht am Mietverhältnis.** Neue Spalte
`mietverhaeltnis.sonstige_miete_bezeichnung`, Freitext, höchstens 120 Zeichen,
null erlaubt. Der Betrag ist eine Zeitreihe, die Sache nicht — eine Garage
bleibt eine Garage, auch wenn ihre Miete steigt.

**Drittens: Freitext und kein Auswahlfeld.** Welche Arten vorkommen, ist
ungemessen. Genannt wurden am 2026-09-19 Garage, Stellplatz, Tiefgaragenplatz,
zusätzlich angemieteter Keller oder Lagerraum, Möblierungszuschlag,
Einbauküche, Gartennutzung, Untermietzuschlag und die eigene Zeile für
Geschäftsräume. Eine feste Liste daraus zu bauen, bevor ein einziger echter
Vertrag durchgelaufen ist, hieße sie zu raten.

**Viertens: der Betrag geht in den Einnahmenabgleich und in keine
Betriebskostenabrechnung.** `SollEinnahmen` bekommt `sonstigeMieteCent`, und
`gesamtCent` — die Summe, gegen die der Eingang gehalten wird — enthält ihn.
`EinheitFuerUmlage` erfährt nichts davon.

**Fünftens: er steht neben der Grundmiete und nicht in ihr.** Hineingerechnet
wäre die Kaltmiete um die Garagenmiete zu hoch, und daran hängen die
Kappungsgrenze nach § 558 BGB und die Kautionsgrenze nach § 551 BGB.

**Sechstens: was ein Anpassungsschreiben nicht nennt, bleibt wie es war.** Neue
Regel `ergaenzeAusGeltender` in `lib/mietanpassung.ts`: eine neue Stufe erbt
jede Spalte, die sie nicht selbst nennt, von der Stufe, die am Stichtag gilt.

**Siebtens: der leichte Befund aus ADR 0125 entfällt.** Sein Grund war, dass
der Betrag spurlos verschwindet. Er verschwindet nicht mehr.

## Begründung

Die Trennung in Geld und Sache ist nicht die Trennung, die Issue #96 vorschlägt
— und sie ist die, die der Code hergibt. Das Geld kostet zwei Spalten und
keinen Eingriff in die Umlage. Die Sache kostet einen neuen Wert im
Rechenkern, den jeder einzelne Verteilungsschlüssel auswerten muss, und trifft
damit die Datei, die nach Regel 2 keine Abhängigkeiten haben darf und deren
Ergebnisse durch Golden Tests gebunden sind.

Und die Dringlichkeit ist ungleich. Die fehlende Garagenmiete schlägt **heute**
zu, bei jedem Vermieter mit Stellplatz, jeden Monat, im Einnahmenabgleich. Die
fehlende Nutzungsart schlägt erst zu, wenn jemand eine Tiefgaragenrechnung
umlegen will — und dann ist zusätzlich zu klären, ob diese Kosten überhaupt auf
alle Mieter gehen oder nur auf die Stellplatznutzer. Das ist eine Rechtsfrage
und keine Entwurfsfrage.

Die sechste Festlegung ist die unauffälligste und die teuerste, wenn sie fehlt.
Eine Mietstufe trägt jetzt zwei Beträge, ein Erhöhungsschreiben nennt einen.
Ohne die Übernahmeregel setzte jede Mieterhöhung die Garagenmiete auf den
Vorgabewert der Spalte, also auf null — still, ohne Fehlermeldung, und sichtbar
erst als Abweichung im Abgleich Monate später. Dass die Vorauszahlung dasselbe
Problem seit ADR 0119 von Hand löst, war der Hinweis; der Kommentar an
`schreibeReihe` hatte den Fall sogar vorhergesagt.

## Verworfene Alternativen

**Den Betrag am Mietverhältnis führen statt an der Stufe.** Eine Spalte
weniger, und die Garagenmiete hätte keine Geschichte. Genau der Fehler, den
ADR 0077 für die Grundmiete schon einmal behoben hat: eine einzelne Spalte am
Vertrag ebnet bei jedem Speichern die Vergangenheit ein (Issue #44). Eine
Garagenmiete steigt seltener als die Wohnungsmiete, aber sie steigt.

**Die Bezeichnung an der Stufe führen.** Symmetrisch zum Betrag und falsch: sie
stünde an jeder Stufe noch einmal, könnte auseinanderlaufen, und niemand wüsste,
welche gilt.

**Ein Auswahlfeld statt Freitext.** Die Liste wäre geraten. Dieselbe Falle ist
am 2026-09-19 bei den Synonymen des Fragebogens zugeschnappt: vier Wörter
eingetragen, die niemand je auf einem Blatt gesehen hatte, gefangen vom Test in
`schemata.test.ts`.

**Die Garage gleich als eigene Einheit anlegen.** Deckt auch den reinen
Garagenvertrag ohne Wohnung ab, den Issue #96 ausdrücklich nennt. Verlangt
aber, dass `EinheitFuerUmlage` die Nutzungsart trägt und jeder Schlüssel lernt,
wen er auslässt — und ohne diese Arbeit trüge die Garage still Müllabfuhr und
Hausreinigung mit. Das ist mehr als eine Spalte und gehört zu Issue #96.

**Den leichten Befund aus ADR 0125 stehen lassen.** Er sagte, der Betrag werde
nicht gespeichert. Das stimmt nicht mehr. Ein Hinweis auf etwas, das nicht mehr
gilt, ist schlechter als keiner.

## Folgen

- **2026-09-19** Der Einnahmenabgleich rechnet die sonstige Miete mit. Vorher
  meldete er bei jedem Mietverhältnis mit Garage Monat für Monat eine
  Abweichung in ihrer Höhe.
- **2026-09-19** Eine Mieterhöhung nimmt die Garagenmiete mit, statt sie auf
  null zu setzen.
- **2026-09-19** Der Fragebogen liest neben dem Betrag auch die Bezeichnung.
  41 Felder statt 40.
- **2026-09-19** Der leichte Befund am Feld `sonstige_miete` erscheint nicht
  mehr.
- **2026-09-19** Die Oberfläche kennt die beiden neuen Felder noch nicht. Beide
  sind im Datenvertrag freiwillig, damit sie umsteigen kann, ohne dass der
  Server wartet — bis dahin kommt der Betrag aus dem gelesenen Vertrag und
  nicht aus der Maske. Eigenes Issue.

## Offene Punkte

- **2026-09-19** Issue #96 bleibt offen für die Sache: eigene Nutzungsart für
  Stellplätze, und welche Kostenart mit welchem Schlüssel an einer Tiefgarage
  hängt. Der reine Garagenvertrag ohne Wohnung geht weiterhin nicht.
- **2026-09-19** Rechtlich ungeklärt und hier ausdrücklich nicht behauptet: ob
  ein Möblierungszuschlag für die Kappungsgrenze nach § 558 BGB wie Grundmiete
  zählt, eine Garagenmiete dagegen nicht. Für die Summenprobe und den Abgleich
  macht es keinen Unterschied, für eine Mieterhöhung schon. Erst zu klären,
  wenn die Software eine Kappungsgrenze rechnet — heute tut sie es nicht.
- **2026-09-19** Mehrere solche Zeilen auf einem Blatt. Der Fragebogen verlangt
  weiterhin, die größte einzutragen und die übrigen in die Anmerkung zu
  schreiben; dann stimmt die Summenprobe nicht. Offener Punkt aus ADR 0125,
  unverändert.
