---
id: 0463
titel: Der Code der Anwendung nennt den Dienstschlüssel nie, maschinell geprüft; jeder fremde Baustein in den Läufen bei GitHub steht auf der Prüfsumme eines Commits
status: entschieden
datum: 2026-11-04
bereich: betrieb
betrifft:
  - scripts/pruefe-harte-regeln.mjs
  - tests/harte-regeln.test.ts
  - tests/fremde-bausteine.test.ts
  - .github/workflows/
grundlage: []
verwandt: [0005, 0010, 0045, 0439, 0450]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Sicherheitsdurchsicht vom 2026-11-04 (#1551) fand zwei Stellen, an denen
eine einzelne Änderung den Schutz der Konten aufheben könnte, ohne dass eine
Prüfung rot wird.

**Der Dienstschlüssel.** Jede Route arbeitet heute mit dem Zeichen des
Angemeldeten, und die Trennung der Konten liegt in den Zugriffsregeln der
Datenbank (ADR 0010). Kein Code unter `app/` oder `lib/` nennt den
Dienstschlüssel. Die Prüfung der Geheimnisse nahm `lib/server/` aber
ausdrücklich aus, weil dort die Zugangsdaten gelesen werden (ADR 0045). Eine
Zeile mit dem Dienstschlüssel dort hätte die Trennung für eine Route
abgeschaltet.

**Die fremden Bausteine.** Die Läufe bei GitHub luden Bausteine über
`@v1`, `@v4` und `@master`. Was dort liegt, bestimmt der Anbieter. In
„Online stellen“ und in der Sicherung liegen dabei der Zugang zu Fly, das
Passwort und der Dienstschlüssel der Datenbank der Tester und der Zugang zur
Ablage der Sicherungen bereit.

## Entscheidung

1. Unter `app/`, `lib/` und `components/` nennt keine Datei
   `SUPABASE_SERVICE_ROLE_KEY`, `service_role` oder `auth.admin`. Geprüft von
   `scripts/pruefe-harte-regeln.mjs` an der Vormerkung, im Werkzeug-Hook und
   mit `--alle` in der CI. Eine Ausnahme braucht eine neue Entscheidung.
2. Jeder fremde Baustein in `.github/workflows/` steht auf der Prüfsumme eines
   Commits, dahinter als Kommentar die Fassung. Geprüft von
   `tests/fremde-bausteine.test.ts`.
3. Eine neue Fassung kommt nur durch eine Einreichung, die die Prüfsumme
   ändert. Nachgesehen wird sie an der Quelle mit `git ls-remote`.

## Begründung

Beide Riegel prüfen etwas, das heute schon stimmt. Deshalb sind sie vom
ersten Tag an grün und schwächen nichts ab. Und beide verhindern einen
Fehler, den man beim Lesen eines Diffs leicht übersieht: eine Zeile in einer
Serverdatei, eine Zeile in einem Lauf.

Die Prüfsumme statt eines Namens kostet nichts im Lauf und macht jede neue
Fassung zu einer bewussten Änderung. Automatische Aktualisierungen bleiben aus,
solange niemand den Code gegenliest (`AGENTS.md`, Abhängigkeiten).

## Verworfene Alternativen

**Das Paket `server-only` oder eine Regel in ESLint.** Das erste ist eine neue
Abhängigkeit (ADR 0005) und prüft eine andere Grenze, die zwischen Server und
Browser. ESLint bricht in der CI nur bei Fehlern ab und läuft nicht an der
Vormerkung.

**Nur die beiden Bausteine von Dritten binden, die von GitHub selbst nicht.**
Der Unterschied im Risiko ist klein, die Regel mit Ausnahme schwerer zu prüfen.

## Folgen

Wer künftig den Dienstschlüssel im Server braucht, etwa für eine Einladung
aus der Anwendung heraus, braucht dafür eine neue Entscheidung.

Die Fassungen am 2026-11-04: `actions/checkout` 4.4.0, `actions/setup-node`
4.4.0, `actions/cache` 4.3.0, `supabase/setup-cli` 1.7.3, und
`superfly/flyctl-actions/setup-flyctl` auf dem Stand von `master` an diesem
Tag, weil der Baustein dort zuvor ohne Fassung geladen wurde.

## Offene Punkte

Wer die gebundenen Fassungen wann nachsieht. Heute niemand regelmäßig.
