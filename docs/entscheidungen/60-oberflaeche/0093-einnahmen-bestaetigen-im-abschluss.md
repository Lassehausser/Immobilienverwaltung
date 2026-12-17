---
id: 0093
titel: Die Einnahmen bestätigt der Vermieter im Schritt Abschluss, mit der Zahl vor dem Haken — gebaut gegen den Mock, in der Form der noch fehlenden Route
status: ersetzt
datum: 2026-09-11
bereich: oberflaeche
betrifft:
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - app/anbindung/typen.ts
  - app/anbindung/client.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
grundlage: []
verwandt: [0002, 0045, 0066, 0070, 0077]
geprueft: nein
---

## Kontext

ADR 0077 hat entschieden, dass der Vermieter am Ende der Abrechnung bestätigt,
seine Einnahmen wie erwartet erhalten zu haben, und dass die Software ihm den
Sollbetrag zeigt, bevor er hakt. Der Rechenkern liefert dafür
`sollEinnahmenImZeitraum()` — Kaltmiete und beide Vorauszahlungen je
Mietverhältnis, anteilig über die Stufen —, und Migration 0030 hält an
`abrechnung` fest, wann bestätigt wurde und welcher Sollbetrag dabei genannt
war.

Was fehlte, war beides an der Oberfläche: der Ort, an dem die Zahl steht, und
der Haken. Und es fehlt die Route, die Zeilen und Bestätigung trägt: Issue #47
hat ihre Form am 2026-09-10 vorgeschlagen, die Antwort des Gründers steht am
2026-09-11 noch aus. Sein Kommentar vom selben Tag verweist auf die
Zahlungsroute des Schritts Kosten; die trägt aber nur die Vorauszahlung,
keine Kaltmiete, und schreibt die zwei Spalten aus 0030 nicht.

Die Mietstufen selbst führt die Oberfläche seit PR #61 (Issue #44 ist zu).
Die Einnahmenseite ist damit der letzte offene Teil von Issue #47.

## Entscheidung

**Der Haken steht im Schritt Abschluss**, als eigener Abschnitt „Einnahmen im
Zeitraum" zwischen den Dokumenten und dem Export. Das ist das „Ende der
Abrechnung" aus ADR 0077, und dort gibt es einen festgehaltenen Stand, an dem
die zwei Spalten hängen.

**Je Mietverhältnis stehen vier Zahlen und die Tage**: Kaltmiete, Vorauszahlung
Betriebskosten, Vorauszahlung Heizkosten, und was zusammen zu erwarten war.
Darunter die Summe über alle Mietverhältnisse. Erst danach kommt der Haken
„Die Einnahmen sind wie erwartet eingegangen".

**Eine fehlende Mietstufe ist unbekannt, nicht null.** `mieteBekannt: false`
zeigt einen Strich mit dem Satz „keine Mietstufe hinterlegt", die Zeile heißt
dann „Zu erwarten, ohne Miete", die Summe „unvollständig", und ein Hinweis
nennt die Zahl der betroffenen Mietverhältnisse und den Weg zur Mietstufe.
Nie „0,00 EUR".

**Die Seite rechnet nichts.** Die Zeilen und die Summe kommen von der
Datenquelle; beim Bestätigen hält die Datenquelle den Sollbetrag fest, der in
diesem Moment gilt. Die Seite vergleicht nur: weicht der festgehaltene Betrag
vom heutigen ab, ist die Bestätigung **überholt** — ein Hinweis nennt beide
Beträge und das Datum und bittet um erneute Prüfung. Der Haken bleibt gesetzt;
er wird nicht stillschweigend entfernt.

**Gebaut gegen den Mock, in der Form der vorgeschlagenen Route.** Zwei
Aufrufe am Vertrag der Oberfläche, `abrechnungEinnahmenLaden` und
`abrechnungEinnahmenBestaetigen(bestaetigt)`; Setzen und Zurücknehmen über
denselben Aufruf. Die Antwort trägt `zeilen` wortgleich wie `SollEinnahmen`
im Rechenkern (camelCase, wie das Rechenergebnis und aus demselben Grund),
`soll_cent` als Summe, `bestaetigt_am` und `bestaetigt_soll_cent`. In
`http.ts` steht der Pfad als Zeichenkette und nicht aus `ZUGANG` — die
Konvention dieser Datei für Aufrufe ohne Route; der Aufruf fehlt in
`ANGEBUNDEN` und wird aus dem Mock beantwortet.

## Begründung

Im Abschluss und nicht in Kosten, weil dort die Zahlungsseite schon steht und
etwas anderes fragt: sie stellt je Mietverhältnis Soll und Ist der
Vorauszahlung gegenüber, um die Abrechnung richtig zu rechnen. Die Einnahmen
sind eine Frage an die Abrechnung als Ganzes, gestellt, wenn sie fertig ist —
und ADR 0077 hat sich ausdrücklich gegen eine Bestätigung je Mietverhältnis
entschieden.

Die Zahl vor dem Haken, weil AGENTS.md über den Prüfschritt sagt, dass er
keine Bestätigungsabfrage sein darf. Wer bestätigen soll, dass er bekommen hat,
was er bekommen sollte, muss lesen können, was das war — je Wohnung, nicht nur
als Summe, weil eine einzelne falsche Stufe in der Summe untergeht.

Gegen den Mock, weil die Ansicht sonst wartet, bis eine Route steht, deren Form
im Issue vorgeschlagen und nicht widersprochen ist. Der Mock ist seit ADR 0045
genau dafür da: die Oberfläche wird vollständig gebaut, der Server zieht nach.
Trifft der Gründer eine andere Wahl, ändert sich die Übersetzung in `http.ts`
und `typen.ts`, nicht die Seite.

Die Summe von der Datenquelle und nicht aus den Zeilen addiert, weil die
Oberfläche nie rechnet (ADR 0045, Regel 3 von der anderen Seite) — und weil
der Betrag, der beim Bestätigen festgehalten wird, derselbe sein muss, den die
Datenquelle in diesem Moment gerechnet hat. Zwei Summen an zwei Orten liefen
auseinander.

Der überholte Haken bleibt gesetzt und wird markiert, statt entfernt zu werden:
die Bestätigung ist eine Handlung des Vermieters, und die Software nimmt sie
ihm nicht ab. Sie sagt, dass sich seitdem etwas geändert hat.

## Verworfene Alternativen

**Die Zahlungsseite im Schritt Kosten als Haken gelten lassen.** Das ist
Variante (b) aus dem Issue-Kommentar vom 2026-09-11. Ausgefallen, weil die
Zahlungsroute nur die Vorauszahlung führt und die zwei Spalten aus Migration
0030 dann von nichts bedient würden — sie stünden im Schema und sähen aus wie
eine Auskunft.

**Warten, bis die Route steht.** Ausgefallen, weil die Ansicht ohne Route
vollständig baubar ist und die Form der Route sich an der Ansicht entscheidet,
nicht umgekehrt. Genau so ist der Prüfbildschirm (ADR 0091) entstanden.

**Die Summe in der Seite addieren.** Eine Zeile weniger im Vertrag. Ausgefallen
nach ADR 0045.

**Den überholten Haken beim Laden zurücknehmen.** Ehrlicher auf den ersten
Blick. Ausgefallen, weil die Software damit eine Handlung des Vermieters
rückgängig machte, ohne dass er es sieht.

**Einen eigenen Schritt „Einnahmen" im Lauf.** Ausgefallen, weil der Gründer
laut ADR 0077 eine einzige Frage am Ende wollte und ein fünfter Schritt für
einen Haken zu viel Gewicht hätte.

## Folgen

`client.ts` hat zwei Methoden mehr, `ANGEBUNDEN` nicht: die Bestätigung bleibt
im Browserspeicher, bis die Route steht. In Stellung `gemischt` kommt der
Abschnitt aus dem Mock und kennt die Objekte des Servers nicht — er zeigt dann
„Kein Mietverhältnis im Zeitraum". Das ist der bekannte Zustand jedes Aufrufs
außerhalb von `ANGEBUNDEN` und kein Fehler des Abschnitts.

Der Mock rechnet die Kaltmiete monatsweise wie die Vorauszahlung, über
dieselbe Schleife. Die tagesgenaue Rechnung liefert der Server.

Der Vertrag `Einnahmen` ist die Bestellung an den Server. Weicht die Route
davon ab, wird in `http.ts` übersetzt; die Seite kennt nur den Vertrag.

## Offene Punkte

2026-09-11: **Die Route fehlt.** Issue #47 wartet auf die Entscheidung des
Gründers zwischen (a) Route in der hier gebauten Form und (b) Zahlungsseite als
Haken. Diese Entscheidung setzt (a) voraus.

2026-09-11: **Ob eine freigegebene oder versendete Abrechnung die Bestätigung
noch annimmt**, entscheidet der Server. Die Seite sperrt den Haken nicht.

2026-09-11: **Der Ist-Wert fehlt weiter.** Was eingegangen ist, weiß das
System nicht; der Haken ist die Antwort, bis die Bankanbindung nach ADR 0061
sie misst. Übernommen aus ADR 0077.
