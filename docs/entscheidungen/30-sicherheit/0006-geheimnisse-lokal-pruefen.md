---
id: 0006
titel: Geheimnisse werden lokal im pre-commit-Hook geprüft
status: entschieden
datum: 2026-08-06
bereich: sicherheit
betrifft:
  - .githooks/pre-commit
  - .gitignore
grundlage: []
verwandt: [0003, 0010]
ersetzt:
geprueft: entfaellt
---

## Kontext

GitHub Secret Scanning mit Push Protection ist für private Repositories im
Free-Plan nicht verfügbar. Es gehört zum kostenpflichtigen Zusatz GitHub Secret
Protection. Bei öffentlichen Repositories wäre es gratis, das Repository muss
aber privat bleiben.

Git vergisst nichts. Ein einmal committeter Schlüssel steht dauerhaft in der
Historie, auch nach dem Löschen im nächsten Commit. Die einzige wirksame
Reparatur ist, den Schlüssel zu widerrufen. Der Zeitpunkt des Commits ist damit
der einzige, an dem Prävention noch etwas kostet.

Erschwerend: der Code entsteht durch KI-Werkzeuge und wird nicht gegengelesen.
Ein Schlüssel, der in einer Quelldatei landet statt in `.env`, fällt bei der
Durchsicht nicht auf, weil keine Durchsicht stattfindet.

## Entscheidung

Ein `pre-commit`-Hook unter `.githooks/pre-commit` blockiert Commits, die
Geheimnisse enthalten. Eingebunden über
`git config core.hooksPath .githooks`, damit der Hook im Repository liegt und
jeder Klon ihn erhält.

Welche Muster geprüft werden, steht in `.githooks/pre-commit` und ist
Umsetzungsdetail, nicht Teil dieser Entscheidung. Abgedeckt sind
Supabase-Schlüssel, Anthropic-Schlüssel und PEM-Blöcke. `.env.example` ist
ausgenommen.

Zusätzlich stehen `.env` und `.env*.local` in `.gitignore`.

## Begründung

Zwei unabhängige Schichten. `.gitignore` verhindert, dass die Datei mit den
Schlüsseln erfasst wird. Der Hook fängt den Fall ab, in dem ein Schlüssel in
einer Quelldatei landet, wo `.gitignore` nicht greift.

## Verworfene Alternativen

**GitHub Secret Protection kaufen.** Richtig, sobald Umsatz da ist. Vorher
stehen die Kosten in keinem Verhältnis zu einem Repository mit einem Entwickler.

**Repository öffentlich machen.** Absurd bei personenbezogenen Daten Dritter.

**gitleaks oder trufflehog.** Vollständiger, aber eine weitere Abhängigkeit und
Installation auf jedem Rechner. Vier Muster decken den realistischen Fall ab.
Wechsel sinnvoll, sobald ein Engineer dazukommt.

## Folgen

Der Hook prüft nur neue Commits, nicht die bestehende Historie, und kennt nur
eine begrenzte Zahl von Mustern. Er ist kein Ersatz für Secret Scanning.

`git commit --no-verify` umgeht ihn. Hingenommen, weil er sich gegen Versehen
richtet, nicht gegen Absicht.

Ist ein Schlüssel durchgekommen: bei Supabase beziehungsweise Anthropic
widerrufen und neu erzeugen. Das ist der einzige Schritt, der wirkt.

2026-08-06: JWT werden strukturell erkannt, also als drei durch Punkte getrennte
base64url-Teile beginnend mit eyJ, nicht über die Länge nach einem Präfix.
Eine erste Fassung verlangte zwanzig Folgezeichen und hätte einen minimalen
Header ohne typ-Feld durchgelassen. Zusätzlich abgedeckt: PEM-Blöcke.

## Offene Punkte

Umstellung auf gitleaks und Kauf von GitHub Secret Protection, sobald ein
Engineer dazukommt oder Umsatz da ist.
