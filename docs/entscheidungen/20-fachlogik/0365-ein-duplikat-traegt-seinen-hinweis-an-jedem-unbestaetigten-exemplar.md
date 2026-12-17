---
id: 0365
titel: Ein Duplikat trägt seinen Hinweis an jedem Exemplar, das der Vermieter nicht bestätigt hat, nicht nur am späteren; ohne Klick zählt bei derselben Datei nur das zuerst hochgeladene, bei einem vermuteten Duplikat keines
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/doppelerfassung.ts
  - lib/server/dieselbe-datei.ts
  - lib/server/doppelverdacht.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/verarbeitung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0040, 0088, 0130, 0173, 0206, 0234, 0307, 0315, 0329, 0334]
ersetzt: [0314]
geprueft: entfaellt
---

## Kontext

Seit ADR 0130 (Folgen vom 2026-09-30) und ADR 0314 („Viertens“) trägt bei
einem Doppel nur das **später** hochgeladene Dokument den Hinweis: bei
derselben Datei (`dieselbe_datei`, Grund `hochgeladen`) wie beim
Doppelverdacht (gleiche Nummer und gleicher Betrag). ADR 0314 hat den Hinweis
an beiden ausdrücklich verworfen: „am älteren, meist schon geprüften Dokument
ohne Anlass“.

Am 2026-10-12 hat Lasse zwei Dokumente versehentlich ein zweites Mal
hochgeladen (Issue #1037, Notiz 26). Beim Aufräumen öffnete er bei der
Heizkostenabrechnung das **ältere** Exemplar, das ungeprüft war und weg
sollte. Es trug keinen Hinweis. Die Annahme, das ältere sei meist schon
geprüft, traf nicht zu.

Lasse hat am 2026-10-13 entschieden (Frage 11): Hinweis auch am älteren,
solange es ungeprüft ist, und eine Marke in der Liste der Dokumente. Die
Marke hat Nico mit #1071 gebaut; sie wartet für das ältere Exemplar auf den
Server.

Am 2026-10-14, auf die offenen Teilfragen:

- Für alle Dokumente, solange sie nicht bestätigt sind: „ja und der Text sollte
  Duplikat sagen“.
- Was „ungeprüft“ heißt: vorgeschlagen war „nicht vom Vermieter bestätigt“,
  also auch eine ohne Klick übernommene Rechnung. Lasse: „wenn die Dokumente,
  die die Duplikate sind, sauber ausgelesen wurden und unbestätigt übernommen
  wurden, dann können wir … eins davon … nicht in die Abrechnung mit
  einfließen lassen.“ Auf die Rückfrage, dass das nur bei derselben Datei
  sicher ist: „ok aber dann sollten wir vielleicht doch bei vermuteten
  Duplikaten nachfragen. Vorschlag an Nico einen speziellen Prüfscreen für
  Duplikate bauen.“
- Auch beim Doppelverdacht: „ja das ist das Duplikat oder?“
- „Diese Kopie entfernen“ an beiden Exemplaren: „ja“.

Diese Entscheidung ersetzt ADR 0314. Was dort unter „Erstens“ bis „Drittens“
steht, gilt unverändert und steht unten noch einmal, damit diese Entscheidung
allein gilt.

## Entscheidung

**Ein Duplikat trägt seinen Hinweis an jedem Exemplar, das der Vermieter nicht
bestätigt hat, gleich ob es früher oder später hochgeladen wurde. Ohne Klick
zählt bei derselben Datei nur das zuerst hochgeladene Exemplar, bei einem
vermuteten Duplikat keines; über ein vermutetes Duplikat entscheidet der
Vermieter. Gelöscht wird nichts von selbst.**

1. **Zwei Fälle, zwei Wörter.**
   - **Duplikat**: dieselbe Datei, Byte für Byte (`dieselbe_datei`, ADR 0130,
     Folgen vom 2026-09-30). Das ist sicher.
   - **Vermutlich Duplikat**: eine andere Datei, aber nach der Regel aus
     ADR 0130 dasselbe (gleiche Nummer und gleicher Betrag, oder ohne
     brauchbare Nummer gleicher Lieferant, Betrag und Rechnungsdatum). Das ist
     nicht sicher: ein Scan und ein Foto derselben Rechnung, aber auch eine
     Rechnung und ihre Mahnung.
   - Das Wort im Produkt ist „Duplikat“, nicht „doppelt“ oder „Doppel“. Die
     Sätze schreibt die Oberfläche nach dem Katalog (ADR 0334).
2. **An jedem unbestätigten Exemplar.** Ein Dokument, das der Vermieter nicht
   bestätigt hat (`vom_nutzer_geprueft` ist falsch), trägt den Hinweis, sobald
   ein anderes Exemplar desselben Objekts dasselbe ist (bei derselben Datei
   auch, wenn eines der beiden noch kein Objekt hat), gleich in welcher
   Reihenfolge sie hochgeladen wurden. Auch eine ohne Klick
   übernommene Rechnung (ADR 0315) gilt als nicht bestätigt. Am bestätigten
   Exemplar steht keiner. Je Dokument einmal, mit der Liste der anderen
   Exemplare. Fällt das andere Exemplar weg oder wird dieses bestätigt,
   verschwindet der Hinweis von selbst; die Probe läuft bei jeder Abfrage.
3. **Für jedes Dokument**: Rechnung, Mietvertrag, eigene Abrechnung, und an
   jeder Stelle, die heute `dieselbe_datei` oder den Doppelverdacht liefert.
4. **Was ohne Klick zählt** (ADR 0315, Übernahme ohne Klick):
   - Bei **derselben Datei** darf nur das zuerst hochgeladene Exemplar ohne
     Klick übernommen werden. Jedes spätere zählt erst, wenn der Vermieter es
     bestätigt.
   - Bei einem **vermuteten Duplikat** wird kein Exemplar ohne Klick
     übernommen, gleich ob das andere bestätigt ist oder nicht. War eines schon
     übernommen, bevor das andere kam, bleibt es übernommen; das neue zählt
     erst nach seiner Bestätigung.
   - Bei derselben Datei zählt das andere Exemplar nicht zugleich als
     vermutetes Duplikat; sonst wäre auch das erste Exemplar gesperrt.
   - Bestätigt der Vermieter beide, zählen beide. Das ist seine Entscheidung.
5. **Der Fall eines anderen Objekts bleibt**: liegt dieselbe Datei in einem
   anderen Objekt und ist dort bestätigt oder übernommen, trägt das Dokument,
   das noch zu prüfen ist, die Warnung, gleich welches zuerst da war
   (`uebernommen`, ADR 0130, Folgen vom 2026-09-30).
6. **Entfernen an beiden.** Jedes Exemplar mit Hinweis bietet „Diese Kopie
   entfernen“, nicht nur das spätere. Gelöscht wird nur auf Klick.

**Weiter gilt aus ADR 0314**, unverändert, „Erstens“ bis „Drittens“; an die
Stelle von „Viertens“ treten die Punkte 1 bis 6 oben:

**Erstens: ein eigenes Feld `kassenzeichen`, nur für den Bescheid einer
Behörde.** Der Fragebogen der Rechnung fragt `kassenzeichen` und
`kassenzeichen_fundstelle` ab. Gefüllt wird es nur bei der Dokumentart
`gebuehrenbescheid`; bei jeder anderen Art bleibt es leer. Die Beschreibung von
`rechnungsnummer` sagt umgekehrt, dass Kassenzeichen, Buchungszeichen und
Aktenzeichen eines Bescheids dort **nicht** hingehören.

**Zweitens: das Merkmal ist die Art des Dokuments, und es wird an zwei Stellen
geprüft, nicht nur in der Beschreibung.**

- **Beim Lesen.** Ist ein Dokument nicht als `gebuehrenbescheid` gelesen und
  steht trotzdem ein Wert im Kassenzeichen, gilt dieser Wert als
  Rechnungsnummer, sofern die leer ist; sonst entfällt er. Im Zweifel zählt
  die Nummer. Damit geht Lasses Risiko, eine echte Rechnungsnummer im falschen
  Feld, nicht still verloren.
- **Beim Vergleichen.** Gilt ein Dokument als `gebuehrenbescheid` — nach der
  geltenden Art, also der vom Vermieter bestätigten, sonst der gelesenen
  (ADR 0234) —, zählt an ihm **keine Nummer**. Das deckt, was die erste Stelle
  nicht sieht: ein Kassenzeichen, das trotz der Beschreibung in der
  Rechnungsnummer steht, die Bescheide, die vor dieser Entscheidung gelesen
  wurden, und ein Dokument, das der Vermieter erst nachträglich als Bescheid
  bestätigt.

**Drittens: das Kassenzeichen zählt für den Doppelverdacht nie**, auch nicht als
schwaches Zeichen neben anderen. Die zweite Regel aus ADR 0130 bleibt, wie sie
ist: ohne brauchbare Nummer müssen Lieferant, Betrag und Rechnungsdatum alle
drei stimmen. Sie findet denselben Bescheid zweimal, den Bescheid des
Folgejahres nicht.

## Begründung

Den Hinweis braucht das Exemplar, das der Vermieter gerade vor sich hat, und
das kann das ältere sein. Ein bestätigtes Exemplar braucht ihn nicht: dort hat
der Vermieter schon entschieden, und der Hinweis am anderen genügt. Damit
bleibt vom Einwand aus ADR 0314 nur der Fall zweier unbestätigter Exemplare,
und dort ist der doppelte Hinweis richtig, denn eines von beiden ist zu viel.

Das zuerst hochgeladene Exemplar derselben Datei darf ohne Klick zählen, weil
dort sicher ist, dass es dieselbe Rechnung ist, und genau eine zählen soll.
Gelöscht wird trotzdem nichts: das spätere Exemplar bleibt sichtbar, zählt
aber nicht, bis der Vermieter es bestätigt oder entfernt.

Ein vermutetes Duplikat ist nicht sicher. Eine Mahnung trägt Nummer und Betrag
der Rechnung, und eine Wiederholungsrechnung desselben Betrags kann eine zweite
Leistung sein. Dort fragt das System, statt zu entscheiden. Wie es fragt,
gestaltet die Oberfläche; Lasse schlägt einen eigenen Prüfbildschirm für
Duplikate vor.

## Verworfene Alternativen

**Nur das spätere Exemplar trägt den Hinweis** (ADR 0314). Das ist der Zustand,
an dem Lasse am 2026-10-12 das falsche Exemplar geöffnet hat.

**Jedes Exemplar trägt den Hinweis, auch das bestätigte.** Am bestätigten hat
der Vermieter schon entschieden; ein Hinweis dort wäre ohne Anlass.

**Bei derselben Datei das spätere Exemplar von selbst entfernen.** Lasse:
„nicht löschen, aber eben nicht in die Abrechnung mit einfließen lassen“.

**Auch beim vermuteten Duplikat das erste ohne Klick zählen lassen.** Lasse
will dort nachfragen; eine Mahnung neben der Rechnung ist kein Fall, in dem
das System sicher ist.

## Folgen

- 2026-10-14: Die Antwort auf das Bestätigen trägt `doppelverdacht` weiter als
  Liste je anderem Beleg, mit derselben Regel und demselben Bestand wie die
  Liste (aus ADR 0314).
- 2026-10-14: Der Bestand, gegen den beim Bestätigen verglichen wird, sind nur
  Köpfe mit einem Betrag (aus ADR 0314).
- 2026-10-14: Kein Feldabgleich für das Kassenzeichen (ADR 0173), aus
  ADR 0314.
- 2026-10-14: Die Marke „vermutlich doppelt“ in der Liste der Dokumente (#1071)
  heißt künftig „Duplikat“ oder „vermutlich Duplikat“, und der Hinweis am
  älteren Exemplar braucht einen eigenen Satz. Beides baut die Oberfläche
  (Nico).
- 2026-10-14: Der Prüfbildschirm für Duplikate ist ein Vorschlag an die
  Oberfläche und hier nicht entschieden. Ohne ihn fragt der Hinweis am Exemplar.
- 2026-10-14: In der Einrichtung tragen beim Vertragsvorschlag und beim
  Vorschlag zur alten Abrechnung künftig beide unbestätigten Exemplare
  derselben Datei den Hinweis. Wo ein Hinweis heute eine Übernahme ohne Klick
  sperrt, gilt dafür Punkt 4: das zuerst hochgeladene Exemplar bleibt frei.
- 2026-10-15: Punkt 1 nennt beim vermuteten Duplikat „gleiche Nummer und
  gleicher Betrag“, ebenso der Kontext. Gemeint ist die Regel aus ADR 0130,
  wie `doppelverdacht` in `lib/doppelerfassung.ts` sie seit jeher anwendet:
  die gleiche Nummer genügt allein, der Betrag wird bewusst nicht verlangt
  (falsch getrennte mehrseitige Rechnung). Ohne brauchbare Nummer müssen
  Lieferant, Betrag und Rechnungsdatum stimmen. Am Verhalten ändert sich
  nichts (Issue #1109, Punkt 4; Lasse, 2026-10-15).
- 2026-10-15: Ein Dokument ohne Prüfung (Kontoauszug, Notiz, ungelesenes
  Dokument), das als dieselbe Datei zweimal vorliegt, behält den Hinweis, bis
  ein Exemplar entfernt ist. Es gibt dort nur „Entfernen“, kein Behalten.
  Dieselbe Datei ist am Fingerabdruck der ganzen Datei erkannt und damit
  sicher; zwei gleiche Kontoauszüge könnten später Zahlungen doppelt zählen
  (Issue #1109, Punkt 7; Lasse, 2026-10-15: „ja aber wir müssen uns sicher
  sein dass es ein duplikat ist“).
- 2026-10-15: Die Antwort trägt bei derselben Datei `frei` (Punkt 4, dieselbe
  Regel wie die Übernahme ohne Klick) und `andere`, die Liste aller anderen
  Exemplare (Punkt 2). Der Doppelverdacht trägt `hochgeladenAm`. Nach dem
  Bestätigen nennt der Verdacht kein Dokument mit derselben Datei mehr
  (Punkt 4, dritter Strich); bis dahin galt das nur in der Liste und bei der
  Übernahme ohne Klick (Issue #1109, Zweig `duplikat-server`).

## Offene Punkte

- 2026-10-14: Ob ein Bescheid je eine Nummer trägt, die das einzelne Schreiben
  bezeichnet, ist nicht gemessen (aus ADR 0314). Bis dahin zählt an einem
  Bescheid keine.
- 2026-10-14: Das Kassenzeichen ist nur zu sehen, nicht zu berichtigen (aus
  ADR 0314).
- [x] 2026-10-14: „Beide behalten“ hat am Server keinen Zustand (aus ADR 0314).
  Bestätigt der Vermieter beide Exemplare, verschwinden die Hinweise; ein
  Knopf, der ohne Bestätigung schweigen lässt, braucht eine eigene
  Entscheidung. Antwort (Lasse, 2026-10-15, Issue #1109, Punkt 5): kein
  eigener Zustand. Wer beide behalten will, bestätigt beide.
- 2026-10-14: Ob der Haken „Bezahlt“ an einem unbestätigten Dokument klickbar
  sein soll (Issue #1037, Befund B5), ist nicht entschieden.
