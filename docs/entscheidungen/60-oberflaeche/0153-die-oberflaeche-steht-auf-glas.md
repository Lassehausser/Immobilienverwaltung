---
id: 0153
titel: Die Oberfläche steht auf Glas, in kühlen Farben und einer Schrift
status: ersetzt
datum: 2026-09-21
bereich: produkt
betrifft:
  - app/globals.css
  - app/layout.tsx
  - components/schale.tsx
  - components/hauptnavigation.tsx
  - components/seitenrahmen.tsx
  - docs/oberflaeche/designsystem.md
verwandt: [0108, 0110, 0131]
ersetzt:
geprueft: nein
---

## Kontext

Das Designsystem vom 2026-09-03 nennt als Referenz die Haltung von Modehäusern:
Farb-Zurückhaltung, hochwertige Typografie, viel Weißraum. Umgesetzt war das in
einer warmen Palette aus Beige-Braun und Taupe, Überschriften in Versalien mit
gesperrter Laufweite, undurchsichtigen Karten mit Haarlinie und ohne Schatten.

Am 2026-09-21 hat der Projektinhaber eine andere Richtung verlangt: eine
Fintech-artige Lösung, Glassmorphism, kühle Farben, spürbar schneller. Er hat
drei Vorbilder gezeigt — zwei Glassmorphism-Studien und die Anwendung Reflect.
Alle drei sind fast schwarz, tragen genau ein gesättigtes Leuchten, setzen
gemischt und eng, und bauen ihre Flächen aus durchscheinendem Glas.

Das ist kein Feinschliff an der bestehenden Richtung, sondern ihr Austausch.
Die bisherige Festlegung konnte deshalb nicht fortgeschrieben werden.

Vorausgegangen sind vier Fassungen, jede vom Projektinhaber angesehen: erst
nur die Objektkarte, dann Glas auf Karte und Leiste, dann das ganze Dashboard,
zuletzt Palette und Typografie. Die dritte Fassung nannte er „halb halb", die
vierte „die richtige Richtung". Zusätzlich ist ein freier Gegenentwurf ohne
jede Bindung an dieses System gebaut und verworfen worden.

## Entscheidung

Die Oberfläche besteht aus durchscheinenden Flächen über einem farbigen
Schimmer, in einer kühlen Palette mit einem Bedienakzent, gesetzt in einer
einzigen Schrift, gemischt und mit negativer Laufweite.

## Begründung

**Glas braucht einen Grund.** Eine Milchglasscheibe vor einer weißen Wand ist
wieder eine weiße Wand. Deshalb gehört der Schimmer zur Entscheidung und ist
nicht Schmuck daneben: ohne ihn ist `backdrop-filter` wirkungslos.

**Glas trägt über die Kante, nicht über die Füllung.** Eine kräftig gefüllte
Scheibe auf dunklem Grund ist ein graues Rechteck. Minimal aufgefüllt und mit
deutlicher heller Kante entsteht der Eindruck von Licht, das von hinten
gefangen wird. So sind die Vorbilder gebaut.

**Gedeckte Farben verschwinden auf Glas.** Das alte Marineblau `#20273B` ist
selbst schon halb Grau; hinter einer durchscheinenden Fläche bleibt davon
nichts. Dasselbe gilt für Beige-Braun als Rahmenfarbe. Beide sind durch
gesättigtere beziehungsweise neutrale Werte ersetzt.

**Versalien sind langsamer zu lesen.** Das Auge erkennt Wörter an ihrer
Silhouette, und die ist bei Versalien für jedes Wort dasselbe Rechteck. Die
gesperrte Laufweite, die gesetzte Versalien brauchen, ist ohne sie falsch
herum: bei großen Graden stehen Buchstaben von sich aus zu weit auseinander.

**Eine Schrift statt zwei.** Montserrat ist eine geometrische Grotesk mit
runden, weit gebauten Formen. Inter ist für Bildschirm gezeichnet, läuft bei
großen Graden enger und bringt echte Tabellenziffern mit — was eine Anwendung
braucht, in der Beträge in Spalten fluchten. Nebeneffekt: eine Schriftdatei
weniger im Netz.

**200 Millisekunden sind zu langsam für eine Antwort.** Der Wert war die
Obergrenze des alten Systems und stand überall als Regelwert. An einem Hover
kommt die Antwort damit erst, wenn der Zeiger schon steht.

## Verworfene Alternativen

**Die bestehende Haltung behalten und nur modernisieren.** Dem Projektinhaber
am 2026-09-21 als Möglichkeit vorgelegt und von ihm verworfen: das Ergebnis
hätte frischer gewirkt, aber nicht wie das, was er beschrieben hat.

**Zweigeteilt — Zurückhaltung in den Arbeitsbereichen, Ausdruck auf Start und
Objekte.** Ebenfalls vorgelegt und verworfen. Eine Anwendung, die in der Mitte
die Haltung wechselt, liest sich als zwei Produkte.

**Ein freier Entwurf ohne Bindung an dieses System.** Gebaut und nebeneinander
gestellt: eigener Raum, zwei Akzente statt vier Farben, Zahlen größer als
Überschriften, Kopfleiste mit Suche, dichtere Abstände. Der Projektinhaber hat
sich gegen ihn und für die angepasste bestehende Oberfläche entschieden.

**Drei Farbwolken als Schimmer.** Die erste Fassung hatte Navy, Taupe und Grün
nebeneinander. Zusammen ergaben sie einen Verlauf, der bunt war, ohne eine
Aussage zu haben — der Projektinhaber nannte das Ergebnis verspielt.

**Ein wandernder Schimmer.** 48 Sekunden für wenige Prozent Weg. Vom
Projektinhaber als schlechte Animation benannt: sie lief dauerhaft und ohne
Anlass. Ein Leuchten, das steht, wirkt teurer als eines, das kriecht.

**Karten, die beim Zeigen springen.** Verworfen zugunsten einer Antwort aus
Licht: Schatten wächst, Kante wird heller, das Element bewegt sich nicht.
Ein Element, das seine Lage ändert, kostet den Setzer Arbeit und wirkt billig.

## Folgen

2026-09-21 Die Werte stehen in `app/globals.css`; `docs/oberflaeche/designsystem.md`
nennt die Regeln. Wer einen Wert ändert, ändert ihn zuerst dort.

2026-09-21 Drei Aussagen des alten Systems gelten nicht mehr: „Karten tragen
nie Schatten", „Transparenz nur in drei Stufen" und „H1 und H2 laufen in
Versalien".

2026-09-21 Der Weichzeichner steht als Tailwind-Utility an den Bausteinen und
nicht bei den übrigen Glaswerten. Von Hand geschriebenes `backdrop-filter`
überlebt die Übersetzung durch Lightning CSS nicht — die Zeile wird verworfen
und der Browser meldet `none`. Wer die Weite ändert, ändert sie an jedem
Träger.

2026-09-21 Die Grundfarbe sitzt auf `html`, nicht auf `body`. Der Hintergrund
des Body wird auf die Zeichenfläche des Fensters übertragen und liegt damit
hinter allem, auch hinter einer Ebene mit negativem `z-index`.

2026-09-21 Kontraste im Browser gemessen, nicht gerechnet: 29 Textstellen je
Darstellung, **keine unter der Schwelle**. Schwächste hell 5,06:1, dunkel
6,25:1, beide bei 13px gegen 4,5:1.

2026-09-21 **Berichtigung derselben Messung.** Ein erster Durchlauf meldete
5,64:1 in *beiden* Darstellungen und wurde damit erklärt, die Paletten seien
Spiegelbilder. Beides war falsch: Tailwind gibt die Deckkraft-Schreibweise
(`text-text/60`) als `color-mix` in oklab aus, und das Messwerkzeug hat die
oklab-Zahlen als RGB gelesen. Weder `getComputedStyle` noch eine Leinwand
lösen das nach rgb auf; es braucht die Umrechnung oklab→sRGB. Betroffen war
jede Stelle mit Deckkraft. Das Ergebnis — keine Stelle unter der Schwelle —
bleibt, die Zahlen darüber sind die geprüften.

2026-09-21 Glaslast gemessen: auf der Objektseite mit drei Objekten tragen
**vier** Elemente einen Weichzeichner (Leiste und drei Karten), zusammen rund
52 % der Fensterfläche. Die Zahl wächst mit den Objekten, nicht mit der Seite.

2026-09-21 **Die Scheibe schwebt jetzt sichtbar.** Der Projektinhaber hat ein
Vorbild übergeben und angemerkt, die Kästen im Vordergrund müssten schweben wie
dort — das sei es, was den Eindruck ausmacht. Vier Änderungen zusammen:
`--radius-behaelter` von 12 auf 20px, ein Lichtsaum innen als `inset`-Schatten
statt der bisherigen Oberkante als Pseudo-Element, ein dreilagiger Schatten
statt eines zweilagigen, und eine dritte Schimmerwolke hinter dem mittleren
Drittel der Seite. Die Füllung im Dunkeln steigt von 0,045 auf 0,065 — beim
ersten Anlauf war das falsch, weil dahinter fast nichts lag; mit dem
kräftigeren Schimmer nimmt sie Farbe auf statt Grau.

2026-09-21 Kontraste nach dieser Änderung neu gemessen: 51 Textstellen im
Dunkeln, **vier unter der Schwelle** — die noch nicht erreichten Schritte der
Einrichtungsleiste bei 3,42:1. Durch Gegenprobe mit den alten Werten belegt,
dass sie **nicht** von dieser Änderung stammen: dieselben 3,42:1 vorher wie
nachher. Sie stehen außerhalb der Karte, die Füllung erreicht sie nicht.

2026-09-23 **Eine Scheibe, die über wechselndem Inhalt schwebt, deckt.** Die
Leseleiste liegt mit `fixed` über der Seite und stand am 2026-09-22 über der
weißen Seite eines Mietvertrags. Im Dunkeln wurde der Grund hinter ihr damit
weiß, und die helle Schrift verschwand (Issue #335) — genau der Fall, den der
Kontext oben beschreibt. Neu ist die Klasse `glas-deckt` in
`app/globals.css`: sie gibt einer `.glas`-Scheibe den Grund der schwebenden
Ebenen, `--glas-schwebend`, und lässt Kante, Saum und Schatten des Glases
stehen. Getragen wird sie von der Leseleiste.

2026-09-23 Gemessen im Dunkeln, am ungünstigsten Fall: `--glas-schwebend`
(28, 31, 40 bei 0,97) über reinem Weiß. Die Hauptzeile der Leiste steht bei
**13,1:1**, die gedämpfte zweite Zeile (Schrift bei 60 %) bei **5,7:1** —
beide über der Schwelle von 4,5:1. Im Hellen liegt Weiß bei 0,97 über Weiß und
ändert nichts.

2026-09-23 **Unterhalb von `--breakpoint-tablet` steht die Leiste nicht mehr
neben dem Inhalt.** Auftrag des Projektinhabers nach einer Messung im Mock bei
375×812: die Seite war 609px breit auf einem Beleg und 490px auf den Objekten.
Nachgemessen liefen alle acht Übersichtsseiten der Leiste seitlich aus dem
Fenster, zwischen 403px (Dokumente) und 926px (Finanzen). Oben
steht jetzt eine Kopfzeile — Wortmarke und Menüknopf, dieselbe Scheibe wie die
Leiste, 16px (`a3`) von der Fensterkante —, und die Leiste fährt auf Druck von
links über die Seite, hinter ihr die Abdunklung. Sie schließt über das Kreuz,
Escape, einen Druck daneben und die Wahl eines Punkts. Der Seitenrand ist dort
16px statt 48px, der Griff zum Verstellen der Breite entfällt. Ab Tablet-Breite
ist nichts verändert. Die Form ist der Vorschlag aus der Umsetzung und steht
unter der Abnahme des Projektinhabers.

2026-09-23 Dabei zwei weitere Ursachen gefunden, die mit der Leiste nichts zu
tun haben und erst ohne sie sichtbar wurden: die Tabellen für Vorlesegeräte in
`components/diagramme.tsx` trugen `sr-only` selbst, und eine Tabelle hält sich
nicht an `width: 1px` — sie ragten mit 414 und 499px aus dem Fenster. Und acht
Jahresreiter auf den Finanzen sind 594px breit; `components/tabs.tsx` bricht
sie jetzt um. Die Monatsachse des Balkendiagramms zeigt unter Tablet-Breite nur
jeden zweiten Monat. Danach alle 26 Seiten der Routengruppe und vier
weitere Adressen bei 375px ohne seitliches Scrollen, gemessen als
`scrollWidth` gegen `clientWidth`.

## Offene Punkte

2026-09-21 ~~Kontrast der Statusfarbe Taupe auf ihrem neuen Ton ungeprüft.~~
**Erledigt.** Gemessen auf der Statusmarke: hell 5,09:1, dunkel 7,16:1. Sie lag
im alten System bei 4,47:1 und durfte deshalb nur kurze Labels mit Icon tragen.
Die Einschränkung ist damit hinfällig; das Icon bleibt trotzdem, weil die
Unterscheidung nie allein über die Farbe laufen soll. Alle vier Statusarten
gemessen: erfolg 5,62/8,04, prüfen 5,09/7,16, fehler 5,63/6,21, neutral —/5,86.

2026-09-21 ~~Der Seitenkopf bricht bei schmaler Breite zusammen.~~ **Teilweise
erledigt.** Der Seitenkopf setzt Überschrift und Aktion jetzt untereinander,
solange der Platz nicht reicht, und erst ab Tablet nebeneinander. Damit trägt
er ab rund 760px.

**Der eigentliche Grund liegt woanders und bleibt offen:** die Leiste behält
ihre volle Breite auf jeder Fenstergröße, und der Inhalt daneben rückt
unbedingt um sie ein. Unterhalb von rund 700px bleibt für den Inhalt zu wenig
übrig — bei 420px steht die Überschrift senkrecht, Buchstabe für Buchstabe.
Das ist keine Folge dieser Entscheidung: `hauptnavigation.tsx` hält seit jeher
fest, was die Leiste auf dem Handy tut, sei bewusst offen. Eine Oberfläche mit
Glas macht es nur sichtbarer.

2026-09-21 ~~Ob das Glas auf schwächeren Geräten trägt, ist nicht gemessen.~~
**Teilweise erledigt.** Die Last ist kleiner als vermutet: vier Elemente mit
Weichzeichner auf der Objektseite, nicht neun. Die Zahl wächst mit den
Objekten. Was weiterhin **nicht** gemessen ist: Bildraten auf schwacher
Hardware. Dafür braucht es ein echtes Gerät, keine Messung im Entwicklungsrechner.

2026-09-23 ~~Die Leiste behält ihre volle Breite auf jeder Fenstergröße.~~
**Unterhalb von 600px erledigt**, siehe Folgen vom selben Tag. **Zwischen 600px
und rund 660px bleibt es eng:** dort steht die Leiste weiter fest links, und dem
Inhalt bleiben bei 600px 220px. Gemessen laufen dann drei Seiten seitlich
über — ein Beleg (654px), die Finanzen (613px) und die Finanzen eines Objekts
(615px); bei 768px keine. Ob die Kopfzeile bis zur Desktop-Breite gelten soll,
ist offen.
