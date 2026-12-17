---
id: 0013
titel: Rückbau von --passWithNoTests und der Namensfilter in den Prüfskripten
status: entschieden
datum: 2026-08-07
bereich: betrieb
betrifft:
  - package.json
  - .github/workflows/pruefe.yml
grundlage: []
verwandt: [0004]
ersetzt:
geprueft: entfaellt
---

## Kontext

`vitest` bricht ab, wenn es keine Testdatei findet. `lib/abrechnung/__tests__/`
ist derzeit leer, deshalb tragen die Prüfskripte den Schalter
`--passWithNoTests`. Ohne ihn wäre `npm run pruefe` von Anfang an rot, obwohl
nichts defekt ist.

Der Schalter erklärt "keine Tests gefunden" zu einem Erfolg. Sobald die Golden
Tests existieren, bedeutet dasselbe Ereignis das Gegenteil: eine Datei ist
umbenannt, verschoben oder gelöscht, und der Prüfbefehl meldet trotzdem grün.

Verschärfend kommt ein zweiter Mechanismus dazu. Die Skripte filtern nach
Dateinamen, etwa `vitest run --passWithNoTests geld`. Der Filter greift nur bei
Dateien, deren Name die Zeichenfolge enthält. Heißt eine Testdatei später
`verteilung.test.ts`, findet der Befehl nichts, und der Schalter macht daraus
einen Erfolg. Zwei Fehlermechanismen, die sich gegenseitig verdecken.

## Was zu tun ist

1. `--passWithNoTests` aus den drei Skripten in `package.json` entfernen
2. `--passWithNoTests` aus dem Schritt Tests in `.github/workflows/pruefe.yml`
   entfernen
3. Namensfilter durch Pfade ersetzen, oder die Skripte `pruefe:geld` und
   `pruefe:isolation` ganz streichen, weil `npm run pruefe` alles abdeckt
4. Nachweisen, dass ein Umbenennen einer Testdatei die Prüfung rot macht

## Warum es offen war

Es gab noch keine Tests. Der Rückbau war erst möglich, sobald mindestens ein
Golden Test aus einer manuell gerechneten Abrechnung vorlag. Er kam am
2026-09-01 mit Referenzfall 1.

## Blockiert

Nichts, und heute auch nichts mehr im übertragenen Sinn: solange der Punkt offen
war, war der Prüfbefehl nur ein halbes Signal. Seit dem Rückbau ist er ein
ganzes.

## Nächster Schritt

Zusammen mit dem ersten Golden Test erledigen, nicht danach.

2026-08-24: **Der Hook ist getrennt davon erledigt.** `.claude/hooks/wache.mjs`
rief `vitest run lib/abrechnung` ohne `--passWithNoTests` und blockierte damit
die allererste Datei im Rechenkern mit der Meldung, die Tests schlügen fehl.
Das war Befund 4.1 aus `docs/STAND.md` und derselbe Sachverhalt wie hier, nur
an einer dritten Stelle.

Gelöst **nicht** durch `--passWithNoTests`, weil der Schalter genau die
Schwäche hätte, die diese Entscheidung beschreibt. Stattdessen zählt der Hook
vor dem Lauf, ob es überhaupt Testdateien unter `lib/abrechnung/` gibt. Keine
Testdatei heißt: nichts zu prüfen, Hinweis auf Regel 5, kein Block. Testdateien
vorhanden heißt: sie müssen grün sein. Gegen alle drei Fälle nachgewiesen.

Der offene Teil dieser Entscheidung ist damit kleiner: er betrifft nur noch die
drei Skripte in `package.json` und den Testschritt in der CI.

2026-09-01: Erledigt, zusammen mit dem ersten Golden Test
(`lib/abrechnung/__tests__/referenzfall-1.test.ts`). Siehe Folgen.

## Folgen

2026-09-01: **Alle vier Punkte sind erledigt.** `--passWithNoTests` ist aus den
drei Skripten in `package.json` und aus dem Testschritt in
`.github/workflows/pruefe.yml` entfernt. Die beiden Namensfilter sind durch je
einen Aufruf pro Testdatei ersetzt.

Punkt 4 nachgewiesen, indem `geld.test.ts` und `isolation.test.ts` einzeln
umbenannt wurden:

| Befehl | normal | Testdatei umbenannt |
|---|---|---|
| `npm run pruefe:geld` | 0 | 1 |
| `npm run pruefe:isolation` | 0 | 1 |

2026-09-01: **Zwei Filter in einem Aufruf genügen nicht.** Der erste Versuch
schrieb beide Dateien als Argumente in denselben `vitest run`. Ein solches
Argument ist kein Pfad, sondern weiterhin ein Namensfilter: trifft einer der
beiden ins Leere, fällt er still weg, solange der andere trifft. Der Nachweis
war grün bei Exitcode 0, obwohl die halbe Prüfung nichts gelesen hatte. Erst
ein Filter je Aufruf, mit `&&` verkettet, macht aus null Treffern einen
Exitcode 1. Wer diese Zeilen später anfasst, darf sie deshalb nicht zu einem
Aufruf zusammenziehen.

2026-09-01: **Eine umbenannte oder verschobene Testdatei kostet ab jetzt eine
Freigabe.** Die Prüfung wird sofort rot, und das ist der Zweck. Sie
geradezurücken heißt aber, `package.json` anzufassen, und das ist nach ADR 0005
und AGENTS.md Regel 7 eine Nutzerentscheidung. Eine Merkregel braucht es dafür
nicht: der rote Lauf ist die Erinnerung.

`npm run pruefe` filtert nicht und ist von der Sache nicht betroffen. Es wird
rot, wenn überhaupt keine Testdatei mehr gefunden wird.
