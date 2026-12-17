---
id: 0133
titel: Die Oberfläche hat einen Dunkelmodus, der dem Gerät folgt und sich je Gerät umstellen lässt
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - app/globals.css
  - app/layout.tsx
  - app/(anwendung)/einstellungen/page.tsx
  - components/darstellung.tsx
  - components/__tests__/dunkelmodus.test.ts
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0108, 0131, 0132]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Projektinhaber wünscht am 2026-09-19 einen Dunkelmodus. Bis dahin kennt
die Oberfläche genau eine Darstellung: Weiß als Grund, Fast-Schwarz als Text,
Navy als Akzent, Beige-Braun für Rahmen und Flächen. Das Designsystem
(`docs/oberflaeche/designsystem.md`, „Flächen") sagt ausdrücklich: „Dunkle
Flächen gibt es nur beim Toast", und unter „Bewusst vermeiden" steht der
fast-schwarze Hintergrund mit einzelnem Neon-Akzent als generisches KI-Muster.

Was der Code hergibt: **jede Farbe steht genau einmal**, in `app/globals.css`
im `@theme`-Block, als `--color-*`. Die Durchsicht am 2026-09-19 findet in
`app/` und `components/` keinen Hex-Wert und keine Tailwind-Grundfarbe
(`bg-white`, `text-black`, `gray-*`) außerhalb dieser Datei; die einzigen
festen Farben liegen in den erfundenen Blättern des Mocks
(`app/anbindung/mock.ts`), und die sind Papier. Zwanzig Stellen verwenden
`--color-grund` als Fläche oder als Schrift auf Navy und Grün. Die Tönungen
sind Transparenzen der Grundfarben, keine festen Zwischentöne.

Die Darstellung ist keine Eigenschaft des Vermieters, sondern seines Geräts:
`Einstellungen` im Vertrag (`app/anbindung/typen.ts`) führt kein Feld dafür,
und ein Feld am Server hieße, dass der Laptop am Tag und das Handy am Abend
dieselbe Wahl tragen müssten.

## Entscheidung

**Die Oberfläche hat zwei Darstellungen, Hell und Dunkel, aus denselben
Token.** Jede Farbe, die `@theme` hell definiert, hat einen dunklen Wert in
derselben Datei. Bausteine und Seiten kennen weiterhin nur die Token-Namen;
wer `bg-grund` schreibt, bekommt in beiden Darstellungen die richtige Fläche.

**Die Darstellung folgt dem Gerät, solange niemand etwas anderes wählt.**
`prefers-color-scheme` entscheidet. Unter „Einstellungen" steht ein Abschnitt
„Darstellung" mit drei Wahlen: „Wie das Gerät", „Hell", „Dunkel". Die Wahl gilt
für dieses Gerät und diesen Browser und liegt im `localStorage` — nicht am
Server, nicht im Vertrag. Sie wird vor dem ersten Bild angewendet, damit die
Seite nicht hell aufblitzt und dann dunkel wird.

**Dunkel heißt nicht schwarz.** Der Grund ist ein sehr dunkles, leicht
bläuliches Grau, der Text ein warmes Weiß; Navy, Grün, Rot und Taupe werden
heller, damit sie auf dem dunklen Grund denselben Dienst tun wie auf Weiß:
Navy trägt weiterhin den einen primären Knopf, Grün den Erfolg, Rot den
Fehler. Beige-Braun bleibt, was es ist — Rahmen und Tönung — und wird nicht
umgefärbt. Die drei Tönungsstufen 8 / 16 / 32 Prozent gelten unverändert.

**Das eingescannte Blatt bleibt Papier.** Die Blattansicht (ADR 0094) zeigt
das Bild, wie es ist, auf Beige-08 mit Haarlinie; sie wird nicht invertiert.

**Die Vollständigkeit ist maschinell geprüft.** Ein Test liest `globals.css`
und verlangt für jedes `--color-*` aus `@theme` einen dunklen Wert. Ein
Token, das nur hell existiert, macht den Lauf rot — so kommt kein Weiß mehr
unbemerkt in die dunkle Darstellung.

## Begründung

Aus den Token, weil es geht und weil alles andere zwei Oberflächen wären.
Dass keine Farbe außerhalb von `globals.css` steht, ist die Frucht der Regel
„Alle Werte einmal" aus dem Designsystem — der Dunkelmodus ist die erste
Stelle, an der sie sich auszahlt, und er hält sie fest: der Test macht aus
der Absprache eine Prüfung.

Dem Gerät folgen, weil der Vermieter es dort schon eingestellt hat. Wer sein
System auf Dunkel stellt, erwartet, dass eine Anwendung mitgeht; wer es nicht
tut, merkt nichts. Die Umschaltung je Gerät kommt dazu, weil das System nicht
immer recht hat — ein dunkles Betriebssystem und eine helle Anwendung, in der
man Blätter prüft, sind ein legitimer Wunsch.

Nicht am Server, weil die Darstellung am Gerät hängt und nicht an der Person.
Und weil ein Feld im Vertrag eine Änderung in Lasses Pfaden wäre, für etwas,
das der Server nie liest.

Nicht schwarz, weil das Designsystem den fast-schwarzen Grund mit Neon-Akzent
als Muster benennt, das zu vermeiden ist — und weil reines Schwarz mit hellem
Text flimmert. Ein dunkles Grau mit warmem Text ist ruhig; die Akzente werden
heller statt greller.

Das Blatt bleibt Papier, weil es Inhalt ist und kein Schmuck (Designsystem,
„Flächen"): eine invertierte Rechnung ist eine andere Rechnung.

## Verworfene Alternativen

**Nur dem Gerät folgen, ohne Wahl.** Einfacher, aber die Anwendung wüsste es
dann besser als der Vermieter. Wer beim Prüfen von Blättern hell arbeiten
will, müsste sein ganzes Gerät umstellen.

**Die Wahl am Server speichern.** Dann trüge jedes Gerät dieselbe Wahl, und der
Vertrag bekäme ein Feld, das der Server nie liest. Beides falsch.

**Einen Schalter in der Kopfzeile oder Hauptnavigation.** Die Navigation hat
sieben Punkte und trägt kein Navy; ein achter Punkt geht denselben Weg wie die
anderen (Designsystem, „Farbe"). Die Darstellung ist eine Einstellung und
gehört zu den Einstellungen; man stellt sie einmal um.

**Eine eigene dunkle Palette mit anderen Farbtönen.** Dann wären es zwei
Systeme. Dieselben Töne, heller — das bleibt dieselbe Marke bei Nacht.

**Reines Schwarz als Grund.** Siehe Begründung; ausdrücklich verworfen.

## Folgen

- 2026-09-19: Die Oberfläche kommt in einer eigenen Einreichung: die dunklen
  Werte in `app/globals.css` samt `dark`-Variante, das Anwenden vor dem ersten
  Bild in `app/layout.tsx`, der Abschnitt „Darstellung" in den Einstellungen
  mit dem Baustein `components/darstellung.tsx`, der Test
  `components/__tests__/dunkelmodus.test.ts`, und die Fortschreibung von
  `docs/oberflaeche/designsystem.md` (Farbe, Flächen, Bewusst vermeiden).
- 2026-09-19: „Dunkle Flächen gibt es nur beim Toast" im Designsystem bezieht
  sich ab jetzt auf die helle Darstellung.

## Offene Punkte

- [ ] 2026-09-19: Die Kontrastwerte der dunklen Palette sind gerechnet, nicht
  mit Nutzern geprüft. Sobald es einen echten Nutzer gibt, der dunkel arbeitet,
  ist die Palette anzusehen.
- [ ] 2026-09-19: Die Blätter des Mocks sind weiße SVGs; ein echtes Foto eines
  Blattes kann dunkel sein. Ob die Blattansicht einen hellen Rahmen um dunkle
  Fotos braucht, zeigt sich am echten Material.
