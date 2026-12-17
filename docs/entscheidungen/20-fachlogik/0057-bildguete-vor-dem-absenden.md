---
id: 0057
titel: Vor dem Absenden werden Geometrie und Licht gemessen, die Bildpunkte bleiben unberuehrt
status: entschieden
datum: 2026-09-02
bereich: fachlogik
betrifft:
  - lib/beleg/bildguete.ts
  - lib/beleg/ausrichtung.ts
  - lib/rechnen.ts
grundlage: []
verwandt: [0001, 0032, 0036, 0037, 0042]
ersetzt:
geprueft: entfaellt
---

## Kontext

`docs/STAND.md` fuehrt "Bildqualitaet im Browser" seit dem 2026-09-01 als
naechsten Schritt: HEIC wandeln, verkleinern, und dem Nutzer eine Rueckmeldung
geben, bevor die Datei weggeht.

Zwei Befunde geben dem Gewicht. Am eigenen Bestand trugen **113 der 124
Aufnahmen EXIF-Ausrichtung 6** und wurden quer gelesen; das Aufrichten war damit
der groesste einzelne Hebel, den es gab, und er kostete nichts. Und eine
Untersuchung an Rechnungsfeldern stellt fest, dass Extraktionsfehler haeufig vom
**Dokument** verursacht sind — unlesbare Vorlage, mehrdeutiges Layout — und
nicht vom Modell.

Der naheliegende Schluss waere, das Bild vor dem Absenden aufzubereiten. Genau
der ist falsch, und das ist der Anlass dieser Entscheidung.

## Entscheidung

`lib/beleg/bildguete.ts` **misst** eine Aufnahme und **aendert sie nicht**.
Gemessen werden Schaerfe (Varianz des Laplace-Operators), Helligkeit, Kontrast,
Ueberstrahlung und Aufloesung. Das Ergebnis sind Zahlen und Saetze im Klartext,
die sagen, was zu tun ist.

Erlaubt sind Eingriffe an **Geometrie und Groesse**: aufrichten nach EXIF,
beschneiden, verkleinern.

**Nicht erlaubt sind Eingriffe an den Bildpunkten**: keine
Schwarzweiss-Umwandlung, kein Entrauschen, kein Schaerfen, keine Umwandlung in
Graustufen ohne Not, kein zweites Komprimieren.

Grosse Aufnahmen werden **verkleinert und nicht abgelehnt**.

Die Funktionen sind rein und kennen kein DOM. Der Aufrufer holt die Bildpunkte,
im Browser aus einer Zeichenflaeche, im Test aus einem erzeugten Feld.

## Begruendung

**Warum die Bildpunkte unberuehrt bleiben.** Schwarzweiss-Umwandlung und
kraeftiges Entrauschen sind fuer ein Bildmodell nachweislich schaedlich: sie
werfen genau die Graustufen und Farben weg, aus denen es liest — Stempel,
farbige Linien, blasse Durchschriften. Eine Vergleichsstudie baut
Schwarzweiss-Umwandlung ausdruecklich als *Verschlechterung* ein, um OCR zu
schaden. Diese Verfahren stammen aus der Zeit zweifarbiger Erkenner; sie helfen
dort und schaden hier.

**Warum verkleinern statt ablehnen.** Mehr Aufloesung ist nicht besser.
Oberhalb des Noetigen — rund 300 dpi bezogen auf die Blattgroesse — steigt
nichts mehr und es kostet nur Uebertragung. Gemessen hat eine Auswahl der
passenden Aufloesung dieselbe Genauigkeit bei 84 Prozent weniger Aufwand
erreicht.

**Warum die Messung auf einer normierten Arbeitsgroesse laeuft.** Die Varianz
des Laplace-Operators haengt von der Aufloesung ab. Ohne Normierung waeren zwei
Aufnahmen verschiedener Groesse nicht vergleichbar, und die Schwelle waere
zufaellig. Verkleinert wird durch Mittelung ueber Kaesten und nicht durch
Herausgreifen: ein herausgegriffener Bildpunkt traegt das Rauschen mit.

**Warum ohne Abhaengigkeit.** Alles Noetige sind Mittelwerte und ein
Faltungskern ueber drei mal drei Bildpunkte. Eine Bibliothek dafuer waere nach
ADR 0005 freigabepflichtig und brachte nichts, was nicht in vierzig Zeilen steht.

## Verworfene Alternativen

**Das Bild aufbereiten statt es zu beurteilen.** Der Reflex, und in der
Werkzeugkiste liegt alles bereit. Ausgefallen an der Messlage: die Verfahren,
die sich anbieten, sind gerade die schaedlichen.

**Das Modell fragen, ob das Bild taugt.** Kostet einen Aufruf und kommt zu
spaet: die Datei ist dann schon uebertragen, und darum geht es hier.

**Erst gar nichts pruefen und den Nutzer die Rueckmeldung aus dem Ergebnis
ziehen lassen.** Ausgefallen, weil die Datei dann bereits beim Anbieter liegt.
Nach ADR 0016 ist jede Uebertragung eine, die haette vermieden werden koennen,
wenn sie nichts bringt.

**Die Perspektive entzerren.** Waere wirksam — verzerrte Blaetter sind eine
gemessene Verschlechterung. Ausgefallen fuer diesen Zug, weil es eine
Blatterkennung braucht und die ein eigenes Stueck Arbeit ist. Siehe Offene
Punkte.

## Folgen

`ausrichtung.ts` liest jetzt auch den Aufnahmezeitpunkt. Das ist derselbe
TIFF-Kopf und dieselbe Suche; zwei Leser fuer denselben Kopf waeren zwei
Stellen, an denen die Byte-Reihenfolge falsch behandelt werden kann.

Die Rueckmeldung an den Nutzer ist noch nicht gebaut. Diese Datei liefert die
Zahlen und die Saetze; wo sie erscheinen, entscheidet die Oberflaeche, und die
gibt es nicht.

2026-11-11: `beurteile` ist über `lib/rechnen.ts` für die Oberfläche
freigegeben, und jeder Befund trägt eine Kennung aus dem Meldungskatalog
(`bild_zu_klein`, `bild_unscharf`, `bild_zu_dunkel`, `bild_sehr_hell`,
`bild_flau`, `bild_spiegelt`; Regel 10, ADR 0334). Die beiden Sätze mit drei
Sätzen sind auf zwei gekürzt, die übrigen unverändert. Die Rückmeldung beim
Hochladen baut die Oberfläche (#1648, Teil A).

## Offene Punkte

**Die Schwellen sind gesetzt und nicht gemessen.** Sie am eigenen Bestand zu
kalibrieren braucht einen Bilddecoder, und den gibt es hier nicht. Der
Bezugswert 100 fuer die Laplace-Varianz stammt aus der Standardumsetzung, die
selbst dazusagt, dass er je Kamera und Inhalt zu bestimmen ist. Sie sind
deshalb bewusst weit gesetzt: eine Rueckfrage, die zu oft kommt, wird
weggeklickt, und dann ist sie schlechter als keine.

**Blatterkennung und Entzerrung fehlen.** Damit fehlen auch die beiden
Pruefungen, die daran haengen: die wirksame Aufloesung bezogen auf die
Blattgroesse statt auf die blossen Bildpunkte, und die Erkennung eines
angeschnittenen Blattes.

**HEIC ist weiterhin nicht geklaert.** Ob der Anbieter es annimmt, widerspricht
sich in seiner eigenen Dokumentation. Steht es fest, entfaellt entweder die
Umwandlung im Browser oder sie wird gebraucht; siehe
`docs/fachwissen/belege-messstrecke.md`.
