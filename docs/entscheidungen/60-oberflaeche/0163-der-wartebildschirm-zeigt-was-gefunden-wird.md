---
id: 0163
titel: Der Wartebildschirm zeigt, was gefunden wird
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/texte/fundstuecke.ts
  - components/upload.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
verwandt: [0079, 0080, 0083, 0110]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0079 und 0080 liest der Server ein Blatt erst, wenn seine Station
abgeschickt ist, und dann je Beleg auf Anstoß. Der Weiter-Knopf jeder Station
schickt ab, lässt die Dateien der Reihe nach lesen und geht danach weiter —
Entscheidung des Projektinhabers vom 2026-09-11: der Knopf wartet, damit
niemand auf der Bestätigen-Seite ankommt, bevor der Server fertig ist.

Am 2026-09-18 kam der Wartebildschirm dazu, weil die Station darunter
eingefroren wirkte. Er zeigte einen Ring, einen Satz und „3 von 12".

Das Verhältnis von Arbeit und Anzeige ist damit schief: Der Server liest jedes
Blatt einzeln, erkennt Lieferant, Beträge, Mietbeginn, Wohnfläche, Kaution —
und die Oberfläche zeigt davon **nichts**, bis alles fertig ist. Bei zwölf
Verträgen sind das Minuten, in denen eine Zahl hochzählt.

Buell und Norton haben 2011 gemessen, dass dieselbe Wartezeit kürzer wirkt und
das Ergebnis höher bewertet wird, wenn die Arbeit dahinter sichtbar ist. Das
setzt voraus, dass es die Arbeit wirklich gibt — hier gibt es sie, sie war nur
unsichtbar.

## Entscheidung

**Der Wartebildschirm zeigt während des Lesens, was gefunden wurde.** Nach
jedem gelesenen Blatt kommen die gelesenen Angaben als Zeilen dazu:
„Mietbeginn 01.11.2024", „Kaltmiete 900,00 EUR".

Drei Festlegungen dazu:

1. **Nichts wird erfunden.** Jede Zeile entsteht aus der Antwort auf
   `belegAuslesen`, also aus dem, was auf dem Blatt stand. Ein Feld, das nicht
   gelesen wurde, erzeugt keine Zeile. Eine kurze Liste ist eine Auskunft und
   kein Mangel.
2. **Sichtbar sind die letzten sechs**, darüber die Gesamtzahl. Zwölf Verträge
   mit je fünf Angaben wären sechzig Zeilen.
3. **Die Liste steht außerhalb des `role="status"`.** Dort gemeldet würde eine
   Vorlesehilfe bei zwölf Verträgen sechzig Meldungen sprechen und die
   Fortschrittszahl darin begraben.

## Begründung

Die Wartezeit ist Serverarbeit und lässt sich nicht verkürzen. Was sich ändern
lässt, ist, ob der Vermieter sie als Stillstand erlebt oder als Arbeit, die ihm
abgenommen wird. Der zweite Fall ist nicht nur angenehmer, er ist auch der
zutreffende.

**Die Grenze zum Kunstgriff liegt bei der Wahrheit.** Ein Fortschritt, der
Felder erfindet oder Schritte behauptet, die es nicht gibt, wäre genau das,
was die Untersuchung nicht meint: dort ist die Arbeit echt und nur ihre
Sichtbarkeit neu. Deshalb steht in `app/texte/fundstuecke.ts` keine einzige
erzeugte Angabe, und deshalb prüft die Funktion die Form des Vorschlags,
statt sie zu glauben — sie kommt als `unknown` über Server, Route und
Anbindung, und keine dieser Stellen prüft sie.

**Der Nebeneffekt ist eine frühe Gegenprobe.** Wer sieht, dass auf seinem
Vertrag „Kaltmiete 900,00 EUR" gefunden wurde, merkt schon hier, wenn das
falsche Blatt in der falschen Station liegt.

## Verworfene Alternativen

**Einen Fortschrittsbalken einbauen.** Steht schon seit dem 2026-09-18 aus: er
wäre eine Aussage über die verbleibende Zeit, und die kennt niemand.

**Schrittnamen zeigen („Texterkennung läuft", „Felder werden zugeordnet").**
Die Oberfläche weiß nicht, wo der Server gerade steht; sie sieht nur eine
Antwort je Blatt. Solche Schritte wären erfunden, auch wenn es sie im Server
gibt.

**Die Namen der Mieter zeigen.** Wäre das stärkste Fundstück, steht aber nicht
in der Antwort: `GepruefterMietvertrag` führt nur `mieter` als **Anzahl**. Die
Namen kämen über einen zweiten Aufruf je Blatt und damit über mehr Last genau
dann, wenn es ohnehin dauert.

**Alle Funde stehen lassen statt der letzten sechs.** Die Seite wächst unter
dem Ring weg, und die Stelle, an der sich gerade etwas tut, verlässt das Bild.

## Folgen

2026-09-22 `app/texte/fundstuecke.ts` leitet die Zeilen aus den drei Formen
des Vorschlags ab (`rechnung`, `mietvertrag`, `messdienstabrechnung`, ADR
0083). Geld über `centZuEuro` mit nachgestelltem `EUR`, Datum als
`04.03.2026`, Fläche als `72,50 m²` — die Formate aus dem Designsystem.
Sieben Testfälle in `app/__tests__/fundstuecke.test.ts` halten fest, dass
nichts erfunden wird.

2026-09-22 `useStationAbschicken` sammelt die Funde während der Schleife und
gibt sie als `funde` zurück; `Lesebildschirm` nimmt sie als freiwillige
Eigenschaft. Die drei Stationen reichen sie durch.

2026-09-22 Die Liste tritt über `auftritt` auf, also über dieselbe Bewegung wie
die Blöcke einer Seite (ADR 0110), und ist damit bei reduzierter Bewegung von
allein abgedeckt.

## Offene Punkte

2026-09-22 **Erledigt: im Hintergrund weiterlesen ist gebaut.** Der
Projektinhaber hat die Entscheidung vom 2026-09-11 noch am selben Tag
aufgehoben; seither wartet kein Knopf mehr auf das Lesen, und die Fundliste
steht in der Leseleiste statt auf dem Wartebildschirm, den es nicht mehr gibt.
Der Punkt darunter beschreibt den Stand davor. → ADR 0168

2026-09-22 **Im Hintergrund weiterlesen ist nicht gebaut.** Gewünscht war
zusätzlich „Sie können weitermachen, wir melden uns". Das kehrt die
Entscheidung vom 2026-09-11 um, nach der der Knopf ausdrücklich wartet, und es
braucht entweder einen Leselauf oberhalb der Seite oder einen Auftragsstand
auf dem Server. Der zweite Weg liegt in `app/api/` und `lib/server/` und damit
außerhalb dessen, was hier gebaut wird. Bis dahin wäre der Satz eine Zusage,
die die Oberfläche nicht halten kann. Entscheidung des Projektinhabers steht
aus.

2026-09-22 **Ob die Funde auch außerhalb der Einrichtung erscheinen**, ist
offen. Der Wartebildschirm gehört heute dem geführten Upload; ein einzeln
nachgereichtes Blatt läuft an ihm vorbei.
