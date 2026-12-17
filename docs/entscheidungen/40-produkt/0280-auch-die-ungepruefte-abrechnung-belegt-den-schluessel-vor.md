---
id: 0280
titel: Auch eine übernommene, noch nicht geprüfte eigene Abrechnung belegt den Verteilerschlüssel vor, „Direktzuord.“ wird eine Gewohnheit des Hauses an seiner Wohnung, und ein Schlüsselkürzel mit Punkt zählt
status: ersetzt
datum: 2026-10-05
bereich: produkt
betrifft:
  - lib/schluesselvorlage.ts
  - lib/server/schluesselvorlage.ts
  - lib/beleg/zuordnung.ts
  - lib/beleg/praxis.ts
  - lib/umlagepraxis.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
  - supabase/migrations/0088_umlagepraxis_einheit.sql
grundlage: []
verwandt: [0097, 0099, 0101, 0159, 0206, 0216, 0271, 0279, 0285, 0286]
ersetzt: [0254]
geprueft: entfaellt
---

## Kontext

Am 2026-10-04 hat Lasse die Einrichtung mit echten Unterlagen durchlaufen
(Issue #657). Auf der Prüfseite des Grundsteuerbescheids kam kein Vorschlag
für den Verteilerschlüssel, obwohl die eigene Abrechnung 2024 der einzigen
vermieteten Wohnung im Konto lag. Dort steht die Grundsteuer als
Direktzuordnung an diese Wohnung.

Zwei Gründe kamen zusammen:

- Die Abrechnung war gelesen, aber nie übernommen. Das regelt ADR 0279.
- Selbst übernommen hätte sie nicht gereicht. ADR 0254, Punkt 2: „Es zählt nur
  die jüngste alte Abrechnung des Objekts … und nur die [Blätter], die der
  Vermieter geprüft hat (`beleg.vom_nutzer_geprueft`). … Ist keines ihrer
  Blätter geprüft, wird ebenfalls nichts vorbelegt.“ Eine ohne Karte
  übernommene Abrechnung (ADR 0216, ADR 0279) trägt
  `automatisch_uebernommen_am` und ist nicht geprüft, bis der Vermieter die
  Umlage bestätigt (ADR 0206).

Die Einschränkung auf geprüfte Blätter kam aus der Durchsicht der Einreichung
zu ADR 0254 und nicht von Lasse. Er hat am 2026-10-04 entschieden: auch eine
übernommene, noch nicht geprüfte eigene Abrechnung liefert Vorschläge, mit dem
Hinweis „aus Ihrer Abrechnung 2024, noch nicht geprüft“. Sollwert, am
2026-10-05 bestätigt: Grundsteuerbescheid → „Direktzuordnung, Wohnung DG
rechts, aus Ihrer Abrechnung 2024“, mit „noch nicht geprüft“, solange sie
nicht geprüft ist.

Am 2026-10-05 kamen zwei weitere Festlegungen von Lasse dazu, beide an
derselben Abrechnung:

- **„Direktzuord.“** steht dort bei Grundsteuer, Rauchwarnmeldern und den
  Heizkosten. ADR 0254 deutet es nur in der Vorbelegung, und nur bei genau
  einer vermieteten Einheit. In die Umlagepraxis kam es nie: die Wortliste
  führt die Direktzuordnung absichtlich nicht (ADR 0254, Verworfene
  Alternativen), und `umlagepraxis` hatte keine Spalte für die Wohnung.
  ADR 0099 hat genau das offengelassen: „Ob die Praxis auch je Wohnung gelten
  kann, ist nicht entschieden.“ Lasse: „Direktzuord.“ wird als Gewohnheit des
  Hauses gespeichert, bei Heizung und Warmwasser als `externe_abrechnung`
  („laut Messdienst“), bei allen anderen Kostenarten als Direktzuordnung an
  die Wohnung des Blattes.
- **„Miteigent.“** auf derselben Abrechnung deutet die Wortliste nicht, weil
  sie nur ganze Wörter kennt. Lasse: „Miteigent.“ ist Miteigentumsanteile, und
  das gilt auch für die Praxis.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt deshalb
ADR 0254 und führt mit, was von ihr weiter gilt. Geändert sind die
Einschränkung auf geprüfte Blätter in Punkt 2, und dazu kommen die beiden
Festlegungen vom 2026-10-05 (Punkte 6 und 7 unten).

## Entscheidung

**Steht die Kostenart in der jüngsten übernommenen eigenen Abrechnung des
Objekts, wird der Schlüssel von dort vorbelegt, ob die Abrechnung geprüft ist
oder nicht. Ist eines der Blätter, aus denen die Vorbelegung stammt, nicht
geprüft, trägt sie das Kennzeichen „noch nicht geprüft“.**

Punkt 2 von ADR 0254 lautet damit:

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

**Weiter gilt aus ADR 0254**, unverändert:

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
- **3. Aus dem Katalog wird nie vorbelegt.** Der Server liefert den
  Katalogwert nur als Angebot. Die Oberfläche zeigt es als Knopf „Unser
  Vorschlag: …“ und trägt es erst auf Knopfdruck ein. `externe_abrechnung`
  wird nur auf einer Messdienstabrechnung mit Beträgen je Einheit angeboten.
- **4. Der Schlüssel wird bei der Betriebskostenabrechnung festgelegt**, mit
  allen Unterpunkten von ADR 0254, Punkt 4: `kein_schluessel` je Zeile, die
  gesammelte Durchsicht mit den Kennungen der gesehenen Zeilen,
  `schluessel_nicht_durchgesehen`, `externe_ohne_betraege` und der Riegel
  nach derselben Zuordnung zum Zeitraum wie die Abrechnung. **Ein Schlüssel
  aus der alten Abrechnung gilt erst nach dieser Durchsicht als bestätigt**,
  auch einer mit dem Kennzeichen „noch nicht geprüft“.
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

**Die Vorbelegung ist ein Vorschlag mit Quelle, keine Bestätigung.** So hat
ADR 0254 sie begründet, und daran ändert sich nichts. Gerechnet wird mit einem
Schlüssel aus der alten Abrechnung erst nach der Durchsicht in der
Abrechnung (Punkt 4). Ob das Blatt dahinter schon geprüft ist, entscheidet
deshalb nicht, ob ein ungesehener Schlüssel in eine Abrechnung gerät. Das kann
er auf keinem der beiden Wege.

**Ohne diese Änderung hilft die Abrechnung erst, wenn sie nicht mehr gebraucht
wird.** Eine sicher gelesene Abrechnung wird seit ADR 0279 ohne Karte
übernommen und bleibt ungeprüft, bis der Vermieter die Umlage bestätigt. Nach
ADR 0254 belegte sie bis dahin nichts vor. Der Vermieter, der seine alte
Abrechnung hochgeladen hat, damit die Software weiß, wie im Haus verteilt
wird, müsste jeden Schlüssel trotzdem selbst suchen.

**Das Kennzeichen sagt, wie weit die Quelle trägt.** Eine Vorbelegung aus
einem Blatt, das niemand angesehen hat, sieht sonst aus wie eine aus einem
geprüften. Der Vermieter soll unterscheiden können. Ein Blatt ohne Haken
genügt für das Kennzeichen, im Zweifel einmal mehr.

**„Heizungskosten: Direktzuord.“ heißt Messdienst.** So stand es schon im
Testlauf zu ADR 0254 auf der Hausgeldabrechnung: der Messdienst hat für diese
Wohnung abgerechnet, und die Gemeinschaft hat den Betrag weitergereicht. Als
Direktzuordnung gespeichert, stünde auf der Messdienstrechnung des nächsten
Jahres der falsche Schlüssel. Bei einer Wohnung ergäbe er dieselbe Zahl, bei
zweien nicht. Deshalb `externe_abrechnung` bei Heizung und Warmwasser, und
nur dort.

**Die Wohnung gehört an die Praxis, nicht an jede Rechnung.** Eine
Direktzuordnung ohne Wohnung verteilt nichts. Solange die Praxis keine Wohnung
kannte, galt sie nur, wenn das Haus genau eine vermietete Einheit hat, und
das ist bei einem Haus mit Gewerbe oder Leerstand schon nicht mehr so. Mit
der Wohnung an der Praxis sagt die Gewohnheit selbst, wen sie trifft.

**Ein Kürzel mit Punkt ist eine Abkürzung, kein anderes Wort.** Der Punkt
sagt, dass das Wort abgeschnitten ist. Fünf Buchstaben und genau ein Treffer
schließen die Fälle aus, in denen der Anfang mehreres sein kann.

**Geprüfte und ungeprüfte Blätter desselben Jahres zählen zusammen.** ADR 0254
ließ bei gemischter Lage das geprüfte allein zählen und nannte das als offenen
Punkt: das ungeprüfte kann für dieselbe Kostenart etwas anderes sagen. Zählen
beide, gilt die Einigkeitsregel über beide, und ein Widerspruch führt zu
keiner Vorbelegung statt zu einer stillen Wahl.

## Verworfene Alternativen

**Bei ungeprüfter Abrechnung auf eine ältere, geprüfte ausweichen.**
Verworfen aus demselben Grund wie in ADR 0254: das Fehlen in der jüngsten kann
Absicht sein, und die jüngste ist nach ADR 0271 die maßgebliche.

**Auch eine nur gelesene, nicht übernommene Abrechnung vorbelegen lassen.**
Verworfen. Sie hat kein Objekt, und ihre Kostenarten und Schlüssel sind ein
Vorschlag des Lesens, keine gespeicherte Zuordnung. Mit ADR 0279 wird eine
sicher gelesene Abrechnung ohnehin gleich übernommen.

**„Direktzuord.“ in die Wortliste aufnehmen.** Weiter verworfen, aus dem
Grund von ADR 0254: die Wortliste deutet auch ohne Bezug auf eine Wohnung,
und eine Direktzuordnung ohne Wohnung ist keine. Gedeutet wird sie dort, wo
die Wohnung bekannt ist.

**Bei Heizung und Warmwasser ebenfalls Direktzuordnung.** Verworfen, siehe
Begründung.

**Jedes Kürzel über die Ähnlichkeit deuten.** Verworfen. Ein Anfang mit
Punkt ist nachprüfbar; eine Ähnlichkeit ist geraten.

**Das Kennzeichen nur setzen, wenn keines der Blätter geprüft ist** (Vorschlag
in #657). Verworfen. Stammt die Vorbelegung aus einem geprüften und einem
ungeprüften Blatt, hat der Vermieter nur eines davon gesehen.

## Folgen

- 2026-10-05: `lib/schluesselvorlage.ts` zählt im jüngsten Jahr alle Blätter,
  geprüft oder nicht. Die Vorbelegung trägt `nochNichtGeprueft`, der Vertrag
  `noch_nicht_geprueft` (`lib/vertrag.ts`, `Vorbelegung`). Der Grund
  `juengste_ungeprueft` wird nicht mehr geliefert. Er bleibt im Typ, damit
  eine Oberfläche, die ihn noch kennt, nicht bricht.
- 2026-10-05: Die Oberfläche zeigt an der Vorbelegung „aus Ihrer Abrechnung
  2024, noch nicht geprüft“, solange das Kennzeichen steht. Das ist Nicos
  Teil.
- 2026-10-05: Migration 0088 gibt `umlagepraxis` die Spalte `einheit_id`
  (nur bei `direktzuordnung`, Fremdschlüssel auf `einheit`, `on delete set
  null`) und prüft sie in der Zugriffsregel nach ADR 0192. Der Praxisvorschlag
  trägt je Zeile `einheit_id`, die Bestätigung nimmt sie an und prüft, dass die
  Wohnung zum Haus gehört. `GeltendePraxis` und die Vorbelegung tragen sie.
- 2026-10-05: `deuteSchluessel` in `lib/beleg/zuordnung.ts` deutet ein Kürzel
  mit Punkt (Punkt 7).
- 2026-10-05: ADR 0099 bekommt eine Folge-Zeile: ihre offene Frage, ob die
  Praxis je Wohnung gelten kann, ist für die Direktzuordnung beantwortet.
- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“). Lasse hat diese Ausnahme für Testlauf-Einreichungen
  festgelegt.
- 2026-10-07: Dieselbe Regel (Punkt 6) gilt seit #784 schon beim Lesen der
  alten Abrechnung, nicht erst in der Umlage: `schluesselAusDirektzuordnung`
  in `lib/schluesselvorlage.ts`, gerufen von `deute` in
  `lib/server/eigene-abrechnung.ts`. Pruefseite, Uebernahme ohne Karte und
  Pruefung ohne Blick sagen damit dasselbe. Vorher ging eine Zeile mit
  „Direktzuord.“ ohne Schluessel hinein und sollte in der Umlage beantwortet
  werden, die ADR 0293 abgeschafft hat. Die Wortliste kennt das Kuerzel
  weiter nicht (ADR 0254). Die Wohnung steht nicht an der Zeile, sondern als
  Vorschlag an der Karte (`einheit_vorschlag`).
- 2026-10-07: ADR 0319 nimmt eine Quelle der Vorbelegung dazu, die
  Einteilung des Blattes selbst, und nur für `nicht_umlagefaehig`: eine Zeile
  eines Abschnitts, den das Blatt nicht als umlegbar führt, ist so
  vorgeschlagen. Punkt 3 von ADR 0254, den diese Entscheidung mitführt,
  bleibt unberührt: der Katalog belegt weiter nichts vor. Nach Punkt 5 von
  ADR 0254, ebenfalls mitgeführt, hat der Vermieter einen so bestätigten
  Schlüssel gewählt, ausser die alte Abrechnung belegt dieselbe Kostenart
  ebenso vor; dann stammt er von dort und braucht die Durchsicht.

## Offene Punkte

- 2026-10-05: Aus ADR 0254 weiter offen: „Gleicher Code, andere Wahl“ (ob
  verwandte Kostenarten einander vorbelegen dürfen), der Stapel aus ADR 0159,
  das Jahr in `gibFrei` und die Vorgabe `vermieter`. Der offene Punkt
  „Ungeprüfte Blätter im jüngsten Jahr“ ist mit dieser Entscheidung
  beantwortet.
- 2026-10-05: Trägt in einem Haus mit mehreren Wohnungen jedes Blatt
  „Direktzuord.“ bei derselben Kostenart (jede Wohnung ihre eigene
  Grundsteuer), nennen die Blätter verschiedene Wohnungen, und es gibt keinen
  Vorschlag. Eine Praxis „jede Wohnung trägt ihre eigene“ kennt die Tabelle
  nicht; ob es sie braucht, zeigt das erste solche Haus.
