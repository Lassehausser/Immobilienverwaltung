---
id: 0110
titel: Die Seiten der Anwendung treten auf, die Schritte eines Ablaufs nicht
status: ersetzt
datum: 2026-09-15
bereich: oberflaeche
betrifft:
  - app/globals.css
  - docs/oberflaeche/designsystem.md
  - app/(anwendung)/layout.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx
grundlage: []
verwandt: [0108]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Designsystem ließ bis zum 2026-09-15 genau eine Bewegung für das
Erscheinen zu: Aufblenden über die Deckkraft, höchstens 200ms, ausdrücklich
ohne Bewegung im Raum. Der einzige gebaute Fall war die Textkarte des
geführten Rundgangs.

Der Projektinhaber hat ein Muster benannt, das er von anderen Anwendungen
kennt: beim Öffnen einer Seite steigen die Felder von unten an ihren Platz.
Seine Bedingung dazu war, dass es sich flüssig anfühlen muss — eine
Animation, die ruckelt, sei schlechter als keine.

Die bestehende Regel stand dem an zwei Stellen entgegen. „Ein- und Ausblenden
per Opazität" schloss Verschiebung aus, und „keine Bewegung über 200ms" war
als Grenze für den ganzen Vorgang formuliert. Ein Nacheinander über mehrere
Blöcke überschreitet sie zwangsläufig.

## Entscheidung

Beim Öffnen einer Seite **der Anwendung** steigen ihre obersten Blöcke um
`--auftritt-weg` von unten an ihren Platz, nacheinander im Takt von
`--auftritt-takt`. Ein einzelner Block bewegt sich `--uebergang` lang, der
ganze Auftritt höchstens 400ms.

In den **Abläufen** — Einrichtung und Abrechnungslauf — gibt es ihn nicht.

Die 200ms-Grenze gilt seither für **ein Element**, nicht für den ganzen
Vorgang. Verschiebung ist neben Deckkraft zugelassen, aber nur beim Auftritt
einer Seite.

## Begründung

**Nur Deckkraft und Verschiebung.** Beides wird von der Grafikkarte
zusammengesetzt und erzwingt keine Neuberechnung des Layouts. Das ist die
ganze Antwort auf die Bedingung „nur wenn es flüssig ist": Höhe, Abstand oder
Breite zu animieren erzeugt genau das Ruckeln, das vermieden werden soll.

**Acht Pixel und vierzig Millisekunden.** Acht Pixel steigen sichtbar, ohne
dass aus dem Auftauchen ein Rutschen wird. Fünf Versätze zu vierzig
Millisekunden plus zweihundert Millisekunden Dauer ergeben vierhundert für den
ganzen Auftritt. Beide Werte hat der Projektinhaber bestätigt, nachdem ihm
acht gegen zwölf Pixel zur Wahl standen.

**Nach fünf Versätzen laufen alle Blöcke gleichzeitig.** Ohne Deckelung liefe
eine Seite mit zwanzig Blöcken fast eine Sekunde. Eine Bewegung, auf die man
wartet, wirkt nicht lebendig, sondern langsam.

**Nur die obersten Blöcke.** Tabellenzeilen und Listeneinträge liegen tiefer
im Baum und bleiben dadurch von allein außen vor. Bei dreißig Belegen wäre
ein Takt über jede Zeile unerträglich.

**In den Abläufen nicht.** Einrichtung und Abrechnungslauf führen Schritt für
Schritt. Dort ist jeder Bildschirm eine Fortsetzung und kein neuer Anfang; eine
Bewegung bei jedem „Weiter" wäre Unruhe statt Auftakt. Entscheidung des
Projektinhabers, der den Umfang von sich aus so gezogen hat.

**Die Klasse sitzt im Layout, nicht in den Seiten.** Damit bekommt eine neue
Seite den Auftritt von allein, statt dass jemand daran denken muss. Der Lauf
liegt innerhalb derselben Routengruppe und nimmt ihn in seinem eigenen Layout
mit einem Ausschalter zurück.

## Verworfene Alternativen

**Die Klasse in jede Seite schreiben.** Wäre ausdrücklicher und verlangte von
einer neuen Seite eine bewusste Entscheidung. Verworfen, weil es zehn fast
gleiche Änderungen wären und weil die Regel für die ganze Anwendung gilt, nicht
je Seite. Der Ausschalter im Lauf trägt die eine Ausnahme sichtbar.

**Eine Animationsbibliothek.** Verworfen ohne Prüfung: ADR 0005 verbietet neue
Abhängigkeiten, und der Fall braucht keine. Zwei Schlüsselbilder und fünf
Verzögerungen sind reines CSS.

**Die Bewegung auch in den Abläufen.** Verworfen vom Projektinhaber, siehe
oben.

**Einen eigenen Ausschalter für die Einrichtung.** Nicht nötig: sie hängt an
`components/seitenrahmen.tsx` und liegt außerhalb der Routengruppe
`(anwendung)`. Ein Ausschalter dort wäre toter Code, der später verwirrt.

**Zwölf Pixel statt acht.** Dem Projektinhaber zur Wahl gestellt, er hat acht
gewählt.

## Folgen

- `app/globals.css` trägt zwei neue Werte, `--auftritt-weg` und
  `--auftritt-takt`, dazu die Schlüsselbilder und die Klassen `auftritt` und
  `auftritt-aus`.
- Das Designsystem formuliert die 200ms-Grenze neu: sie gilt je Element.
- Bei reduzierter Bewegung entfällt der Auftritt vollständig. Das erledigt die
  bestehende Regel für `prefers-reduced-motion`; es braucht dafür keinen
  eigenen Code.
- Die Seiten laden ihre Daten nach. Der Auftritt läuft deshalb nicht beim
  Aufruf der Adresse, sondern in dem Moment, in dem der Inhalt erscheint. Das
  ist gewollt: bewegt wird, was da ist.
- **Der geführte Rundgang misst ein drittes Mal.** Er vermisst sein Ziel
  bisher zweimal kurz nach dem Schrittwechsel und danach nur noch bei einer
  Änderung der Fenstergröße. Beide Messungen fallen mitten in den Auftritt und
  lägen um bis zu acht Pixel daneben — ausgerechnet um den Betrag, der in
  ADR 0076 als Luft ums Ziel festgelegt ist. `components/tour/rundgang.tsx`
  wartet deshalb zusätzlich auf das Ende der Auftritts-Animationen und misst
  danach erneut. Gewartet wird auf die Animationen selbst und nicht auf eine
  Frist: eine Frist wäre geraten und ginge bei reduzierter Bewegung ins Leere.
- Der Auftritt bewegt zwischen zwei und drei Blöcken je Seite, gemessen am
  leeren Bestand: Start, Belege und Hilfe je drei, Objekte, Abrechnungen und
  Einstellungen je zwei. Mit erfassten Daten kommen auf den Detailseiten
  weitere hinzu. Die Deckelung bei fünf Versätzen greift damit heute nirgends.
- 2026-09-15: **Die Dauer hat einen eigenen Wert bekommen und ist länger.**
  Der Abschnitt „Entscheidung" oben nennt `--uebergang` und 400ms; beides ist
  überholt und steht dort nur noch, weil er unveränderlich ist. Es gilt
  `--auftritt-dauer` mit 320ms und ein Takt von 60ms, macht 620ms im
  schlechtesten Fall und 440ms bei drei Blöcken.

  Der Grund kam aus dem Ansehen, nicht aus dem Entwurf: mit 200ms war der
  Auftritt dem Projektinhaber zu schnell. Dass die **Dauer** und nicht der
  Takt gedreht werden musste, folgt aus der Blockzahl eine Zeile weiter oben
  — bei zwei bis drei Blöcken verteilt ein längerer Takt die Bewegung nur auf
  mehr Zeit, ohne die einzelne Bewegung ruhiger zu machen.

  Die 200ms-Grenze ist damit neu gefasst: sie bindet jede **Antwort auf eine
  Handlung** — Hover, Klick, Fokus. Der Auftritt ist keine Antwort, sondern
  ein Auftakt.
- 2026-09-17: **Bei reduzierter Bewegung brauchte es doch eigenen Code.** Der
  Punkt drei weiter oben — „das erledigt die bestehende Regel, es braucht
  dafür keinen eigenen Code" — war falsch, und zwar in der Hälfte, die
  niemand nachgesehen hat. Die Regel für `prefers-reduced-motion` kürzte die
  **Dauer** jeder Animation auf null, nicht die **Verzögerung** davor. Bis zu
  dieser Entscheidung gab es keine Animation mit Versatz, und der Unterschied
  fiel deshalb nie auf.

  Mit `animation-fill-mode: both` hält ein Element während seiner Verzögerung
  den Anfangszustand fest, und der ist hier Deckkraft null. Wer Bewegung
  abgeschaltet hatte, sah den Auftritt also nicht entfallen, sondern als
  Nacheinander von Sprüngen über bis zu 300ms — unruhiger als die Bewegung,
  die er abgeschaltet hatte.

  Behoben durch eine Zeile in derselben Regel: `animation-delay` wird
  mitgekürzt, negativ, damit die Animation schon beim ersten Bild vorbei ist.
  Damit gilt die Zusage oben wirklich, und jede künftige Animation mit Versatz
  ist von allein abgedeckt.

  **Die Lehre ist allgemeiner als der Fall.** Eine Zusage über
  `prefers-reduced-motion` lässt sich nicht aus dem Entwurf ableiten; sie gilt
  erst, wenn jemand sie mit eingeschalteter Einstellung angesehen hat. Sie ist
  heute nicht maschinell geprüft.

## Offene Punkte

- 2026-09-15: Ob der Auftritt nach Wochen täglicher Nutzung noch gefällt oder
  stört, lässt sich heute nicht sagen. Er hängt an zwei Werten und einer
  Klasse und ist damit in einem Commit wieder zu entfernen.
- 2026-09-15: Der Ausschalter im Lauf ist nicht maschinell geprüft. Kommt ein
  zweiter Ablauf innerhalb von `(anwendung)` dazu, muss jemand daran denken.
