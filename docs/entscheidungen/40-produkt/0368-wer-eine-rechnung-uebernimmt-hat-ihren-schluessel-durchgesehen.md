---
id: 0368
titel: Wer eine Rechnung übernimmt, hat ihren Verteilerschlüssel durchgesehen, und „Unser Vorschlag“ kommt nur, wo für die Kostenart kein Schlüssel bekannt ist
status: entschieden
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/schluesselvorlage.ts
  - lib/server/schluesselvorlage.ts
  - lib/server/abrechnung.ts
  - lib/server/offene-punkte.ts
  - lib/server/schnappschuss.ts
  - lib/server/bestaetigen.ts
  - lib/klaerung.ts
  - lib/vertrag.ts
  - app/api/objekte/[id]/schluesseldurchsicht/route.ts
grundlage: []
verwandt: [0097, 0099, 0101, 0159, 0206, 0254, 0279, 0315, 0317, 0329, 0357]
ersetzt: [0280]
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-12 hat Lasse die Betriebskostenabrechnung eines
Hauses mit drei Wohnungen durchlaufen (Issue #1040, Notizen 27, 29 und 33;
Issue #1039, Notiz 14). Zwei Dinge am Verteilerschlüssel haben ihn
aufgehalten.

**Derselbe Schlüssel an drei Stellen.** Er hatte die Rechnungen in der Maske
übernommen und den Schlüssel aus der alten Abrechnung dort gesehen. In Schritt
1 der Abrechnung sperrte trotzdem „Schlüssel durchsehen“, in Schritt 2 standen
die Zeilen orange und eine Tabelle verlangte die Durchsicht noch einmal. Das
ist ADR 0254, Punkt 4, über ADR 0280 fortgeführt: „Ein Schlüssel aus der alten
Abrechnung gilt erst nach dieser Durchsicht als bestätigt.“ Die Begründung
damals nannte den Preis: wer denselben Schlüssel bewusst wählt, sieht ihn
einmal mehr, „ein Klick für alle Zeilen“. Lasse hält ihn jetzt für zu hoch.

Lasse am 2026-10-13 (Frage 23): „Wer eine Rechnung mit sichtbar vorbelegtem
Schlüssel bestätigt, hat ihn damit durchgesehen.“ Auf die Rückfrage am
2026-10-15, ob Rechnungen, die ohne seinen Blick übernommen wurden (ADR 0315,
ADR 0329), die Durchsicht behalten: „wieso sollten rechnungen die ohne
durchsicht übernommen wurden die Durchsicht behalten? Idealerweise vertrauen
wir dem auslesen so dass es richtig ist was es ausließt“.

Der Einwand dazu, vor der Entscheidung vorgetragen: der Schlüssel wird nicht
aus der Rechnung gelesen, er kommt aus der alten Abrechnung des Hauses. Falsch
ist er dann, wenn die alte Abrechnung falsch gelesen ist oder sich am Haus
etwas geändert hat (Issue #1077). Ohne Durchsicht ist die letzte Stelle, an
der der Vermieter ihn sieht, die Freigabe der Abrechnungen an die Mieter, wo
jede Zeile in der Gruppe ihres Schlüssels steht. Lasse ist dabei geblieben.

**Ein Vorschlag, der der Praxis widerspricht.** Neben einem richtig aus der
alten Abrechnung übernommenen Schlüssel stand der Knopf „Unser Vorschlag:
Wohnfläche“. Nachgestellt an den Rechnungen des Laufs: bei 11 von 18
Kostenzeilen ein Vorschlag, der der Praxis des Hauses widersprach. Lasse am
2026-10-13 (Frage 18): „‚Unser Vorschlag‘ nur, wenn für die Kostenart noch
kein Schlüssel bekannt ist. Bei den Kostenarten mit Rückfrage gibt es keinen
Vorschlag, sonst heißt er ‚Wenn nichts anderes vereinbart ist: nach
Wohnfläche‘.“ Am 2026-10-15 (Frage 9): der Satz nennt den jeweiligen
Schlüssel, und bei „nicht umlagefähig“ gibt es keinen Vorschlag.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt ADR 0280 und
führt mit, was von ihr weiter gilt. Geändert sind die Punkte 3 und 4 aus
ADR 0254, die ADR 0280 unverändert mitgeführt hatte.

## Entscheidung

**Ein Schlüssel aus der alten Abrechnung oder der Praxis des Hauses gilt als
durchgesehen, sobald die Rechnung übernommen ist, gleich ob der Vermieter sie
selbst bestätigt hat oder ob sie ohne seinen Klick übernommen wurde. Eine
eigene Durchsicht in der Abrechnung gibt es nicht mehr. Der Katalog bietet
einen Schlüssel nur an, wo für die Kostenart keiner bekannt ist.**

**3. Was der Katalog anbietet.** Aus dem Katalog wird nie vorbelegt. Der
Server liefert den Katalogwert als Angebot, das die Oberfläche als Knopf zeigt
und erst auf Knopfdruck einträgt, und zwar nur, wenn alle drei Bedingungen
gelten:

- für die Kostenart ist kein Schlüssel bekannt: keine bestätigte Praxis, keine
  Vorbelegung aus der alten Abrechnung, kein Messdienst mit Beträgen je
  Einheit;
- die Kostenart stellt keine Rückfrage zur Umlagefähigkeit (ADR 0317);
- der Katalogwert ist nicht „nicht umlagefähig“.

Der Satz am Knopf nennt den Schlüssel, den er anbietet, und sagt, dass er nur
ohne andere Vereinbarung gilt, etwa „Wenn nichts anderes vereinbart ist: nach
Wohnfläche“ oder „… nach Einheiten“. Den Wortlaut schreibt die Oberfläche nach
dem Katalog (ADR 0334). `externe_abrechnung` wird weiter nur auf einer
Messdienstabrechnung mit Beträgen je Einheit angeboten.

**4. Der Schlüssel wird bei der Übernahme der Rechnung festgelegt.**

- Eine Zeile ohne Schlüssel hält die Abrechnung an (`kein_schluessel`, je
  Zeile, wie bisher), ebenso eine Zeile „laut Messdienst“ ohne Beträge je
  Einheit (`externe_ohne_betraege`).
- Eine Zeile mit Schlüssel zählt mit diesem Schlüssel, gleich woher er stammt.
  Das Hindernis `schluessel_nicht_durchgesehen`, die gesammelte Durchsicht und
  ihre Aufforderung in Schritt 1 und 2 entfallen.
- Wer den Schlüssel ändern will, ändert ihn an der Rechnung oder an der
  Kostenzeile, wie bisher.
- Woher ein Schlüssel stammt, bleibt gespeichert (Punkt 5 unten) und wird
  angezeigt. Ein Schlüssel aus einer Abrechnung, die „noch nicht geprüft“ ist,
  trägt das Kennzeichen weiter.

**Weiter gilt aus ADR 0280**, unverändert:

**2. Steht die Kostenart in einer alten Abrechnung des Objekts, wird der
Schlüssel von dort vorbelegt, mit Herkunft.** Das gilt auch dann, wenn der
Umlage-Schritt der Einrichtung nie bestätigt wurde. Es gelten dabei diese
Regeln:

- **Es zählt nur die jüngste übernommene Abrechnung des Objekts**, die mit dem
  spätesten Zeitraum. Übernommen heißt: mit Karte und geprüft, oder ohne Karte
  übernommen und noch ungeprüft (ADR 0206). Ihre Blätter desselben Jahres
  (eines je Wohnung) zählen zusammen, geprüft oder nicht. Nennt sie die
  Kostenart nicht, wird nichts vorbelegt, auch wenn eine ältere sie nennt: das
  Fehlen kann Absicht sein.
- **Eine nur gelesene, nicht übernommene Abrechnung belegt nichts vor.** Sie
  hat kein Objekt und keine gespeicherten Zeilen.
- **Das Kennzeichen „noch nicht geprüft“** steht an der Vorbelegung, sobald
  eines der Blätter, aus denen sie stammt, nicht vom Vermieter geprüft ist
  (`beleg.vom_nutzer_geprueft`). Die Herkunft nennt das Jahr.
- **Die Kostenart einer alten Zeile ist die bestätigte Zuordnung**, also die
  Zuordnung je Zeile (`eigene_abrechnung_position_kostenart`), und nur ohne
  sie `kostenart_id`. `kostenart_vorschlag_id` und die Kandidaten zählen nie:
  sie sind ein Vorschlag des Lesens.
- Sind sich die Zeilen der jüngsten Abrechnung nicht einig, wird nichts
  vorbelegt. Das gilt auch zwischen einem geprüften und einem ungeprüften
  Blatt desselben Jahres.
- Eine Zeile ohne gespeicherten Schlüssel, deren Schlüsseltext eine
  Direktzuordnung nennt („Direktzuord.“), gilt als Direktzuordnung. Sonst
  wird aus einer Zeile ohne Schlüssel nichts vorbelegt.
- **Eine Direktzuordnung braucht eine Einheit.** Hat das Objekt genau eine
  vermietete Einheit, ist es diese. Sonst wird nichts vorbelegt.
- Die bestätigte Praxis des Hauses geht der alten Abrechnung vor.

Im Zweifel wird nichts vorbelegt.

**6. „Direktzuord.“ wird eine Gewohnheit des Hauses.** Steht an einer Zeile
der übernommenen Abrechnung kein gedeuteter Schlüssel, und nennt ihr
Schlüsseltext eine Direktzuordnung („Direktzuord.“), schlägt die Umlage des
Hauses vor:

- bei **Heizung, Warmwasser und Kaltwasser** (auch Frisch- und Abwasser
  nach Wasserzähler) `externe_abrechnung`, „laut Messdienst“;
- bei **jeder anderen Kostenart**, auch der Wartung der Heizung,
  `direktzuordnung` **an die Wohnung des Blattes**: die Wohnung, die der
  Abrechnung zugeordnet ist, sonst die eine Wohnung des Hauses, auf deren
  Bezeichnung oder Lage die gelesene Bezeichnung passt, sonst die einzige
  Einheit des Hauses, wenn die gelesene Lage ihr nicht widerspricht (anderes
  Geschoss, andere Seite, andere Nummer). Die einzige vermietete gilt nur,
  wenn das Blatt keine Bezeichnung trägt: trägt es eine, die auf keine Wohnung
  passt, kann es einer Wohnung gelten, die im Bestand fehlt. Ist keine
  eindeutig, oder nennen die Blätter eines Jahres verschiedene Wohnungen, gibt
  es keinen Vorschlag;
- eine **Sammelzeile wird je Kostenart getrennt**: „Direktzuord.“ bei
  Grundsteuer und Heizung in einer Zeile ergibt zwei Vorschläge, Grundsteuer
  als Direktzuordnung an die Wohnung, Heizung laut Messdienst.

Festlegung von Lasse am 2026-10-05, nach der ersten Durchsicht: Kaltwasser
wie Heizung und Warmwasser, die Wartung der Heizung an die Wohnung, die
Sammelzeile je Kostenart. Eine Rechnung über Kaltwasser bekommt aus
„Direktzuord.“ keine Vorbelegung: „laut Messdienst“ belegt nur eine
Messdienstabrechnung mit Beträgen je Einheit vor (Punkt 3 unten).

Bestätigt der Vermieter die Umlage, steht der Schlüssel in `umlagepraxis`
und die Wohnung in `umlagepraxis.einheit_id` (Migration 0088). Eine Praxis
entsteht weiter nur durch diese Bestätigung, nie durch das Lesen (ADR 0097).

- **Die Praxis belegt mit ihrer Wohnung vor.** Eine bestätigte Direktzuordnung
  trägt ihre Wohnung an die Rechnung. Ohne Wohnung (eine Zeile von vor
  Migration 0088, oder die Wohnung ist gelöscht) belegt sie vor wie vor
  dieser Entscheidung: nur bei genau einer vermieteten Einheit (ADR 0254,
  Punkt 2). Die Rechnung speichert die Wohnung
  an der Kostenzeile, und die Abrechnung rechnet mit ihr (`lib/abrechnung/`
  unverändert).
- **Das löst zwei Stellen aus ADR 0254 ab.** Die verworfene Alternative
  „Direktzuordnung in die Wortliste aufnehmen“ bleibt in der Sache
  verworfen: die Wortliste kennt sie weiter nicht, gedeutet wird sie hier und
  in der Vorbelegung. Aber die Praxis führt sie jetzt, was 0254 ausschloss.
  Punkt 2a gilt weiter für die Vorbelegung direkt aus der alten Abrechnung,
  ohne bestätigte Praxis. Nach der Bestätigung gilt die Praxis, auch bei
  Heizung und Warmwasser, so wie 2a es für eine bestätigte Praxis schon sagt.

**7. Ein Schlüsselkürzel mit Punkt zählt.** Ein Schlüsseltext, der mit einem
Punkt endet und ohne ihn mindestens fünf Buchstaben hat, ist der Schlüssel,
dessen Wortliste genau ein Wort mit diesem Anfang hat: „Miteigent.“ ist
Miteigentumsanteile. Passen Wörter zweier Schlüssel, oder ist der Anfang
kürzer, ist er nicht gedeutet. Das gilt beim Lesen, in der Vorbelegung und in
der Praxis, denn alle drei deuten mit derselben Funktion.


**Weiter gilt aus ADR 0254**, über ADR 0280 mitgeführt, unverändert:


- **1. Beim Bestätigen einer Rechnung ist der Schlüssel keine Pflicht.** Eine
  Position ohne Schlüssel ist gültig und wird so gespeichert. Ohne Schlüssel
  gibt es keine Wohnung und keine Beträge je Wohnung; ein Wert, der kein
  Schlüssel ist, bleibt ein Mangel.
- **2a. Heizung und Warmwasser bekommen aus der alten Abrechnung keine
  Vorbelegung.** Gemeint sind Heizung, Warmwasser und die verbundene Anlage.
  Ist der Beleg eine Messdienstabrechnung mit Beträgen je Einheit, ist
  `externe_abrechnung` vorbelegt, mit der Herkunft „vom Messdienst
  abgerechnet“. Ohne Messdienst gibt es für diese Kostenarten keine
  Vorbelegung aus der alten Abrechnung. Eine bestätigte Praxis gilt auch hier,
  nach dem Messdienst.
- **4a. In den Finanzen ist eine Zeile ohne Schlüssel „noch nicht
  verteilt“.**
- **5. Woher ein Schlüssel stammt, bestimmt der Server beim Bestätigen.**
  Stimmt der geschickte Schlüssel mit der Vorbelegung aus der alten
  Abrechnung überein (bei einer Direktzuordnung auch in der Einheit), stammt
  er von dort. Sonst hat ihn der Vermieter gewählt.

**Weiter gilt, was ADR 0254 aus ADR 0097 und ADR 0159 mitgeführt hat**,
unverändert:

- Stammdaten sind vollständig anzugeben, ausgenommen Angaben, die für den Fall
  nicht gelten können.
- Aus der bestätigten Praxis des Hauses wird vorbelegt, mit Herkunft, Datum
  und Weg zum Beleg. Eine solche Praxis entsteht nie durch das Auslesen eines
  Belegs, sondern nur durch eine Bestätigungshandlung des Vermieters.
- Ein Haken an der Praxis ist nur bei Auffälligkeit fällig, und die Fälle sind
  abzählbar.
- Eine Rechnung zählt erst nach zwei getrennten Handlungen, Kästchen und
  Knopf. Beide sind gesperrt, solange eine Pflichtangabe fehlt; der
  Verteilerschlüssel ist keine mehr.
- Das Öffnen einer bestätigten Rechnung nimmt die Bestätigung zurück.
- Erfassen heißt vollständig übernehmen, nicht vorsortieren.
- Die Abrechnung geht von sich aus durch alle erfassten Positionen ihres
  Zeitraums und legt vor. Der Vermieter bestätigt oder widerspricht.
- Eine Lücke zwischen Zeilensumme und Rechnungsbetrag ist eine Lücke unserer
  Erfassung, nie eine Absicht des Vermieters.


## Begründung

**Gesehen ist gesehen.** Wer eine Rechnung in der Maske übernimmt, hat den
vorbelegten Schlüssel vor sich. Ihn danach zweimal noch einmal bestätigen zu
lassen, fügt keine Prüfung hinzu, sondern Klicks, und lehrt, Aufforderungen
wegzuklicken. Im Lauf vom 2026-10-12 hat genau das den Vermieter aufgehalten.

**Auch ohne Klick übernommen zählt der Schlüssel**, weil Lasse dem Lesen und
der Herkunft vertraut: die Rechnung wird nur ohne Klick übernommen, wenn sie
durchweg klar gelesen ist (ADR 0315), und der Schlüssel kommt aus einer
Quelle, die der Vermieter selbst hochgeladen hat. Was dabei verloren geht, ist
im Kontext genannt: ein falsch gelesener Schlüssel der alten Abrechnung geht
ungesehen bis in den Entwurf. Gesehen wird er dann bei der Freigabe der
Abrechnungen an die Mieter (Regel 8), wo jede Zeile unter ihrem Schlüssel
steht. Das ist später als bisher, aber vor dem Versand.

**Ein Vorschlag neben einem bekannten Schlüssel widerspricht der Praxis.** Der
Katalogwert ist der Auffang ohne Vereinbarung, nicht die Gewohnheit des
Hauses. Wo das Haus eine Gewohnheit hat, gilt sie, und ein Knopf mit einem
anderen Wert lässt den Vermieter an der richtigen Vorbelegung zweifeln. Wo eine
Rückfrage zur Umlagefähigkeit steht oder der Katalog „nicht umlagefähig“ sagt,
wäre jeder Schlüssel als Vorschlag eine Antwort auf eine Frage, die erst
gestellt werden muss.

**Der Satz nennt den Schlüssel**, weil „nach Wohnfläche“ nicht der Auffang
jeder Kostenart ist. Bei Rauchwarnmeldern bietet der Katalog Einheiten an.

## Verworfene Alternativen

**Durchsicht nur für Rechnungen, die ohne Klick übernommen wurden.** So
empfohlen am 2026-10-15. Verworfen von Lasse: auch dort soll das Lesen tragen.

**Durchsicht beibehalten, aber in einem Klick für alle Zeilen.** Das war die
Begründung von ADR 0254 und ist der Zustand, den Lasse am 2026-10-12 als zu
teuer erlebt hat.

**„Unser Vorschlag“ immer zeigen, als zweite Meinung.** Verworfen: er ist
keine Meinung über das Haus, sondern der gesetzliche Auffang, und neben einer
Gewohnheit des Hauses führt er in die Irre.

## Folgen

- 2026-10-15: Das Hindernis `schluessel_nicht_durchgesehen` fällt aus der
  Prüfung, den offenen Punkten und dem Schnappschuss. Die Route
  `POST /api/objekte/[id]/schluesseldurchsicht` wird nicht mehr gebraucht; ob
  sie entfällt, folgt dem Bau. Die gespeicherten Zeitpunkte der Durchsicht
  bleiben, gelesen werden sie nicht mehr.
- 2026-10-15: `katalogVorschlag` wird an der Vorlage nur noch geliefert, wo
  Punkt 3 es erlaubt. Die Oberfläche zeigt den Knopf, wo der Wert da ist
  (Nico), und streicht die orange Zeile und die Tabelle in Schritt 2.

## Offene Punkte

- 2026-10-15: Ob die Katalogwerte selbst stimmen, ist eine Rechtsfrage und
  ungeprüft (Müllbeseitigung, Entwässerung, Aufzug, Gerätemiete; Issue #1039,
  Abschnitt 2).
- 2026-10-15: Ändert sich am Haus etwas, das die Gewohnheit nicht kennt, merkt
  es ohne Durchsicht niemand vor der Freigabe. Die jährliche Durchsicht je Haus
  (Issue #1077) ist dafür vorgeschlagen und nicht entschieden.
