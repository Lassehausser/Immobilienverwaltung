---
id: 0175
titel: Das Haus steht gerade, dreht sich ganz herum und hat Farbe
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/onboarding/drehendes-haus.tsx
  - app/globals.css
verwandt: [0133, 0153, 0161, 0169]
ersetzt:
geprueft: nein
---

## Kontext

Das Haus zum Abschluss der Einrichtung (ADR 0169) ist streng aus den
bestehenden Marken gebaut worden: acht Flächen, alle dieselbe Glasfläche des
Produkts, nur verschieden hell. Dazu eine Neigung von -12 Grad um die
X-Achse, damit das Dach zu sehen ist.

Der Projektinhaber hat es am 2026-09-22 zum ersten Mal mit eigenen Daten
gesehen und drei Dinge beanstandet, mit einem Lichtbild eines
Einfamilienhauses daneben:

- **„Das Haus muss immer gerade bleiben."** Die Neigung ließ es kippen. Was
  das Dach zeigen sollte, sah aus, als rutsche es herunter.
- **„Das Haus muss sich um 360 Grad drehen."** Die Drehung ging bereits über
  volle 360 Grad — sie sah nur nicht danach aus.
- **„Das Haus soll Farbe haben wie das in dem Screenshot."** Acht Flächen in
  derselben durchscheinenden Glasfläche ergeben einen Klotz, kein Haus.

## Entscheidung

**Das Haus steht aufrecht.** Die Neigung um die X-Achse entfällt; die Drehung
um die Y-Achse allein zeigt genug.

**Dach und Giebel tragen kein `backface-visibility: hidden` mehr.** An den
Wänden bleibt es.

**Wände und Dach tragen Farbe.** Vier neue Marken in `:root`:

| Marke | Wert | Wofür |
|---|---|---|
| `--haus-wand` | `#e9e5dd` | warmes Off-White, geputzte Fassade |
| `--haus-dach` | `#3f3a34` | dunkles Warmgrau, gedecktes Dach |
| `--haus-fenster` | `var(--color-navy)` | die Bedienfarbe, das Einzige, was leuchtet |
| `--haus-tuer` | `var(--color-taupe)` | Holz |

Die Tiefe entsteht weiter aus dem Licht: jede Fläche mischt ihre Farbe mit
Schwarz, je nachdem, wie sie zur Lichtquelle steht.

## Begründung

**Die Drehung war nie zu kurz.** Sie läuft von -28 auf 332 Grad, also über
volle 360. Dass sie nicht danach aussah, lag an
`backface-visibility: hidden`: Dach und Giebel verschwanden, sobald ihre
Rückseite zum Betrachter zeigte, und das Haus stand auf halbem Weg ohne Dach
da. Die Regel ist für die Wände eines Körpers gedacht — ein Dach ist eine
einseitige Fläche und muss von beiden Seiten zu sehen sein.

**Farbe ist hier Darstellung und nicht Bedeutung.** Das Farbsystem des
Produkts ordnet jeder Farbe eine Aussage zu — Navy bedient, Grün ist
erledigt, Rot ist offen. Dieses Haus sagt nichts; es stellt ein Haus dar.
Seine Farben gehören deshalb nicht ins Farbsystem, sondern als eigene Marken
neben die Komponente, die sie braucht. Es sind die ersten dieser Art.

**Streng aus den Marken gebaut heißt nicht gut gebaut.** Das war der Fehler
der ersten Fassung: die Regel eingehalten und das Ziel verfehlt. Ein Haus,
das wie ein Klotz aussieht, ist kein guter Abschluss einer halben Stunde
Arbeit.

## Verworfene Alternativen

**Die Neigung behalten und nur kleiner machen.** Der Projektinhaber hat
„immer gerade" gesagt, nicht „weniger schief". Und die Neigung trug nur
wenig bei: das Dach ist über die Drehung ohnehin von allen Seiten zu sehen.

**`--color-beige` für die Wände nehmen.** Die Marke heißt so, ist aber seit
der Umstellung auf Glas ein neutrales Blaugrau (`#8b90a0`) und ausdrücklich
für Rahmen und ruhige Flächen gedacht. Eine Wand daraus wäre wieder grau.

**Ein Lichtbild statt einer gezeichneten Form.** Ein Foto trägt fremde
Urheberrechte, wiegt hundertmal so viel und passt sich keinem Dunkelmodus an.

## Folgen

- **Am Bildschirm geprüft, nicht hergeleitet.** Bei 180 Grad stand die Tür der
  Vorderwand noch da, obwohl die Wand längst verborgen war: eigene Elemente
  erben `backface-visibility` nicht von ihrem Elternelement. Tür und Fenster
  tragen die Regel jetzt selbst.
- Die vier Marken stehen in `:root` und nicht im Dunkelmodus-Block. Ein Haus
  ist in beiden Darstellungen dasselbe Haus; nur der Grund dahinter wechselt.

- **2026-09-23:** Die Drehung hat trotzdem nicht funktioniert, und der Grund
  war keiner der drei oben: **die Klasse hieß `dreht`, und so heißt bereits
  die Ladeanzeige des Produkts** (`app/globals.css`, `@keyframes dreht`,
  900 ms, Drehung um die Bildschirmachse). `animation` ist eine einzige
  Eigenschaft — die Ladeanzeige hat die beiden Animationen des Hauses nicht
  ergänzt, sondern ersetzt. Der Browser blendete dann von der Grundlage
  `rotateY(-28deg)` auf `rotate(360deg)`: das Haus schwenkte achtundzwanzig
  Grad und sprang alle 0,9 Sekunden zurück. Genau so hat der Projektinhaber es
  gemeldet. Die Klasse heißt jetzt `haus3d-bewegt`.

  **Am Bildschirm gemessen, nicht geraten:** `getAnimations()` gab genau eine
  Animation namens `dreht` mit 900 ms zurück statt der beiden erwarteten.
  Danach, mit von Hand getriebener Zeitachse: 28° → −14° → −74° → −134° →
  166° → 106° → 46°, zwölf Schritte zu dreißig Grad, also volle 360 ohne
  Sprung.

- **2026-09-23:** Nachdem die Drehung lief, war die Form an der Reihe: „das
  Haus sieht nicht real aus und ehrlich auch nicht gut aus". Es waren acht
  flache Flächen — die Silhouette eines Hauses, aber nichts, woran das Auge
  ein gebautes Haus erkennt. Dazugekommen, jedes für fast nichts:

  - ein **Schornstein** (vier eigene Flächen, aus der Mitte gerückt, damit das
    Haus nicht spiegelsymmetrisch ist — Symmetrie liest sich als Zeichnung);
  - **Fensterrahmen, Glas mit schräger Spiegelung und Fensterbänke**, die vor
    der Wand stehen;
  - eine **Tür mit Rahmen und Klinke** statt eines Rechtecks;
  - ein **Sockel** unten an der Wand und ein **Traufschatten** oben;
  - ein **Traufbrett** als dicke Unterkante am Dach;
  - **Verläufe statt Flächen** überall: Himmelslicht oben, Umgebung unten;
  - ein **Boden**: ein heller Hof mit einem schmalen Kontaktschatten darin.

  **Der Boden steht außerhalb des drehenden Teils.** Eine Fläche, die sich
  mitdreht, verrät sofort, dass sie gemalt ist.

  **Und er ist hell, nicht dunkel.** Der erste Versuch war eine schwarze
  Ellipse — auf einem fast schwarzen Grund war davon nichts zu sehen. Dunkel
  auf dunkel ist kein Schatten, sondern nichts.

  **Die Proportion ist am Bildschirm entschieden, nicht gerechnet.** Die
  zweite Fassung war fast quadratisch und las sich als Turm; ein
  Einfamilienhaus ist breiter als hoch. Vier Durchgänge mit Blick auf das
  Ergebnis, nicht auf die Zahlen.

## Offene Punkte

- **2026-09-22:** Das Lichtbild zeigt Solarzellen, einen Garten und einen
  Balkon. Davon ist nichts übernommen — die Form bleibt die einfachste, die
  als Haus zu erkennen ist. Ob mehr Details ihr guttun, ist nicht entschieden.
