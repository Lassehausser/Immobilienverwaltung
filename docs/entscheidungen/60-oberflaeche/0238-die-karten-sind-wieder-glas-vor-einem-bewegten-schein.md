---
id: 0238
titel: Die Karten sind wieder Glas, vor einem bewegten Schein in den Farben der Morrie-Variante
status: entschieden
datum: 2026-09-30
bereich: produkt
betrifft:
  - app/globals.css
  - components/dunkelgrund.tsx
  - components/umsatzliste.tsx
  - components/objekt-ansicht.tsx
  - app/(anwendung)/objekte/page.tsx
verwandt: [0225, 0153]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0225 hat am 2026-09-29 deckende Karten ohne Glas festgelegt. Die
Begründung war: „Glas braucht Farbe dahinter; mit einem flachen Grund bleibt
davon nur Unruhe." Hinter den Karten lag damals ein ruhender Lichthof mit
Streifen in Marineblau, auf hellem Grund fast unsichtbar.

Am 2026-09-30 hat der Projektinhaber den Schein in mehreren Schritten am
Bildschirm geändert: das Licht bewegt sich langsam wie unter Wasser, die
Farben kommen aus der Variante „Morrie" des Entwurfs (Preußisch, Himmel,
Glut, Grün, Gelb), in beiden Darstellungen kräftiger als vorher (#537).
Danach hat er die Karten daneben „platt und unbesonders" genannt und Glas
verlangt, dann den Glanz einer Scheibe, dann dieselbe Behandlung für die
Karte mit der Hauptzahl, die im Marineblau-Verlauf „nicht mehr zum Rest"
passte. Jeder Schritt war am laufenden Bild entschieden.

## Entscheidung

Karten sind durchscheinende Scheiben mit Weichzeichner, Lichtkante und einem
Glanz von oben links; die Hauptzahl einer Seite steht auf blau getöntem Glas.
Dahinter liegt ein Schein, der sich langsam bewegt und die Farben der
Morrie-Variante trägt. Bei „Transparenz reduzieren" sind die Karten deckend,
bei „Bewegung reduzieren" steht der Schein still.

## Begründung

- **Der Grund aus ADR 0225 ist entfallen.** Glas braucht Farbe dahinter. Die
  ist jetzt da: fünf Farben, bewegt, in beiden Darstellungen sichtbar. Eine
  deckende Karte davor verdeckt genau das, was die Seite lebendig macht.
- **Glanz statt Glanzlinien.** Das Flüssigglas, das ADR 0225 verworfen hat,
  trug Reflexe, Glanzlinien und ein Punktraster. Der Glanz hier ist ein
  weicher Lichtfall aus zwei Verläufen ohne harte Kante. Er macht aus einer
  getönten Fläche eine Scheibe, ohne Unruhe hineinzubringen.
- **Die Hauptzahl bleibt vorn.** Sie verliert den deckenden Verlauf, aber
  nicht ihre Stellung: dichtere Tönung in Marineblau (80 %) statt Weiß oder
  Schwarz bei 55 %. Weiße Schrift bleibt darauf auch über hellem Grund weit
  über 4,5:1.
- **Wer Transparenz oder Bewegung abschaltet, bekommt das Bild von vorher.**
  Beide Einstellungen des Geräts werden abgefragt und führen zurück auf die
  deckende Karte, den Verlauf und den ruhenden Schein.

## Verworfene Alternativen

- **Deckende Karten behalten** (ADR 0225): vom Projektinhaber nach dem neuen
  Schein ausdrücklich verworfen.
- **Die Hauptzahl im deckenden Verlauf lassen**: gebaut, am Bildschirm als
  unpassend neben den Glaskarten verworfen.
- **Den ganzen Lichthof bewegen**: erste Fassung; der Rand des Scheins wanderte
  mit, das war nicht gewollt. Bewegt wird nur, was innerhalb der Maske liegt.
- **Grün und Gelb in den dunklen Tönen der Variante** (#2E6B52, #8A5A2B): auf
  hellem Grund wirkten sie wie Schmutz, genommen sind die hellen.

## Folgen

- Der Schein ist eine bewusste Ausnahme von „alles erscheint einmal und bleibt
  dann stehen" (globals.css, Laufanzeige). Die Bewegung ist deshalb langsam
  (17 bis 38 Sekunden je Umlauf) und berührt nur `transform` und Deckkraft.
- Jede Karte trägt einen eigenen Weichzeichner über einem bewegten Grund. Das
  kostet Rechenzeit auf schwachen Geräten; gemessen ist es nicht.
- Der Weichzeichner steht jetzt als ganzer Wert aus `--glas-filter` an `.glas`
  und nicht mehr als Tailwind-Utility an den Bausteinen. Dass Lightning CSS
  ihn so behält, ist am Übersetzer geprüft.
- Der Kopf der Objektkarte liegt in einer Glaskarte und bekommt deshalb nur
  die Tönung (`.glas-held-kopf`), keinen zweiten Weichzeichner.
- Umgesetzt in #537 (Schein) und #540 (Glas).
- 2026-09-30 Auch die Seitenleiste ist seitdem Glas: Glanz, Kante und Saum wie
  die Karten, auf Wunsch des Projektinhabers nachgetragen in #540. Ihr
  Weichzeichner steht weiter als Utility an `hauptnavigation.tsx`. Die
  schmale Kopfleiste auf dem Handy hat nur den Weichzeichner.

## Offene Punkte

- Die Lesbarkeit der Schrift auf Glas ist nur an einzelnen Stellen am
  Bildschirm angesehen, nicht auf allen Seiten gemessen – besonders oben
  links, wo Schein und Glanz am hellsten sind.
- `docs/oberflaeche/designsystem.md` beschreibt noch die deckenden Karten aus
  ADR 0225.
