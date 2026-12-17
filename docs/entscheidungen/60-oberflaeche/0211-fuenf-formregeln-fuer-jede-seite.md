---
id: 0211
titel: Fünf Formregeln für jede Seite — Hauptkarte, Striche, Zeile, Marke, Angefangenes vorn
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - docs/oberflaeche/designsystem.md
  - app/(anwendung)/start/page.tsx
  - components/
grundlage:
verwandt: [0082, 0153, 0208]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-24 ist die Startseite probeweise neu gestaltet worden, als lokaler
Entwurf mit dem Skill `emil-design-eng`. Inhalt, Sätze und Reihenfolge blieben
dieselben; geändert war nur die Form. Der Projektinhaber, nachdem er den
Entwurf auf localhost:3000 gesehen hatte: „sieht wirklich viel besser aus,
kannst du bitte einmal das gesamte frontend so überarbeiten? […] Will ab jetzt
das das design so ausieht."

Bis dahin stellte jede Seite ihre Aufgabe anders dar: die Startseite als
Hinweisfläche mit Knopf und darunter eine Liste mit Statusmarken, die Listen
mit einem kleinen Textverweis am rechten Rand jeder Zeile, der Fortschritt mal
als Leiste, mal als Zahl, mal gar nicht.

## Entscheidung

**Jede Seite der Anwendung folgt fünf Formregeln.**

1. **Eine Hauptkarte.** Wo eine Seite eine nächste Handlung hat, steht sie oben
   in einer Karte: was jetzt dran ist, warum, und genau ein primärer Knopf.
2. **Fortschritt als Striche.** Ein Strich je Schritt, 4px hoch: Grün für
   erledigt, Textfarbe für den aktuellen, `--color-beige-32` für den Rest. Die
   Zahl steht daneben im Text; die Striche sind `aria-hidden`.
3. **Die ganze Zeile ist der Verweis.** In einer Liste, deren Zeilen woanders
   hinführen, ist die Zeile selbst der Link: `--glas-navy-12` beim Zeigen,
   Zusammenziehen auf 99 % beim Drücken, rechts ein Pfeil. Kein zusätzlicher
   Textverweis in der Zeile.
4. **Die Form trägt den Zustand eines Schritts.** Haken im Kreis für erledigt,
   voller Punkt im Ring für den aktuellen, leerer Ring für offen, gestrichelter
   Ring für freiwillig. Eine Folge von Schritten wird mit einer senkrechten
   Linie zwischen den Marken verbunden. Statusmarken bleiben für Zustände, die
   kein Schritt in einer Folge sind — etwa der Stand eines einzelnen Belegs.
5. **Angefangenes steht vorn.** Arbeit, die schon läuft, steht über dem, was
   noch offen ist.

Farben, Glas, Schrift, Abstände und Bewegung bleiben, wie sie sind. ADR 0082
bleibt unberührt: auch die Hauptkarte ist kein Armaturenbrett.

## Begründung

Die fünf Regeln sind die Unterschiede zwischen der alten und der neuen
Startseite, an denen der Projektinhaber „viel besser" festgemacht hat. Sie
ändern keine Aussage einer Seite, sondern wie schnell man sie liest:

- Eine Hauptkarte beantwortet die Frage „was jetzt?" an derselben Stelle auf
  jeder Seite.
- Striche zeigen einen Stand, bevor man die Zahl gelesen hat. Die Regel aus
  „Der Schrittindikator" (Grün und Textfarbe, kein Navy) gilt damit überall.
- Eine Zeile als Verweis ist eine große Klickfläche statt einer kleinen, und
  der Pfeil sagt, dass es weitergeht.
- Die Form statt der Farbe allein ist dieselbe Regel wie Dreieck gegen Kreuz
  und Kästchen gegen Punkt — nur auf Schritte angewandt.

## Verworfene Alternativen

- **Nur die Startseite umstellen.** Dann läse sich die Anwendung beim ersten
  Klick weg von der Startseite wieder wie vorher. Der Projektinhaber will es
  überall.
- **Ein Armaturenbrett mit Kacheln und Kennzahlen.** Nicht verlangt, und ADR
  0082 schließt es für die Startseite aus.
- **Eine UI-Bibliothek für Schrittanzeigen und Listen.** Neue Abhängigkeit,
  ADR 0005; die Bausteine sind klein genug für eigene Komponenten.

## Folgen

- 2026-09-24: Umsetzung in fünf Schritten, je eine eigene Einreichung —
  Startseite und gemeinsame Bausteine, Listen, Detailseiten, Abläufe, Rest.
- Das Designsystem bekommt einen Abschnitt „Formregeln".

## Offene Punkte

- [ ] Ob die Hauptkarte auf reinen Nachschlage-Seiten (Hilfe, AGB,
      Datenschutz) entfällt oder etwas anderes trägt.
