---
id: 0158
titel: Was aus einer Anpassung geworden ist, steht nicht in der Spalte für die Antwort des Mieters
status: entschieden
datum: 2026-09-21
bereich: datenmodell
betrifft:
  - supabase/migrations/0042_mietanpassung.sql
  - lib/mietanpassung.ts
grundlage: []
verwandt: [0156]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0156 entscheidet in Punkt 5, dass eine gescheiterte Mietanpassung nicht
gelöscht wird, sondern ihren Zustand wechselt, und dass `verweigert` dafür
nicht genügt. Zwei Werte sollten dazukommen: `zurueckgenommen` und `ersetzt`.

Sie sollten in die Liste der Zustimmungsstände. **Beim Bauen zeigt sich, dass
das nicht geht** — und zwar nicht aus Geschmacksgründen, sondern weil die
Datenbank es beweist.

`mietanpassung` führt neben `zustimmung` eine Spalte `zustimmung_am`, und
Migration 0042 bindet beide aneinander:

```sql
constraint ma_datum_nur_mit_antwort check (
  (zustimmung in ('erteilt', 'verweigert') and zustimmung_am is not null)
  or (zustimmung in ('nicht_noetig', 'offen') and zustimmung_am is null)
),
```

Der Kommentar darüber sagt, warum: „Ein Datum gibt es nur zu einer Antwort.
*Offen am 3. März* ist keine Aussage, und *erteilt ohne Tag* wäre eine
Zustimmung ohne Zeitpunkt."

**`zustimmung_am` ist damit das Datum der Antwort des Mieters.** Ein Rückzug
durch den Vermieter hat ebenfalls einen Tag — aber keinen, an dem der Mieter
etwas gesagt hätte. Für `zurueckgenommen` bleiben nur zwei Zweige, und beide
sind falsch:

| Zweig | Folge |
|---|---|
| mit `zustimmung_am` | Das Datum behauptet eine Antwort des Mieters, die es nie gab. |
| ohne `zustimmung_am` | Der Rückzug verliert seinen Tag — also genau die Geschichte, die ADR 0156 behalten wollte. |

## Entscheidung

**Der Ausgang einer Anpassung ist eine zweite Achse neben der Zustimmung, kein
weiterer Wert in ihr.**

| Achse | Frage | Werte |
|---|---|---|
| `zustimmung` | Was hat der **Mieter** gesagt? | `nicht_noetig`, `offen`, `erteilt`, `verweigert` — unverändert |
| `ausgang` | Was ist aus der **Anpassung** geworden? | `gilt`, `zurueckgenommen`, `ersetzt` |

`ausgang` bekommt einen eigenen Tag (`ausgang_am`) und bei `ersetzt` einen
Verweis auf die Nachfolgerin. Nur eine Anpassung mit `ausgang = 'gilt'` wirkt
auf die Kaltmietstufe.

**ADR 0156 Punkt 5 bleibt in der Sache gültig:** es wird nichts gelöscht, und
`verweigert` genügt nicht. Nur der Ort der neuen Werte ist ein anderer.
Deshalb wird 0156 nicht ersetzt.

## Begründung

**Die Datenbank hat die Frage schon beantwortet, bevor sie gestellt wurde.**
Die Bedingung aus 0042 ist keine Formalie — sie sagt aus, was `zustimmung_am`
bedeutet. Ein Wert, der sich in keinen ihrer Zweige einfügen lässt, ohne
etwas Unwahres zu behaupten, gehört nicht in diese Spalte. Das ist am Schema
ablesbar und keine Ansichtssache.

**Zwei Fragen, zwei Achsen — dasselbe Muster wie am selben Tag bei den
Befunden.** ADR 0155 (noch nicht zusammengeführt, PR #284; deshalb steht sie
nicht unter `verwandt`) hat `gewicht` und `herkunft` getrennt, weil eine Skala,
die zwei Fragen beantwortet, bei jeder Zuordnung zu einer Entscheidung zwingt,
die keine ist. Hier ist es dieselbe Lage: „hat der Mieter zugestimmt" und „ist
die Anpassung noch in Kraft" sind unabhängig. Es gibt Anpassungen mit
`erteilt` und `ersetzt` — man war sich einig und hat sich später auf etwas
anderes geeinigt.

**Die Zustimmung bleibt unberührt, und das ist ein Vorteil.** `zustimmung`
behält vier Werte, die vorhandene Bedingung gilt weiter, und `brauchtZustimmung()`
in `lib/mietanpassung.ts` muss nicht angefasst werden. Eine Migration, die
eine bestehende Prüfbedingung umbaut, ist teurer und riskanter als eine, die
eine Spalte hinzufügt.

## Verworfene Alternativen

**`zurueckgenommen` und `ersetzt` in `zustimmung`, wie ADR 0156 es vorsah.**
Verworfen, siehe Kontext: die Bedingung `ma_datum_nur_mit_antwort` lässt
keinen Platz, an dem sie nicht etwas Unwahres behaupten.

**Die Bedingung aufweichen und `zustimmung_am` für beides benutzen.**
Verworfen: dann bedeutet dieselbe Spalte mal „der Mieter hat geantwortet",
mal „der Vermieter hat zurückgezogen". Eine Spalte mit zwei Bedeutungen ist
genau das, was hier vermieden wird.

**Die Anpassung löschen.** Schon in ADR 0156 verworfen und dort begründet.

**Ein `geloescht`-Kennzeichen statt eines Ausgangs.** Verworfen: es
unterscheidet nicht zwischen „zurückgezogen" und „durch eine andere ersetzt",
und genau diese Unterscheidung war der Anlass.

## Folgen

- 2026-09-21: Migration 0054 bringt `ausgang`, `ausgang_am` und den Verweis
  auf die Nachfolgerin. Bestehende Zeilen bekommen `gilt`.
- 2026-09-21: `zustimmung` und seine Bedingung bleiben, wie sie sind. Keine
  Änderung an `brauchtZustimmung()`.
- 2026-09-21: ADR 0156 Punkt 5 ist damit anders umgesetzt als dort
  beschrieben, in der Sache aber erfüllt. 0156 bleibt gültig.

## Offene Punkte

- 2026-09-21: **Ob `ausgang` auch eine abgelaufene Frist kennen muss.**
  § 558b Abs. 2 BGB gibt dem Mieter zwei Monate und dem Vermieter danach drei
  für die Klage. Was gilt, wenn beide verstreichen, ist offen — schon in
  ADR 0156 vermerkt und hier nicht entschieden.
- 2026-09-21: **Ob eine ersetzte Anpassung ihre Nachfolgerin kennen muss oder
  umgekehrt.** Der Verweis ist hier als „zeigt auf die Nachfolgerin" gesetzt;
  die Gegenrichtung wäre ebenso denkbar und ist nicht abgewogen.
