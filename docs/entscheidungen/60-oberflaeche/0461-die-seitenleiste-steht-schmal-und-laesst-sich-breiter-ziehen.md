---
id: 0461
titel: Die Seitenleiste steht ab Desktop-Breite zuerst so schmal wie ihr längstes Wort, heute 184 Pixel, und lässt sich mit dem Griff bis 420 Pixel breiter ziehen
status: entschieden
datum: 2026-11-04
bereich: oberflaeche
betrifft:
  - app/leistenbreite.ts
  - components/hauptnavigation.tsx
  - app/globals.css
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0131, 0153, 0366, 0457]
ersetzt: 0459
geprueft: entfaellt
---

## Kontext

ADR 0459 vom selben Tag hat die Seitenleiste ab Desktop-Breite auf fest
184 Pixel gesetzt und den Griff zum Verstellen entfernt. Auslöser war der
Satz des Projektinhabers „Die Breite der Seitenleiste sollte immer minimal
breit sein.“ Umgesetzt mit #1541: `MINDESTENS`, `VORGABE` und `HOECHSTENS`
in `app/leistenbreite.ts` sind gleich, und `components/hauptnavigation.tsx`
zeigt den Griff nur bei einer Spanne.

Nach dem Zusammenführen hat Nico, dem die Oberfläche gehört, am 2026-11-04
nachgefragt, warum sich die Leiste nicht mehr verstellen lässt, und
entschieden: „Ja soll sie auch sein, aber der User soll das ändern können,
wenn er will.“ Schmal ist also die Vorgabe, nicht die einzige Breite.

## Entscheidung

**Ab Desktop-Breite steht die Seitenleiste zuerst so schmal, wie ihr längstes
Wort mit etwas Reserve braucht, heute 184 Pixel. Mit dem Griff an ihrer Kante
lässt sie sich bis 420 Pixel breiter ziehen und wieder bis 184 schmaler; die
gezogene Breite merkt sich der Browser.**

1. **Grenzen.** Schmaler als 184 Pixel geht nicht, gemessen wie in ADR 0459
   an „Abrechnungen“ (173 Pixel). Breiter als 420 Pixel geht nicht, wie seit
   dem 2026-09-10.
2. **Wer bisher gezogen hat, fängt einmal bei 184 an.** Gemerkt wird unter
   einem neuen Namen im Browserspeicher. Eine Breite aus der Zeit vor ADR
   0459 (Vorgabe damals 260) käme sonst zurück, und die schmale Vorgabe gälte
   für niemanden, der die Leiste je angefasst hat.
3. **Unter Desktop-Breite bleibt alles wie in ADR 0153** (Folgen vom
   2026-09-23): dort fährt die Leiste über die Seite und hat keinen Griff.
   Das Einklappen mit dem Knopf neben der Wortmarke bleibt.

## Begründung

**Die Vorgabe dient dem Inhalt, der Griff dem Nutzer.** Lasses Grund für die
schmale Leiste gilt weiter: jedes Pixel darüber fehlt der Zentrale bei
Fenstern um 1100 Pixel (ADR 0457). Er sagt aber nichts gegen jemanden, der
mit breitem Bildschirm lieber mehr Luft hat. Den Griff gibt es seit dem
2026-09-10, er ist gebaut und geprüft; ihn wieder zu zeigen kostet eine Zahl.

**Neuer Speichername statt der alten Breite.** Die schmale Vorgabe soll für
alle gelten, bis sie selbst ziehen. Wer vor dem 2026-11-04 auf 260 stand,
hat diese Breite nicht gewählt, sondern vorgefunden.

## Verworfene Alternativen

- **Fest 184 Pixel ohne Griff** (ADR 0459). Nimmt dem Nutzer eine Wahl, die
  er seit dem 2026-09-10 hatte.
- **Vorgabe wieder 260, schmal nur auf Wunsch.** Dann sähe jeder zuerst die
  breite Leiste, und Lasses Grund für die schmale wäre aufgehoben.
- **Die gemerkte Breite behalten.** Siehe Begründung.

## Folgen

- `app/leistenbreite.ts`: `MINDESTENS` und `VORGABE` 184, `HOECHSTENS` 420,
  der Speichername wechselt auf `.v2`. Der Griff erscheint damit von selbst
  wieder; `components/hauptnavigation.tsx` bleibt, wie es ist.
- `app/globals.css` bleibt bei `--breite-navigation: 184px`.
- `docs/oberflaeche/designsystem.md`, Layout: der Satz zur festen Breite wird
  berichtigt.
- Der Test zur Seitenleiste in `components/__tests__/zentrale-0457.test.ts`
  prüft dann Vorgabe 184, Spanne bis 420 und den sichtbaren Griff.

## Offene Punkte

- Aus ADR 0459 übernommen: ob die Leiste unter Desktop-Breite, wo sie über
  die Seite fährt, ebenfalls nur so breit sein soll wie ihr längstes Wort.
  Nicht entschieden.
- Stellt jemand im Browser eine größere Grundschrift ein, wächst
  „Abrechnungen“ über 173 Pixel, die Untergrenze aber nicht. Nicht gemessen.
