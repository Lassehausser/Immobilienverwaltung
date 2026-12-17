---
id: 0315
titel: Ein zu prüfender Beleg im Zeitraum hält die Abrechnung nicht mehr an, sondern wird gewarnt; eine durchweg klar gelesene Rechnung wird ohne Klick übernommen und mit der Freigabe der Abrechnung geprüft
status: entschieden
datum: 2026-10-07
bereich: betrieb
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/bestaetigen.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/server/lesen.ts
  - lib/server/bestaetigte-art.ts
  - lib/server/finanzen.ts
  - lib/server/pruefung.ts
  - lib/server/schnappschuss.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/rechnung-uebernahme/route.ts
  - app/api/abrechnungen/[id]/freigabe/route.ts
  - app/api/belege/[id]/auslesen/route.ts
  - lib/server/ausgang.ts
  - app/api/ausgang/[id]/freigabe/route.ts
grundlage:
  - "§ 556 Abs. 3 S. 2 und 3 BGB (Abrechnungsfrist; nach ihrem Ablauf ist eine Nachforderung ausgeschlossen), nicht nachgelesen"
verwandt: [0052, 0122, 0202, 0206, 0253, 0260, 0279, 0290, 0306, 0307, 0313]
ersetzt: [0295]
geprueft: nein
---

## Kontext

Seit ADR 0122 (2026-09-19) hält ein Kostenbeleg im Abrechnungszeitraum, der
nicht als geprüft bestätigt ist, die Abrechnung an (`beleg_ungeprueft`).
ADR 0295 hat am 2026-10-06 nur geändert, woran gemessen wird, ob er in den
Zeitraum fällt, und das Anhalten ausdrücklich beibehalten.

ADR 0306 hat am selben Tag festgelegt: Klar gelesen ist fertig, und eine
durchweg klar gelesene Rechnung muss niemand mehr bestätigen. Unter „Was der
Server dafür liefert“ stehen dort drei Punkte für den Kern. Den ersten (die
Fundstelle des Leistungszeitraums je Position) und die Aussage, ob eine
Rechnung durchweg klar ist (`unklaresDerRechnung`, Issue #793), gibt es seit
dem 2026-10-07. Die beiden anderen sind die Übernahme ohne Karte und dass eine
so übernommene Rechnung die Abrechnung nicht aufhält.

Lasse hat am 2026-10-07 zu diesen beiden Punkten entschieden:

- „eine klar gelesene Rechnung ganz ohne klick zu übernehmen ist ok aber dann
  sollte die konfidenz hoch sein und alle zuordnungen sollten erfüllt sein
  also vor allem adresse, Datum und Leistungsart.“ Auf die Nachfrage nach der
  Schwelle: „90 % reicht“, also `SCHWELLE_KLAR`.
- „Ungeprüfte Rechnung soll die abrechnung nicht mehr aufhalten wir sollten
  aber warnen wenn wir rechnungen für die adresse vermuten die in den zeitraum
  passen die aber noch geprüft werden müssen.“

Dagegen eingewandt wurde: ADR 0295 hält einen Tag vorher ausdrücklich an, und
eine Rechnung, die in der Abrechnung fehlt, ist nach Ablauf der
Abrechnungsfrist womöglich nicht mehr nachzufordern (rechtlich ungeprüft).
Angeboten wurden drei Wege: a) nur warnen, b) warnen und je Rechnung wählen
lassen, „jetzt prüfen“ oder „ohne diese Rechnung abrechnen“, c) weiter
anhalten. Lasse: „a) nehmen oder b) das ist nicos entscheidung im frontend“.

ADR 0295 trifft damit drei Festlegungen, von denen sich eine ändert: ob
angehalten wird. Woran gemessen wird, ob ein Beleg in den Zeitraum fällt,
bleibt und bestimmt jetzt, welche Belege in der Warnung stehen. Weil eine ADR
gilt oder ersetzt ist (ADR 0097), führt diese die beiden anderen unverändert
mit.

## Entscheidung

**1. Ein zu prüfender Kostenbeleg im Zeitraum hält die Abrechnung nicht an.**
Der Server rechnet ohne ihn und nennt ihn in einer Warnung. Die Warnung ist ein
Hinweis zur Abrechnung (`hinweise_abrechnung`), kein Hindernis: sie steht an
der gerechneten wie an der nicht gerechneten Abrechnung. Es gibt **eine**
Warnung je Abrechnung, mit der Liste der Belege: Kennung, Lieferant,
Rechnungsdatum und Betrag, soweit bekannt. Ist kein Beleg zu prüfen, gibt es
keine Warnung.

Ob die Oberfläche je Beleg eine Wahl verlangt („jetzt prüfen“ oder „ohne diese
Rechnung abrechnen“), entscheidet Nico. Der Server trägt beides: er rechnet
immer ohne die zu prüfenden Belege, und er sagt je Beleg, welcher es ist.

**Zu prüfen** heißt: nicht als geprüft bestätigt und auch nicht ohne Karte
übernommen (Punkt 2). Eine ohne Karte übernommene Rechnung steht nicht in der
Warnung.

**2. Eine durchweg klar gelesene Rechnung wird ohne Klick übernommen**, als
ungeprüft vermerkt (ADR 0206: `automatisch_uebernommen_am`, Feldabgleich mit
`angesehen` falsch, `vom_nutzer_geprueft` bleibt falsch). Ihre Kostenzeilen
entstehen dabei aus der Vorbelegung der Lesung (ADR 0261) und zählen in der
Abrechnung wie die einer bestätigten Rechnung.

- **Der Server stellt selbst fest**, ob sie durchweg klar ist, an der
  gespeicherten Lesung und nach ADR 0306, Abschnitt „Was bei einer Rechnung
  klar heißt“: `unklaresDerRechnung` ist leer. Das ist Lasses Bedingung:
  Objekt zugeordnet, Lieferant, Rechnungsdatum und Gesamtbetrag klar gelesen,
  je Position eine eindeutige Kostenart, ein klarer Betrag und ein klarer
  Leistungszeitraum, jede Fundstelle ab `SCHWELLE_KLAR` (0,9).
- **Er lehnt ab**, wenn das nicht so ist, und nennt, was nicht klar ist. Dann
  bleibt die Rechnung zu prüfen, mit ihrer Karte wie bisher.
- **Er lehnt auch ab, wo nur ein Mensch entscheiden kann**: dieselbe Datei
  liegt schon als anderes Dokument im Konto, eine andere Rechnung desselben
  Objekts sieht aus wie diese (Doppelverdacht, ADR 0130), oder am Beleg liegt
  ein gespeicherter Entwurf (ADR 0255), an dem der Vermieter gerade arbeitet.
  Eine ohne Blick verdoppelte Rechnung ginge still zweimal in die Abrechnung.
- **Ausgelöst wird sie durch eine Anfrage**, wie in ADR 0306 beschrieben: die
  Oberfläche stellt sie, sobald sie eine durchweg klare Rechnung zeigt, statt
  des einen Klicks auf „Übernehmen“. Eine zweite Anfrage für dieselbe Rechnung
  übernimmt nicht noch einmal und meldet „schon übernommen“.
- **Berichtigt der Vermieter** eine ohne Karte übernommene Rechnung und
  übernimmt sie dann selbst, gilt das als Bestätigung: ihre Kostenzeilen
  werden durch seine ersetzt, und sie ist geprüft. Nimmt er die Übernahme
  zurück, entfallen ihre Kostenzeilen, und sie ist wieder zu prüfen.

**3. Mit der Freigabe der Abrechnung wird sie geprüft.** Geht eine Abrechnung
von `entwurf` nach `geprueft`, vermerkt der Server jede ohne Karte übernommene
Rechnung, deren Kostenzeilen in ihren Zeitraum fallen, als geprüft
(`vom_nutzer_geprueft`, dazu ein zweiter Feldabgleich mit `angesehen` wahr,
ADR 0206, Punkt 6). Das ist ADR 0306, Punkt 4.

**4. Das Protokoll hält fest, ohne welche Belege freigegeben wurde.** Der
Vermerk `abrechnung.freigegeben` nennt die Kennungen der Belege, die zum
Zeitpunkt der Freigabe in der Warnung standen, und die der Rechnungen, die mit
ihr geprüft wurden. Nur Kennungen, keine Beträge und keine Lieferanten, wie
jeder Vermerk (ADR 0255). Eine neue Tabelle braucht es dafür nicht.

**5. Welche Belege in der Warnung stehen**, bestimmen die Regeln aus ADR 0122,
0253, 0260, 0290 und 0295, unverändert:

- Beim **Abflussprinzip** nach ADR 0253: Zahlungsdatum, sonst das angegebene
  Jahr, sonst bei Hausgeld und Messdienst der gelesene Leistungszeitraum,
  sonst das Rechnungsdatum.
- Beim **Leistungsprinzip** am gelesenen Leistungszeitraum, nach derselben
  Regel wie für einen bestätigten Beleg (ADR 0290): ein gewöhnlicher Beleg,
  wenn sein Zeitraum das Jahr berührt; Hausgeld und Messdienst, wenn ihr
  Zeitraum in diesem Jahr endet.
- Ist beim Leistungsprinzip kein Leistungszeitraum gelesen, zählt das
  Rechnungsdatum, wenn es im Abrechnungszeitraum liegt oder in den drei
  Monaten danach.
- Ist gar kein Datum bekannt, zählt er als im Zeitraum liegend.
- **Blätter, die keine Kosten tragen** oder ein eigenes Schema haben
  (Mietvertrag, Anpassungsschreiben, Informationsblatt), stehen nicht darin,
  ebenso eine Unterlage über 0,00 € (ADR 0260). Ein Beleg, dessen Art noch
  offen ist (ADR 0245), steht darin.

## Begründung

**Lasse will rechnen können, auch wenn ein Beleg noch liegt.** Eine
Abrechnung, die wegen eines falsch hochgeladenen oder noch nicht angesehenen
Blattes gar nichts zeigt, verbirgt auch alles andere. Die Warnung sagt, was
fehlt, und der Vermieter entscheidet.

**Die Gefahr aus ADR 0122 bleibt sichtbar, statt zu sperren.** Eine Abrechnung
ohne die Wasserrechnung ist zu niedrig, und ihr ist nicht anzusehen, dass etwas
fehlt. Deshalb steht jeder solche Beleg einzeln in der Warnung, mit dem, was
über ihn bekannt ist, und deshalb hält das Protokoll fest, ohne welche Belege
freigegeben wurde. Wer später fragt, warum eine Rechnung fehlte, findet die
Antwort.

**Eine Warnung, nicht eine je Beleg.** Bei zwanzig liegenden Rechnungen wären
zwanzig Hinweise ein Kasten voller gleicher Sätze, gegen ADR 0307. Die Liste
darin trägt, was die Oberfläche für b) je Beleg braucht.

**Klar gelesen ist fertig, auch für die Abrechnung.** ADR 0306 hat die
Prüfung je Rechnung abgeschafft und die Verantwortung an die Freigabe gelegt:
dort sieht der Vermieter die Kosten in ihrer Wirkung. Eine ohne Karte
übernommene Rechnung, die die Abrechnung anhielte, verlangte den Klick wieder,
den 0306 abgeschafft hat.

**Der Server prüft, nicht die Oberfläche.** Wie bei Vertrag und eigener
Abrechnung (ADR 0206, Punkt 4) wäre die Zusicherung sonst eine Eigenschaft
des Browsers. Die Regel ist dieselbe, die die Oberfläche schon zeigt
(`vorbelegung.unklar`), gegen dieselben Fundstellen.

**Über ein Doppel und einen angefangenen Entwurf entscheidet ein Mensch.**
Dieselbe Grenze zieht ADR 0279 für die eigene Abrechnung. Ein Doppel ohne
Blick verdoppelt Kosten still; ein Entwurf heißt, dass der Vermieter schon
daran arbeitet.

**Auf Anfrage, weil 0306 es so beschreibt.** ADR 0306 verlangt eine Übernahme,
die der Server ablehnen kann, und die Oberfläche zeigt die durchweg klare
Rechnung schon heute mit „Übernehmen“ ohne Rückfrage. Ob der Server sie
zusätzlich nach dem Lesen selbst übernimmt, wie die eigene Abrechnung nach
ADR 0279, ändert, was der Vermieter je gesehen hat: dann ginge auch eine
Rechnung in die Abrechnung, deren Karte nie auf dem Bildschirm war. Das ist
nicht entschieden (Offene Punkte).

## Verworfene Alternativen

**c) Weiter anhalten**, wie ADR 0122 und 0295. Lasse am 2026-10-07: eine
ungeprüfte Rechnung soll die Abrechnung nicht mehr aufhalten. Die Gefahr, die
0122 abwehrt, trägt jetzt die Warnung, und für eine Abrechnung, die das System
verlässt, die Freigabe (Regel 8).

**Eine zweite, höhere Schwelle für die Übernahme ohne Klick**, etwa 0,95
statt 0,9. Lasse: „90 % reicht“. Eine Schwelle überall: klar heißt am
Bildschirm dasselbe wie in der Übernahme, sonst stünde eine Rechnung grün da
und würde trotzdem nicht übernommen.

**Je Beleg ein Hinweis.** Siehe Begründung.

**Die Warnung als Hindernis führen, das man wegklicken kann.** Dann wäre es
eine Bestätigungsabfrage, die man wegklickt, und das Hindernis hieße nicht
mehr, was es heißt: es geht nicht weiter (ADR 0307, Stufe 1).

**Ohne Karte übernommene Rechnungen ganz ohne späteren Vermerk lassen.** Dann
stünde nie fest, dass ein Mensch ihre Werte gesehen hat, und `SCHWELLE_KLAR`
ließe sich an ihnen nicht messen (ADR 0206, Begründung).

**Die gewarnten Belege in einer eigenen Tabelle festhalten.** Das Protokoll
trägt sie als Kennungen schon; eine Tabelle wäre eine zweite Stelle für
dieselbe Aussage.

## Folgen

Gebaut wird in einer eigenen Einreichung; diese hier enthält nach `ABLAUF.md`
keinen Code.

Im Vertrag: ein neuer Hinweis `belege_ungeprueft` unter
`Abrechnungshinweis`, mit der Liste der Belege. Das Hindernis
`beleg_ungeprueft` bleibt im Typ stehen, damit die Oberfläche nicht bricht,
wird vom Server aber nicht mehr erzeugt. Die Startseite (`OffenePunkte`) nennt
einen liegenden Beleg damit nicht mehr als offenen Punkt.

Die Liste der Kosten im Schritt „Kosten“ kennzeichnet je Zeile, ob sie aus
einer ohne Karte übernommenen Rechnung stammt, damit die Oberfläche sie mit
„klar gelesen“ und Stift zeigt (ADR 0306, Punkt 4).

Die alte Erfassung im Browser (`lib/rechnen.ts`) hält weiter an; sie wird
nicht mehr weiterentwickelt (ADR 0047).

2026-10-07 **Lasse hat die drei Fragen beantwortet, die beim Schreiben
offen blieben.** Sie ändern Punkt 2 so:

- **Übernommen wird direkt nach dem Lesen**, am Server, wie die eigene
  Abrechnung (ADR 0279, Punkt 1). Lasse: „Ja, sollte direkt nach dem Lesen
  übernommen werden.“ Ein Blatt ohne Station, sobald es gelesen ist; in einer
  Station erst, wenn sie fertig ist, also alles gelesen und zusammengefügt
  (ADR 0278, 0311), damit keine halbe Rechnung aus den ersten Seiten
  übernommen wird. Die Prüfung ist dieselbe wie auf Anfrage. Scheitert sie
  oder die Übernahme, bleibt die Rechnung zu prüfen, und das Lesen gilt
  trotzdem als gelungen. Verworfen ist damit „nur auf Anfrage der
  Oberfläche“: eine nie geöffnete Karte stünde sonst auf Dauer in der
  Warnung, obwohl die Rechnung klar gelesen ist.
- **Die Anfrage der Oberfläche bleibt** für Rechnungen, die erst später klar
  werden (etwa nach der Zuordnung zu einem Objekt) oder vor dieser
  Entscheidung gelesen wurden. Eine zweite Übernahme, gleich auf welchem Weg,
  schreibt nichts und meldet „schon übernommen“.
- **Die Finanzen zählen eine ohne Karte übernommene Rechnung sofort**, wie
  eine geprüfte. Lasse: „Ja, gleich mitzählen.“ Sonst zeigten Abrechnung und
  Finanzen für dasselbe Jahr verschiedene Kosten, und eine nie umlagefähige
  Rechnung fehlte in den Finanzen für immer. Ihr Prüfvermerk hängt weiter an
  der Freigabe der Abrechnung (Punkt 3).
- **Doppelverdacht, dieselbe Datei und ein gespeicherter Entwurf sperren die
  Übernahme ohne Klick**, wie in Punkt 2 beschrieben. Lasse hat dem
  zugestimmt („Ja.“); die Grenze ist damit nicht mehr nur beim Schreiben
  gesetzt.

Nachgetragen unter Folgen und nicht in der Entscheidung selbst, weil
`scripts/adr-unveraendert.mjs` die Abschnitte Kontext bis Verworfene
Alternativen auch an einer noch nicht zusammengeführten Entscheidung gegen
ihre letzte Fassung im Zweig hält.

2026-10-07 Gebaut. `ladeUndRechne` liest bestätigte und ohne Karte
übernommene Belege und sammelt die zu prüfenden in einer Warnung
(`warnungZuPruefen`); die Antwort trägt `ungeprueft_uebernommen`. Die
Übernahme steht in `lib/server/rechnung-ohne-karte.ts` hinter `POST
/api/belege/[id]/rechnung-uebernahme` und schreibt über `bestaetigeBeleg`
mit `wie: 'ohne_blick'`. `gibFrei` vermerkt mit `vermerkeMitFreigabe` und
gibt `rechnungen_geprueft` und `ohne_belege` zurück, die die Route ins
Protokoll schreibt. Die Entwurfsliste kennzeichnet die Zeilen mit
`ungeprueft_uebernommen`. Abgesichert durch `tests/rechnung-ohne-karte.test.ts`,
`tests/bezahlt-im-jahr.test.ts` und `tests/abrechnung-vorrang.test.ts`; die
Fälle in `tests/abrechnung-server.test.ts` laufen nur in der CI.

2026-10-07 Gebaut nach Lasses Antworten. Nach jedem Lesen ruft der Server
`rechnungenNachDemLesen` (`lib/server/rechnung-ohne-karte.ts`): beim Anstoß
eines Blattes ohne Station, nach dessen Wiederholungen, im Schluss einer
Station (`lib/server/lesen.ts`) und nach dem neuen Lesen bei bestätigter Art
(`lib/server/bestaetigte-art.ts`). In einer Station erst, wenn
`stationsstand` sie fertig nennt, dann für jede offene Rechnung der Station,
höchstens fünfzig. Die Antwort des Lesens trägt `rechnungen_uebernommen`.
Die Finanzen (`ladeFinanzuebersicht`) lesen bestätigte und ohne Karte
übernommene Belege. Abgesichert durch `tests/rechnung-ohne-karte.test.ts`,
`lib/server/__tests__/lesen.test.ts` und `tests/bezahlt-im-jahr.test.ts`.

2026-10-10 Punkt 3 gilt auch für die Freigabe am Dokument (Issue #793). Seit
ADR 0246 gibt der Vermieter je Mieter am PDF frei, und `gibFrei` ruft keine
Seite mehr auf: die ohne Karte übernommenen Rechnungen blieben so für immer
ungeprüft. Lasse hat am 2026-10-10 entschieden: schon das **erste**
freigegebene Dokument einer Abrechnung vermerkt sie als geprüft, nicht erst
das letzte. Mit ihm geht der Betrag hinaus, und bekäme ein Mieter nie ein
Dokument, blieben sie sonst ungeprüft. `gibFassungFrei` ruft dafür
`vermerkeRechnungenDerAbrechnung` (`lib/server/schnappschuss.ts`); die Antwort
und der Vermerk `ausgang.freigegeben` tragen `rechnungen_geprueft`. Einen
Knopf, der alle sauber gelesenen Rechnungen auf einmal bestätigt, gibt es
nicht (Lasse, 2026-10-10): sie werden ohnehin ohne Klick übernommen.
Abgesichert durch `tests/bezahlt-im-jahr.test.ts`.

2026-10-14: Zwei Grenzen der Übernahme ohne Klick sind genauer gefasst. Bei
derselben Datei darf das zuerst hochgeladene Exemplar übernommen werden, ein
vermutetes Duplikat nie (ADR 0365, Punkt 4). Ein Blatt ohne Station wird erst übernommen, wenn es
zusammengefügt ist (ADR 0362, Punkt 6). Und beim Abflussprinzip hält der
Leistungszeitraum die Übernahme nicht auf (ADR 0363, Punkt 7).

## Offene Punkte

2026-10-07 **Erledigt** (Folgen vom selben Tag): direkt nach dem Lesen.
**Übernahme zusätzlich nach dem Lesen?** Heute übernimmt der Server eine
klare Rechnung nur auf Anfrage der Oberfläche. Die eigene Abrechnung
übernimmt er nach dem Lesen selbst (ADR 0279), weil eine Übernahme, die an
einer Seite hängt, nur geschieht, wenn jemand die Seite öffnet. Für die
Rechnung heißt das: eine klare Rechnung, deren Karte nie angezeigt wurde,
steht bis dahin in der Warnung. Ob der Server sie auch ohne Anzeige übernimmt,
entscheidet Lasse.

2026-10-07 **Erledigt** (Folgen vom selben Tag): die Finanzen zählen sie
sofort.
**Die Finanzen zählen eine ohne Karte übernommene Rechnung nicht**, bis sie
mit einer Abrechnung freigegeben ist; sie lesen nur bestätigte Belege. Eine
nie umlagefähige Rechnung, die in keine Abrechnung eingeht, wird so nie
geprüft und fehlt in den Finanzen. Ob die Finanzen sie zählen, ist nicht
entschieden (vgl. ADR 0206, offener Punkt zum ungeprüften Mietverhältnis).

2026-10-07 **Eine nie umlagefähige Rechnung, die in keine Abrechnung
eingeht**, wird ohne Karte übernommen und in den Finanzen gezählt, aber von
keiner Freigabe geprüft. Sie bleibt ungeprüft, bis der Vermieter sie selbst
übernimmt. Ob es dafür einen weiteren Ort der Bestätigung braucht, ist nicht
entschieden.

**Ein Beleg im Eingang ohne Objekt steht in keiner Warnung.** Aus ADR 0122
und 0295 übernommen und weiter offen: gewarnt wird je Objekt, und ein Blatt
ohne Objekt gehört zu keinem. Eine Rechnung im Eingang ist zudem nie durchweg
klar, weil das Objekt fehlt.

**Drei Monate sind gesetzt, nicht gemessen** (aus ADR 0295). Sie entscheiden
jetzt nur noch, ob gewarnt wird.

**Ob die Abrechnungsfrist eine Warnung trägt**, also ob eine nach der
Freigabe gefundene Rechnung noch nachgefordert werden kann, ist rechtlich
nicht geprüft.
