---
id: 0496
titel: Im Haus mit genau einer Einheit fragt die Rechnung je Position nur „umlegbar ja oder nein“; der Server sagt, dass es eine Einheit ist, belegt die Antwort aus dem Katalog vor und nimmt sie als Schlüssel an
status: entschieden
datum: 2026-11-12
bereich: fachlogik
betrifft:
  - lib/belegvorbelegung.ts
  - lib/vertragsklausel.ts
  - lib/vertrag.ts
  - lib/server/belegentwurf.ts
grundlage: []
verwandt: [0181, 0230, 0254, 0317, 0357, 0433, 0478, 0482, 0495]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1646, aus dem Testlauf „Objekt anlegen“ vom 2026-11-10 (Notiz 38 zu
Notiz 19). Drei Häuser des Laufs hatten genau eine Wohnung. An allen dreien
hat Lasse die Verteilung von „direkt auf die Wohnung“ auf „nicht umlagefähig“
gestellt. Die Maske fragt dort „Wie wird verteilt?“ und bietet dieselbe Liste
wie in einem Haus mit fünf Wohnungen; für den Vermieter sind „direkt auf die
Wohnung“, „Wohnfläche“ und „nach Personen“ bei einer Wohnung dasselbe.

ADR 0478, Punkt 5 legt heute jede Position ohne Schlüssel in einem Objekt mit
einer Einheit direkt auf diese Einheit (`aufDieEinzigeEinheit`). ADR 0495
nimmt davon aus, was nie umlagefähig ist.

**Von Lasse entschieden** (2026-11-10, im Issue): die Maske und den Weg für
ein Haus mit einer Wohnung ändern; dort fragt die Maske nur „umlegbar ja oder
nein“ statt nach einem Schlüssel; die Einzelheiten legt eine Entscheidung
beim Bau fest. Dazu die Richtung des Lösungsvorschlags: der Server sagt, dass
es eine Einheit ist, und übersetzt die Antwort; der Katalog belegt vor (nie
Umlagefähiges „nein“, Umlagefähiges „ja“, Kostenarten mit Rückfrage offen);
Rückfrage und Vertragsfrage münden in dieselbe Antwort; die volle Liste bleibt
erreichbar, wie, entscheidet Nico.

Alles Weitere unten ist **von Claude beim Bau festgelegt**.

## Entscheidung

**1. Der Entwurf sagt, ob das Objekt genau eine Einheit hat.** Am Stand des
Entwurfs steht `einzige_einheit`: die Kennung der einen Einheit des Objekts
des Entwurfs (sonst des Belegs oder der Vorbelegung), oder null. Gezählt
werden die Zeilen von `einheit`, wie bisher in `einzigeEinheitDes`. Die
Oberfläche zählt nicht selbst.

**2. Die Antwort ist der Schlüssel, ohne neue Angabe im Rumpf.** „Nein“ ist
`umlageschluessel: 'nicht_umlagefaehig'`; die Rückfrage setzt der Server dann
selbst (ADR 0495, Punkt 2). „Ja“ ist `umlageschluessel: 'direktzuordnung'`
mit `einheit_id` der einen Einheit, an einer Kostenart mit Rückfrage dazu
`klaerung_antwort: 'umlagefaehig'`. Das ist eine feste Zuordnung zweier
Knöpfe zu zwei Werten, keine Rechnung. Gelesen wird zurück ebenso: der
Schlüssel `nicht_umlagefaehig` ist „nein“, jeder andere „ja“, keiner offen.
Der Server nimmt weiter jeden Schlüssel an; die volle Liste bleibt möglich.

**3. Die Vorbelegung aus dem Katalog, an jeder Position ohne Schlüssel:**

- nie umlagefähig (`umlagefaehigkeit: 'nein'`): „nein“ (ADR 0495, Punkt 1);
- umlagefähig ohne eigene Nennung im Mietvertrag: „ja“;
- umlagefähig mit eigener Nennung (§ 2 Nr. 17 BetrKV, ADR 0482): „ja“, wenn
  die Verträge sie vereinbaren, „nein“, wenn nicht, sonst offen;
- mit Rückfrage: offen, außer die Rückfrage ist schon beantwortet (etwa die
  Rohrreinigung „nicht umlegbar“, ADR 0476) — dann diese Antwort;
- ohne Kostenart: offen.

Offen heißt: kein Schlüssel, die eine Frage steht da. Nie steht ein „ja“ an
einer Position, deren Umlegbarkeit von einer Antwort abhängt, die noch keiner
gegeben hat.

**4. Eine Frage, nicht zwei.** Im Haus mit einer Einheit gibt es die
Vertragsfrage nicht: ist der Vertrag unbekannt, steht an der Position keine
Vertragslage, und die eine Frage „Darf die Rechnung auf den Mieter umgelegt
werden?“ deckt die Rückfrage und den Vertrag zugleich. Ihre Antwort bleibt
an der Position (ADR 0495, Punkt 4); nach `mietverhaeltnis_kostenart` geht
nichts. Ist der Vertrag bekannt, belegt er nach Punkt 3 vor.

**5. Die Grenzen:**

- **Mieterwechsel im Jahr.** „Ja“ reicht. Die Direktzuordnung trägt die
  Einheit; welches Mietverhältnis welchen Teil trägt, teilt die Abrechnung
  nach Tagen (`lib/abrechnung/zeit.ts`, wie bei jedem Schlüssel).
- **Garage oder Stellplatz als eigene Einheit.** Dann hat das Objekt zwei
  Zeilen in `einheit`, `einzige_einheit` ist null, und die Maske ist die
  gewohnte. Eine Garage, die als Mietsache am Mietverhältnis hängt
  (Tabelle `mietsache`, ADR 0181), ist keine Einheit und zählt nicht.
- **Eigentumswohnung.** Ein Objekt mit einer Eigentumswohnung ist ein Objekt
  mit einer Einheit; die Hausgeldabrechnung bekommt dieselbe Vorbelegung.
  Ihre Beträge sind schon der Anteil des Vermieters (ADR 0230), und auf eine
  Einheit ist „direkt“ dasselbe wie „nach Miteigentumsanteilen“. Was das
  Blatt als nicht umlegbar führt (ADR 0319) und was nie umlagefähig ist,
  steht auf „nein“.

## Begründung

**Bei einer Einheit gibt es nur eine Frage:** trägt der Vermieter die Kosten
oder der Mieter. Jeder verteilende Schlüssel ergibt auf eine Einheit
dasselbe; die Liste verlangt Wissen über Schlüssel, das hier nichts
entscheidet.

**Keine neue Angabe im Rumpf,** weil es schon zwei Felder gibt, die genau das
sagen: der Schlüssel und die Antwort auf die Rückfrage. Eine dritte Angabe
„umlegbar“ müsste mit beiden übereinstimmen und wäre an der nächsten Stelle
anders. Die Einheit liefert der Server mit; die Seite setzt sie nur.

**Offen statt „ja“ bei allem, was von einer Antwort abhängt,** weil ein
vorbelegtes „ja“ ohne Blick auf den Mieter geht. Das ist der teuerste Fehler
dieser Maske; ein offenes Feld kostet einen Klick.

**Keine Vertragsfrage im Haus mit einer Einheit,** weil Lasse eine Frage
will. Die eine Antwort gilt der Rechnung; als Auskunft über den Vertrag wird
sie nicht gespeichert (ADR 0495, Punkt 4), also fragt die nächste Rechnung
derselben Kostenart wieder. Das ist bei einer Wohnung eine Frage je Rechnung
und nicht fünf.

## Verworfene Alternativen

**Eine Angabe `umlegbar: boolean` je Position.** Siehe Begründung.

**`klaerung_antwort` an jeder Kostenart als Antwort.** Die Antwort auf die
Rückfrage ist an einer Kostenart ohne Rückfrage ein Mangel (ADR 0317,
Punkt 3), und mit Grund: sie stünde als Aussage da, die niemand verlangt hat.

**Der Server setzt die Einheit beim Bestätigen selbst ein.** Spart der Seite
ein Feld, das sie ohnehin mitbekommt, und kostet eine Abfrage bei jedem
Bestätigen.

**Die Oberfläche zählt die Einheiten des Objekts.** Sie rechnet nicht
(ADR 0045, Regel 3 von der anderen Seite).

**Auch im Haus mit einer Einheit die Vertragsfrage stellen.** Zwei Fragen an
einer Zeile, die Lasse nicht will.

## Folgen

- Die Entscheidung geht mit ADR 0495 als eigene Einreichung vor dem Code
  (Zweig `umlegbarkeit-adr`); der Code folgt im Zweig `umlegbarkeit`.
- ADR 0478, Punkt 5 gilt nur noch nach Punkt 3 hier; dort fortgeschrieben.
- Die Maske für eine Einheit, den Weg zur vollen Liste und den Wortlaut der
  Knöpfe baut Nico.
- Keine Migration.

## Offene Punkte

- 2026-11-12: Eine Rechnung, die Wohnung und Garage eines Mieters zusammen
  betrifft, wo die Garage eine eigene Einheit ist, bekommt die gewohnte Maske;
  ob dort „eine Wohnung“ gemeint ist, sagt die Rechnung nicht.
