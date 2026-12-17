---
id: 0522
titel: Bis zu drei offene Punkte eines Kostendokuments fragt die Anwendung einzeln, in „Rechnungen prüfen“ an der Stelle der Maske; mehrere Positionen mit derselben offenen Kostenart sind ein Punkt, Umlegbarkeit und Vertragsfrage zählen mit, und nach der letzten Antwort übernimmt der Server ohne Karte
status: entschieden
datum: 2026-11-17
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/belegvorbelegung.ts
  - lib/server/rueckfragen.ts
  - lib/server/rechnungsrueckfragen.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - app/api/belege/[id]/rueckfrage/route.ts
  - app/api/belege/[id]/rueckfragen/route.ts
grundlage: []
verwandt: [0206, 0256, 0297, 0306, 0315, 0317, 0333, 0417, 0478, 0482, 0492, 0495, 0496, 0513, 0523]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1742. Gezielte Rückfragen (ADR 0297) gibt es nur für Mietverträge und
eigene Betriebskostenabrechnungen. Ein Kostendokument kennt zwei Wege: ohne
Klick übernehmen, wenn alles klar gelesen ist (`uebernimmRechnungOhneKarte`,
ADR 0315), oder die ganze Prüfmaske. Die Frage zur Umlegbarkeit (ADR 0495)
steht in der Maske und ersetzt sie nicht.

Im Testlauf vom 2026-11-10 hielten 46 von 48 Kostendokumenten an, 17 davon an
genau einem Grund: Kostenart (8), Seiten fehlen (3), Lieferant unter der
Schwelle (2), Rechnungsdatum (1), Betrag einer Position (1), Doppelverdacht
(1), keine Vorbelegung (1). Jedes öffnete die volle Maske, obwohl eine Frage
gereicht hätte.

Lasse hat am 2026-11-16 das Issue für den Testnutzer-Start bestätigt und am
2026-11-17 vier Punkte entschieden, alle „ja“ auf die Empfehlung:

1. Mehrere Positionen mit derselben offenen Kostenart zählen als **ein**
   Punkt; eine Antwort gilt für alle diese Positionen.
2. „Seiten fehlen“ wird eine Frage mit „nachreichen“ oder „so übernehmen“,
   als eigene Entscheidung (ADR 0523), weil sie ADR 0478 und ADR 0513 berührt.
3. Die Fragen stehen in „Rechnungen prüfen“ (`/belege/pruefen`) an der Stelle
   der Karte, wie beim Vertrag (ADR 0333). Keine eigene Liste.
4. Die Frage zur Umlegbarkeit (ADR 0495) und die Vertragsfrage (ADR 0482)
   zählen zu den drei Punkten. Mehr als drei: die Prüfmaske.

Aus dem Issue standen schon fest: welche Gründe aus `unklaresDerRechnung` eine
Frage sind, die Grenze von drei, die Übernahme nach der letzten Antwort wie
ohne Karte, die Antworten in `beleg.hinweis_antworten` mit Bezug auf das
Gelesene, und dass eine Antwort, die einen Wert ändert, auf die Vorbelegung
wirkt.

Alles darüber hinaus ist **von Claude beim Bau festgelegt** und so
gekennzeichnet.

## Entscheidung

**Die Regel aus ADR 0297 gilt auch für Kostendokumente, an derselben Stelle
(`lib/rueckfragen.ts`, `rueckfragenZurRechnung`) und mit denselben drei
Wegen: `ohne_pruefseite`, `fragen`, `pruefseite`. Ein offener Punkt ist, was
die Übernahme ohne Klick heute anhält und sich in einer Frage klären lässt.
Sind es höchstens drei und hält sonst nichts an, fragt die Anwendung sie
einzeln und übernimmt nach der letzten Antwort wie ohne Karte. Sonst kommt die
Prüfmaske, und der Server nennt ihr die Felder, die eine Eingabe brauchen.**

1. **Für welche Dokumente.** Jedes Kostendokument mit der Vorbelegung einer
   Rechnung (ADR 0261): Rechnung, Abschlagsrechnung, Bescheid,
   Versicherungsbeitrag, Hausgeldabrechnung. *Von Claude:* Eine
   Messdienstabrechnung hat keine Aussage, was an ihr klar heißt (ADR 0306,
   offener Punkt; `unklar` ist dort null). Sie bleibt bei der Prüfmaske, wie
   heute. Eine neue Regel für sie wäre eine eigene Entscheidung.

2. **Was gefragt wird** (Issue, Lasse 1 und 4; die Art jeweils in Klammern):
   - **Das Objekt** (`rueckfrage_haus`), wenn das Dokument unter keinem liegt
     und die Anschrift einen Kandidaten nennt: die Objekte zur Wahl, die
     Kandidaten zuerst. Antworten „dieses“ mit dem Objekt oder „keines“.
     *Von Claude:* Ohne Kandidaten keine Frage, sondern die Maske, wie bei der
     eigenen Abrechnung (ADR 0297, Folgen der ersten Durchsicht); „keines“
     führt auf die Maske. Ist das Objekt beantwortet, rechnet der Server die
     Vorbelegung mit diesem Objekt neu, und die übrigen Punkte kommen aus ihr.
   - **Lieferant, Rechnungsdatum, Rechnungsbetrag, Betrag einer Position,
     Leistungszeitraum einer Position** (`rueckfrage_wert`): „stimmt“ oder
     „anders“ mit dem richtigen Wert, ohne Lesung nur der Wert. Die Felder
     heißen wie in `unklar`: `lieferant`, `rechnungsdatum`, `bruttobetrag`,
     `position.<n>.betrag`, `position.<n>.zeitraum`. *Von Claude:* Trägt eine
     einzige Position den Rechnungsbetrag (`betrag_aus: 'rechnungsbetrag'`),
     sind Rechnungsbetrag und Positionsbetrag ein Punkt, und die Antwort gilt
     für beide. Mehrere Positionen mit demselben gelesenen Zeitraum sind ein
     Punkt, wie Lasse es für die Kostenart entschieden hat; die Frage nennt sie
     in `positionen`.
   - **Die Kostenart** (`rueckfrage_kostenart`), Lasse 1: eine Frage je
     Gruppe von Positionen mit derselben offenen Kostenart. Antworten
     „stimmt“ (nur, wo eine vorgeschlagen ist) oder „anders“ mit einer
     Kostenart aus dem Katalog; die Kandidaten einer mehrdeutigen Zeile stehen
     in `kandidaten`, sonst wählt der Vermieter aus der Liste. *Von Claude:*
     Dieselbe offene Kostenart heißt: derselbe Vorschlag, oder ohne Vorschlag
     dieselben Kandidaten. Eine Position ohne jeden Vorschlag ist ein eigener
     Punkt: zwei solche Zeilen können verschiedene Leistungen sein, und eine
     Antwort für beide wäre geraten.
   - **Die Umlegbarkeit** (`rueckfrage_umlegbar`), Lasse 4: an einer
     Kostenart mit Rückfrage (ADR 0317), die keine Antwort trägt, keinen
     Vorschlag aus dem Vertrag und nicht `nicht_umlagefaehig` (ADR 0495,
     Punkt 2). Je Kostenart eine Frage, Antworten `umlagefaehig` oder
     `nicht_umlagefaehig`, der Satz aus `umlegbar_frage`. Sie erscheint auch
     erst nach einer Antwort zur Kostenart, wenn die gewählte eine Rückfrage
     hat.
   - **Die Vertragsfrage** (`rueckfrage_vertrag`), Lasse 4: wenn sie nach
     ADR 0495, Punkt 3 gestellt ist (`vertragsfrageGestellt`). Antworten
     `umlegen` oder `nicht_umlegen`. *Von Claude:* Die Antwort ist eine
     Auskunft über die Mietverträge und geht wie über
     `POST /api/belege/[id]/vertragsfrage` an die Mietverhältnisse mit
     unbekanntem Vertrag (ADR 0495, Punkt 4). Das ist die eine Ausnahme von
     ADR 0297, Punkt 7 („am Bestand ändert die Antwort nichts“): ADR 0495 hat
     entschieden, dass gerade diese Antwort gespeichert wird.
   - **Seiten fehlen** (`rueckfrage_seiten`): ADR 0523.
   - **Dieselbe Datei im Konto** (`rueckfrage_doppel`), wie beim Vertrag
     (ADR 0297, Folgen vom 2026-10-07): „ja“ übernimmt trotzdem, „nein“ führt
     auf die Maske.
   - **Doppelverdacht** (`rueckfrage_doppelverdacht`), Issue: „Ist es
     dasselbe Dokument?“ *Von Claude:* „ja“ heißt dasselbe, und es wird nicht
     übernommen; die Maske kommt mit dem Satz `doppelverdacht_bejaht`, und
     entfernt wird wie bisher von Hand. „nein“ übernimmt. Eine eigene Art
     statt `rueckfrage_doppel`, weil dort „ja“ das Gegenteil heißt. Der
     Verdacht wird mit den Werten nach den Antworten gesucht.

3. **Was keine Frage ist und auf die Maske führt**, auch als einziger Punkt
   (Issue, *von Claude* ergänzt): keine Position gelesen (`positionen`), Art
   uneins (`dokumentart`), Prüfwerte eines Blattes mit Abschnitten
   (`summe.umlegbar`, `summe.gesamt`) und ein Schlüssel aus dem Abschnitt
   (`position.<n>.umlageschluessel`), keine Vorbelegung, ein gespeicherter
   Entwurf, ein gerechneter Betrag (der Anteil einer Nettozeile, ein
   gerechneter Nachlass, die Summe eines Abschnitts), eine Kostenart, deren
   Rückfrage die Vorbelegung schon mit `nicht_umlagefaehig` beantwortet hat,
   und jeder Grund, den die Regel nicht kennt. Die Sätze stehen im Katalog.

4. **Die Grenze** ist drei, für alle Punkte zusammen (Lasse 4), beantwortet
   oder nicht (ADR 0297, Punkt 5). *Von Claude:* Eine Antwort kann Punkte
   hinzufügen: eine Kostenart mit Rückfrage bringt die Frage zur
   Umlegbarkeit, „umlagefaehig“ die Vertragsfrage. Werden es dadurch mehr als
   drei, kommt die Maske, wie nach „neu anlegen“ in ADR 0297. Gezählt wird
   die Vertragsfrage erst, wenn sie gestellt ist, weil sie nach
   „nicht_umlagefaehig“ nie kommt.

5. **Die Antworten wirken auf die Vorbelegung, bevor übernommen wird**
   (Issue). Ein Wert ersetzt den gelesenen; eine Kostenart gilt an allen
   Positionen ihrer Gruppe. *Von Claude:* Danach gelten dieselben Regeln wie
   in der Vorbelegung: was nie umlagefähig ist, bekommt den Standardschlüssel
   (ADR 0495, Punkt 1); eine selbst gewählte Heizungswartung ist umlegbar
   (Punkt 5); bei `nicht_umlagefaehig` gilt die Rückfrage als beantwortet
   (Punkt 2); die Vertragslage wird mit der neuen Kostenart gerechnet
   (ADR 0482); im Objekt mit einer Einheit gilt ADR 0496. Gerechnet wird in
   ganzen Cent, und nur verglichen und ersetzt.

6. **Die Gegenprobe entscheidet nach der Antwort** (ADR 0297, Punkt 4
   sinngemäß). *Von Claude:* Wird nach einem Betrag gefragt und trägt jede
   Position einen gelesenen Zeilenbetrag, müssen die Positionen nach den
   Antworten auf den Cent den Rechnungsbetrag ergeben; sonst die Maske
   (`summe_geht_nicht_auf`). Ergeben die gelesenen Zeilen den unsicheren
   Rechnungsbetrag, wird nur nach ihm gefragt: die Zeilen hängen an ihm
   (ADR 0492, Punkt 3). Trägt das Blatt Nettozeilen, deren Anteile aus dem
   Rechnungsbetrag folgen, führt ein anderer Rechnungsbetrag auf die Maske.

7. **Nach der letzten Antwort übernimmt der Server** (Issue) wie ohne Karte,
   ungeprüft (ADR 0206, ADR 0315), mit denselben Prüfungen davor: derselbe
   Entwurf, dieselbe Datei, der Doppelverdacht, die Mängel des Bestätigens.
   Regel 8 bleibt unberührt, weil die Übernahme kein Versand ist. Der Vermerk
   ist `beleg.uebernommen` mit `angesehen: false` und `nach_rueckfrage: true`.

8. **Gespeichert** wird wie in ADR 0297, Punkt 6: am Kopf in
   `beleg.hinweis_antworten`, unter Art und Bezug, nur die Antwort auf eine
   Frage, die der Server in diesem Augenblick stellt, und nur in ihrer Form.
   Der Bezug nennt, was gelesen ist; wird anders gelesen, kommt die Frage neu.

9. **Wo.** `GET /api/belege/[id]/rueckfragen` und
   `POST /api/belege/[id]/rueckfrage` gelten auch für Kostendokumente
   (`art: 'kostendokument'`). Die Anzeige steht in „Rechnungen prüfen“ an der
   Stelle der Karte (Lasse 3) und baut Nico. *Von Claude:* Die Liste nach dem
   Hochladen (`GET /api/rueckfragen`) bleibt bei Vertrag und Abrechnung;
   Lasse 3 schließt eine eigene Liste aus.

10. **Gefragt wird erst an der fertigen Fassung** (ADR 0297, Punkt 10):
    solange die Station liest, das Dokument noch zusammengefügt oder an ihm
    nachgelesen wird, gibt es keinen Stand.

11. **Die Prüfmaske** bekommt in `felder` die Gründe, in `sperrend` die
    Pflichtangaben des Bestätigens unter ihnen (Objekt, Lieferant,
    Rechnungsdatum, Rechnungsbetrag, Positionen, je Position Kostenart, Betrag
    und Zeitraum). *Von Claude*, nach ADR 0318.

## Begründung

**Eine Regel für alle Dokumente,** weil der Vermieter bei einem einzigen
unsicheren Punkt einer Rechnung dasselbe braucht wie beim Vertrag: genau
diesen Punkt. Die Begründung aus ADR 0297 trägt unverändert.

**Ein Punkt je offener Kostenart,** weil Lasse es so entschieden hat und weil
eine Rechnung mit acht Zeilen „Wartung“ sonst nie unter drei käme. Ohne
Vorschlag einzeln, weil es dann nichts gibt, was die Zeilen verbindet.

**Umlegbarkeit und Vertragsfrage zählen mit,** weil auch sie eine Antwort
brauchen, bevor die Rechnung zählt. Gezählt erst, wenn gestellt, weil ADR 0495
nie zwei Fragen zugleich an einer Zeile stellt.

**Die Vertragsfrage schreibt an die Mietverhältnisse,** weil ADR 0495, Punkt 4
genau das will: sonst fragte die nächste Rechnung derselben Kostenart noch
einmal.

**Die Gegenprobe nach der Antwort,** weil ein unsicherer Betrag die Summe oft
gerade deshalb nicht aufgehen lässt. Bestätigt der Vermieter ihn, und sie geht
trotzdem nicht auf, stimmt etwas anderes nicht, und das zeigt nur die Maske.

**Keine eigene Liste,** weil Lasse die Fragen dort will, wo die Rechnung
geprüft wird.

## Verworfene Alternativen

**Eine zweite Regel neben `rueckfragenZurAbrechnung` in eigener Datei.**
Dann gäbe es zwei Stellen, die sagen, was ein offener Punkt ist; das Issue
schließt es aus.

**Jede Position mit offener Kostenart ein Punkt.** Verworfen von Lasse (1).

**Alle Positionen ohne Vorschlag zu einer Frage zusammenfassen.** Eine
Antwort für „Material“ und „Anfahrt“ wäre eine Antwort für etwas, das der
Vermieter nicht gesehen hat.

**Die Vertragsfrage vorab zählen, bevor sie gestellt ist.** Dann hielte
eine Rechnung, deren Antwort „nicht umlagefähig“ lautet, an einer Frage, die
nie käme.

**Die Antwort auf die Vertragsfrage nur an der Rechnung halten.** Widerspricht
ADR 0495, Punkt 4.

**„Ja“ beim Doppelverdacht als „trotzdem übernehmen“ wie bei derselben
Datei.** Die Frage „Ist es dasselbe Dokument?“ verlangt das andere Ja; eine
gemeinsame Art hätte zwei Bedeutungen desselben Knopfs.

**Eine schon mit „nicht umlagefähig“ beantwortete Rückfrage nicht mehr
anhalten lassen.** Das änderte, was ohne jeden Klick durchgeht, und ist eine
Frage an ADR 0306, nicht an diese Entscheidung (Offene Punkte).

## Folgen

- `rueckfragenZurRechnung` in `lib/rueckfragen.ts`, rein und getestet
  (`tests/rueckfragen-rechnung-1742.test.ts`). `lib/server/rechnungsrueckfragen.ts`
  holt Lesung, Antworten, Seiten, Datei, Doppelverdacht und Vertragsbestand.
  `uebernimmRechnungOhneKarte` übernimmt nach den Antworten, wenn der Stand
  `ohne_pruefseite` ist; ohne Antwort am Dokument bleibt der Weg wie bisher.
- Neue Arten in `Rueckfrageart`: `rueckfrage_kostenart`,
  `rueckfrage_umlegbar`, `rueckfrage_vertrag`, `rueckfrage_seiten`,
  `rueckfrage_doppelverdacht`. Neue Felder an `Rueckfrage`: `positionen`,
  `kandidaten`, `haelt`. `Rueckfragebeantwortet` trägt
  `rechnung_uebernommen`.
- Die Sätze stehen im Katalog (ADR 0334); der Wortlaut geht über die
  Meldungsdurchsicht.
- Die Anzeige baut Nico (CODEOWNERS): die Fragen an der Stelle der Karte in
  „Rechnungen prüfen“, die Antworten wie bei der Vertragskarte (ADR 0333).
- Keine Migration.
- Entscheidung und Code in zwei Einreichungen, die Entscheidung zuerst.
- 2026-11-17, nach der Durchsicht des Code-Zweigs: **Der Bezug nennt mehr.**
  Der Schlüssel der Kostenart-Frage trägt je Position den Wortlaut der Zeile
  in Suchform; zu einem Punkt zusammengefasst wird ein Zeitraum nur, wenn er
  an allen Positionen gleich und ganz gelesen ist. Ungelesene und halb
  gelesene Zeiträume sind je ein Punkt, und der Schlüssel nennt alle
  Positionen der Frage.
- 2026-11-17: **Zu Punkt 6 genauer.** Nach einem Betrag wird nur gefragt,
  wenn sich die Gegenprobe nach der Antwort rechnen lässt: jede Position
  trägt einen gelesenen Zeilenbetrag, auch ein gelesener Nachlass, oder eine
  einzige Position trägt den Rechnungsbetrag. Sonst (Anteile von Nettozeilen,
  gezahlter Betrag, gerechneter Nachlass, Summe eines Abschnitts, fehlender
  Betrag) kommt die Maske. Der Satz zum anderen Rechnungsbetrag an
  Nettozeilen entfällt damit.
- 2026-11-17: **Gutschriften.** Rechnungsbetrag und Positionsbetrag dürfen
  negativ gelesen und mit Minus beantwortet werden. Nimmt das Bestätigen den
  Betrag nicht an, lehnt die Übernahme ab, und es kommt die Maske.
- 2026-11-17: **Die Wertfelder gelten je Dokumentart.** `lieferant`,
  `rechnungsdatum`, `bruttobetrag` und die Felder einer Position stehen in
  `FELDFRAGEN_RECHNUNG`, nicht bei den Feldern des Vertrags; der schnelle Weg
  des Mietvertrags (ADR 0419) nimmt sie nicht an.
- 2026-11-17: **Zu Punkt 7.** `nach_rueckfrage: true` steht an jedem Vermerk
  `beleg.uebernommen`, wenn die Übernahme die Antworten genommen hat, gleich
  ob nach der Antwort, nach dem Lesen, im Stapel oder auf Anfrage der Seite.

## Offene Punkte

- 2026-11-17: Ob eine Kostenart mit Rückfrage, deren Antwort die Vorbelegung
  schon trägt (`nicht_umlagefaehig` vom Blatt oder aus einer Regel), weiter
  „nicht klar“ heißt. Heute hält sie nach `unklaresDerRechnung` an, ohne dass
  es etwas zu fragen gibt, und führt auf die Maske.
- 2026-11-17: Die Messdienstabrechnung, sobald ADR 0306 festlegt, was dort
  klar heißt.
- 2026-11-17: Ob die Liste nach dem Hochladen in der Einrichtung auch
  Kostendokumente mit Fragen nennen soll.
- [x] 2026-11-17: „anders“ mit Rohrreinigung bekommt nicht den Stempel „nicht
  umlegbar“, den die Vorbelegung einer gelesenen Rohrreinigung setzt
  (ADR 0476). Die Regel steht in `mitBestand` in `lib/belegvorbelegung.ts`
  und ist nicht ausgeführt; statt des Stempels kommt die Frage zur
  Umlegbarkeit. Sie zu nutzen, hieße die Datei zu ändern.
  Erledigt 2026-11-17 (Lasse gibt die Datei frei): die Regel steht als
  `mitStempelDerKostenart` in `lib/belegvorbelegung.ts`, und eine in der
  Rückfrage gewählte Kostenart trägt sie wie eine gelesene.
