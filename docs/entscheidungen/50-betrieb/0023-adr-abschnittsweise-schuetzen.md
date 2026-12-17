---
id: 0023
titel: Eine ADR wird abschnittsweise geschuetzt, nicht pauschal gesperrt
status: entschieden
datum: 2026-08-21
bereich: betrieb
betrifft:
  - scripts/adr-unveraendert.mjs
  - .githooks/pre-commit
  - .github/workflows/pruefe.yml
  - AGENTS.md
grundlage: []
verwandt: [0006, 0009, 0021]
ersetzt:
geprueft: entfaellt
---

## Kontext

Drei Stellen im Repository sagten drei verschiedene Dinge darueber, was an einer
bestehenden Entscheidung geaendert werden darf.

`docs/entscheidungen/README.md` beschreibt das durchdachte Modell:
unveraenderlich sind Kontext, Entscheidung, Begruendung und Verworfene
Alternativen; veraenderlich ist der Status; fortschreibbar sind Folgen und
Offene Punkte, jeweils mit eigenem Datum.

`AGENTS.md` verkuerzte das zu "Bestehende ADRs werden nie bearbeitet".

Der PreToolUse-Hook setzte diese Verkuerzung durch und blockierte jede Aenderung
an einer ADR mit Status `entschieden`.

Aufgefallen ist der Widerspruch an einem konkreten Fall: ADR 0021 fuehrte einen
offenen Punkt, der inzwischen erledigt war. Ihn abzuhaken war die richtige
Handlung nach der Anleitung und nach der Verkuerzung verboten. Es gab keinen
regelkonformen Weg, einen erledigten Punkt als erledigt zu kennzeichnen.

Dabei trat ein zweites, groesseres Problem zutage: der Hook greift nur bei den
Werkzeugen Edit, Write und MultiEdit. Wird eine Datei ueber die Kommandozeile
geschrieben, greift er ueberhaupt nicht. Die Sperre war also gleichzeitig zu
streng fuer den erlaubten Fall und wirkungslos gegen den unerlaubten.

## Entscheidung

Der Schutz wird abschnittsweise gefasst und wandert in den Commit-Hook.

`scripts/adr-unveraendert.mjs` vergleicht jede geaenderte ADR mit ihrer Fassung
im letzten Commit. Es blockiert, wenn einer der vier unveraenderlichen
Abschnitte geaendert oder entfernt wurde, oder wenn `id` oder `datum` sich
geaendert haben. Status, Folgen, Offene Punkte und neue Abschnitte gehen durch.

Eingehaengt ist die Pruefung im `pre-commit`-Hook und in der CI. `AGENTS.md`
gibt die Regel jetzt in derselben Fassung wieder wie die Anleitung.

## Begruendung

Der pre-commit-Hook ist der einzige Ort, an dem es gleichgueltig ist, womit eine
Datei geschrieben wurde. Ein Werkzeug-Hook schuetzt nur gegen bestimmte
Werkzeuge und erzeugt das falsche Gefuehl von Sicherheit, sobald ein Weg an ihm
vorbeifuehrt. Dieselbe Ueberlegung trug schon ADR 0006 fuer die
Geheimnispruefung.

Der Vergleich gegen den letzten Commit statt gegen eine Statusangabe macht die
Pruefung unabhaengig davon, ob jemand den Status vorher aendert. Wer Kontext und
Status im selben Schritt aendert, faellt trotzdem auf.

Die Regel schuetzt nicht Daten, sondern was jemand liest, der die Datei heute
aufmacht. Eine still umgeschriebene Begruendung liest sich, als haette immer das
dort gestanden, und die Warnung von damals verschwindet aus dem Bild. Ein
abgehakter offener Punkt dagegen ist genau die Fortschreibung, die die Ablage
lebendig haelt.

## Verworfene Alternativen

**Den PreToolUse-Hook abschnittsweise pruefen lassen.** Er sieht die Aenderung,
bevor sie geschrieben ist, muesste also Suchtext und Ersetzungstext den
Abschnitten zuordnen. Das ist fehleranfaellig, und der Hook bliebe blind
gegenueber der Kommandozeile.

**Die Verkuerzung in AGENTS.md zur geltenden Regel machen und die Anleitung
anpassen.** Waere die einfachste Aufloesung des Widerspruchs und nimmt der
Ablage ihre Fortschreibbarkeit. Offene Punkte koennten dann nie abgehakt
werden, und die Ablage fuellte sich mit Eintraegen, die formal offen sind und
faktisch erledigt.

**Gar nichts pruefen und auf Sorgfalt vertrauen.** Genau der Zustand, den
ADR 0012 fuer eine andere Regel schon als unzureichend beschrieben hat.

## Folgen

Ein erledigter offener Punkt wird in der ADR abgehakt, mit eigenem Datum am
Zeilenanfang, und braucht keine neue Entscheidung.

Die Pruefung vergleicht gegen `HEAD`. Eine neu angelegte ADR hat dort keine
Vorgaengerfassung und geht immer durch. Innerhalb desselben Commits laesst sich
eine ADR also noch frei umschreiben; ab dem naechsten Commit gilt der Schutz.

Der PreToolUse-Hook in `.claude/hooks/wache.mjs` blockierte zunaechst weiterhin
pauschal jede Aenderung an einer ADR mit Status `entschieden`.

2026-08-21: Angepasst. Der Pauschalblock in `vorher()` ist entfallen,
`nachher()` ruft stattdessen `scripts/adr-unveraendert.mjs` fuer die
geschriebene Datei auf und blockiert mit dessen Meldung. Die Datei liegt in der
Sperrliste von `.claude/settings.json`; der Gruender hat die Aenderung
ausdruecklich freigegeben.

## Offene Punkte

2026-08-21: **Erledigt.** `.claude/hooks/wache.mjs` prueft jetzt abschnittsweise
statt pauschal zu sperren. Gegen beide Faelle nachgewiesen: das Fortschreiben
eines offenen Punktes wird durchgelassen, eine Aenderung am Kontext blockiert.

Ob dieselbe abschnittsweise Pruefung auch fuer `docs/fachwissen/` sinnvoll ist.
Dort wird ausdruecklich korrigiert statt angehaengt, also vermutlich nicht.
