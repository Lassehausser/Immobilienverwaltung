---
id: 0086
titel: Der Rückweg einer Kostenposition trägt dieselbe Form wie der Hinweg
status: ersetzt
datum: 2026-09-11
bereich: datenmodell
betrifft:
  - lib/vertrag.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
grundlage:
verwandt: [0015, 0021, 0045, 0052, 0078]
ersetzt:
geprueft: nein
---

## Kontext

`GET /api/belege` gab die Kostenpositionen eines bestätigten Belegs als rohe
Zeilen der Tabelle `kostenposition` heraus. Im Vertrag stand `positionen:
unknown[]`, in `lib/server/belege.ts` ein `select('*')`, und dazwischen keine
Umformung.

Die Oberfläche erwartet die Form, die sie beim Bestätigen hingeschickt hat.
Drei Unterschiede standen dazwischen:

| Die Oberfläche liest | Die Zeile trägt |
|---|---|
| `kostenart_code`, ein Wort aus ihrem Katalog | `kostenart_id`, eine uuid |
| `betraege_je_einheit` | nichts; die stehen in `kostenposition_einheit` |
| `klaerung_antwort` | nichts; dafür gibt es keine Spalte |

Die Oberfläche hat nie eine Kennung gesehen. Ihr Katalog steht in
`app/anbindung/typen.ts` und wird über Codes durchsucht.

Aufgefallen ist es Nico beim Bauen von #63 (Issue #67), am Code und nicht im
Betrieb: in der Stellung `mock` tritt es nicht auf, und in `gemischt` war bis
dahin kein Beleg bestätigt worden.

Die Wirkung wäre still gewesen, und das ist der Grund, warum daraus eine
Entscheidung wird und nicht nur eine Reparatur. Ein geprüfter Beleg wäre als
offen in der Liste gestanden und hätte im Prüfbedarf mitgezählt. An jeder
Position hätte „Kostenart auswählen“ gestanden — bei einer Kostenart, die der
Vermieter gerade ausgewählt hatte. Die Belegansicht wäre beim Summieren über
`undefined` abgestürzt. Nichts davon hätte einen Fehler gemeldet; es hätte
danach ausgesehen, als hätte er seine Arbeit nicht getan.

## Entscheidung

Was die Oberfläche hinschickt, kommt in derselben Form zurück. `PositionAusgang`
in `lib/vertrag.ts` trägt dieselben Felder wie `PositionEingang`, erweitert um
`id` und `beleg_id`, und eine Zusage `Sicher<Gleich<…>>` hält die beiden
gegeneinander.

Der Server löst dafür auf, was die Oberfläche nicht auflösen kann: die Kennung
der Kostenart zu ihrem Code, und die Beträge je Wohnung aus ihrer eigenen
Tabelle. Ein Feld ohne Spalte kommt nicht zurück, und es bekommt auch keine.

## Begründung

Die Oberfläche rechnet nie und formt nicht um. Das ist in `AGENTS.md` als
Regel 3 von der anderen Seite und in ADR 0045 als Grenze festgehalten. Eine
Auflösung von Kennung zu Code in der Oberfläche hieße, dass sie den Katalog
zweimal kennt — einmal als Codes für die Anzeige und einmal als Kennungen für
die Übersetzung —, und die zweite Hälfte müsste sie vom Server holen, um sie
zu haben. Dann kann der Server sie gleich mitschicken.

`unknown[]` war nicht vorsichtig, sondern blind. Ein Typ, der nichts behauptet,
kann auch nicht widersprochen werden, und genau deshalb fiel die Abweichung
nicht beim Übersetzen auf, sondern wäre beim Vermieter aufgefallen. Die Zusage
daneben ist der Teil, der das nächste Mal greift: wer dem Hinweg ein Feld gibt
und den Rückweg vergisst, bekommt einen Übersetzerfehler.

Dass beide Formen von Hand dastehen, ist Absicht und nicht Nachlässigkeit. Eine
abgeleitete Form — `PositionAusgang = Positionskern & { id, beleg_id }` — kann
nicht abweichen und macht die Zusage daneben zur Tautologie. Eine Zusage, die
nichts prüfen kann, ist schlimmer als keine: sie sieht aus wie ein Riegel.

`klaerung_antwort` bekommt keine Spalte. Es ist die Antwort auf eine Rückfrage,
die aus der Kostenart folgt (ADR 0015), und keine Angabe über die Rechnung.
Nach ADR 0021 wird nichts vorbelegt, was der Vermieter entscheiden muss; die
Antwort gehört zu seinem Entwurf und nicht zum bestätigten Beleg.

## Verworfene Alternativen

**Die Oberfläche löst die Kennung selbst auf.** Sie müsste den Katalog mit
Kennungen holen, also eine zweite Route oder ein zweites Feld, und die
Auflösung stünde an jeder Stelle, die Positionen anzeigt. Verworfen: dieselbe
Regel an mehreren Stellen ist an einer davon falsch, und dort fällt es
niemandem auf. Dasselbe Argument wie in ADR 0078.

**`positionen` bleibt `unknown[]`, die Oberfläche prüft zur Laufzeit.** Verlegt
die Abweichung von der Übersetzung in den Betrieb — also genau dorthin, wo sie
schon war. Verworfen.

**Eine Spalte `klaerung_antwort` an `kostenposition`.** Wäre die kürzeste
Antwort und macht eine Bedienentscheidung zu einem Datum. Verworfen nach
ADR 0015 und ADR 0021: die Rückfrage hängt an der Kostenart, und ihre Antwort
schlägt beim Rechnen den gewählten Schlüssel (`wirksamerSchluessel`). Sie
gehört zum Entwurf, den der Vermieter bestätigt, und nicht zu dem, was er
bestätigt hat.

**Ein Verbund in der Abfrage** (`kostenposition` mit `kostenart` und
`kostenposition_einheit` in einem `select`). Verworfen aus demselben Grund, der
in `lib/server/abrechnung.ts` schon steht: der Ergebnistyp eines Verbunds ist
bei supabase-js nicht zuverlässig ableitbar, und drei flache Abfragen sind
lesbarer als eine, deren Form sich beim nächsten Feld ändert.

## Folgen

- 2026-09-11: `listeBelege` stellt zwei Abfragen mehr — `kostenart` und
  `kostenposition_einheit`. Beide entfallen, wenn es keine Positionen gibt.
- 2026-09-11: Die Umformung steht als reine Funktion `formePositionen` in
  `lib/server/belege.ts` und ist ohne Übungsdatenbank prüfbar
  (`tests/belegform.test.ts`). Dasselbe Muster wie `maengel()` in
  `lib/server/bestaetigen.ts`.
- 2026-09-11: Eine Position, deren Kostenart nicht mitkommt, trägt den leeren
  Code. Die Oberfläche findet dazu nichts und meldet „Kostenart auswählen“ —
  hier die richtige Aussage, denn die Kostenart ist tatsächlich weg.
- 2026-09-11: Die Oberfläche muss sich `klaerung_antwort` selbst merken oder
  aus der Kostenart ableiten. Tut sie es nicht, wird eine einmal beantwortete
  Rückfrage nach dem Neuladen erneut gestellt. Das ist Nicos Teil und steht in
  Issue #67.

## Offene Punkte

- 2026-09-11: Der Hinweg trägt `betraege_je_einheit` im Vertrag als Liste
  (`Array<{einheit_id, betrag_cent}>`), die Oberfläche in
  `app/anbindung/typen.ts` aber als Abbildung (`Record<Kennung, number>`), und
  `app/anbindung/http.ts` schickt sie ungewandelt. Bei
  `umlageschluessel: 'externe_abrechnung'` ruft `maengel()` dann `.reduce` auf
  einem Objekt auf. Betrifft den Hinweg und nicht diese Entscheidung; noch
  nicht als eigener Wunsch gestellt.
