---
id: 0361
titel: Die Zeitgrenze eines Leseversuchs gilt je Fragebogen, vier Minuten für die Abrechnung eines Messdienstes und zwei für die übrigen und die Einordnung; der Server hält jede Grenze mit einer eigenen Uhr, und nach einer Zeitüberschreitung versucht er es genau einmal von selbst
status: entschieden
datum: 2026-10-14
bereich: betrieb
betrifft:
  - lib/server/modell.ts
  - lib/server/lesen.ts
  - lib/beleg/lesezustand.ts
  - app/api/belege/[id]/auslesen/route.ts
  - app/api/belege/route.ts
  - lib/server/belege.ts
  - lib/server/anzeige.ts
  - lib/server/supabase.ts
  - supabase/config.toml
grundlage: []
verwandt: [0001, 0005, 0045, 0138, 0187, 0265, 0278, 0299, 0311, 0362]
ersetzt: [0298]
geprueft: entfaellt
---

## Kontext

ADR 0298, Punkt 3, hat jedem Versuch der Texterkennung höchstens 120 Sekunden
gegeben und festgelegt, dass ein abgelaufener Versuch nicht wiederholt wird.
Die Zahl war „gesetzt, nicht gemessen“.

Am 2026-10-12 hat Lasse acht Dokumente für die Abrechnung eines Hauses
hochgeladen, darunter die Heizkostenabrechnung des Messdienstes (18 Seiten,
8,7 MB; Issue #1035). Ihr Fragebogen wurde nach 120,0 Sekunden abgebrochen.
Zwei spätere Lesungen derselben Datei brauchten 148 und 155 Sekunden und waren
vollständig. Gemessen an 221 gespeicherten Aufrufen (ADR 0265) hat außerhalb
dieser einen Datei kein Fragebogen die Grenze erreicht: Rechnungen bis 36
Sekunden, eigene Abrechnungen bis 52, ein einziger Mietvertrag 83. Die Dauer
hängt am Fragebogen, nicht an der Seitenzahl: der der Messdienstabrechnung
fragt neun Gesamtkosten, sieben Schlüssel, 27 Beträge je Einheit und 46 Zähler
ab, rund acht Sekunden je Seite gegen 2,4 bei den übrigen.

Zwei weitere Befunde aus demselben Lauf:

- **Die Reihe wiederholte trotzdem.** Punkt 3 von ADR 0298 galt im Aufruf.
  Darüber versucht der Server ein gescheitertes Lesen nach 30, 60 und 120
  Sekunden noch einmal (ADR 0311, Punkt 3), und dabei zählte auch die
  Zeitüberschreitung. Mit derselben Grenze wären das rund 13 Minuten Warten,
  bevor das Blatt aufgegeben ist.
- **Die Grenze griff nicht in jedem Pfad.** Der zweite Versuch lief im
  Hintergrund nach der Antwort und dauerte 148 Sekunden ohne Abbruch, bei
  derselben Grenze von 120. Warum, ist nicht geklärt. Die Grenze setzt heute
  allein das SDK des Anbieters.

Lasse hat am 2026-10-13 entschieden: Messdienstabrechnungen vier Minuten,
alles andere bleibt bei zwei. Am 2026-10-14, auf die Frage, wie oft nach einer
Zeitüberschreitung wiederholt wird: „Außerdem sollte das System bei einem
gescheiterten Dokument es noch ein zweites Mal versuchen.“ Und auf den
Vorschlag, die Ursache zu suchen und die Grenze unabhängig davon mit einer
eigenen Uhr zu halten: „ja“.

Diese Entscheidung ersetzt ADR 0298. Die Punkte 1, 2 und 4 von dort gelten
unverändert und stehen unten noch einmal, damit diese Entscheidung allein
gilt.

## Entscheidung

**Ein Leseversuch dauert höchstens so lange, wie sein Fragebogen erlaubt: die
Abrechnung eines Messdienstes vier Minuten, jeder andere Fragebogen und die
Einordnung zwei. Der Server hält jede Grenze mit einer eigenen Uhr. Nach einer
Zeitüberschreitung versucht er es genau einmal von selbst, danach stößt der
Vermieter neu an.**

1. **Die Größe wird vor dem Einlesen geprüft.** Kündigt die Anfrage eine Länge
   über der Grenze an, wird sie abgelehnt, ohne gelesen zu werden. Kündigt sie
   keine an, wird beim Lesen mitgezählt und abgebrochen, sobald die Grenze
   überschritten ist. Die Grenze bleibt 25 MiB.
2. **Jedes Bild wird angenommen und für die Anzeige verkleinert, abgelehnt wird
   nur über 100 Megapixeln.** Die Abmessungen werden gelesen, bevor das Bild
   ausgepackt wird. Die Absage kommt beim Hochladen und sagt, was zu tun ist.
3. **Die Zeitgrenze gilt je Fragebogen.**
   - 240 Sekunden für den Fragebogen der Abrechnung eines Messdienstes,
     120 Sekunden für jeden anderen Fragebogen und die Einordnung. Beide stehen
     als benannte Größen an einer Stelle. Die Aufrufe des Textmodells behalten
     ihre eigenen, kürzeren Grenzen (die Art 30 Sekunden, das Zusammenfügen
     60).
   - **Eine eigene Uhr hält jede dieser Grenzen.** Der Server bricht den Aufruf selbst
     ab, wenn die Zeit um ist, gleich ob das SDK des Anbieters es auch tut und
     gleich, ob der Aufruf in der Anfrage oder im Hintergrund nach der Antwort
     läuft. Abgebrochen heißt: die Antwort des Anbieters wird nicht mehr
     abgewartet und nicht mehr verwendet.
   - **Nach einer Zeitüberschreitung genau ein weiterer Versuch**, von selbst,
     mit derselben Grenze und nach der Pause, die die Reihe ohnehin macht
     (ADR 0362, Punkt 3). Läuft auch er ab, ist das Blatt nicht gelesen, und
     der Vermieter stößt mit „Wiederholen“ neu an. Andere Fehler, etwa ein
     Netzabbruch oder ein überlasteter Lesedienst, wiederholt die Reihe wie
     bisher bis zu dreimal.
   - Innerhalb eines Aufrufs wird ein abgelaufener Versuch nicht wiederholt,
     wie bisher.
4. **Keine Liste wird still abgeschnitten.** Die Verbindung zur Datenbank
   erkennt eine Antwort, die genau an der Zeilengrenze endet, und holt den Rest
   selbst in Portionen nach, in einer festen Reihenfolge. Wo sie keine feste
   Reihenfolge herstellen kann, ist das eine Absage und kein gekürztes
   Ergebnis.

## Begründung

Die Grenze schützt vor einem Aufruf, der nie zurückkommt, und vor einer
Wartezeit, die so lang ist wie die ganze Leseroute. Sie soll nicht ein
Dokument verhindern, das einfach mehr Arbeit ist. Die Messdienstabrechnung ist
nach dem Feldverzeichnis das dichteste Dokument im Bestand und trägt rund die
Hälfte der umlagefähigen Jahreskosten eines Hauses mit zentraler Heizung. Mit
120 Sekunden lässt sie sich in der App nicht lesen.

Eine Grenze für alle von 240 Sekunden ließe jeden anderen hängenden Aufruf
doppelt so lange warten. Die Messung zeigt, dass kein anderer Fragebogen die
120 Sekunden auch nur zur Hälfte braucht, mit einer einzigen Ausnahme bei 83.
Die Grenze folgt deshalb dem Fragebogen, und der Name des Fragebogens ist an
der Stelle, an der die Grenze gesetzt wird, schon bekannt.

Die eigene Uhr, weil eine Grenze, die nur in einem von zwei Pfaden gilt, keine
ist. Auf ihr stehen die Höchstdauer der Leseroute und die Wartezeit des
Vermieters. Die Ursache wird gesucht; die Grenze hängt aber nicht davon ab, sie
gefunden zu haben.

Ein weiterer Versuch, weil ein Lesedienst unter Last gelegentlich länger
braucht und der zweite Versuch derselben Datei im Lauf gelang. Mehr als einer,
weil jeder Versuch die volle Grenze kostet: drei weitere wären bei der
Messdienstabrechnung über zwölf Minuten, und die Einordnung wird jedes Mal neu
bezahlt.

## Verworfene Alternativen

**Eine Grenze für alle, 240 Sekunden.** Einfacher, aber ein hängender Aufruf
bei einer einseitigen Rechnung ließe den Vermieter vier Minuten warten.

**Keine Grenze.** Dann bricht der Hoster nach der Höchstdauer der Route hart ab
(ADR 0298, Folgen), ohne Absage und ohne Vermerk.

**Keine Wiederholung nach einer Zeitüberschreitung, wie ADR 0298 es wollte.**
Lasse will einen zweiten Versuch von selbst.

**Die Reihe wie bei jedem anderen Fehler, drei weitere Versuche.** Das ist der
Zustand, der im Lauf gerechnet 13 Minuten gekostet hätte (Ablauf A2: „darf
nicht: viermal dieselbe Wartezeit“).

**Die Grenze an der Seitenzahl ausrichten.** Die Messung zeigt, dass die Dauer
am Fragebogen hängt. Eine Messdienstabrechnung von vier Seiten wäre sonst
wieder zu knapp bemessen.

## Folgen

- Eine zu große Datei bekommt dieselbe Absage wie bisher (`datei_zu_gross`),
  nur bevor der Server sie liest.
- Ein Bild über 100 Megapixeln bekommt beim Hochladen eine Absage. Die
  Anzeigefassung prüft dieselbe Grenze noch einmal, weil sie auch beim ersten
  Abruf eines Blattes entsteht.
- Die Leseroute hat 300 Sekunden (`maxDuration`). Einordnung (bis rund 27
  Sekunden gemessen), Art (bis 6) und ein Fragebogen von 240 haben darin
  Platz. Der zweite Versuch läuft in der Reihe im Hintergrund; wie lange ein
  Hoster sie laufen lässt, ist offen (ADR 0311, Offene Punkte). Am Rechner unter
  `next dev` gibt es diese Grenze nicht.
- Die Verbindung braucht für jede Tabelle eine feste Reihenfolge. Die meisten
  haben eine Spalte `id`; für die übrigen steht der Schlüssel im Code, und ein
  Test hält die Liste gegen die Tabellen der Datenbank.
- Zwischen zwei Portionen kann ein anderer Vorgang schreiben. Ein dabei neu
  angelegter Eintrag kann fehlen oder doppelt kommen (ADR 0298, Folgen vom
  2026-10-06).
- Die Antwort eines Versuchs muss sagen, dass er an der Zeit gescheitert ist,
  damit die Reihe es von anderen Fehlern unterscheidet.
- Nach dem Bau wird gemessen: eine Messdienstabrechnung ohne Abbruch bei 120
  Sekunden, und dieselbe Grenze in der Anfrage und im Hintergrund.

## Offene Punkte

- 2026-10-14: Warum die Grenze des SDK am 2026-10-12 im Hintergrund nicht
  griff, ist nicht geklärt. Nachzustellen mit einem künstlich langsamen
  Dienst, einmal in der Anfrage und einmal nach der Antwort.
- Ob vier Minuten für jede Messdienstabrechnung reichen, ist an einer einzigen
  Datei gemessen. Andere Messdienste und längere Häuser liegen nicht vor.
- Aus ADR 0298 unverändert: Auf Vercel nimmt eine Funktion keine Anfrage und
  keine Antwort über 4,5 MB an (ADR 0299). Bei Beständen in den Zehntausenden
  sollte die Belegliste in der Oberfläche seitenweise gezeigt werden.
