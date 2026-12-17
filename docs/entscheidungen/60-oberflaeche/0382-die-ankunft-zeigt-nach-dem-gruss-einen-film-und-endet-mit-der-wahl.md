---
id: 0382
titel: Die Ankunft zeigt nach dem Gruß einen Film durch die Anwendung und endet mit der Wahl zwischen Tour und Zentrale
status: ersetzt
datum: 2026-10-16
bereich: oberflaeche
betrifft:
  - components/willkommen.tsx
  - components/tour-film.tsx
  - components/tour-film.css
  - app/filmklang.ts
  - app/willkommensklang.ts
  - app/vorschau/tour-film/page.tsx
verwandt: [0217, 0239, 0248, 0366]
ersetzt: 0239
geprueft: entfaellt
---

## Kontext

ADR 0239 hat die Ankunft nach der Einrichtung zu einem Vollbild gemacht,
das sich in rund fünf Sekunden aus dem Schwarz aufbaut: Zeichen, Gruß mit
Vornamen, eine Zeile, die Wahl zwischen „Kurze Tour" und „Zur Übersicht".
Vorbild war das erste Öffnen des Dia-Browsers; das Intro selbst konnte
damals nicht angesehen werden.

Am 2026-10-15 hat der Projektinhaber das Intro gezeigt (eine Aufnahme der
Installation ab 0:45). Was es ausmacht, ist nicht ein einzelner Effekt: es
läuft rund 15 Sekunden von selbst, nichts verschwindet einfach, alles
verwandelt sich ins Nächste, und die Funktion wird vorgeführt statt
beschrieben. Unsere Tour (ADR 0248) ist dagegen eine Folge von
Hinweiskarten, die per Klick weitergeht.

Daraus ist in mehreren Runden am laufenden Bild ein Film entstanden, unter
`/vorschau/tour-film`. Am 2026-10-16 hat der Projektinhaber festgelegt, dass
er einmal nach der Einrichtung läuft: „Abschluss drückt man auf bestätigen.
Dann kommt der Hallo Name kurz, dann geht der Film los, und dann danach
endet der Film mit: willst du eine Tour oder gleich zur Zentrale."

## Entscheidung

Nach „Angaben bestätigen" zeigt die Ankunft zuerst „Hallo, Vorname.", daraus
geht ohne Halt ein Film von rund 34 Sekunden hervor – Mietvertrag wird
gelesen, Objekt mit Einheiten, Rechnung wird gelesen, Dokumente,
Abrechnung, Freigabe, Finanzen, Zentrale –, und am Ende steht die Frage
„Wie möchten Sie beginnen?" mit „Kurze Tour" und „Zur Zentrale". Der Film
zeigt Beispieldaten ohne Hinweis darauf; echt ist nur der Vorname im Gruß.
Er hat einen eigenen, im Browser erzeugten Ton, lässt sich überspringen und
entfällt bei reduzierter Bewegung.

## Begründung

- **Vorgeführt statt beschrieben.** Ein Vermieter, der eben seine Verträge
  hochgeladen hat, sieht in einer halben Minute, was die Anwendung aus
  ihnen und aus seinen Rechnungen macht, ohne eine Karte zu lesen.
- **Eine Fläche als roter Faden.** Dieselbe Glasfläche wird Ablage,
  Lesekarte, Einheit, wieder Ablage, Karte und Zeile. So entsteht der
  Eindruck eines Films und nicht einer Folge von Bildern.
- **Aus echten Bausteinen, nicht als Video.** Glas, Schein, Schrift und
  Farben sind die der Anwendung. Ein gerendertes Video veraltet mit jeder
  Änderung der Oberfläche.
- **Beispieldaten ohne Hinweis**: Entscheidung des Projektinhabers vom
  2026-10-16, nach dem Einwand, ein Vermieter könne die Beträge für seine
  eigenen halten (siehe Verworfene Alternativen).
- **Der Gruß ersetzt die Wortmarke am Anfang.** Zwei Anfänge hintereinander
  hätten den Film um zweieinhalb Sekunden verlängert.
- **Die Wahl bleibt am Ende des Moments**, wie in ADR 0239. Neu heißt der
  zweite Knopf „Zur Zentrale", wie die Seite seit ADR 0248 im Nutzertext
  heißt.
- **Ton als Teppich, nicht als Geräuschkette.** Unter dem Film liegt ein
  Akkord je Bereich; alle Töne kommen aus dem Akkord, der gerade klingt.
  Die erste Fassung spielte je Verwandlung dasselbe Rauschen und sonst
  denselben Ton – „klingt so billig" (Projektinhaber).

## Verworfene Alternativen

- **Eigene Daten des Vermieters im Film, Beträge als Beispiel
  gekennzeichnet**: empfohlen, vom Projektinhaber nicht gewählt.
- **Alles Beispiel, mit dem Hinweis „Beispieldaten"**: ebenso.
- **Eine leuchtende, bunte Kugel als Anfang und Ende**: gebaut,
  zurückgenommen – „ultra random, diese Farben haben wir nirgendwo".
- **Erst Gruß, dann die Wortmarke**: zwei Anfänge.
- **15 Sekunden mit nur Rechnung, Dokumente, Abrechnung und Freigabe**:
  deckte die Anwendung nicht ab; auf rund 30 Sekunden mit Mietvertrag,
  Objekt, Finanzen und Zentrale erweitert.
- **Kapitel zum Weiterklicken**: nicht gewählt; der Film läuft ohne Eingabe.
- **Eine gezupfte Saite (Karplus-Strong) für Zeilen und Balken**: „nimm
  diese Gitarre raus, das passt da nicht rein". Ersetzt durch einen kurzen
  Glaston.
- **Ein Tastenanschlag mit tiefem Ton und Rauschen um 1 kHz**: klang wie
  dumpfes Klopfen. Ersetzt durch ein helles, trockenes Klacken.
- **Ein gerendertes Video**: veraltet mit der Oberfläche, eine Datei mehr.

## Folgen

- `components/willkommen.tsx` hat zwei Phasen: Film, dann Wahl. Die Zeiten
  der Wahl sind nach dem Film kürzer (`.nach-film` in
  `components/tour-film.css`), ohne Film gelten die aus ADR 0239.
- Der Willkommensklang aus `app/willkommensklang.ts` wird nicht mehr
  gespielt; die Datei hält weiter die Wahl „Klang an/aus", die der Film
  beachtet. Der Ton des Films steht in `app/filmklang.ts`.
- Browser geben Ton erst nach einer Handlung frei. Im Ablauf ist das
  „Angaben bestätigen"; wer die Seite direkt aufruft, hört den Film ab dem
  ersten Klick, an der Stelle, an der er gerade steht.
- Der Film läuft bewusst dauerhaft in Bewegung und langsamer als der Rest
  der Anwendung. Das ist eine Ausnahme von „je Schritt einmal und nie
  dauerhaft" (ADR 0248, Punkt 4), die nur für die Ankunft gilt, nicht für
  die Tour.
- `/vorschau/tour-film` zeigt dieselbe Ankunft ohne vorherige Einrichtung.
  Sie ist nirgends verlinkt.
- Die Beträge im Film sind fest in `components/tour-film.tsx` eingetragen
  und werden nicht gerechnet.

## Offene Punkte

- Ob ein Vermieter die Beispielbeträge für seine eigenen hält, ist nicht
  geprüft.
- Ob der nachgebaute Tastenklang echt genug klingt oder eine Aufnahme mit
  freier Lizenz nötig ist, ist offen.
- Wie flüssig der Film auf schwächeren Geräten läuft, ist nicht gemessen.
- Ob „Kurze Tour" und „Zur Zentrale" aus der Ankunft heraus angemeldet
  zuverlässig weiterführen, ist am 2026-10-16 nicht geprüft.
