# Designsystem

**Dieses Dokument ist die verbindliche Quelle für die Gestaltung.** Externe
Fassungen des Designsystems „Nebenkosten — Design System" — Spezimen, Briefing,
Entwürfe — sind Vorschau; im Konfliktfall gilt dieses Dokument. Es steht auch über
`docs/oberflaeche/ARBEITSWEISE.md`, der Datei, die vor dem Zusammenführen der
beiden Repositories `CLAUDE.md` hieß.

**Es lädt nicht von selbst.** Keine der geladenen Regeldateien importiert es;
`ARBEITSWEISE.md` erwähnt es nur im Fließtext. Wer an der Oberfläche arbeitet,
liest es zuerst von Hand. → ADR 0161

Die Spezimen liegen als vier Bildschirmfotos vor — Objekte, Belege, Abrechnung,
Einstellungen —, übergeben vom Projektinhaber am 2026-09-03. Sie zeigen die
Anwendung nach der Einrichtung; die Einrichtung selbst ist in Claude Design
entstanden und im Code abgenommen.

> **Seit dem 2026-09-29 gilt die Revolut-Richtung, und sie ersetzt das Glas.**
> Marineblau `#20273B` als Akzent, deckende Karten ohne Glas, ein Lichthof mit
> schrägen Streifen hinter der Seite, Knöpfe als Pillen mit Streifenmuster und
> je Seite eine Hauptzahl auf einer Karte im Marineblau-Verlauf. Was darunter
> über Glas, Schimmer und Schatten steht, ist Geschichte; der Abschnitt
> **Revolut-Richtung** unten sagt, was stattdessen gilt. → ADR 0225
>
> **Vom 2026-09-21 bis zum 2026-09-29 galt eine andere Gestaltungshaltung.** Die Abschnitte
> Farbe, Flächen, Typografie und Bewegung sind darauf umgeschrieben; der
> Abschnitt **Glas** unten ist neu. Was hier sonst noch steht — Layout,
> Zustände, Komponenten, Sprache — gilt unverändert weiter.
> → ADR 0153

**Die Referenz ist nicht mehr die Haltung der Modehäuser.** Bis zum 2026-09-21
stand hier: Farb-Zurückhaltung, hochwertige Typografie, viel Weißraum. Umgesetzt
war das in einer warmen Palette aus Beige-Braun und Taupe, Überschriften in
Versalien, undurchsichtigen Karten.

An ihre Stelle tritt eine Fintech-Haltung nach drei Vorbildern, die der
Projektinhaber am 2026-09-21 übergeben hat: **fast schwarzer Raum, genau ein
gesättigtes Leuchten, Flächen aus durchscheinendem Glas, gemischt und eng
gesetzte Schrift.** Zurückhaltung bleibt das Prinzip — sie liegt jetzt in der
Zahl der Farben, nicht in ihrer Sättigung.

Geschützte Markenelemente — Streifen, Monogramme, Illustrationen — sind nirgends
nachgebaut und dürfen es auch künftig nicht sein.

## Wo die Werte stehen

Alle Zahlenwerte — Hex-Codes, px, ms, Breakpoints — liegen **einmal** in
`app/globals.css` im `@theme`-Block. Dieses Dokument nennt die Regel und die
CSS-Variable, nie den Wert. Wer einen Wert ändert, ändert ihn zuerst hier, dann in
`globals.css`.

## Farbe

**Seit dem 2026-09-21 ist die Palette kühl.** Warm getönte Farben — Beige-Braun
als Rahmen, Taupe als Status — lesen sich auf Glas als Schmutz statt als Kante.
Und gedeckte Farben verschwinden hinter einer durchscheinenden Fläche ganz,
weil sie selbst schon halb Grau sind: das alte Marineblau `#20273B` war auf
einer Glaskarte nicht mehr zu sehen. → ADR 0153

| Rolle | Variable | Wofür |
|---|---|---|
| Fläche | `--color-grund` | der Grund, auf dem der Schimmer liegt |
| Text | `--color-text` | Fließtext, Überschriften, Zahlen |
| Akzent | `--color-navy` | Knöpfe, Links, Fokusrahmen, aktiver Zustand |
| Grün | `--color-green` | Statustext Erfolg |
| Rot | `--color-red` | Fehlertext, offene Zustände |
| Taupe | `--color-taupe` | Statustext „prüfen" — seit dem 2026-09-21 über AA, die alte Einschränkung auf kurze Labels mit Icon ist hinfällig |
| Neutral | `--color-beige` | **nie Text** — nur Rahmen und Flächen |

**Die Variable heißt weiter `--color-navy`, der Ton ist aber ein Indigo.** Der
Name ist die Rolle — die Farbe der Bedienung —, nicht mehr der Farbton. Umbenennen
hieße, jede Regel und jeden Baustein anzufassen, der ihn nennt; der Gewinn wäre
ein passenderer Name und sonst nichts.

**Die Kontraste sind gemessen, nicht gerechnet.** Am 2026-09-21 im Browser über
den tatsächlich gerenderten Flächen — also inklusive Glas und Schimmer, die eine
Rechnung auf dem Papier nicht erfasst. 29 Textstellen je Darstellung, **keine
unter der Schwelle**:

| | hell | dunkel |
|---|---|---|
| schwächste Textstelle (13px, nötig 4,5:1) | 5,06:1 | 6,25:1 |
| Statusmarke Erfolg | 5,62:1 | 8,04:1 |
| Statusmarke prüfen (Taupe) | 5,09:1 | 7,16:1 |
| Statusmarke Fehler | 5,63:1 | 6,21:1 |
| Statusmarke neutral | — | 5,86:1 |

Die alte Tabelle mit festen Verhältnissen je Farbe gibt es nicht mehr: auf Glas
zählt nicht die Farbe allein, sondern was hinter ihr liegt. **Wer einen Farbwert
ändert, misst neu.**

**Beim Messen ist eine Falle eingebaut.** Tailwind gibt die
Deckkraft-Schreibweise — `text-text/60` und Geschwister — als `color-mix` in
**oklab** aus. Weder `getComputedStyle` noch eine Leinwand lösen das nach rgb
auf; wer die oklab-Zahlen als RGB liest, bekommt Unsinn, der plausibel aussieht.
Ein erster Durchlauf am 2026-09-21 meldete so 5,64:1 in beiden Darstellungen.
Eine Messung braucht die Umrechnung oklab nach sRGB.

**Seit dem 2026-10-30 folgt die Darstellung ohne Wahl wieder dem Gerät.** Wer
nichts wählt, bekommt hell oder dunkel nach der Einstellung seines Geräts; eine
schon gespeicherte Wahl „Hell" oder „Dunkel" bleibt. Vom 2026-09-21 bis dahin
war Dunkel die Vorgabe (ADR 0154), weil die Oberfläche für Dunkel entworfen ist
— auf Hell ist dieselbe Gestaltung zurückhaltender, und das bleibt so.
→ ADR 0448, ersetzt ADR 0154

**Seit dem 2026-09-19 gibt es die Palette zweimal: hell und dunkel.** Die
Rollen und Variablen sind dieselben; nur die Werte wechseln, in `globals.css`
unter `:root[data-darstellung="dunkel"]`. Dunkel heißt nicht schwarz: der Grund
ist ein sehr dunkles, leicht bläuliches Grau, der Text ein warmes Weiß, und
Navy, Grün, Rot und Taupe werden heller, damit sie denselben Dienst tun (alle
über 8:1). Beige-Braun bleibt unverändert, ebenso die drei Tönungsstufen. Welche
Darstellung gilt, folgt dem Gerät und lässt sich unter „Einstellungen" je Gerät
umstellen; die Wahl liegt im Browser, nicht am Server. Ein Test verlangt für
jedes helle Farbtoken ein dunkles (`components/__tests__/dunkelmodus.test.ts`).
→ ADR 0133

**Seit dem 2026-09-21 ist der dunkle Grund fast schwarz** statt eines dunklen
Graus, und der Text kühl statt warm. Ein Grund mit Eigenhelligkeit nimmt dem
Glas die Tiefe: die Scheibe hellt auf, der Grund war schon hell, beide liegen
auf derselben Stufe. Warmes Weiß auf kaltem Grund liest sich außerdem als
Vergilbung. **Die dunkle Darstellung hat durchgehend die besseren Kontraste** —
sie ist nicht das Spiegelbild der hellen, sondern hat mehr Spielraum nach oben.
→ ADR 0153

- **Navy ist reiner Akzent: höchstens EIN Navy-Element pro Ansicht — der primäre
  Button, sonst nichts.** Zwei gefüllte Navy-Knöpfe auf einer Seite sind ein Fehler.
  - **Welcher Knopf der primäre ist, seit dem 2026-10-30:** der, der am
    wahrscheinlichsten geklickt wird. Er steht dort, wo die Maus davor war, bei
    einer Rückfrage direkt beim Auslöser. Zwei Ausnahmen stehen fest an ihrer
    Stelle: „Zurück", und bewusste Entscheidungen — Konto entfernen oder
    zurücksetzen, Abrechnung freigeben, Versand eintragen, Dokument entfernen.
    Auch diese tragen einen primären Button. Die Häufigkeit wird heute
    geschätzt, später gemessen. → ADR 0449
  - Die Zustandsanzeige der Formularelemente (Kontrollkästchen gesetzt, Radio
    gewählt, Switch an) ist ausgenommen — die Spezimen zeigen sie in Navy.
    - **Dazu zählt seit dem 2026-09-09 auch der Rahmen einer gewählten
      Auswahlkarte** (`Radio` mit `rahmen`, siehe „Auswahl als Karte" unten).
      Er ist dieselbe Aussage wie der gefüllte Punkt, nur größer: er sagt, was
      gewählt ist, und nicht, wo es weitergeht. Entscheidung des
      Projektinhabers; die Alternative wäre `--color-text` gewesen.
    - **Eine Abweichung, seit dem 2026-11-04: der Knopf „bezahlt“ im Fenster
      „Mieteingänge“ wird gesetzt grün, nicht Navy.** Ein runder Knopf mit
      Rahmen in `--color-beige`; gesetzt gefüllt `--color-green` mit Haken,
      `aria-pressed`. Grün sagt dort dasselbe wie die Marke „überwiesen“ in
      der Zeile daneben: die Miete ist da. Navy hätte nur gesagt, dass etwas
      gewählt ist. Die Regel gilt sonst unverändert; ein weiterer grüner
      Schaltknopf braucht dieselbe Begründung. Entscheidung des
      Projektinhabers, gestalterisch mitgetragen. → ADR 0458, Punkt 6,
      umgesetzt in `components/mieteingaenge-karte.tsx`
  - **Die Fortschrittsleiste trägt seit dem 2026-09-07 kein Navy mehr.** Die
    frühere benannte Ausnahme ist aufgehoben; die Regel „höchstens ein
    Navy-Element" gilt wieder ungebrochen. Die Leiste arbeitet mit Grün für
    Erledigtes und Textfarbe für den aktuellen Schritt — siehe „Der
    Schrittindikator" weiter unten. Entscheidung des Projektinhabers.
  - Die Hauptnavigation trägt **kein gefülltes** Navy. Bis zum 2026-09-19 kam
    ein 3px-Strich links in `--color-text` dazu, so wie die Spezimen es zeigen;
    er ist entfallen. → ADR 0131
    - **Seit dem 2026-09-21 markiert nicht mehr `--color-beige-08`.** Der aktive
      Punkt steht auf `glas-aktiv` und dem Schriftschnitt, Zeigen und Drücken
      tragen `--glas-navy-12` und `--glas-navy-20`. Eine Tönung von acht Prozent
      richtet auf einer durchscheinenden Leiste nichts mehr aus — das ist
      derselbe Grund, aus dem der Absatz „Flächen" den Bedienakzent für Zeigen,
      Drücken und Aktiv vorsieht. Die Regel „höchstens ein gefülltes
      Navy-Element" bleibt davon unberührt: eine Tönung ist keine Füllung.
      → ADR 0153, umgesetzt in `components/hauptnavigation.tsx`
    - **Sie hat seit dem 2026-09-30 sieben Punkte**: **Start**, Objekte,
      **Dokumente**, Abrechnungen, **Finanzen**, Einstellungen, **Hilfe**.
      „Dokumente" kam am 2026-09-20 dazu (ADR 0141) und trägt seit dem
      2026-09-30 auch die Rechnungen: eine Seite mit Schaltern oben, der
      Punkt „Belege" entfällt, seine Zahl steht jetzt neben „Dokumente".
      → ADR 0237. Die vier der
      Spezimen waren der Arbeitsweg; „Hilfe" kam am 2026-09-09 dazu und ist
      der Ausweg daraus, deshalb zuletzt und ohne Zähler. „Start" kam am
      2026-09-10 dazu und steht zuerst, weil die Anwendung dort aufgeht — er
      trägt das Tacho-Zeichen (`gauge`), das im Set schon für die Übersicht
      gezeichnet war. „Finanzen" kam am 2026-09-15 dazu und steht nach den
      Abrechnungen: er wertet aus, was die vier Punkte davor erfasst haben,
      und trägt das Säulen-Zeichen (`chart-column`). Alle vier Entscheidungen
      des Projektinhabers. Ein neunter Punkt geht denselben Weg: erst hier,
      dann im Code. → ADR 0082, ADR 0109, ADR 0141, ADR 0237
- **Warnung und Fehler liegen farbtonnah beieinander** — deshalb immer zusätzlich
  ein eigenes Icon (Dreieck gegen Kreuz), nie Unterscheidung allein über Farbe.
- **Transparenz nur als Tönung in genau drei Stufen: 8 / 16 / 32 %.** Ein anderer
  Wert ist ein Fehler. Variablen: `--color-beige-08/16/32`, dazu
  `--color-green-08`, `--color-taupe-08`, `--color-red-08` für Hinweisflächen.
  Dazu die Abdunklung `--color-abdunklung`. **Bis zum 2026-09-21 stand hier
  zusätzlich „Kein Weichzeichnen, keine Milchglasflächen".** Der Satz ist
  hinfällig: seit ADR 0153 ist jede Fläche der Anwendung eine durchscheinende
  Scheibe, siehe „Glas". Die drei Tönungsstufen gelten unverändert weiter — sie
  liegen jetzt auf Glas statt auf einer deckenden Fläche.
  Die Abdunklung deckt zwei Fälle: den Dialog und — seit dem
  2026-09-09 — den geführten Rundgang, der damit alles außer einem Bereich
  abdunkelt. Seit dem 2026-09-24 kommt ein dritter dazu: die
  Karten des Abschlusses, und dort mit Weichzeichner (siehe „Bewegung", ADR 0207).
- Rahmen und Trennlinien: `--color-beige`, dezent `--color-beige-32`.
  Zeilen-Hover: `--color-beige-08`.

## Revolut-Richtung

**Seit dem 2026-09-29, ersetzt die Abschnitte „Glas" und die Glas-Teile von
„Flächen" und „Schatten".** → ADR 0225

**Farbe.** Akzent `--color-navy` ist Marineblau `#20273B`, im Dunkeln das
helle Graublau `#AAB4D0` (für Links und Fokus auf Schwarz). Grund hell
`#F2F2F7`, dunkel `#000000`. Karten hell `#FFFFFF`, dunkel `#191C1F`.

**Karten.** Deckend, ohne Glas, ohne Rand, ohne Saum. `--radius-behaelter`
24 px, `--radius-bedien` 12 px. Hell ein zarter Schatten
(`--shadow-glas`), dunkel keiner. Die Variablen heißen weiter `--glas-*`; der
Name ist die Rolle, nicht das Material.

**Hauptzahl.** Die wichtigste Zahl einer Seite steht groß auf einer Karte im
Verlauf `--verlauf-held` (Marineblau in drei Stufen, heller Schein oben
rechts): Cashflow auf den Finanzen, Kaltmiete je Monat auf Objektkarte und
Objektseite. Darunter stehen die übrigen Werte als Liste wie Kontoumsätze
(`Umsatzliste`, `Umsatzzeile` in `components/umsatzliste.tsx`): rundes Zeichen
links, Name und Satz in der Mitte, Betrag rechts, „+" und „−" als Beschriftung.

**Hintergrund.** Ein Lichthof oben links mit fünf schrägen, nach unten
verblassenden Streifen (`components/dunkelgrund.tsx`, nach der Vorlage
„Elegant Dark Pattern"). Dunkel: grauer Hof auf Schwarz, Streifen `#6B7FBF`
bei 20 %. Hell: blaugrauer Hof `#D9DEEA`, Streifen Marineblau bei 10 %. Die
Werte stehen als `--schein-*` und `--dunkelgrund-streifen`. Kein Punktraster,
keine Datei von einem fremden Server.

**Knöpfe.** Pillen, einfarbig, ohne Muster. Eigene Farben, getrennt vom
Akzent:

| | hell | dunkel |
|---|---|---|
| Hauptknopf | `#20273B`, Schrift weiß | `#1A2031`, Schrift hell |
| Nebenknopf | Grau 8 %, Schrift dunkel | `#1A2031`, Schrift hell |

Zeigen: heller. Drücken: dunkler, 98 %. Bis zum 2026-09-30 trugen beide
Knöpfe ein Streifenmuster (`.knopf-muster`) und im Dunkeln war der
Hauptknopf hell; der Projektinhaber wollte sie wieder schlicht.

**Leiste und Umschalter.** Die Leiste ist eine gerundete Fläche mit feiner
Linie `--leiste-rand`, 12 px vom Fensterrand, leicht durchscheinend für den
Schein dahinter. Der aktive Punkt und der aktive Reiter sind eine Pille.

## Glas

**Bis zum 2026-09-29. Ersetzt durch den Abschnitt „Revolut-Richtung" darüber
(ADR 0225); steht hier als Begründung der Variablennamen.**

**Jede Fläche der Anwendung ist eine durchscheinende Scheibe über einem
farbigen Schimmer.** Beides gehört zusammen: eine Milchglasscheibe vor einer
weißen Wand ist wieder eine weiße Wand. Ohne den Schimmer ist der
Weichzeichner wirkungslos.

**Die Scheibe trägt über ihre Kante, nicht über ihre Füllung.** In der dunklen
Darstellung ist sie zu rund 4 % gefüllt und hat eine deutliche helle Kante; eine
kräftig gefüllte Scheibe auf fast schwarzem Grund ist ein graues Rechteck. Dazu
kommt eine hellere Oberkante innen — sie ist das, was eine Scheibe von einem
Rechteck unterscheidet.

Drei Stufen, mehr nicht:

| Stufe | Variable | Wofür |
|---|---|---|
| Karte | `--glas-flaeche` | Karten, Hinweise, Tabellen |
| Leiste | `--glas-leiste` | die Hauptnavigation, dichter und stärker verwischt |
| zart | `--glas-zart` | Flächen **innerhalb** von Glas: Tabellenköpfe, Eingabefelder |

Die zarte Stufe bringt **keinen eigenen Weichzeichner** mit. Zweimal verwischen
macht das Bild schmutzig, nicht tiefer.

**Eine Scheibe schwebt, sie liegt nicht ein.** Seit dem 2026-09-21, nach einem
Vorbild des Projektinhabers. Vier Dinge zusammen machen das aus, einzeln keines:

1. **Weiter Radius** — `--radius-behaelter` ist 20px statt 12px. Auf einer
   schwebenden Scheibe liest sich eine enge Ecke als ausgeschnitten, eine weite
   als gefertigt. Bedienelemente bleiben bei 8px.
2. **Lichtsaum innen** — ein heller Strich an der oberen Innenkante,
   `--glas-saum`, und ein dunkler an der unteren, `--glas-saum-unten`. Das ist
   die Dicke der Scheibe: Licht fällt von oben ein, oben leuchtet es, unten
   liegt Eigenschatten. Als `inset`-Schatten, nicht als Pseudo-Element — bei
   20px Radius läuft eine gerade Linie sichtbar in die Rundung.
3. **Geschichteter Schatten** — drei Lagen: eine harte Kontaktlinie, eine
   mittlere für die Form, eine weite für den Abstand zum Grund. Ein einzelner
   Radius sieht aus wie aufgeklebt.
4. **Farbe dahinter** — ohne sie ist auch die beste Kante flach. Der Schimmer
   trägt deshalb eine Wolke hinter dem mittleren Drittel, dort wo die Karten
   stehen; vorher war der Grund genau dort fast schwarz.

**Schwebende Ebenen sind die Ausnahme: sie decken.** Infotext, Dialog und Toast
tragen `--glas-schwebend` und sind fast undurchsichtig. Was vom Glas bleibt, ist
der Weichzeichner dahinter und die Kante; die Durchsicht ist es nicht.

Der Grund ist kein Geschmack: Eine Scheibe im Fluss der Seite darf
durchscheinen — hinter ihr liegt Grund. Eine Ebene, die sich **über Text legt**,
muss diesen Text verdecken, sonst liest man beides übereinander und keines von
beidem. Am 2026-09-21 stand der Infotext auf der zarten Stufe, also zu drei
Prozent gefüllt; der Projektinhaber hat gemeldet, man könne ihn „fast nicht
lesen".

**Karten tragen kein `contain`.** Bis zum 2026-09-21 stand an `.glas` ein
`contain: layout style paint`, um die Neuberechnung des Weichzeichners zu
begrenzen. Der Preis war zu hoch: `paint` beschneidet Kinder an der Kartenkante
— ein Infotext, der unten aus einer kleinen Karte ragt, wird abgeschnitten — und
`layout` macht die Karte zum Stapelkontext, aus dem kein `z-index` mehr
herauskommt. Die **Leiste** behält es: aus ihr muss nichts herausragen.

**Der Weichzeichner steht als Tailwind-Utility am Baustein**, nicht bei den
übrigen Glaswerten in `globals.css`. Von Hand geschriebenes `backdrop-filter`
überlebt die Übersetzung durch Lightning CSS nicht. Wer die Weite ändert, ändert
sie an jedem Träger.

**Der Schimmer ist ein Leuchten, nicht mehrere.** Er steht und wandert nicht.

## Flächen

Keine Bilder, keine Illustrationen, keine Texturen, keine Muster, keine Verläufe.
Weißraum, Typografie und saubere Tabellen übernehmen die visuelle Führung.
Das gilt für Schmuck. **Das eingescannte Blatt des Vermieters ist Inhalt**, kein
Bild im Sinne dieser Regel: der Prüfbildschirm zeigt es neben den gelesenen
Werten, in einem Rahmen aus Beige-32 auf Beige-08 (ADR 0094). **Seit dem 2026-09-21 ist die neutrale Tönung nicht mehr Beige-Braun, sondern
neutral** — warm getönte Linien lesen sich auf Glas als Schmutz, nicht als
Kante. Die Stufen 8/16/32 % bleiben, ebenso die **Statusfarben bei 8 %** in
Hinweisflächen. Zeigen, Drücken und der aktive Zustand tragen dagegen den
Bedienakzent, weil eine fast durchsichtige Tönung auf einer durchscheinenden
Fläche nichts mehr ausrichtet. → ADR 0153 Dunkle Flächen gibt es nur beim Toast
— in der hellen Darstellung; in der dunklen ist der Grund selbst dunkel, und
dieselben Tönungen liegen darauf (ADR 0133). Das eingescannte Blatt bleibt in
beiden Darstellungen, was es ist: Papier, nicht invertiert.

**Der Grund der Einrichtung ist Beige-08, die Karten darauf sind weiß.** Seit
dem 2026-09-19, auf Rückmeldung des Projektinhabers: vorher waren Grund und
Karte beide weiß, und zwischen ihnen lag nur die Haarlinie — Karte, Seite und
Fußzeile lasen sich als eine Fläche, die Blöcke grenzten sich nicht ab. Schatten
sind keine Antwort (siehe unten); Tiefe entsteht über die Fläche, wie es der
Absatz zur Ablagefläche seit dem 2026-09-07 sagt. Die Anwendung hinter der
Anmeldung ist davon **nicht** berührt — dort steht eine Navigation neben dem
Inhalt, und ob der Grund dort mitgeht, ist nicht entschieden.

**Seit dem 2026-09-21 gilt der Absatz darüber nicht mehr.** Die Einrichtung
steht nicht mehr auf `bg-beige-08`, sondern auf demselben Schimmer wie die
Anwendung; die Karten darauf sind Glas. Wer die Einrichtung durchlief und dann
ankam, wechselte vorher die Welt. Die offene Frage im Absatz darüber — ob der
Grund hinter der Anmeldung mitgeht — ist damit beantwortet: es ist derselbe
Raum. Umgesetzt in `components/seitenrahmen.tsx`. → ADR 0153

## Typografie

**Eine Schrift für alles: Inter.** Seit dem 2026-09-21; vorher Montserrat für
H1–H3. Montserrat ist eine geometrische Grotesk mit runden, weit gebauten
Formen. Inter ist für Bildschirm gezeichnet, läuft bei großen Graden enger und
bringt echte Tabellenziffern mit — was eine Anwendung braucht, in der Beträge
in Spalten fluchten. Nebeneffekt: eine Schriftdatei weniger im Netz.

Beide Variablen — `--font-ueberschrift` und `--font-text` — bestehen weiter und
zeigen auf dieselbe Schrift. So muss keine Regel umgeschrieben werden, und ein
späterer Wechsel zurück zu zwei Schriften hat seine Stelle schon. → ADR 0153

**Fünf feste Stufen, keine Zwischenwerte.**

| Stufe | Token (Größe / Zeilenhöhe / Laufweite) | Schnitt | Schreibung |
|---|---|---|---|
| H1 | `--text-h1` | 650 | gemischt, **eng** |
| H2 | `--text-h2` | 600 | gemischt, **eng** |
| H3 | `--text-h3` | 600 | gemischt, **eng** |
| Fließtext | `--text-fliess` | — | gemischt |
| Kleintext | `--text-klein` | — | gemischt, leicht gesperrt |

**Die Laufweite der Überschriften ist negativ.** Sie war gesperrt (+0,04em an
H2) — das ist die Einstellung, die gesetzte Versalien brauchen, damit sie nicht
verklumpen. Ohne Versalien ist sie falsch herum: bei großen Graden stehen
Buchstaben von sich aus zu weit auseinander, und erst eine negative Laufweite
macht eine Überschrift kompakt. Kleintext behält eine leichte Sperrung — unter
14px hilft sie.

Die drei Überschriftenstufen tragen `text-wrap: balance`: mehrzeilige
Überschriften brechen auf gleich lange Zeilen statt auf eine lange und ein
Restwort. **Nicht auf alles legen** — es kostet.

- Zahlen laufen mit `font-variant-numeric: tabular-nums`, damit Beträge in Spalten
  fluchten. Beträge immer **rechtsbündig**, Zahlenfelder rechtsbündig mit der
  Einheit dahinter.
- Fließtext schrumpft auf Mobile nie unter die Stufe `--text-fliess`.
- **Kein Title Case, kein VERSAL, kein Sperrsatz — auch nicht mehr in
  Überschriften.** Bis zum 2026-09-21 liefen H1 und H2 über
  `text-transform: uppercase`. Gesetzte Versalien lesen sich langsamer: das Auge
  erkennt Wörter an ihrer Silhouette, und die ist bei Versalien für jedes Wort
  dasselbe Rechteck. Die einzige verbliebene Ausnahme ist die Gruppenmarke über
  den Einstellungszeilen — Kleintext, gesperrt, als Marke und nicht als
  Überschrift. → ADR 0153
- **Wortmarke:** seit dem 2026-10-14 „TECTUM" unter einer flachen Dachlinie
  in Wortbreite (`components/wortmarke.tsx`, ADR 0366). Das Wort 17px, Schnitt
  600, gesperrt 0,28em, in `--color-text`; die Dachlinie 1,6px in
  `--wortmarke-dach` (hell `--dunkelgrund-streifen`, dunkel `--color-navy`).
  Darunter der Anzeigename des Vermieters in Kleintext. Davor: „Nebenkosten"
  als Schriftzug, kein Logo.
- **Die Gesamtsumme einer Abrechnung** steht in `--color-text`, groß und fett,
  mit nachgestelltem `EUR` — nicht in Navy. Navy bleibt „hier klicken".

## Abstände, Ecken, Ränder, Schatten

- Abstands-Skala, feste Werte: `--spacing-a1` bis `--spacing-a7`. 8px zwischen Icon
  und Text, 24px zwischen Zeilengruppen, 64px zwischen Seitenabschnitten.
- Eckenradius: `--radius-behaelter` für Container, Karten und Hinweisflächen,
  `--radius-bedien` für Buttons und Eingabefelder. **Seit dem 2026-09-15 sind
  beide gerundet** — 12 px für Behälter, 8 px für Bedienelemente; vorher 0 px
  und 2 px. Die Ecken sollen so wirken wie bei Notion, Claude oder ChatGPT:
  weich, aber keine Pille. Entscheidung des Projektinhabers. → ADR 0108
  - Die Werte stehen im `@theme`-Block und gelten für das ganze Frontend.
  - **Das Kontrollkästchen bleibt eckig** — kein Radius, auch kein kleiner.
    Es ist 18 px im Quadrat; schon mit 8 px ist es optisch ein Kreis und vom
    Radio-Punkt nicht mehr zu unterscheiden. Das Kästchen ist eckig und der
    Radio-Punkt rund, und daran erkennt der Nutzer „beliebig viele" gegen
    „eines davon". Das ist derselbe Gedanke wie beim Dreieck gegen das Kreuz
    bei Warnung und Fehler: die Form trägt die Unterscheidung mit, nie die
    Farbe allein. Ein dritter Radiuswert stand am 2026-09-15 kurz im Entwurf
    und ist verworfen worden; es bleibt bei zwei. Entscheidung des
    Projektinhabers.
    - Der Info-Knopf ist mit 20 px ähnlich klein und bleibt trotzdem bei
      `--radius-bedien`: sein Radius zeigt sich nur als Hover-Fläche hinter
      einem runden Zeichen, und er hat kein Gegenstück, mit dem man ihn
      verwechseln könnte.
  - **Ausgenommen sind die Fundstellen-Rahmen auf dem eingescannten Blatt**
    (`components/blattpruefer.tsx`). Sie bleiben bei 2 px: sie markieren eine
    Stelle auf einem Dokument und sind kein Bedienelement. Entscheidung des
    Projektinhabers vom 2026-09-15.
- Ränder sind **Haarlinien (1px)** in `--color-beige` bzw. `--color-beige-32`.
- Statusstrich in Tabellenzeilen: **3px links plus Icon** — nie eine vollflächig
  eingefärbte Zeile. In der Positionstabelle der Abrechnung markiert der Strich
  in `--color-text` die umlagefähigen Zeilen — eine Hervorhebung, kein Status,
  deshalb ohne Statusfarbe und ohne Icon.
  **Der Strich in der Tabelle ist die letzte Stelle, an der es ihn noch gibt**,
  und er steht nur da, weil er dort etwas trägt, das sonst niemand sagt. Überall
  sonst — Hinweiskasten, Erklärtext am Feld, Navigationspunkt, Dateiliste — ist
  er am 2026-09-19 entfallen. → ADR 0131, offener Punkt dort
- **Schatten: jede Glasfläche trägt einen, seit dem 2026-09-21.** Bis dahin
  stand hier „keine, außer schwebenden Ebenen; Karten haben nie Schatten,
  sondern eine Haarlinie". Das galt für undurchsichtige Karten, die sich über
  ihre Kante vom Grund absetzen. Eine Scheibe, die den Grund durchscheinen
  lässt, hat diese Kante nicht — ohne Tiefe liest sie sich als Schmutzfleck.
  → ADR 0153

  Zwei Werte: `--shadow-glas` im Ruhezustand, `--shadow-glas-hover` beim Zeigen.
  Beide sind sehr weich und aus zwei Lagen geschichtet. Schwebende Ebenen
  (Dialog, Toast und seit dem 2026-09-20 der Erklärtext hinter dem Info-Knopf,
  ADR 0135) tragen weiterhin `--shadow-schwebend`.
- **Ebenen.** Seit dem 2026-09-09 gibt es eine Stapelordnung, vorher keine.
  `--ebene-inhalt: 0`, `--ebene-rundgang: 100`. Zwischen den Stufen ist Luft für
  das, was noch kommt — Dialog und Toast gehören darüber. **Wer eine Ebene
  braucht, trägt sie hier ein, statt eine Zahl zu raten.** Der einzige
  verbliebene freie `z-index` im Baum steht in der alten Erfassungsmaske und
  gehört nicht dazu.
  Am 2026-09-07 für die Ablagefläche angefragt und verworfen: sie liegt in der
  Karte, nicht darüber. Tiefe entsteht dort über die Fläche (Beige 8 %) und den
  Kreis um das Symbol.

## Layout

- Mobile-first. Breakpoints `--breakpoint-tablet` und `--breakpoint-desktop`.
- Inhaltsbreite höchstens `--breite-inhalt`.
- Hauptnavigation `--breite-navigation` breit, links, fest stehend, Haarlinie
  rechts. **Seit dem 2026-11-04 zuerst so breit wie ihr längstes Wort mit
  etwas Reserve, heute 184 px; mit dem Griff an der Kante bis 420 px breiter
  zu ziehen** (ADR 0461, ersetzt 0459; vorher Vorgabe 260 px, verstellbar
  von 210 bis 420). **Sieben Punkte:** Start · Objekte · Dokumente · Abrechnungen ·
  Finanzen · Einstellungen · Hilfe. Die Spezimen vom 2026-09-03 zeigen vier
  davon, damals mit „Belege", das seit ADR 0237 in „Dokumente" aufgeht; die
  Begründung der übrigen steht oben unter „Farbe". Neben Dokumente steht die
  Zahl der zu prüfenden Rechnungen in Kleintext.
  - **Unterhalb von `--breakpoint-tablet` steht die Leiste nicht neben dem
    Inhalt, seit dem 2026-09-23.** Oben steht eine Kopfzeile: Wortmarke links,
    Menüknopf rechts (`Iconknopf`, Zeichen `IconMenue`, `--groesse-klick`), als
    Scheibe mit `--glas-leiste` und derselben Kante wie die Leiste, `a3` von
    den Fensterkanten, `--leiste-luft` von oben; sie steht beim Scrollen
    still. Der Menüknopf lässt die Leiste von links über die Seite fahren,
    dahinter `--color-abdunklung`. Die Leiste ist dort höchstens so breit wie
    das Fenster abzüglich zweimal `--leiste-luft` und hat keinen Griff zum
    Verstellen. Sie schließt über „Menü schließen" (Kreuz neben der
    Wortmarke), Escape, einen Druck auf die Abdunklung und die Wahl eines
    Punkts. Beim Öffnen steht der Fokus auf „Menü schließen", beim Schließen
    wieder auf dem Menüknopf. Bewegung `--uebergang`, `--kurve`.
  - Der Seitenrand ist unterhalb von `--breakpoint-tablet` `a3` (16 px) zu den
    Seiten und `a4` oben und unten, darüber `a6`.
  - Die Ebenen: Leiste `--ebene-leiste`, Kopfzeile und Abdunklung eine Stufe
    darunter. → ADR 0153, Folgen vom 2026-09-23
- **Seitenkopf:** H1, darunter die Eckdaten der Seite in Kleintext, rechts oben
  genau eine Aktion — die Hauptaktion der Seite. Eine Rückfrage trägt ihren
  eigenen primären Button neben dem Auslöser (seit dem 2026-10-30, ADR 0449).
- **Einstellungen sind eine Liste von Bereichen, seit dem 2026-09-19.** Die
  Übersicht `/einstellungen` zeigt drei Gruppen mit kleiner Überschrift
  (Persönliche Daten · Anwendung · Abrechnung), darin eine Karte mit einer
  Zeile je Bereich: links
  ein Zeichen auf Beige-08, der Name, rechts in Kleintext bei 60 % ein kurzer
  Wert, dann der Pfeil; die ganze Zeile ist der Verweis, und sie bleibt eine
  Zeile. Jeder Bereich ist eine eigene Seite
  `/einstellungen/<bereich>` mit dem Verweis „Zu den Einstellungen", H1 und
  Inhalt in Formularbreite. Ein neuer Bereich ist eine neue Zeile und eine neue
  Seite, keine weitere Karte auf der Übersicht. Das Muster sind die
  Einstellungen von Apple und Instagram; Entscheidung des Projektinhabers.
  → ADR 0134
- **Die Seite hat eine linke Kante, und die Überschriften stehen darauf.** H1,
  Unterzeile, jede Abschnittsüberschrift und der Rahmen jeder Karte beginnen
  auf derselben Linie. Eingerückt ist nur, was **in** einer Karte steht, und
  zwar um deren Innenabstand.
  - Daraus folgt: **eine Überschrift, die einen Abschnitt der Seite benennt,
    steht über ihrer Karte, nicht darin** — „Was noch fehlt", „Häufige
    Fragen", „Bankverbindungen". Gehört eine Aktion dazu, steht sie in
    derselben Zeile rechts neben der Überschrift, ebenfalls über der Karte.
    Der Aufbau ist `section` › `h3` › `Karte`, Abstände `a6` über dem
    Abschnitt und `a3` zwischen Überschrift und Karte.
  - **Eine Überschrift, die den Inhalt der Karte benennt, steht darin** — der
    Name eines Hauses auf seiner Objektkarte, der Name eines Mieters auf
    seiner Prüfkarte, der Leertext „Noch kein Objekt angelegt". Diese Karte
    ist das Ding selbst und nicht die Fläche unter einem Abschnitt.
  - Die Startseite hat es von Anfang an so gemacht, Hilfe, Einstellungen und
    das Objektdetail stellten die Überschrift in die Karte. Damit stand sie
    um den Innenabstand weiter rechts als die H1 darüber, und die Seite
    verlor ihre Kante. Am 2026-09-15 vereinheitlicht, Entscheidung des
    Projektinhabers.
- **Steht in einer Zeile ein Knopf neben Text, sitzt der Text senkrecht in der
  Mitte.** Ein Standardknopf ist `--hoehe-standard` hoch, eine Textzeile rund
  22 px: oben ausgerichtet klebt die Schrift am oberen Rand, während der Knopf
  die Zeile nach unten aufzieht, und die Zeile wirkt schief. Betrifft
  `Hinweis` mit Aktion und jede eigene Zeile derselben Form. Ausgenommen ist
  das Statuszeichen innerhalb einer solchen Gruppe: es gehört neben die erste
  Textzeile und wandert bei mehrzeiligem Text nicht mit in die Mitte.
  Entscheidung des Projektinhabers vom 2026-09-15. → ADR 0108
- **Der Text neben einem Knopf behält mindestens 240 px.** Reicht die Breite
  nicht, rutscht der Knopf unter den Text, nach rechts (`ml-auto`), statt den
  Text auf ein Wort je Zeile zu drücken. Gilt im `Hinweis` mit Aktion (dort
  darf die Aktion selbst umbrechen, `max-w-full`) und im Angebot der
  Warteseite. In Listenzeilen mit Marke und Knopf („Gelesen, zu prüfen“)
  stehen beide unter Tablet-Breite unter dem Namen. Seit dem 2026-10-15, aus
  der Prüfung bei 375 px; geprüft nur am Quelltext
  (`components/__tests__/nachpruefung-lesen.test.ts`).
- Tabellen werden auf Mobile nicht horizontal scrollbar, sondern zu gestapelten
  Karten mit Label-Wert-Paaren.
- Maximale Zeilenlänge für Fließtext `--breite-lesetext`. Gilt nicht für Tabellen.
  **Und nicht für den Erklärtext hinter dem Info-Knopf** (`Infotext` in
  `components/feld.tsx`): der schwebt seit dem 2026-09-20 neben dem Knopf und
  ist höchstens 20rem breit, nie breiter als das Fenster abzüglich der Ränder
  (ADR 0135). Vom 2026-09-19 bis dahin stand er unter dem Feld und war so breit
  wie dieses — eine Messung (426 px gegen 614 px) hatte gezeigt, dass ein
  Kasten unter einem Feld, der schmaler ist als das Feld, wie ein Fehler
  aussieht. Ein Text, der schwebt, hat kein Feld, dessen Breite er annehmen
  könnte; die Frage hat sich damit erledigt.
- Klickflächen mindestens `--groesse-klick` im Quadrat, auch auf Mobile.

## Bewegung

Dauer `--uebergang` bzw. `--uebergang-druck`, Kurve `--kurve`. Kein Bounce, kein
Federn. **Antwort auf eine Handlung dauert nie länger als 120ms** — Hover,
Klick, Fokus, jeder Zustandswechsel.

**Der Wert war bis zum 2026-09-21 200ms.** Das war die Obergrenze und stand
überall als Regelwert; an einem Hover kommt die Antwort damit erst, wenn der
Zeiger schon steht. 120ms liegen an der Schwelle, an der eine Antwort als
sofort gilt. Die Kurve startet seither steiler und läuft weich aus — das ist
es, was schnell und trotzdem nicht ruckartig aussehen lässt. → ADR 0153

**Eine Karte antwortet mit Licht, nicht mit Bewegung.** Beim Zeigen wächst ihr
Schatten und ihre Kante wird heller; sie verschiebt sich nicht und wird nicht
größer. Ein Element, das seine Lage ändert, kostet den Setzer Arbeit und wirkt
billig.

**Es gibt keine Dauerbewegung.** Der Schimmer steht. Eine Fassung vom
2026-09-21 ließ ihn über 48 Sekunden wandern; der Projektinhaber hat das
verworfen — sie lief dauerhaft und ohne Anlass. Nur der Auftritt einer Seite darf länger
sein; er ist keine Antwort, sondern ein Auftakt, und trägt mit
`--auftritt-dauer` einen eigenen Wert.

- Hover: Farbe, `--uebergang`
- Klick: Zusammenziehen auf 98 %, `--uebergang-druck`
- Ein- und Ausblenden einer schwebenden Ebene: Opazität, `.einblenden`
- Etwas, das auf eine Handlung hin **an Ort und Stelle** erscheint, blendet
  ebenso ein, seit dem 2026-09-24: die Rückfrage beim Entfernen eines Blatts,
  eine mit „Weitere Kostenart" angefügte Zeile. Nur das Neue, nie alle Zeilen
  einer Liste, und nichts, was beim Tippen kommt und geht.
- Fortschritt: der Balken wird gestaucht (`scaleX`), nicht verbreitert, und
  folgt jedem Schritt mit `--uebergang`
- Auftritt einer Seite: Opazität und Verschiebung, siehe unten

### Eine Karte geht zu, mit Haken

Seit dem 2026-10-10 klappt eine Vertragskarte der Einrichtung nach der letzten
Antwort oder dem Übernehmen zu und zeigt an der Stelle des Blicks die Marke
„erledigt“ (Haken 14px in `--color-green` auf `--color-green-08`, 20px) mit
einem Satz: nach einer Antwort zuerst „Wird übernommen …“, nach der Antwort
des Servers „Übernommen – Ihre Antwort ist eingetragen.“ Der Haken erscheint sofort, wächst kurz auf das 1,6-Fache und setzt
sich: `haken-ploppt`, 480ms, `--kurve`, nur die Größe. Danach rollt
die Seite sanft zum nächsten offenen Vertrag. Bei reduzierter Bewegung steht
der Haken gleich da, und die Seite springt. Wunsch des Projektinhabers
(„ploppt“, unter einer Sekunde). Die Regel „Antwort auf eine Handlung dauert
nie länger als 120ms“ bleibt gewahrt: die Antwort ist der Haken selbst, und
der steht sofort da; die 480ms sind der Erfolgsmoment danach. → ADR 0333

### Der Auftritt einer Seite

**Seit dem 2026-09-15 steigen die obersten Blöcke einer Seite beim Öffnen um
`--auftritt-weg` von unten an ihren Platz**, nacheinander im Takt von
`--auftritt-takt`. Entscheidung des Projektinhabers. → ADR 0110, seit dem
2026-09-18 im Umfang erweitert durch ADR 0116

Das kehrt zwei Sätze um, die bis dahin hier standen: „Ein- und Ausblenden per
Opazität" als einzige zugelassene Bewegung, und „keine Bewegung über 200ms" für
alles. Beides gilt jetzt enger gefasst: die 200ms binden jede **Antwort auf
eine Handlung**, und Verschiebung ist neben Opazität zugelassen — aber nur
hier, nur beim Auftritt einer Seite.

| | Wert |
|---|---|
| Weg von unten | `--auftritt-weg` |
| Dauer je Block | `--auftritt-dauer` |
| Takt zwischen den Blöcken | `--auftritt-takt` |
| Höchstzahl versetzter Blöcke | 6, danach laufen alle gleichzeitig |
| Gesamtdauer im schlechtesten Fall | 620ms, bei drei Blöcken 440ms |

**Die Dauer trägt das Empfinden, nicht der Takt.** Eine Seite hat heute zwei
bis drei oberste Blöcke; ein längerer Takt verteilt die Bewegung dann nur auf
mehr Zeit, ohne dass die einzelne Bewegung ruhiger wird. Die erste Fassung vom
2026-09-15 lief mit 200ms je Block und war dem Projektinhaber zu schnell.
Wer den Auftritt später erneut verstellt, dreht deshalb zuerst an
`--auftritt-dauer`.

**Bewegt werden ausschließlich Opazität und Verschiebung.** Beides läuft auf der
Grafikkarte und erzwingt keine Neuberechnung des Layouts. Wer stattdessen Höhe,
Abstand oder Breite animiert, erzeugt genau das Ruckeln, das die Bewegung
vermeiden soll.

**Nur die obersten Blöcke einer Seite treten auf** — Kopf, Hinweis, Abschnitte.
Nicht die Zeilen einer Tabelle, nicht die Einträge einer Liste. Bei dreißig
Belegen liefe der Takt über eine Sekunde, und die Seite wirkt dann nicht
lebendig, sondern langsam.

**Der Auftritt gilt überall — seit dem 2026-09-18 auch in den Abläufen.**
Anwendung, Einrichtung, Abrechnungslauf, die eigenständigen Seiten und die alte
Erfassungsmaske treten gleich auf. Bis dahin war er auf die Anwendung begrenzt,
weil ein Schritt eine Fortsetzung sei und kein neuer Anfang; im Gebrauch las
sich der Unterschied nicht als Bedeutung, sondern als Lücke. Entscheidung des
Projektinhabers. → ADR 0116, ersetzt ADR 0110

**In der Einrichtung langsamer, seit dem 2026-09-24.** Dort trägt der Auftritt
`auftritt-langsam`: 700ms je Block, 32px Weg, 120ms Takt. Die Einrichtung ist
ein Ablauf, den man einmal geht, und jeder Schritt soll sich als neuer Auftakt
lesen. Wunsch des Projektinhabers („alles langsam von unten nach oben"). Die
Anwendung bleibt bei den Werten oben.

**Der feste Rahmen bewegt sich nicht.** Die Navigationsleiste steht still, und
in der Einrichtung stehen Wortmarke und Fortschrittsleiste still. Bewegt wird,
was die Seite selbst mitbringt — sonst wanderte bei jedem „Weiter" die Leiste,
die gerade sagen soll, wo man steht.

Umgesetzt ist das an den Rahmen, nicht in den Seiten: das Layout der Anwendung,
`components/seitenrahmen.tsx` für dreizehn der vierzehn Einrichtungsschritte,
und das Layout des Laufs. Liegt ein `auftritt` in einem `auftritt` — so beim
Lauf, der innerhalb der Anwendung sitzt —, bewegt nur die innere Ebene; das
regelt `.auftritt > .auftritt` in `globals.css`. Den früheren Ausschalter
`auftritt-aus` gibt es nicht mehr.

**Bei reduzierter Bewegung entfällt er ganz.** Das erledigt die Regel für
`prefers-reduced-motion` in `globals.css` — seit dem 2026-09-17 mit einer
Zeile mehr als vorher. Sie kürzte nur die **Dauer** einer Animation, nicht die
**Verzögerung** davor, und ein Block hält während seiner Verzögerung seinen
Anfangszustand fest: Deckkraft null. Der Auftritt war damit nicht abgeschaltet,
sondern zu einem Nacheinander von Sprüngen über 300ms geworden — für den, der
Bewegung abgestellt hat, das schlechtere von beidem. Seither wird auch die
Verzögerung gekürzt, und jede künftige Animation mit Versatz ist von allein
abgedeckt.

### Eine Karte geht, die nächste kommt

Seit dem 2026-09-24 ergänzt der Abschluss fehlende Angaben auf Karten
(`components/lueckenkarten.tsx`). Bestätigt fliegt eine Karte **um die volle
Fensterbreite nach links hinaus**, die nächste **von rechts in die Mitte**. Sie
soll wirklich gehen und nicht zur Seite rücken.

- **Dauer:** `--auftritt-dauer`, dieselbe Zeit, in der eine Seite auftritt.
- **Herein** mit `--kurve`: schnell am Anfang, weich am Ende — die Karte kommt an.
- **Hinaus** mit `--kurve-hinaus`, der umgekehrten Kurve: langsam am Anfang,
  schnell am Ende — die Karte zieht los. Mit `--kurve` schliche sie am Ende aus
  dem Fenster.
- **Nur Verschiebung und Deckkraft**, wie beim Auftritt.
- **Getauscht wird am Ende der Bewegung**, nicht nach einer festen Zeit. Bei
  reduzierter Bewegung dauert sie 0,01 ms, endet trotzdem, und der Tausch
  springt statt zu fliegen.

**Hinter den Karten verschwimmt der Abschluss** (`backdrop-blur-md` über
`--color-abdunklung`). Das ist der dritte Fall der Abdunklung neben Dialog und
Rundgang, und der erste mit Weichzeichner. Der Ort bleibt erkennbar, aber
nichts darauf ist in diesem Moment zu tun. Die Karte selbst ist eine
schwebende Ebene und deckt (`--glas-schwebend`, siehe „Glas"). → ADR 0207

## Formregeln

**Seit dem 2026-09-24 folgt jede Seite fünf Formregeln**, abgeleitet aus der
neu gestalteten Startseite. Entscheidung des Projektinhabers. → ADR 0211

| Regel | Form | Baustein |
|---|---|---|
| Hauptkarte | oben, eine Karte: Kleintext „Als Nächstes", H2, ein Satz Begründung in `lesetext`, genau ein primärer Knopf | `Hauptkarte` |
| Striche | je Schritt ein Strich, 4px hoch, 4px Abstand, voll gerundet. `--color-green` erledigt, `--color-text` aktuell, `--color-beige-32` offen. `aria-hidden`, die Zahl steht daneben im Text | `Striche` |
| Zeile als Verweis | ganze Zeile ist der Link, `--radius-bedien`, Zeigen `--glas-navy-12`, Drücken 99 %, rechts Pfeil 16px oder ein Verb in Navy mit Pfeil | `Verweiszeile` |
| Marke | 20px. Erledigt: Haken 14px in `--color-green` auf `--color-green-08`. Aktuell: 2px-Ring in `--color-text`, Punkt 8px. Offen: 1px-Ring `text/30`. Freiwillig: gestrichelt `text/40`. Folgen werden mit einer 1px-Linie `--color-beige-32` zwischen den Marken verbunden | `Marke`, `Schrittfolge` |
| Angefangenes vorn | laufende Arbeit steht über offener | — |

**Statusmarken bleiben, wo kein Weg dahintersteht.** Der Stand eines einzelnen
Belegs oder einer Abrechnung ist kein Schritt in einer Folge; dort bleibt die
Statusmarke. Wo dagegen Punkte einander folgen — Einrichtung, Abrechnungslauf,
Pflichtangaben —, trägt die Marke den Stand.

**Keine Hauptkarte ohne Handlung.** Eine Seite, auf der nichts zu tun ist,
bekommt keine leere Karte. Eine Hauptkarte ist kein Armaturenbrett (ADR 0082):
keine Kennzahlen, keine Summen darin.

## Zustände — Teil der Fertig-Definition

Jedes interaktive Element hat Hover, Fokus und Active **im Code**, bevor es fertig ist.

| Element | Hover | Fokus | Active |
|---|---|---|---|
| Button primär | `--color-navy-hover` | 2px Navy-Outline, 2px Abstand | `--color-navy-aktiv` + Skalierung 98 % |
| Button sekundär | Fläche `--color-beige-08`, Rahmen `--color-text` | wie oben | Fläche `--color-beige-16` + 98 % |
| Tabellenzeile | Fläche `--color-beige-08` | Outline innen | — |
| Eingabefeld | Rahmen `--color-text` — in Einrichtung und Abrechnungslauf die Ampel (siehe „Eine erfüllte Bedingung") | Rahmen Navy + **3px** Fokus-Ring | — |
| Eingabefeld nur lesen | **kein** Hover; Fläche `--color-beige-08`, Text voll lesbar | — | — |
| Switch an | Fläche `--color-navy-hover` | wie oben | — |
| Switch aus | Fläche `--color-beige-08` | wie oben | — |
| Link | Unterstreichung erscheint | Navy-Outline | — |
| Navigationspunkt | Fläche `--color-beige-08` | wie oben | Fläche `--color-beige-16` |
| Tab | Fläche `--color-beige-08` | wie oben | Fläche `--color-beige-16` |
| Deaktiviert | **kein** Hover, **kein** Zeigefinger | — | — |

Der aktive Navigationspunkt (`aria-current="page"`) trägt die Fläche
`--color-beige-08` und Schriftschnitt 500; die übrigen Punkte stehen in
`--color-text` bei 70 % und Schnitt 400. Der 3px-Strich links ist am
2026-09-19 entfallen. → ADR 0131

**Die Punkte sind seit dem 2026-09-15 von der Leistenkante eingerückt** — `a2`
auf beiden Seiten — und tragen `--radius-bedien`. Vorher liefen sie als Bänder
bis an die Kante. Ein Band, das die Kante berührt, hat dort keine Ecke, die
sich runden ließe; erst der Einzug macht den Punkt zu einer eigenen Fläche.
Der Innenabstand links rechnet den Einzug heraus, damit Icon und Wortmarke auf
derselben Linie stehen, 16 px vom Rand der Leiste — bis zum 2026-09-19 zusätzlich
die 3px des Strichs.
Entscheidung des Projektinhabers vom 2026-09-15. → ADR 0108

**Die Leiste selbst bleibt scharf.** Sie sitzt am Fensterrand und hat dort
keine sichtbare Ecke; gerundet würde sie wie eine schwebende Karte wirken und
nicht wie der feste Rand der Anwendung. Gerundet sind die Punkte darin, nicht
das, was sie trägt. Entscheidung des Projektinhabers vom 2026-09-15.
Der Switch ist in **beiden** Zuständen Navy — an: Navy gefüllt mit weißem
Knopf, aus: weiße Fläche mit Navy-Rahmen und Navy-Knopf. Entscheidung des
Projektinhabers vom 2026-09-03; das Spezimen Einstellungen zeigt den
Aus-Zustand in Beige. Die Ausnahme für Formularzustände deckt das.

Der aktive Tab (`aria-selected`) trägt Schnitt 500 und einen 2px-Strich in
`--color-text` auf der Haarlinie der Tab-Zeile; die übrigen stehen bei 60 %.

Buttongrößen: `--hoehe-klein` · `--hoehe-standard` · `--hoehe-gross`.

**Pflichtfelder** tragen ein Sternchen hinter der Beschriftung (` *`, Textfarbe,
kein Rot, kein Navy) und `aria-required`. Pflicht heißt: ohne dieses Feld geht es
nicht weiter. Was erst die Abrechnung braucht, bekommt kein Sternchen — das nennt
der Schritt „Prüfen" als Hindernis. Zusätze wie „(erforderlich)" oder „(optional)"
in Beschriftungen entfallen damit. Entscheidung des Projektinhabers vom 2026-09-06.

**Wann ein Fehler erscheint:** erst wenn der Nutzer das Feld verlassen hat
(`onBlur`) oder den Knopf gedrückt hat — nie beim Laden. Ein Formular, das beim
Öffnen schon rot ist oder vorab aufzählt, was alles Pflicht ist, weist zurecht,
bevor jemand etwas getan hat. Daraus folgt, dass der primäre Knopf **nicht**
gesperrt sein darf: ohne Druck gäbe es den Zeitpunkt „beim Absenden" nie. Wer
drückt und etwas vergessen hat, bekommt den Fokus auf das erste offene Feld.
Die generische Legende `* Pflichtfeld` (`Pflichthinweis`) ist damit auf Schritt 1
entfallen; auf den übrigen Formularen steht sie noch. Entscheidung des
Projektinhabers vom 2026-09-07.

**Verweise in Einwilligungstexten stehen inline** — „Ich akzeptiere die
*Allgemeinen Geschäftsbedingungen*." mit dem Verweis am Begriff selbst, statt
als eigene Zeile darunter. Das kehrt die frühere Setzung „eigenständige Verweise,
keine Verweise im Fließtext" für diesen einen Fall um: zwei gleich aussehende
Verweise nebeneinander lasen sich als Knopfpaar, und der Leser musste den Begriff
im Satz mit dem Verweis darunter zusammenbringen. Die 44px-Klickfläche entfällt
dort bewusst. Liegt der Verweis im Label eines Kontrollkästchens, hält er den
Klick an (`stopPropagation`), sonst schaltet er das Kästchen um. Entscheidung des
Projektinhabers vom 2026-09-07.

**Zahlenfelder nehmen keine Buchstaben an.** Ein Feld mit `inputMode="numeric"`
lässt nur Ziffern durch, `decimal` zusätzlich Komma und Punkt — deutsche Beträge
führen beides („1.240,00"). Gefiltert wird in `Feld` selbst, gilt also überall.
Bewusst **nicht** `type="number"`: das erwartet den Punkt als Dezimaltrennzeichen
und verwirft „72,50", und die Pfeilchen ergeben bei einer Wohnfläche keinen Sinn.
Entscheidung des Projektinhabers vom 2026-09-07.

**Fehlende Pflichtangaben werden angesprungen.** Wer auf Weiter drückt und etwas
vergessen hat, bekommt das erste offene Feld rot, aufgeklappt, in die Mitte
gescrollt und fokussiert. Der Sprung läuft im Effekt **nach** dem Render: davor
gibt es das Feld noch nicht, und ein vorher gesetzter Fokus geht beim Neuzeichnen
verloren. Siehe auch die Regel zum nicht gesperrten Knopf weiter oben.

**Der Schrittindikator** (`components/fortschritt.tsx`) trägt beide Abläufe —
die fünf Schritte der Einrichtung und die vier des Abrechnungslaufs — in
identischem Aussehen. Kreise von 32px, darunter das Label, dazwischen eine
**gestrichelte** Linie (`border-dashed`), nie durchgezogen.

| Zustand | Kreis | Inhalt | Label |
|---|---|---|---|
| abgeschlossen | gefüllt `--color-green` | weißer Haken, keine Zahl | `--color-text` bei 70 %, Schnitt 400, **klickbar** |
| aktuell | weiß, Rahmen 2px `--color-text` | Zahl in `--color-text` | `--color-text`, Schnitt 500 — das einzige hervorgehobene Label |
| kommend | weiß, Rahmen 1px `--color-beige` | Zahl bei 40 % | `--color-text` bei 40 %, Schnitt 400 |

Die Verbindungslinie ist **durchgezogen**, 1px, `--color-beige` — über die
ganze Breite dieselbe. Sie wechselt ausdrücklich **nicht** mit dem Zustand der
Nachbarkreise: der Zustand steht in den Kreisen, die Linie verbindet nur.
(Eine gestrichelte Fassung stand kurz drin und ist am 2026-09-07 verworfen
worden.)

**Klickbar sind genau die abgeschlossenen Schritte.** Der aktuelle und alle
kommenden nicht: über den Indikator wird nicht vorgesprungen, ein Ablauf hat
eine Reihenfolge. Navigiert wird über echte Verweise, nicht über einen Rückruf
— ein Link ist mit der Tastatur erreichbar, lässt sich in einem neuen Tab
öffnen und wird vom Vorlesegerät als Ziel angesagt.

Die 40 % für kommende Schritte liegen unter der Kontrastschwelle für Fließtext.
Vertretbar, weil Zahl und Label dasselbe sagen und der Zustand zusätzlich über
Rahmen und Füllung erkennbar ist — nie über Farbe allein. Entscheidung des
Projektinhabers vom 2026-09-07.

**Eine Feldbeschriftung läuft immer auf einer Zeile.** Bricht sie um, ist die
Spalte zu schmal oder der Text zu lang — beides wird behoben, nicht hingenommen:
umbrechende Beschriftungen schieben ihre Felder auf verschiedene Höhen und die
Zeile wirkt schief. Praktische Folge: **eine Zeile mit Eingabefeldern trägt keine
Knöpfe als zusätzliche Spalte.** „Entfernen" steht unter den Feldern, nicht
daneben — als eigene Spalte nahm es den Feldern genau die Breite, die
„Betriebskosten je Monat" für eine Zeile braucht. Geprüft bei 780 und 1280 Pixeln
Fensterbreite. Entscheidung des Projektinhabers vom 2026-09-07.

**Wiederholte Eingaben erben vom Vorgänger.** Legt der Nutzer einen weiteren
gleichartigen Eintrag an (ein zweites Mietverhältnis), übernimmt der neue die
Werte des letzten, die sich erfahrungsgemäß wiederholen — Stichtage, Beginn,
Personenzahl. **Nicht** übernommen werden Namen und Beträge: die gehören zu einer
Person und einem Vertrag, und ein stehengebliebener fremder Name ist schlimmer
als ein leeres Feld. Entscheidung des Projektinhabers vom 2026-09-07.

**Der Info-Knopf** (`Infoknopf` in `components/feld.tsx`, über `info` an einem
Feld) erklärt ein Feld, dessen Zweck sich nicht aus der Beschriftung ergibt.
Bewusst ein **Knopf mit Text**, kein Hover-Tooltip: auf einem
Tastfeld gibt es kein Hover, mit der Tastatur wäre ein Hover-Tooltip nicht
erreichbar, und eine Erklärung, die beim Weggehen der Maus verschwindet, kann
man nicht in Ruhe lesen. Entscheidung des Projektinhabers vom 2026-09-07.
**Seit dem 2026-09-20 schwebt der Text** neben dem Knopf über der Seite, statt
unter dem Feld aufzuklappen und alles darunter zu verschieben: Grund, Haarlinie,
Behälter-Radius und `--shadow-schwebend` auf der Ebene `--ebene-schwebend`.
`Escape` und ein Klick daneben schließen ihn, und es ist immer nur einer offen.
Bis dahin stand er in Beige 8 % unter dem Feld, seit dem 2026-09-19 ohne Strich
links (ADR 0131). Entscheidung des Projektinhabers. → ADR 0135

**Unter einer Seitenüberschrift steht kein Erklärsatz.** Seit dem 2026-09-20
(ADR 0144) trägt der `Seitenrahmen` keine `einleitung` mehr — die Eigenschaft
ist weg, nicht nur ungenutzt, damit sie nicht zurückkommt. Wo etwas zu sagen
bleibt, nimmt er `info` und setzt den Info-Knopf neben die H1. Die
`unterzeile` am `Seitenkopf` der Anwendung bleibt: sie trägt Eckdaten
(„Wirtschaftsjahr 2025", eine Anschrift, „12 Rechnungen"), nicht eine
Erklärung.

**Eine erfüllte Bedingung darf das sagen.** Steht unter einem Feld eine Regel
als Hilfetext („Mindestens 10 Zeichen."), wird sie grün und bekommt einen
Haken, sobald sie erfüllt ist (`erfuellt` an `Feld`, seit dem 2026-09-22,
ADR 0160). Neben einem Fehler tritt sie zurück.

**Der Rahmen eines Feldes ist eine Ampel** — in der Einrichtung und im
Abrechnungslauf, seit dem 2026-09-24 (ADR 0208):

| Rahmen | heißt | wann |
|---|---|---|
| `--color-red` | passt nicht | ein Fehler steht darunter |
| `--color-taupe` | zu prüfen | aus einem Dokument gelesen, aber nicht klar |
| `--color-green` | passt | eingetragen und gültig, oder klar gelesen |
| `--color-text` (wie bisher) | noch nichts | leer, oder noch nicht gültig |

Rot vor Taupe vor Grün. **Grün erst, wenn es stimmt:** ein Feld mit Formregel
(Postleitzahl, E-Mail-Adresse, Passwort) bleibt neutral, bis die Regel erfüllt
ist — nie grün beim Tippen und rot nach „Weiter". Ein Feld nur zum Lesen bleibt
neutral. Außerhalb der beiden Abläufe gilt nur rot oder neutral.

Bis zum 2026-09-24 stand hier, die Passwortregel sei „die einzige Stelle, an
der ein Formular etwas Positives meldet", und ohne Hilfetext gebe es „nichts zu
bestätigen". Beides gilt nicht mehr: der Projektinhaber will ausdrücklich eine
Belohnung für jede passende Eingabe.

Grün kommt ohne Symbol aus, obwohl Bedeutung sonst nie an der Farbe allein
hängt: Rot trägt einen Satz, Taupe eine Marke, und Grün verlangt nichts. Wer die
Farbe nicht unterscheidet, erkennt ein passendes Feld daran, dass nichts
darunter steht.

**Erklärungen stehen hinter einem Knopf, nie offen auf der Seite.** Ein Text,
der erklärt, wozu ein Feld dient oder was mit einer Angabe geschieht, steht
hinter dem Info-Knopf (`info` an `Feld`, `Liste`, `Abschnitt`, `Radiogruppe`
und `Ueberschrift`; die `Infozeile` für Kurzüberschriften ohne H3) oder — wenn
er länger ist oder einen Verweis enthält — in einem Aufklapper.
`<Hinweis art="neutral">` als dauerhaft offener Erklärkasten gibt es nicht.
Entscheidung des Projektinhabers nach dem eigenen Durchgang am 2026-09-14:
Erklärungen, die jeder liest, kosten alle Zeit, die nur manche brauchen.

**Die Regel gilt für die ganze Oberfläche, nicht für einen Bereich.** Sie stand
vom 2026-09-14 bis zum 2026-09-15 als Regel „im ganzen Einrichtungsflow", und
genau so ist sie gelaufen: der Abrechnungslauf wurde danach gebaut, ohne dass
sie ihn erreichte, und trug wieder Einleitungsabsätze unter jeder Überschrift.
Eine Regel, die einen Bereich nennt, gilt für den nächsten Bereich nicht. Der
Geltungsbereich heißt deshalb `app/` und `components/`, mit den Ausnahmen unten
und ohne weitere.

**Kein erfundener Anlass.** Ein Info-Knopf hängt an einem Feld oder an einer
Überschrift, die ohnehin dasteht. Eine Frage zu erfinden, nur um eine Erklärung
unterzubringen, macht aus einer Arbeitsseite ein FAQ, und der Vermieter liest
eine Frage, die er nie gestellt hat. Seit dem 2026-09-18, nach dem Durchgang des
Projektinhabers: damals standen neun solcher Aufklapper im Produkt, von „Wofür
ist dieses Konto?" bis „Was bedeutet die Zahl zur Gegenrechnung?". Sie sind
entweder an eine vorhandene Überschrift gewandert oder ganz weggefallen.

Der Baustein `Aufklapper` bleibt, aber nur dort, wo die Frage echt ist: auf der
Hilfeseite, wo der Nutzer sie stellt. Geprüft von
`components/__tests__/erklaerungen.test.ts`.

**Kein Hover-Tooltip.** `title` an einem Icon ist keine Umsetzung dieser Regel:
auf einem Tastfeld gibt es kein Hover, und mit der Tastatur ist der Text nicht
erreichbar. Es ist immer der `Infoknopf` mit `aria-expanded` und `aria-controls`.
**Seit dem 2026-09-19 öffnet der Infoknopf sich zusätzlich beim Schweben** der
Maus (Wunsch des Projektinhabers) und schließt beim Weggehen — außer er wurde
angeklickt, dann bleibt der Text stehen. Das Schweben ist eine Abkürzung für
die Maus, nicht der Weg: Tastfeld und Tastatur haben weiterhin den Knopf. Dass
der Text dabei schwebt und nicht mehr das Formular verschiebt, ist seit dem
2026-09-20 so (ADR 0135); ein Popover mit Kennung, auf die das Feld zeigt, ist
kein Tooltip.

**Geprüft wird das von `components/__tests__/erklaerungen.test.ts`**, seit dem
2026-09-15 und nur in seinem formalen Teil: auf eine Überschrift folgt kein
grauer Absatz. Die Ausnahmen stehen dort als Liste mit Begründung, und die
Liste ist selbst geprüft — ein Eintrag, der auf nichts mehr zutrifft, macht den
Lauf rot. Damit das überhaupt möglich war, sammelt `vitest.config.ts` seit
demselben Tag auch aus `components/` und `app/`; vorher nur aus `tests/` und
`lib/`, und ein Test der Oberfläche wäre dort nicht gelaufen.

### Was sichtbar bleibt

Nichts davon ist eine Erklärung, deshalb steht es offen:

- **Zustand.** Leertexte wie „Keine Datei hochgeladen", Fehler, Ladezeilen,
  Zähler, Statusmarken, der Grund an einem gesperrten Knopf.
- **Untertitel an Radio-Optionen** („Mit der Lage von oben"). Sie
  gehören zum Optionslabel und sind kürzer als ein Knopf. Ein Untertitel
  wertet nicht: „der häufigste Fall" am Abrechnungsprinzip ist am
  2026-10-13 entfallen (#1044).
- **Zeilen in der Ablagefläche**, siehe unten.
- **Aussagen über die Daten, die daneben stehen.** Der Kasten
  „Beispielrechnung" im Lauf sagt, dass die Zahlen nicht die des Vermieters
  sind. Hinter einem Knopf ließe er ihn fremde Beträge für seine halten.
- **Inhalt des Dokuments.** Was in der Vorschau im Schritt Abschluss steht,
  geht so an den Mieter, etwa der Satz zur Belegeinsicht. Das ist kein Text
  über die Software, sondern der Text der Abrechnung.
- **Der Katalogvorschlag am Umlageschlüssel.** ADR 0097 verlangt ihn
  ausdrücklich als „sichtbaren Hinweis", der übernommen werden muss. Hinter
  einem Knopf wäre er keiner mehr.
- **Die Herkunftszeile an einer vorbelegten Praxiszeile.** Ebenfalls ADR 0097:
  Vorbelegen ist nur erlaubt, solange Herkunft, Datum und der Weg zum Beleg
  danebenstehen. Sie sind die Bedingung, nicht die Erklärung.

Eine Datei steht ganz außerhalb: **`app/erfassung.tsx`**, die alte
Erfassungsmaske aus ADR 0019. Sie führt achtundvierzig Hilfetexte an einem
eigenen, lokalen `Feld` und rechnet im Browser, was die Oberfläche sonst nie
tut. Sie hier mitzuziehen hieße, einen Bildschirm umzubauen, der nicht in der
Hauptnavigation steht und dessen Zukunft offen ist. Wer sie behält, zieht die
Regel nach; wer sie entfernt, erledigt den Punkt mit.

Der `hilfe`-Absatz unter einem Feld ist damit nur noch für Zustandsangaben da,
nicht für Erklärungen.

Der aufgeklappte Text steht **unter** dem Eingabefeld, nicht zwischen
Beschriftung und Feld: sonst rutscht das Feld beim Aufklappen nach unten,
während das Nachbarfeld derselben Zeile oben bleibt. Die Beschriftungszeile
jedes Feldes ist 20px hoch, ob mit oder ohne Info-Knopf, damit Felder einer
Zeile ohne `items-end` fluchten.

Ein Hilfetext, der nur wiederholt, was die Beschriftung schon sagt
(„Privatperson — Einzeleigentümer"), kostet Lesezeit ohne Gegenwert. Ein
Hilfetext, der eine Absicht nennt, die der Nutzer nicht erwartet („nur für
Rückfragen zu Ihrer Abrechnung"), wirft die Frage erst auf, die er beruhigen
soll. Beides ist am 2026-09-07 entfernt worden.

**Bündig heißt: die Schrift fluchtet, nicht der Kasten.** Ein Knopf mit
Innenabstand endet mit seiner Kante rechts von seiner Schrift — steht er unter
einer Werteliste, wirkt er eingerückt, obwohl sein Kasten bündig sitzt. Der
Ausgleich ist ein negativer Rand in Höhe des Innenabstands (`-mr-a4` beim
Standardknopf): der Kasten ragt ins Polster, die Schrift steht auf der Linie,
die Klickfläche bleibt unverändert. Bricht der Knopf in eine eigene Zeile um,
braucht er zusätzlich `ml-auto` — `justify-between` richtet ein einzelnes
Element in seiner Zeile nicht aus. Entscheidung des Projektinhabers vom
2026-09-07.

**Die Ablagefläche** (`Ablageflaeche` in `components/upload.tsx`) sieht überall
gleich aus — in der Einrichtung, bei der neuen Rechnung und beim neuen Objekt.

| Zustand | Fläche | Rahmen | Symbolkreis |
|---|---|---|---|
| ruhend | `--color-beige-16` | 2px gestrichelt `--color-beige` | weiß, Symbol in Navy |
| Zeiger darüber | weiß | 1px gestrichelt `--color-navy` | weiß, Symbol in Navy |
| Datei darüber | `--color-navy-08` | **2px durchgezogen** `--color-navy` | Navy gefüllt, Symbol weiß |

Ruhend Beige-16 und 2px seit dem 2026-09-14: mit 8 % und 1px hob sich die
Fläche im eigenen Durchgang des Projektinhabers kaum von der Karte ab. Kein
Muster und keine Schraffur — die Flächenregel oben gilt auch hier; die Tiefe
kommt aus der kräftigeren Tönung und dem dickeren Strich.

Navy erscheint hier als **Zustandsanzeige**, nicht als Dauerfarbe — dieselbe
Ausnahme wie bei Kontrollkästchen und Schaltern. Der primäre Knopf der Seite
behält damit sein Navy für sich. `--color-navy-08` ist am 2026-09-07 dazugekommen
und hält die Drei-Stufen-Regel ein.

Unter dem Symbol stehen höchstens drei Zeilen: was zu tun ist, ein Satz Hilfe,
die Formatliste in `--color-text` bei 50 %. Erklärungen darüber hinaus stehen
außerhalb der Fläche oder gar nicht.

**Der Aufklapper** (`Aufklapper` in `components/schale.tsx`) trägt **zwei**
Zeichen: vorne das Info-Zeichen wie an den Info-Knöpfen der Felder — hier steht
eine Erklärung —, hinten den Pfeil — sie klappt auf und zu. Zwei verschiedene
Aussagen, zwei Zeichen. Er stellt eine Frage und hält die Antwort eingeklappt
bereit — für Erklärungen, die zu lang für einen
Info-Knopf sind und zu selten gebraucht, um dauerhaft Platz zu nehmen. Ein Knopf
mit `aria-expanded`, kein `<details>`: das native Element bringt eigene Marker
mit, die sich nicht zu den übrigen Aufklappflächen fügen.

Dasselbe Muster tragen die neue Rechnung und das neue Objekt: erst das Angebot,
Unterlagen hochzuladen, darunter der Weg, selbst einzutragen, und erst danach
das Formular. Beim Ändern entfällt es — dort ist die Wahl längst getroffen.

Wo mehrere Dokumente in Frage kommen (Objekt), steht die Liste im Aufklapper;
wo es nur eines ist (Rechnung), reicht ein Satz. Und wo der Upload nicht selbst
weiterführt, steht an derselben Stelle **ein** Knopf für beide Fälle: „Ich trage
die Angaben selbst ein", solange nichts hochgeladen ist, sonst „Weiter zu den
Angaben". Zwei Knöpfe, die an dieselbe Stelle führen, sind einer zu viel.

Liegt etwas, ist „Weiter zu den Angaben" nicht mehr der zweite Weg, sondern der
einzige, und trägt deshalb den **Primärknopf** — dieselbe Regel wie in der
Fußzeile der Uploadseiten. Bis zum 2026-09-23 blieb er auch dann ein Textknopf
am Rand (Issue #332).

**Der zweite Weg ist immer ein Textknopf in `--color-text`** — nie ein gefüllter
Knopf und nie gedämpft. Nicht gefüllt, weil er an der Ablagefläche vorbeiführt
und nicht lauter sein soll als sie. Nicht gedämpft, weil er kein Nebenschauplatz
ist, sondern eine gleichwertige Wahl: „Ich gebe die Rechnung selbst ein", „Ich
trage die Angaben selbst ein", „Nein, ich gebe die Daten selbst ein", „Später
erledigen". Entscheidung des Projektinhabers vom 2026-09-07.

Vor einer Ja-Nein-Frage beantwortet er die Rückfrage, die sonst zum Nein führt:
„Welche Dokumente brauche ich?" steht auf der Upload-Entscheidung, weil niemand
zusagt, ohne zu wissen, was er heraussuchen muss. Entscheidung des
Projektinhabers vom 2026-09-07.

**Dieselbe Handlung gehört an eine Stelle.** Der Upload von Unterlagen lebt im
Schritt „Upload" und nirgends sonst; der Schritt „Objekt" hatte bis zum
2026-09-07 einen zweiten Kasten dafür und hat ihn nicht mehr. Zwei Wege zur
selben Sache im selben Ablauf lassen den Nutzer rätseln, ob sie dasselbe tun.

**Eine Entscheidung steht vor dem Ablauf, den sie auslöst — und der Ablauf
bleibt bis dahin unsichtbar.** Der Upload fragt zuerst, ob der Nutzer ihn
überhaupt will. Auf dieser Seite steht deshalb **keine** Teilschrittzeile: eine
Liste der kommenden Schritte nimmt die Antwort vorweg und lässt die Frage wie
eine Formalie aussehen. Die Zeile erscheint erst, wenn die Entscheidung gefallen
ist. Entscheidung des Projektinhabers vom 2026-09-07.

**Ein Hauptschritt kann eine zweite Ebene haben.** Der Upload trägt fünf
Teilschritte. Sie stehen als **Teilschrittzeile** (`components/upload.tsx`)
unter der Überschrift: reiner Text, Trenner `·`, erreichte Schritte als
Verweis, der aktuelle in Schnitt 500, kommende bei 40 % Deckkraft. Bewusst
**keine** zweite Fortschrittsleiste — zwei Leisten übereinander wetteifern um
denselben Blick, und die Navy-Ausnahme gilt für eine Leiste, nicht für zwei.

**Technische Selbstauskunft steht nicht im UI.** Keine Größengrenzen
(„höchstens 25 MB"), keine Zusicherungen zur Übertragung („verschlüsselt",
„die Ablage ist privat"). Eine Grenze ist keine Handlungsanweisung, und wer
sie reißt, erfährt es im Moment des Uploads mit einem Satz. Ein Hinweis auf
Verschlüsselung bringt den Gedanken erst auf, sie könnte fehlen. Nüchterne
Aussagen über das, was die Software **tut** oder **nicht kann** — etwa „Zahlungen
können nicht ausgelöst werden" — bleiben davon unberührt. Entscheidung des
Projektinhabers vom 2026-09-07.

**Die Kopfzeile führt keine Schrittzahl.** „Schritt 1 von 6" stand bis zum
2026-09-07 rechts neben der Wortmarke und sagte dasselbe wie die Fortschrittsleiste
darunter. Dasselbe gilt für die Unterzeile des Abrechnungslaufs. Entscheidung des
Projektinhabers.

## Komponenten

Nur diese Bausteine. Wer etwas braucht, das hier fehlt, ergänzt zuerst dieses
Dokument — nicht die Seite.

| Gruppe | Komponenten |
|---|---|
| core | Button, IconButton, Icon |
| forms | Input, Select, Checkbox, Radio, Switch |
| data | Card, DataTable, KeyValueList, StatusBadge, Tag, **Kennzahl**, **Diagramm** |
| feedback | Alert, Dialog, Toast, Tooltip, **Rundgang**, Leseprobleme |
| navigation | Tabs, SideNav, Teilschrittzeile |
| layout | Anwendungsrahmen, Seitenkopf, Positionstabelle, Objektformular, MietverhaeltnisseErfassung, Aufklapper, Ablagefläche, Blattpruefer, Vertragspruefung, Abrechnungspruefung, Praxisbestaetigung, Finanzkacheln, Finanzierungsformular, **Kaufbewertungsformular** |

Seit dem 2026-09-15 dazu, für den Bereich Finanzen (ADR 0109):

**Kennzahl** (`components/kennzahl.tsx`) ist die Kachel mit einer Zahl:
Beschriftung in Kleintext bei 60 %, darunter die Zahl in `--font-text` auf
der Stufe `--text-h2`, Schnitt 600, Tabellenziffern — dieselbe Setzung wie
die Gesamtsumme einer Abrechnung, in `--color-text`, nie in Navy. Darunter ein
Satz in Kleintext (Herkunft, Vergleichswert oder Zustand). Haarlinie
`--color-beige-32`, `--radius-behaelter`, kein eigener Hintergrund: eine
Kachelreihe in Beige-8 läse sich wie eine Hinweisfläche. Grün und Rot nur,
wo ein Vorzeichen eine Aussage ist (Cashflow, Fehlbetrag), sonst Textfarbe.
Die Erklärung der Kennzahl steht hinter dem Info-Knopf, wie an einem Feld.
`Kennzahlgitter` stellt so viele Kacheln je Zeile, wie bei mindestens 240 px
Breite hineinpassen: bei voller Inhaltsbreite vier, bei 1024 px
Fensterbreite zwei — und nie drei, weil vier Werte sich dann nicht
aufteilen. Die Beschriftung darf umbrechen; die Zahl soll es nicht.

**Diagramm** (`components/diagramme.tsx`) sind drei Formen als SVG aus dem
eigenen Baum, ohne Bibliothek (Regel 7, ADR 0005): `Monatsbalken` mit zwei
Säulen je Monat, `Bruecke` von der Kaltmiete zum Cashflow, `Restschuldverlauf`
als Fläche über die Jahre. Farben nur aus der Palette: `--color-text` für das,
was zählt (Ist, Startwert, Linie), `--color-beige` für das Soll und für das,
was abgeht, `--color-beige-16` für die Fläche unter der Linie, Grün und Rot
für ein Ergebnis mit Vorzeichen. Kein Navy, keine Verläufe, keine Schatten,
keine gerundeten Säulen. Hilfslinien und Achsenbeschriftung in Kleintext bei
60 % wie ein Tabellenkopf; die Legende als Text mit 10px-Quadrat darunter.
Jedes Diagramm ist ein `<figure>` mit unsichtbarer Tabelle: ein Vorlesegerät
liest Zahlen, keine Rechtecke.

Seit dem 2026-10-13 dazu drei Formen für die Bewertung vor dem Kauf
(ADR 0349), in derselben Datei und nach denselben Farbregeln:
`Jahressaeulen` sind eine Säule je Jahr um eine Nulllinie, Grün nach oben
für einen Überschuss und Rot nach unten für eine Zuzahlung. `Vermoegensverlauf`
zeigt den Wert des Objekts als Linie in `--color-text` und die Restschuld als
Fläche in `--color-beige-16` mit Linie in `--color-beige`. Dazwischen liegt
das Vermögen in `--color-green-08`. `Anteilsbalken` ist ein Balken von 16 px
mit runden Enden, in Teile geschnitten: woraus sich eine Summe zusammensetzt,
mit der Legende darunter. Wie oben höchstens acht Jahreszahlen an der Achse.

**Kaufbewertungsformular** (`components/kaufbewertung-formular.tsx`) fragt die
Angaben zu einem Objekt vor dem Kauf in sechs Schritten ab, mit dem
Schrittindikator darüber. Die Schritte haben keine eigene Adresse; ein
erledigter Schritt ist deshalb ein Knopf (`Fortschritt` mit `onWahl`) und
kein Verweis. Vorbelegt ist, was gesetzlich oder üblich festliegt;
Bankkonditionen und Grenzsteuersatz beginnen leer und sind Pflicht. Miete und Kosten einer Nutzungsart stehen nur, wenn es sie gibt.
„Weiter“ prüft den Schritt, der primäre Knopf am Ende alle; ein Fehler führt
zu seinem Schritt. Die Erklärung je Schritt steht hinter dem Info-Knopf der
Überschrift. Beim Ändern gespeicherter Angaben ist jeder Schritt oben
anzuklicken (`alleWaehlbar`). Dann tragen alle Kreise die Form des aktuellen
Schritts, ohne Haken, und den aktuellen zeigt die unterstrichene Beschriftung. Dazu steht „Änderungen speichern“ in jedem
Schritt als primärer Knopf, „Weiter“ daneben als sekundärer. Unter dem Formular steht
eine Karte „Vorschau“ mit vier Zahlen (Cashflow nach Steuern je Monat, Rate,
Bruttomietrendite, Cashflow positiv ab), die einen Moment nach dem letzten
Tastendruck vom Server neu kommen; Grün und Rot nur am Cashflow. Eine neue
Bewertung merkt sich ihre Angaben im Browser; beim Wiederkommen steht ein
neutraler Hinweis mit dem Textknopf „Neu beginnen“. Ganz oben im ersten Schritt
steht „Was kaufen Sie?“ als Auswahl als Karte (Eigentumswohnung, Ganzes
Objekt), Pflicht und ohne Vorauswahl.

**Finanzkacheln** (`components/finanzkacheln.tsx`) sind die drei Reihen zu
vier Kennzahlen — Einnahmen, Ergebnis, Rendite —, die der Bestand und jedes
Haus gleich zeigen, mit den Erklärungssätzen an einer Stelle. Dazu
`Finanzwerte` als Werteliste für die weiteren Zahlen.

**Finanzierungsformular** (`components/finanzierungsformular.tsx`) erfasst
Kaufpreis, Erwerbsnebenkosten und Kaufdatum sowie je Darlehen die Angaben aus
Vertrag und Jahresmitteilung der Bank. Zeilen mit Eingabefeldern tragen keine
Knöpfe als Spalte; „Darlehen entfernen" steht darunter. Der primäre Knopf
„Finanzierung speichern" ist der einzige der Seite; der Seitenkopf trägt dort
keine Aktion.

Seit dem 2026-09-11 dazu: **Ablagefläche** und **Teilschrittzeile** standen
schon lange im Code (`components/upload.tsx`) und in der Prosa oben, aber nicht
in dieser Liste; **Leseprobleme** (ebenfalls `components/upload.tsx`) ist die
Meldung unter einer Upload-Station, wenn nicht alle Blätter lesbar waren — rote
Zeilen mit Dreieck wie an einem Feld, dazu ein Satz, was „Weiter" jetzt tut.
Kein Dialog: die Seite bleibt stehen, und der Vermieter entscheidet nichts,
er liest nur.

Seit dem 2026-09-15 liegt, was jeder Prüfbildschirm braucht, als
**Blattpruefer** in `components/blattpruefer.tsx`: das Blatt mit Rahmen
(`Blattansicht`), die Werteliste mit Lesezustand und Fundstelle
(`Werteliste`), die Befunde der Gegenrechnung (`Befundliste`), das Nachladen
der signierten URLs (`useBlatt`) und `SCHWELLE_KLAR`. Vertrag und Abrechnung
setzen darauf auf; was sie unterscheidet — welche Zeilen, was beim Übernehmen
entsteht — bleibt in ihrer Datei. **Abrechnungspruefung**
(`components/abrechnungspruefung.tsx`) ist die Karte je gelesener eigener
Betriebskostenabrechnung (ADR 0098): Kopfangaben als Werteliste, darunter je
Kostenart eine Zeile mit Katalogeintrag und Verteilerschlüssel — vorbelegt aus
der Lesung dieses Blattes und berichtigbar; eine mehrdeutige Lesung lässt das
Feld leer und beschränkt die Auswahl auf die Kandidaten. Der Absender wird
gezeigt, nicht gesperrt. Die Wohnung wird ohne Vorauswahl zugeordnet;
„Noch nicht zuordnen" ist erlaubt. Der Lesezustand kommt hier aus Wert und
Fundstelle (`zustandAus`), weil die Felder der Abrechnung keine eigene
Sicherheit tragen, nur die des Blockes.

**Praxisbestaetigung** (`components/umlagepraxis.tsx`, ADR 0107) ist die Karte
je Haus und Jahr: eine Zeile je Kostenart aus den übernommenen Blättern. Der
Schlüssel ist vorbelegt, wenn der Kern ihn vorbelegt, und trägt seine Herkunft
als Hilfetext unter dem Feld plus einen Verweis zu den Blättern — das ist die
Bedingung aus ADR 0097, keine Ausschmückung. Der Katalogwert steht als Satz mit
Textknopf „Katalogwert übernehmen", nie im Feld. Die Marke `pruefen` „bitte
prüfen" und das Kontrollkästchen „Geprüft" erscheinen nur, wo der Kern
`hakenFaellig` sagt. Die Begründung ist ein Pflichtfeld ohne Vorbelegung; ein
Textknopf über der Liste trägt „unverändert übernommen" in alle unauffälligen
Zeilen ein. Proben, die nicht aufgehen, stehen als `pruefen`-Hinweis über der
Liste, Auskünfte (`summe_unter_gesamt`) als `neutral`.

Seit dem 2026-09-11 dazu **Vertragspruefung** (`components/pruefbildschirm.tsx`):
eine Karte je gelesenem Mietvertrag mit einer Liste der gelesenen Angaben.
Jede Zeile trägt eine Statusmarke nach den vier Lesezuständen aus ADR 0091 —
`erfolg` klar gelesen, `pruefen` im Mietvertrag nachsehen, `neutral` nicht gefunden
oder ohne Aussage; das Kreuz nur bei einem schweren Befund. Rot bleibt dem
Fehler vorbehalten, Unsicherheit ist Taupe.

**Am Befund trägt das Zeichen die Farbe, nicht der Text** (seit dem
2026-09-20): Kreuz in Rot für einen schweren, Dreieck in Taupe für einen
leichten Befund, der Satz daneben in Textfarbe. Vorher lief auch der Text in
der Statusfarbe; ein Vertrag mit Beträgen in DM erzeugt an jeder Zeile einen
schweren Befund, und der Bildschirm wurde zu einer roten Fläche, in der nichts
mehr hervorsticht. **Und steht an einer Angabe ein Befund, entfällt der
allgemeine Satz darunter** („Diese Angabe ist im Vertrag nicht genannt.",
„Nicht sicher gelesen."): der Befund ist die genauere Auskunft und widersprach
ihm mitunter. Die Schwelle zwischen klar und
schwach steht als `SCHWELLE_KLAR` genau einmal im Baustein und ist gesetzt,
nicht gemessen.

Seit dem 2026-09-12 (Stufe 2, ADR 0094) hat die Karte zwei Spalten ab
Tablet-Breite: links das Blatt (`Blattansicht` innerhalb desselben Bausteins),
rechts die Zeilen. Auf einem Foto liegt je Zeile mit Fundstelle ein Rahmen —
Beige für klar, Taupe für „im Mietvertrag nachsehen", Navy für die gewählte Stelle;
Zeile und Rahmen heben einander beim Überfahren hervor, ein Klick hält. Auf
einem PDF liegen sie nur ungefähr (der Betrachter des Browsers, `view=Fit`),
mit einem Satz darunter, der das sagt. Unter den Werten der
Abschnitt „Übernehmen" (`Uebernahme`, ebenfalls im Baustein): Radio mit Rahmen
für vorhandenes oder neues Haus, `Liste` für Haus und Wohnung, die Felder des
neuen Hauses aus dem Objektformular, ein primärer Knopf „Übernehmen und
anlegen". Nach der Übernahme trägt die Karte einen `erfolg`-Hinweis
„Übernommen" und kein Formular mehr.

Einen Segment-Umschalter gibt es **nicht** — zwei sich ausschließende Optionen
laufen über Radio.

### Der geführte Rundgang

Hebt nacheinander Bereiche der Anwendung hervor und erklärt sie. Er liegt auf
`--ebene-rundgang` und ist die erste schwebende Ebene, die es im Code gibt.

| | Wert |
|---|---|
| Abdunklung | vier Bänder in `--color-abdunklung` um das Ziel, kein Schatten mit großem Radius |
| Loch | echte Transparenz, 8 px Luft ums Ziel, mindestens `--groesse-klick` in beiden Richtungen |
| Rand des Lochs | 1 px `--color-beige`, Ecken `--radius-behaelter` |
| Textkarte | `--breite-tourkarte` (360 px), `p-a4`, Haarlinie `--color-beige-32`, dazu `--shadow-schwebend` |
| Abstand Karte zum Ziel | `a3` (16 px), ebenso zum Fensterrand |
| Reihenfolge der Platzierung | rechts, links, unten, oben — passt nichts, die Seite mit dem meisten Platz |
| Einblenden | `.einblenden`, 200 ms Opazität. Sonst keine Bewegung |
| Scrollen | hart, nicht weich |

**Warum vier Bänder und kein Schatten mit großem Radius.** Ein
`box-shadow: 0 0 0 9999px` wäre weniger Code, missbraucht aber einen Schatten
als Flächenfüller. Schatten sind hier für schwebende Ebenen reserviert; vier
Rechtecke brauchen keine Ausnahme.

**Warum hart gescrollt wird.** Eine weiche Bewegung über eine lange Seite
überschreitet die 200-ms-Grenze und endet ohne verlässliches Signal — das
Zielrechteck wäre beim Messen falsch.

**Warum die Karte nie mittig über dem Ziel landet.** Eine Erklärung, die ihren
Gegenstand verdeckt, ist keine. Passt nichts sauber, gewinnt die Seite mit dem
meisten Platz und die Karte überlappt allenfalls am Rand.

**Unterhalb von `--breakpoint-tablet` läuft der Rundgang nicht.** Bis zum
2026-09-23 stand hier als Grund die feste Leiste neben der 360 px breiten
Karte. Seitdem ist die Leiste dort zugeklappt (siehe „Layout"), und der Grund
ist ein anderer: die Schritte zeigen auf Punkte der Leiste, die auf dem Handy
nicht zu sehen sind. Ob der Rundgang eine Handy-Fassung bekommt, ist offen
(ADR 0076, Offene Punkte).

### Auswahl als Karte

`Radio` mit `rahmen` und `Radiogruppe` mit `rahmen`. Für **wenige,
gleichrangige** Möglichkeiten, zwischen denen der Nutzer sich entscheiden soll,
statt eine Liste zu überfliegen — heute die Rechtsform auf der Profilseite. Für
lange Listen bleibt es bei Zeilen.

| | Wert |
|---|---|
| Anordnung | gleich breite Karten nebeneinander, `gap-a3`, unter 640 px untereinander |
| Innenabstand | `p-a3` |
| Ecken | `--radius-behaelter` — bis zum 2026-09-15 0 px, seither 12 px (ADR 0108) |
| Rahmen, nicht gewählt | 1 px `--color-beige-32`, beim Überfahren `--color-text/50` |
| Rahmen, gewählt | 1 px `--color-navy` plus innerer Schatten `inset 0 0 0 1px` in derselben Farbe |
| Fläche | `--color-grund` in beiden Zuständen, kein Farbwechsel |
| Titel | `--text-fliess`, in beiden Zuständen `--color-text` |
| Unterzeile | `--text-klein`, `--color-text/60`, Abstand `a1` |
| Klickfläche | die ganze Karte |

**Warum der gewählte Zustand nicht einfach einen dickeren Rahmen bekommt:** Ein
Wechsel von 1 px auf 2 px ließe die Karte um ein Pixel wachsen und den Text
darin springen. Die zweite Linie kommt deshalb als innerer Schatten, der keinen
Platz braucht.

### Übersicht mit Stift

Seit dem 2026-09-29 steht alles, was der Vermieter angegeben hat, in der
Anwendung als Übersicht und nicht als offenes Formular (ADR 0220, 0221).
Bausteine in `components/uebersicht.tsx`:

| Baustein | Form |
|---|---|
| `Uebersichtszeile` | Bezeichnung links in `text-klein` bei 60 %, Wert rechts mit `zahlen`, darunter 1px `--color-beige-32`; unter `tablet` untereinander. `fehlt` ersetzt den Wert durch einen Satz in `--color-taupe`. `info` setzt den Info-Knopf neben die Bezeichnung |
| `Stiftknopf` | Iconknopf, `IconStift` 20px, Fläche 44 × 44px, `text/70`; Zeigen `--color-beige-08`, Drücken `--color-beige-16` und 98 %; Name für den Vorleser „… bearbeiten" |

**Ein Stift je Block, nie je Feld.** Der Stift macht den Block zum
bekannten Formular, darunter rechts „Abbrechen" als Textknopf und
„Speichern" als primärer Knopf; danach steht er wieder als Übersicht.
Entfernen wird im geöffneten Block bestätigt, nicht sofort ausgeführt.
**Anlegen bleibt ein Formular.** Lesemarken („klar gelesen", „Prüfen") gibt
es nur in der Einrichtung.

## Ikonografie

- **Lucide**, ein einziges Set. Nie mischen. Keine Emoji, keine Unicode-Symbole als
  Icon, keine PNG-Icons.
- Standardgröße `--icon-size`. Kleiner nur innerhalb von Kontrollkästchen, Tags
  und der StatusBadge (16px, weil sie auf Kleintext sitzt).
- Statusicons fest zugeordnet: Erfolg = `check` · Prüfen nötig = `triangle-alert` ·
  Fehler = `x` · neutral = `minus`. Diese Zuordnung ist die zweite,
  farbunabhängige Unterscheidung und wird nicht geändert.

**Zwei Farben auf der Objektkarte.** Entscheidung des Projektinhabers vom
2026-09-10: Dort ist **offen rot und erledigt grün**, ohne Zwischenstufe. Rot
trägt damit an dieser einen Stelle mehr als nur den Fehler, und das Kreuz steht
auch an einer offenen Aufgabe. Der Anlass war der graue Strich neben „keine
Belege": Neutral las sich wie „hier gibt es nichts zu sehen", während in
Wahrheit noch alles fehlte.

Der Rest der Anwendung steht weiter auf Taupe für „prüfen nötig". Ob er
nachzieht, ist offen. Solange beides nebeneinander steht, ist es eine
Uneinheitlichkeit und keine Regel.
- Häufig: `building`, `receipt`, `file-text`, `gauge`, `users`, `settings`, `lock`,
  `download`, `plus`, `refresh-cw`, `pencil`, `info`.

## Sprache und Ton

Die Ton- und Formatregeln stehen in `docs/oberflaeche/ARBEITSWEISE.md`, Abschnitt
„Sprache im Produkt" — das ist die Datei, die vor dem Zusammenführen der beiden
Repositories `CLAUDE.md` hieß. Sie sind Teil des Designsystems und werden hier
nicht doppelt geführt.

## Bewusst vermeiden

- Wörtliches Kopieren geschützter Markenelemente (Streifenmuster, Monogramme,
  Logo-Illustrationen).
- Generische KI-Design-Muster: cremefarbener Hintergrund + Serife +
  Terracotta-Akzent; fast-schwarzer Hintergrund mit einzelnem Neon-Akzent;
  Zeitungs-Look mit dünnen Linien. Die dunkle Darstellung (ADR 0133) ist
  deshalb kein Schwarz und trägt keinen Neon-Akzent: dieselben Töne, heller.

## Offene Punkte

Diese Fragen sind offen und dürfen nicht stillschweigend entschieden werden.

- ~~**Ansprache Sie/Du.** Im UI-Kit „Sie", final nicht entschieden.~~
  **Entschieden am 2026-09-19 mit ADR 0131:** das Produkt siezt — den Vermieter
  auf jedem Bildschirm und den Mieter in jedem Schreiben, das in seinem Namen
  hinausgeht. Die Grenze ist der Absender und nicht der Ort im Code; wo die
  dritte Person trägt, ist sie der Anrede vorzuziehen. ADR 0118 hatte am selben
  Tag das Gegenteil entschieden und ist ersetzt.
- **Icon-Strichstärke und Icon-Set.** Dieses Dokument nennt Lucide, das Briefing
  1,5px Strichstärke. Beides zusammen geht über CDN nicht. Im Code steht heute
  keines von beidem als Abhängigkeit: `package.json` enthält kein Lucide, und
  `components/icons.tsx:22` zeichnet eigene, in sich einheitliche Icons mit 1,5.
  Vor dem ersten echten Nutzer zu entscheiden.
- **Keine eigene Farbe für sekundären Text** (graue Labels, Tabellenköpfe). Im Code
  steht dafür `--color-text` bei reduzierter Deckkraft, z. B.
  `components/feld.tsx:127` mit 60 %. Ein fester Token wäre sauberer — und 60 % ist
  keine der drei erlaubten Tönungsstufen.
- **Nicht im System geführt, aber im Code vorhanden:** `Fortschritt`, `Karte`,
  `Abschnitt`, `Ueberschrift`, `Hinweis`, `Seitenrahmen`, `Fusszeile`,
  `Textknopf`, `Textverweis`, `Verweisknopf`, `Radiogruppe`,
  `Anwendungsrahmen`, `Seitenkopf`. Umgekehrt fehlen im Code: Tag, Dialog,
  Toast, Tooltip.
  Beides ist Bestandsaufnahme, keine Entscheidung — zu klären, welche Liste stimmt.
- **Hinweis „neutral" im Spezimen Einstellungen.** Der Kasten „Nur Lesezugriff"
  zeigt dort einen dunklen Strich und eine graue Fläche; die Palette kennt kein
  Grau. Der Kasten ist am 2026-09-15 verschwunden — sein Text steht jetzt hinter
  dem Info-Knopf an „Bankverbindungen" —, und damit hat sich die Frage für diese
  Stelle erledigt. Für `Hinweis art="neutral"` an anderen Stellen bleibt sie
  offen; der Code setzt neutral in Beige (Strich `--color-beige`, Fläche
  `--color-beige-08`).
- **Kein Tooltip, und keiner mehr nötig.** Das Info-Icon neben „Umlagefähige
  Kosten gesamt" trug seinen Text bis zum 2026-09-15 als `title`-Attribut. Es
  ist jetzt ein `Infoknopf` wie überall sonst. Ein Tooltip-Baustein fehlt
  weiterhin und wird nach der Regel oben auch nicht gebraucht.
- **Die Regel „Erklärungen hinter einem Knopf" prüft `components/__tests__/erklaerungen.test.ts`.**
  Geprüft wird eine Form und keine Bedeutung: auf eine Überschrift folgt kein
  grauer Absatz. Das ist das Muster, an dem es zweimal schiefgegangen ist.
  Wer einen braucht, trägt ihn dort mit Grund ein, und ein Eintrag, der auf
  nichts mehr zutrifft, macht den Lauf ebenfalls rot. Alles andere an dieser
  Regel bleibt eine Absprache.
  Möglich und bewusst nicht gebaut: eine Prüfung auf `title` an einem Element,
  das kein Knopf ist. Das war der zweite Fehler, aber `title` ist an einem
  `iframe` und an einer Ziehfläche richtig, und die Ausnahmeliste wäre länger
  als ihr Ertrag.
- **Tabellen unterhalb der Desktop-Breite.** Das System verlangt gestapelte
  Karten auf Mobile. Bis die mobile Fassung gebaut wird, scrollt die
  `Datentabelle` in ihrem eigenen Rahmen, wenn der Platz nicht reicht — die
  Seite selbst scrollt nie horizontal. Zwischenlösung, keine Entscheidung.
- **Hauptnavigation zwischen Tablet- und Desktop-Breite.** Entscheidung des
  Projektinhabers vom 2026-09-03: die Web-App wird zuerst für den Desktop
  gebaut, die mobile Fassung folgt am Ende. Seit dem 2026-09-23 gibt es sie
  unterhalb von `--breakpoint-tablet` (siehe „Layout"). Offen ist der Bereich
  darüber: ab 600 px steht die Leiste wieder fest links, und bei 600 px bleiben
  dem Inhalt 220 px. Gemessen laufen dort drei Seiten seitlich über — ein Beleg
  (654 px), die Finanzen (613 px), die Finanzen eines Objekts (615 px); bei
  768 px keine. Ob die Kopfzeile bis `--breakpoint-desktop` gelten soll, ist
  nicht entschieden.
- **Wortmarke in der Einrichtung.** Die Anwendung setzt sie nach Spezimen in
  Montserrat; die Einrichtung (`components/seitenrahmen.tsx:35`) weiterhin in
  Inter 13px, weil dort H1 und Wortmarke direkt übereinander stehen. Ob die
  Einrichtung nachzieht, ist offen.
- **Ablage der Spezimen.** Die vier Bildschirmfotos liegen bisher nur im
  Gespräch. Vorschlag: `docs/spezimen/` im Frontend-Repo, damit der Vorrang
  dieses Dokuments an etwas Greifbarem geprüft werden kann.

### Beim Umzug aus CLAUDE.md aufgefallen

Unverändert festgehalten, nicht entschieden.

- Die Zustandstabelle nennt kein Active für Link, Tabellenzeile und Eingabefeld —
  dort steht „—". Ist das „gibt es nicht" oder „noch nicht festgelegt"?
- Der Toast ist die einzige dunkle Fläche, aber es gibt keine Variable dafür in
  `globals.css`.
- „Statusstrich 3px links" hat keinen Token, obwohl 3px sonst nirgends vorkommt.
  Seit ADR 0131 kommt er nur noch in Tabellenzeilen vor; die Frage nach dem
  Token ist damit kleiner, aber nicht beantwortet.
