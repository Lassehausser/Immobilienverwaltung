---
id: 0459
titel: Die Seitenleiste ist ab Desktop-Breite fest so schmal wie ihr längstes Wort, heute 184 Pixel, und lässt sich nicht mehr verstellen
status: ersetzt
datum: 2026-11-04
bereich: oberflaeche
betrifft:
  - app/leistenbreite.ts
  - components/hauptnavigation.tsx
  - app/globals.css
  - components/tour/rundgang.tsx
grundlage: []
verwandt: [0131, 0153, 0366, 0457]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-10 hat der Projektinhaber entschieden, dass sich die Breite der
Seitenleiste mit einem Griff an ihrer Kante verstellen lässt, mit der
Bedingung, dass sie nie so schmal wird, dass die Wörter umbrechen. Das steht
im Code und in keiner Entscheidung: `app/leistenbreite.ts` mit
`MINDESTENS = 210`, `VORGABE = 260`, `HOECHSTENS = 420`, die gewählte Breite
im Browserspeicher. 210 war an der damaligen Wortmarke „NEBENKOSTEN“
gemessen; seit ADR 0366 heißt sie „TECTUM“ und ist schmaler.

Am 2026-11-04 sagte der Projektinhaber beim Ansehen der Zentrale: „Die
Breite der Seitenleiste sollte immer minimal breit sein.“ In seinem
Browser stand die Leiste schon auf 210, also an der damaligen Untergrenze.

Gemessen am selben Tag im laufenden Browser: die enge Stelle ist jetzt das
Wort „Abrechnungen“ mit 173 Pixeln. Bei 168 Pixeln lief es fünf Pixel in den
Innenabstand; Wortmarke und Knopf zum Einklappen passen schon früher.

## Entscheidung

**Ab Desktop-Breite ist die Seitenleiste fest so breit, wie ihr längstes Wort
mit etwas Reserve braucht, heute 184 Pixel. Einen Griff zum Verstellen gibt
es nicht mehr; eine früher gewählte Breite gilt nicht mehr.**

Unter Desktop-Breite bleibt alles wie in ADR 0153 (Folgen vom 2026-09-23):
dort fährt die Leiste über die Seite und hatte nie einen Griff. Das
Einklappen mit dem Knopf neben der Wortmarke bleibt.

## Begründung

Die Leiste trägt sieben Wörter. Jedes Pixel darüber fehlt dem Inhalt, und
gerade die Zentrale wird bei Fenstern um 1100 Pixel eng (ADR 0457). Ein
Griff, mit dem man sie breiter ziehen kann, hilft dabei niemandem: der
Projektinhaber hatte sie schon auf die kleinste Breite gezogen.

184 statt 173 lässt elf Pixel für Schriften, die beim Nachladen etwas breiter
ausfallen als die gemessene, wie damals bei 210 gegen 199.

## Verworfene Alternativen

- **Verstellbar lassen, nur mit kleinerer Vorgabe.** „Immer minimal“ ließe
  sich dann mit einem Zug wieder aufheben, und der Griff bliebe ein
  Bedienelement ohne Nutzen.
- **Immer eingeklappt, nur Zeichen.** Das gibt es schon als Wahl über den
  Knopf neben der Wortmarke; ohne Wörter muss man die Zeichen lernen.

## Folgen

- `MINDESTENS`, `VORGABE` und `HOECHSTENS` sind gleich; eine gemerkte Breite
  wird beim Laden darauf gekürzt. Die Seitenleiste zeigt den Griff nur,
  wenn es eine Spanne gibt.
- Kommt ein längeres Wort in die Leiste, oder ändert sich die Schrift, wird
  neu gemessen und der eine Wert angepasst.

## Offene Punkte

- Ob die Leiste unter Desktop-Breite, wo sie über die Seite fährt, ebenfalls
  nur so breit sein soll wie ihr längstes Wort. Nicht entschieden.
