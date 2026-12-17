---
id: 0193
titel: Die Datenbank wird nach dem Einspielen geprüft und nicht nur ihre Migrationen gelesen
status: entschieden
datum: 2026-09-23
bereich: betrieb
betrifft:
  - scripts/schema.mjs
  - .github/workflows/pruefe.yml
  - tests/schema.test.ts
grundlage: []
verwandt: [0012, 0024, 0033, 0041, 0192, 0196]
ersetzt:
geprueft: entfaellt
---

## Kontext

Über die Datenbank wachen bis heute zwei Prüfungen, und beide lesen Text:
`scripts/pruefe-rls.mjs` sucht in den Migrationen, ob jede Tabelle Row Level
Security einschaltet und eine Regel bekommt, und `scripts/typen-aktuell.mjs`
rechnet aus den Migrationen die Spalten nach. Was die Regeln sagen, ob sie jeden
Verweis prüfen, ob ein Fremdschlüssel einen Index hat, sieht keine von beiden.
Die Isolationstests prüfen das Verhalten, aber nur für die Fälle, die jemand
hingeschrieben hat.

Die Durchsicht vom 2026-09-23 hat gefunden, was dabei durchgeht: sechs Verweise
ohne Prüfung beim Schreiben, 49 Fremdschlüssel ohne Index, eine Hilfsfunktion,
die ohne Anmeldung aufrufbar ist, obwohl die Migration das Gegenteil sagt.
Supabase bringt für genau diese Art Befund eine eigene Prüfung mit, im Dashboard
als „Advisor", auf der Kommandozeile als `supabase db advisors`. Sie lief bis
dahin nie.

Die CI startet seit ADR 0024 ohnehin eine wegwerfbare Datenbank und spielt alle
Migrationen ein.

## Entscheidung

Nach dem Einspielen prüft die CI die Datenbank selbst: `node scripts/schema.mjs
--pruefe` liest den Katalog der eingespielten Datenbank und hält ihn gegen die
Form aus ADR 0192 und gegen ADR 0196, und es ruft `supabase db advisors` und
nimmt jeden Befund der Stufe WARN oder ERROR auf.

Jeder Befund bricht ab. Eine Ausnahme steht in `scripts/schema.mjs` mit ihrem
Grund; ohne Grund gibt es keine.

Dieselbe Prüfung läuft lokal gegen die Übungsdatenbank mit `--linked`, ohne
Docker.

## Begründung

**Was die Maschine prüft, wird gepflegt** (ABLAUF.md). Die Regeln sind nicht aus
Nachlässigkeit auseinandergelaufen, sondern weil jede neue Tabelle die vorige
abgeschrieben hat und nichts den Unterschied bemerkte.

**Die eingespielte Datenbank und nicht die Migrationen**, weil erst dort steht,
was gilt. Eine Regel, die in drei Migrationen dreimal umgeschrieben wurde, steht
dort einmal. Und Rechte, die Supabase selbst vergibt, stehen in keiner
Migration.

**Die Prüfung von Supabase und eigene Regeln, nicht eines von beiden.** Supabase
kennt Fehler, die hier niemand kennt, etwa das Aufrufrecht für `anon`. Ob eine
Regel jeden Verweis auf eigenen Bestand prüft, weiß sie nicht; das verlangt ADR
0035, und es prüft kein Werkzeug, das wir gefunden haben.

Kein neues Werkzeug und keine neue Abhängigkeit: die Kommandozeile von Supabase
steht mit fester Version schon in der CI und läuft lokal über `npx supabase`,
wie jeder Befehl in ABLAUF.md.

## Verworfene Alternativen

**Die Anleitung von Supabase für KI-Agenten** („Postgres Best Practices", rund
30 Regeln als Skill). Sie sagt einem Agenten dasselbe, was diese Prüfung
erzwingt. Eine Prüfung, die abbricht, ist die stärkere Form; eine Anleitung wird
im Durchschnitt zu zwei Dritteln befolgt (ADR 0012).

**Datenbanktests mit pgTAP**, wie Supabase sie empfiehlt. Wäre ein zweites
Testwerkzeug neben Vitest, das ABLAUF.md ausschließt, und die Isolationstests
decken das Verhalten schon ab. Was fehlte, war der Blick auf die Form.

**Nur die Prüfung von Supabase.** Findet Indizes und die Auswertung je Zeile,
aber keinen ungeprüften Verweis.

**Die Prüfung gegen die gehostete Datenbank in der CI.** ADR 0012 hat einen
Zugang zum gehosteten Projekt aus der CI abgelehnt, und die gehostete Datenbank
trägt den Stand von `main`, nicht den des Zweiges.

## Folgen

`scripts/schema.mjs --pruefe` in `.github/workflows/pruefe.yml`, nach den Tests
und unabhängig von ihnen. `tests/schema.test.ts` prüft die Regeln an
gespeicherten Katalogen, je Regel einer, der sie bricht.

Gegen die Übungsdatenbank ergab die Prüfung am 2026-09-23 vor Migration 0059 182
Befunde. Nach Migration 0059 erwartet sie keinen außer der Passwortprüfung gegen
bekannte Datenlecks, die nur die gehostete Datenbank kennt und die im Dashboard
eingeschaltet wird.

## Offene Punkte

Supabase führt einen Fehler von `supabase db advisors --local` für Projekte mit
geänderten Anschlüssen (Issue 4965 im Repository `supabase/cli`). Die Anschlüsse
hier sind unverändert, ausprobiert ist der Schritt in der CI aber erst mit dem
ersten Lauf. Scheitert er, zeigt er die Meldung der Kommandozeile und bricht ab.
