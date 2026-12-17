---
id: 0002
titel: Betriebskostenabrechnung ist der erste Schritt, nicht das Produkt
status: ersetzt
datum: 2026-08-05
bereich: produkt
betrifft:
  - supabase/migrations/
  - lib/abrechnung/
grundlage: []
verwandt: [0001]
ersetzt:
geprueft: entfaellt
---

## Kontext

Private Vermieter mit zwei bis fünf Einheiten verwalten selbst. Ihre Arbeit
besteht nicht nur aus der Abrechnung: dazu kommen die Unterlagen für den
Steuerberater, die laufende Kommunikation mit Mietern und der Umgang mit
Verträgen. Alle vier Bereiche greifen auf dieselben Stammdaten und dieselbe
Belegablage zu.

Ein Werkzeug, das nur die Abrechnung kann, wird einmal im Jahr benutzt. Damit
entsteht keine Gewohnheit und keine Bindung.

Gleichzeitig ist die Abrechnung der Bereich mit dem größten Schmerz, der
höchsten Zahlungsbereitschaft und einer harten Frist. Sie ist der richtige
Einstieg, nur nicht die richtige Zielbeschreibung.

## Entscheidung

Das Produkt ist eine Hausverwaltungssoftware für selbstverwaltende private
Vermieter. Die automatisierte Betriebskostenabrechnung ist der erste Schritt und
der aktuelle Umfang.

Als spätere Bereiche gelten, ohne Reihenfolge und ohne Zusage: Vorbereitung der
steuerlichen Unterlagen für den Steuerberater, effizientere Mieterkommunikation,
Vertragsvorlagen.

Zwei Dinge folgen daraus für den Entwurf.

**Geteilte Grundlage.** Belegablage, Objekt- und Mietverhältnisdaten sowie das
Freigabemuster dienen allen vier Bereichen und werden nicht
abrechnungsspezifisch gebaut. Konkret heißt das: ein Beleg gehört zu einem
Objekt und trägt eine Kostenart, er gehört nicht zu einer Abrechnung. Eine
Abrechnung verweist auf Belege, sie besitzt sie nicht.

**Freigabe als Muster, nicht als Sonderfall.** Jeder nach außen gehende Artefakt
durchläuft dieselben drei Zustände: entwurf, geprüft, versendet. Der Übergang zu
geprüft ist immer eine ausdrückliche Handlung des Vermieters, nie eine Folge
einer Systemaktion und nie eine wegklickbare Bestätigungsabfrage. Das gilt
heute für die Abrechnung und später gleichlautend für Mieterhöhung, Mahnung und
Vertragsdokument.

## Verworfene Alternativen

**Nur Betriebskostenabrechnung als Produktdefinition.** Führt zu einem Entwurf,
in dem Belege an Abrechnungen hängen und der Freigabeschritt einmalig
programmiert wird. Beides müsste beim ersten weiteren Bereich aufgebrochen
werden.

**Alle vier Bereiche gleichzeitig planen.** Kostet den Zeitvorteil des
Einstiegs, verlangt Abstraktionen ohne zweiten Anwendungsfall zur Prüfung, und
die Reihenfolge der späteren Bereiche ist ohnehin unklar.

**Breites Datenmodell jetzt, Funktionen später.** Abstraktion ohne zweiten
konkreten Fall wird fast immer falsch. Der Kompromiss ist, die drei genannten
Grundlagen sauber zu schneiden und alles darüber einzweckgebunden zu bauen.

## Folgen

Die Umlagelogik in `lib/abrechnung/` bleibt einzweckgebunden. Sie ist der Teil,
der nur die Abrechnung betrifft, und muss nicht verallgemeinerbar sein.

Die Bezeichnungen im Schema tragen keine Abrechnungspräfixe, wo der Gegenstand
allgemeiner ist. `beleg` und nicht `abrechnungsbeleg`.

Die Zustände entwurf, geprüft, versendet werden einmal modelliert und wiederholt
verwendet.

Kein Bereich außerhalb der Abrechnung wird gebaut, bevor die Abrechnung an zwei
echten Objekten trägt.

## Offene Punkte

Reihenfolge der späteren Bereiche. Zu klären an den ersten zehn zahlenden
Vermietern, nicht am Schreibtisch.

Ob die steuerliche Vorbereitung die Grenze zur Steuerberatung berührt und was
das für Formulierung und Haftung bedeutet.
