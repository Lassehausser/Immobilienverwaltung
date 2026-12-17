---
id: 0099
titel: Die Umlagepraxis ist eine eigene Entscheidung je Haus, Kostenart und Jahr
status: entschieden
datum: 2026-09-14
bereich: datenmodell
betrifft:
  - supabase/migrations/0039_umlagepraxis_und_eigene_abrechnung.sql
  - lib/database.types.ts
  - tests/isolation.test.ts
grundlage: []
verwandt: [0005, 0010, 0012, 0015, 0020, 0026, 0035, 0097, 0098]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0097 belegt den Verteilerschlüssel aus der bestätigten Praxis des Hauses
vor. Dafür braucht es einen Ort, an dem diese Praxis lebt. Heute gibt es keinen.

Der benutzte Schlüssel steht ausschließlich an `kostenposition.umlageschluessel`,
also **je Rechnungszeile**. Daraus lässt sich keine Praxis ableiten, und zwar aus
drei Gründen, die alle einzeln reichen. Dieselbe Kostenart kann in einem Jahr
mehrere Positionen mit **verschiedenen** Schlüsseln getragen haben; das ergibt
eine Mehrdeutigkeit und keine Auskunft. Die Zeilen hängen an einem Beleg und
fallen mit ihm. Und beim ersten Abrechnungslauf gibt es überhaupt keine
Positionen des Vorjahres — gerade dann, wenn die hochgeladene alte Abrechnung
die einzige Quelle ist.

Die beiden anderen Kandidaten tragen ebenso wenig. `kostenart.standard_schluessel`
ist ein Katalogwert, gilt global und sagt über ein bestimmtes Haus nichts — genau
deshalb verbietet ADR 0097 die Vorbelegung daraus. `mietverhaeltnis_kostenart`
trägt nur zwei Spalten, kennt keinen Schlüssel und keinen Zeitraum, und wird im
gesamten Anwendungscode weder gelesen noch geschrieben.

Es fehlt also eine Tabelle mit dem Schlüssel Haus und Kostenart. Dazu fehlt ein
Ort für das gelesene Blatt selbst, aus dem die Entscheidung stammt.

## Entscheidung

**Drei neue Tabellen, und der Schnitt zwischen ihnen verläuft danach, wann eine
Zeile entsteht.**

> Bis zur Bestätigung lebt alles in `beleg_extraktion`. Mit der Bestätigung
> entstehen die relationalen Zeilen. Es gibt zu keinem Zeitpunkt zwei Quellen für
> dieselbe Aussage.

**`umlagepraxis` trägt die Entscheidung**, mit dem Schlüssel
`(objekt_id, kostenart_id, gilt_ab_jahr)`. Das Jahr gehört in den Schlüssel und
ist keine Zugabe. Jede Zeile führt ihre Herkunft, einen Zeiger auf den Beleg, aus
dem sie stammt, den Zeitpunkt der Bestätigung und eine **Begründung, die nicht
leer sein darf**. Die geltende Praxis für ein Jahr ist die Zeile mit dem größten
`gilt_ab_jahr`, das nicht darüber liegt.

**`eigene_abrechnung` trägt das bestätigte Blatt** — Haus, Wohnung, Zeitraum,
Bezugsgrößen, Vorauszahlung und Saldo. Ein Blatt je Wohnung und Zeitraum; ein
Blatt ohne zugeordnete Wohnung ist erlaubt und beliebig oft, weil die Zuordnung
erst im Prüfschritt entsteht.

**`eigene_abrechnung_position` trägt die Einzelheiten** je Kostenart, mit dem
wörtlichen Text vom Blatt **und** der zugeordneten Kennung daneben. Eindeutig ist
der Text, nicht die Kennung: zwei Texte desselben Blattes dürfen auf denselben
Katalogeintrag zeigen.

**Kein `jsonb` in diesen drei Tabellen.** Was hier steht, wird verglichen — über
Blätter hinweg und über Jahre hinweg.

**Keine eigene Datenbank.** Der Bestand bleibt der eine Postgres hinter Supabase.

**Keine Spalte an `objekt` oder `einheit`, die aus einem alten Blatt gefüllt
wird.** Ein gelesener Wert wird vorgeschlagen und bestätigt, er überschreibt nie
einen vorhandenen.

## Begründung

**Warum das Jahr im Schlüssel steht.** Ohne es ist jede Änderung ein
Überschreiben, und damit verschwindet genau die Tatsache, auf die es ankommt:
**dass** der Schlüssel gewechselt hat. Ein Wechsel ist gegenüber dem Mieter
begründungspflichtig, und `docs/fachwissen/umlage.md` führt dazu
BGH VIII ZR 159/05. Eine Tabelle, die nur den heutigen Stand kennt, kann die
Frage nach dem Wechsel nicht mehr beantworten — und sie ist die einzige Frage,
die hier rechtlich erheblich ist. Mit dem Jahr im Schlüssel ist der Vergleich
zweier Zeilen, ohne zweite Tabelle und ohne eine Spalte für den Vorgänger.

**Warum die Zeile erst bei der Bestätigung entsteht.** Das ist die tragende
Bedingung aus ADR 0097 und hier ihre Umsetzung. Entstünde sie schon beim
Auslesen, wäre der Unterschied zur Katalogvorbelegung dahin: dann belegt eine
Modelllesung das Feld vor, und ADR 0021 wäre nicht verengt, sondern still
umgedreht.

**Warum relational und nicht `jsonb`.** Das naheliegende Vorbild ist
`abrechnung.ergebnis_snapshot`, und es trägt nicht. Jener friert ein
Ausgangsdokument ein, das nie wieder abgefragt wird; genau deshalb ist `jsonb`
dort richtig. Hier ist es umgekehrt: dieselbe Kostenart wird über sechs Blätter
verglichen, um einen Widerspruch zu finden, und über Jahre, um einen Wechsel zu
finden. Auch der wörtliche Schlüsseltext gehört in eine Spalte — er steht zwar so
auf dem Blatt, wird aber verglichen.

**Warum drei Tabellen und nicht zwei.** Ein Kopf je Blatt sieht überflüssig aus,
solange man nur die Positionen betrachtet. Ohne ihn lässt sich aber „fünf von
sechs Blättern sagen dasselbe" nicht bilden: ein Blatt, dessen Kostenartzeile
unlesbar war, käme im Positionsbestand nicht vor, und der Nenner wäre still zu
klein. Ein zu kleiner Nenner macht aus einem Widerspruch eine Einigkeit.

**Warum keine eigene Datenbank.** Die Frage lag auf dem Tisch und die Antwort ist
nein. Eine zweite Datenbank wäre eine neue Abhängigkeit nach Regel 7, bräuchte
eine zweite Mandantentrennung — also einen zweiten Ort, an dem dieselbe Sicherung
stimmen muss —, verlöre die Fremdschlüssel zu Haus und Kostenart, sodass ein
gelöschtes Haus seine Daten verwaist zurückließe, und wäre vom ersten Tag an von
`scripts/pruefe-rls.mjs` und `tests/isolation.test.ts` nicht erfasst. Der
berechtigte Trennungswunsch dahinter verläuft nicht zwischen Servern, sondern
zwischen Beleglage und Rechengrundlage — und den erfüllt bereits die Kategorie
`sperrfach` aus ADR 0098.

**Warum die Elternprüfung bei `umlagepraxis` zweifach ist.** Postgres wertet
Fremdschlüssel mit umgangener Zugriffsregel aus. `objekt` ist der offensichtliche
Elternteil; `kostenart` ist der zweite, weil das Schema seit Migration 0001
eigene Einträge des Nutzers kennt. Ohne die zweite Prüfung könnte jemand seine
Praxis an die eigene Kostenart eines fremden Vermieters hängen. Migration 0029
ist der dokumentierte Fall, in dem eine solche Prüfung übersehen wurde.

## Verworfene Alternativen

**Eine Zeile je Haus und Kostenart, bei Änderung überschrieben.** Der kleinere
Schlüssel, die kleinere Tabelle, und sie vernichtet die rechtlich erhebliche
Tatsache. Siehe oben.

**Den Schlüssel aus `kostenposition` ableiten statt ihn zu führen.** Naheliegend,
weil die Spalte existiert. Scheitert an der Mehrdeutigkeit, an der Lebensdauer
und daran, dass es beim ersten Lauf keine Vorjahreszeilen gibt.

**`abrechnung_pruefung` erweitern.** Sieht billiger aus und ist falsch: jene
Tabelle hängt an Objekt und Jahr, ihre Zeilen werden beim Zurücknehmen gelöscht,
und ihre erlaubten Arten stehen in einer Bedingung, die unter Regel 4 nur per
neuer Migration wächst. Die Bestätigung einer Umlagepraxis hat eine andere
Lebensdauer und trägt eine Begründung.

**`mietverhaeltnis_kostenart` aus der alten Abrechnung füllen.** Die Versuchung
ist groß, weil die Tabelle leer dasteht. Sie ist trotzdem falsch: eine Abrechnung
beweist, **was tatsächlich umgelegt wurde**, nicht **was vereinbart war**, und
genau diese Verwechslung soll später eine Prüfregel fangen. Sie aus der
Abrechnung zu füllen hieße, dem Prüfling die Antwort zu geben. Was mit der
Tabelle geschieht, entscheidet ADR 0102.

**Eine Spalte an `objekt` oder `einheit`.** Wäre der kürzeste Weg für die
Bezugsgrößen und macht ein altes Blatt zur Quelle für die heutigen Stammdaten.
`einheit` führt keine Historie; eine Abrechnung von 2023 darf eine andere Fläche
nennen als heute gilt, ohne dass eine von beiden falsch ist.

## Folgen

2026-09-14: Eine Migration mit drei Tabellen, drei Zugriffsregeln und dreizehn
Isolationstestfällen. Bei `umlagepraxis` ist ein vierzehnter dabei, den sonst
niemand schreibt: der Versuch, die eigene Praxis an die Kostenart eines fremden
Nutzers zu hängen.

2026-09-14: `umlagepraxis` überlebt das Löschen eines Belegs. Der Zeiger auf das
Blatt fällt auf `null`, die Entscheidung bleibt. Sie wurde vom Vermieter
getroffen und nicht vom Beleg.

2026-09-14: Wird eine berichtigte Abrechnung für dieselbe Wohnung und denselben
Zeitraum nachgereicht, greift die Eindeutigkeitsbedingung. Der Weg ist derselbe
wie bei der Übernahme eines Mietvertrags: erst die Bestätigung zurücknehmen, dann
neu übernehmen. Der Kopf fällt, die Positionen fallen mit, die Umlagepraxis
bleibt stehen.

2026-10-05: Die offene Frage, ob die Praxis auch je Wohnung gelten kann, ist
für die Direktzuordnung beantwortet (ADR 0280, Punkt 6; Migration 0088): eine
Praxis `direktzuordnung` trägt ihre Wohnung in `umlagepraxis.einheit_id`. Für
jeden anderen Schlüssel liegt die Praxis weiter am Haus.

## Offene Punkte

2026-09-14: **`gilt_ab_jahr` ist eine Zahl und kein Zeitraum.** Das
Wirtschaftsjahr eines Hauses steht mit Monat und Tag am Objekt, und zwei Orte für
dieselbe Angabe laufen auseinander. Dieselbe Wahl hat `abrechnung_pruefung`
bereits getroffen. Ein Haus mit abweichendem Wirtschaftsjahr trägt damit eine
Jahreszahl, die nicht das Kalenderjahr meint — bisher ist kein Fall bekannt, in
dem das stört.

2026-09-14: **Ob die Praxis auch je Wohnung gelten kann, ist nicht entschieden.**
Der Schlüssel liegt am Haus. Eine Direktzuordnung ist heute eine Eigenschaft der
einzelnen Kostenzeile und keine Praxis; ob das reicht, zeigt sich am ersten Haus
mit gemischter Nutzung.
