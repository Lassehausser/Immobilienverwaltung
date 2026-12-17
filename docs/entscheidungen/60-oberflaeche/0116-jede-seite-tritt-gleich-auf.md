---
id: 0116
titel: Jede Seite und jede Ansicht tritt gleich auf, auch die Abläufe
status: entschieden
datum: 2026-09-18
bereich: oberflaeche
betrifft:
  - app/globals.css
  - components/seitenrahmen.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx
  - app/einrichtung/fertig/page.tsx
  - app/anmeldung/page.tsx
  - app/agb/page.tsx
  - app/datenschutz/page.tsx
  - app/erfassung/page.tsx
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0076, 0110]
ersetzt: 0110
geprueft: entfaellt
---

## Kontext

ADR 0110 hat den Auftritt am 2026-09-15 eingeführt und ihn zugleich begrenzt:
die Seiten der Anwendung treten auf, die Schritte eines Ablaufs nicht. Den
Umfang hat der Projektinhaber damals selbst so gezogen, mit der Begründung, in
einem Ablauf sei jeder Bildschirm eine Fortsetzung und kein neuer Anfang.

Drei Tage im Gebrauch haben das umgedreht. Wer die Einrichtung durchläuft und
danach in der Anwendung landet, sieht nicht zwei Arten von Bildschirm, sondern
eine Anwendung, die sich an manchen Stellen bewegt und an anderen nicht. Der
Unterschied liest sich nicht als Bedeutung, sondern als Lücke — am deutlichsten
im Abrechnungslauf, der mitten in der Anwendung liegt und als einziger
stillsteht.

Der Projektinhaber hat am 2026-09-18 verlangt, die Bewegung auf **alles**
auszudehnen: jede Seite, jede Ansicht, damit es überall gleichmäßig aussieht.

## Entscheidung

Jede Seite und jede Ansicht tritt gleich auf: die Anwendung, die Einrichtung,
der Abrechnungslauf, die eigenständigen Seiten und die alte Erfassungsmaske.
Die Werte bleiben, was ADR 0110 festgelegt hat — `--auftritt-weg` 8px,
`--auftritt-dauer` 320ms, `--auftritt-takt` 60ms, gedeckelt nach fünf
Versätzen.

**Der feste Rahmen bewegt sich nicht.** Navigationsleiste, Wortmarke und
Fortschrittsleiste der Einrichtung stehen still; bewegt wird, was die Seite
selbst mitbringt.

Ein Behälter mit `auftritt` innerhalb eines `auftritt` bewegt nur seine eigene
Ebene. Der Ausschalter `auftritt-aus` entfällt.

## Begründung

**Gleichmäßigkeit schlägt die Unterscheidung.** Die Trennung zwischen „Seite"
und „Schritt" ist eine Trennung des Codes — Routengruppen, Layouts,
Rahmenkomponenten. Wer die Software benutzt, sieht davon nichts und liest den
Unterschied als Unfertigkeit.

**Der Rahmen bleibt stehen, weil er der Rahmen ist.** In der Anwendung bewegt
sich die Navigationsleiste nicht mit; in der Einrichtung entspricht ihr die
Kopfzeile mit Wortmarke und Fortschrittsleiste. Ließe man sie mitsteigen, wanderte
bei jedem „Weiter" die Leiste, die gerade sagen soll, wo man steht. Das wäre
die Unruhe, die ADR 0110 zu Recht vermeiden wollte — sie sitzt nur nicht im
Auftritt selbst, sondern in seiner Reichweite.

**Keine zweite Bewegung.** Es wäre naheliegend gewesen, den Abläufen etwas
Kürzeres zu geben. Zwei Bewegungen nebeneinander sind aber genau das Problem,
das diese Entscheidung abräumt, nur eine Stufe feiner.

**Die Klasse sitzt weiter am Rahmen, nicht in der Seite.** Dreizehn der
vierzehn Einrichtungsschritte hängen an `components/seitenrahmen.tsx` und
bekommen den Auftritt von dort. Nur `einrichtung/fertig` trägt ihn selbst; sie
ist die einzige Seite der Einrichtung ohne diesen Rahmen.

**Eine Schachtelungsregel statt eines Ausschalters.** Der Abrechnungslauf liegt
innerhalb der Anwendung: beide Ebenen tragen die Klasse. Ohne Regel stiege er
zweimal — acht Pixel als Block seines Layouts und acht Pixel je eigenem Block.
`.auftritt > .auftritt { animation: none }` lässt die äußere Ebene zurücktreten.
Das ist die allgemeine Fassung dessen, was `auftritt-aus` an dieser einen
Stelle von Hand tat, und sie greift von selbst, wenn später eine weitere Ebene
dazukommt.

## Verworfene Alternativen

**`auftritt-aus` behalten.** Nach dieser Entscheidung gibt es keinen Ort mehr,
der den Auftritt nicht hat. Eine Klasse, die nirgends steht, ist toter Code —
ADR 0110 hat mit genau diesem Argument darauf verzichtet, der Einrichtung einen
eigenen Ausschalter zu geben.

**Kopfzeile und Fortschrittsleiste mitbewegen.** Wäre die wörtlichste Lesart
von „alles". Verworfen, siehe Begründung: der Rahmen ist kein Inhalt.

**Eine eigene, kürzere Bewegung für die Abläufe.** Verworfen, siehe Begründung.

**Die Weiche `app/page.tsx` mitnehmen.** Sie zeigt für einen Augenblick die
Wortmarke und leitet dann weiter. Eine Bewegung, die kürzer ist als das, was
sie bewegt, ist ein Zucken. Sie bleibt ohne Auftritt.

## Folgen

- `app/globals.css`: `.auftritt > .auftritt-aus` wird zu `.auftritt > .auftritt`.
  Die Werte und die Schlüsselbilder bleiben unverändert.
- `components/seitenrahmen.tsx` legt Überschrift, Erklärtext, Teilschritte und
  Inhalt in einen Behälter mit `auftritt`. Kopfzeile und Fortschrittsleiste
  bleiben davor.
- `app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx` trägt `auftritt` statt
  `auftritt-aus`.
- `app/einrichtung/fertig/page.tsx` verliert `einblenden` und tritt auf wie die
  übrigen. Die Klasse `.einblenden` bleibt: die Textkarte des geführten
  Rundgangs benutzt sie weiter.
- `app/anmeldung`, `app/agb` und `app/datenschutz` tragen die Klasse an ihrem
  680px-Behälter, `app/erfassung` an ihrem `main`.
- Der geführte Rundgang bleibt unberührt. Er wartet schon seit ADR 0110 auf das
  Ende der Auftritts-Animationen, bevor er sein Ziel vermisst; dass es davon
  jetzt mehr gibt, ändert daran nichts.
- Bei reduzierter Bewegung entfällt der Auftritt weiterhin vollständig — die
  Regel in `@layer base` kürzt Dauer und Verzögerung.
- 2026-10-21: `app/einrichtung/fertig/page.tsx` gibt es nicht mehr (#1283).
  Kein Schritt und kein Verweis führte noch dorthin (ADR 0169, Folgen). Der
  Eintrag unter `betrifft` bleibt als Teil der Geschichte stehen.
- 2026-11-16: In „Rechnungen prüfen“ fliegt die übernommene Rechnung in
  220 ms zur Mitteilung oben rechts (ADR 0505, #1724). Das ist eine weitere
  Bewegung neben dem Auftritt, nur dort.

## Offene Punkte

- 2026-09-18: Die Einrichtung führt durch vierzehn Schritte. Ob die Bewegung
  bei jedem „Weiter" auf Dauer angenehm bleibt oder ab dem fünften Schritt
  stört, lässt sich nur im Gebrauch beantworten — im Entwurf war es die Frage,
  die ADR 0110 andersherum entschieden hat.
- 2026-09-18: `app/erfassung` folgt sonst nicht dem Designsystem und hat ihr
  eigenes Stylesheet. Der Auftritt ist dort die einzige geteilte Bewegung; ob
  die Seite überhaupt bleibt, ist an anderer Stelle zu klären.
