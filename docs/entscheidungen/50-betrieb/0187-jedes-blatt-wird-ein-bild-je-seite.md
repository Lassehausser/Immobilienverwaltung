---
id: 0187
titel: Jedes Blatt wird ein Bild, eines je Seite, als WebP
status: entschieden
datum: 2026-09-23
bereich: betrieb
betrifft:
  - lib/server/anzeige.ts
  - lib/server/blatt.ts
  - lib/server/belege.ts
  - components/blattpruefer.tsx
  - package.json
  - next.config.ts
  - tests/anzeige.test.ts
grundlage: []
verwandt: [0005, 0088, 0092, 0094, 0111]
ersetzt: 0138
geprueft: entfaellt
---

## Kontext

ADR 0138 hat am 2026-09-20 entschieden, dass ein Blatt in einem Format, das der
Browser nicht zeigt, eine Anzeigefassung als JPEG bekommt — und PDF davon
ausdrücklich ausgenommen: „Ein PDF zeigt der Browser selbst; die Frage der
Rahmen auf PDF-Seiten bleibt, wie sie ist."

Diese Ausnahme ist der Grund für Issue #214. Ein PDF steckt seither in einem
`iframe` mit dem eingebauten Betrachter des Browsers. Der scrollt in sich; die
Rahmen liegen als eigene Ebene auf dem Behälter darum und erfahren davon
nichts. Am 2026-09-23 am echten Dokument nachgestellt: nach zwanzig
Radumdrehungen zeigt der Kasten Seite 4 von 5, die Kopfzeile sagt weiter
„Seite 1 von 5", und die drei Rahmen stehen unverändert auf ihren
Prozentpositionen — quer über fremdem Text. `view=Fit` und `scrollbar=0` in
der Adresse verhindern das nicht; sie sind Bitten an den Betrachter, keine
Vorgaben. Die Oberfläche kann den Scrollstand eines fremden Betrachters weder
lesen noch setzen.

Das trifft den Zweck des Bildschirms. Der Vermieter soll prüfen, ob das
Gelesene zu der Stelle auf dem Blatt passt, und diese Freigabe ist nach Regel 8
ein Pflichtschritt (ADR 0111). Ein Rahmen über fremdem Text macht das Prüfen
nicht unbequem, sondern wertlos — und kann eine falsche Bestätigung erzeugen.
Der Satz „In einer PDF-Datei liegen die Rahmen nur ungefähr" beruhigt dabei
falsch: sie liegen nicht ungefähr, sie liegen auf einer anderen Seite.

Der Projektinhaber hatte am 2026-09-20 im Issue entschieden, dass der Server
die Seiten zu Bildern macht, und das mit „derselbe Weg, den die Anzeigefassung
schon geht" begründet. Am 2026-09-23 nachgemessen: der Weg trägt so nicht.
`sharp` kann PDF weder aus einer Datei noch aus dem Speicher lesen
(`pdf input: file false, buffer false, stream false`) — sein vorgebautes
libvips enthält kein poppler. Es fehlt genau ein Stück, und zwar dasselbe, das
ADR 0138 für HEIC gefehlt hat.

## Entscheidung

**Jedes Blatt bekommt eine Anzeigefassung, und zwar eine je Seite.** Die
Ausnahme für PDF entfällt; die Ausnahme für JPEG, PNG und WebP bleibt, weil
diese Formate der Browser selbst zeigt und jede Seite dort ohnehin eine eigene
Datei ist.

**Das Anzeigeformat ist WebP statt JPEG.** An elf echten Dokumenten gemessen:
bei gleicher sichtbarer Schärfe rund 45 Prozent kleiner als JPEG mit Güte 85.

**Ein PDF wird mit PDFium gezeichnet.** `@hyzyla/pdfium` liefert die
Bildpunkte, `sharp` schreibt daraus das WebP — derselbe Aufbau, den
`heic-decode` und `sharp` für HEIC schon haben. PDFium ist die PDF-Engine aus
Chrome; die Seite sieht aus wie im heutigen Betrachter, nur als Bild.

**Die Blattansicht nennt je Seite eine eigene Adresse.** Bis heute teilen sich
alle Seiten eines PDFs die Adresse der ganzen Datei und unterscheiden sich nur
durch `seite_in_datei`. Das entfällt: eine Seite, eine Adresse, ein Bild.

Unverändert aus ADR 0138 übernommen, weil es sich bewährt hat und die Gründe
dort weiter gelten: das Original bleibt unberührt und wird gelesen, getragen
von seiner EXIF-Angabe und seiner Aufnahmezeit (ADR 0088); die Anzeigefassung
liegt unter `<benutzer>/anzeige/` und damit unter derselben Zugriffsregel
(Migration 0011); erzeugt wird sie beim Anlegen des Belegs über `after` und,
falls sie fehlt, beim ersten Abruf der Blattansicht; scheitert die Erzeugung,
scheitert nichts sonst.

## Begründung

**Auf dem Server und nicht im Browser**, obwohl beides eine neue Abhängigkeit
kostet. Im Browser müsste jeder Vermieter das Zeichenprogramm laden, und die
Oberfläche bekäme einen zweiten Weg neben dem Bild. Auf dem Server fällt die
Arbeit einmal an, das Ergebnis liegt für alle Aufrufe bereit, und die
Oberfläche wird dabei **einfacher statt komplizierter**: sie kennt danach nur
noch einen Fall, ein Bild mit Rahmen darauf. Der `iframe`, der Sonderfall „ist
es ein PDF", der Neuaufbau beim Seitenwechsel und der Satz über die
ungefähren Rahmen fallen alle zusammen weg.

**Eine Fassung je Seite und nicht je Beleg**, weil daran der zweite Teil von
Issue #214 hängt. Heute wirft ein Seitenwechsel das `iframe` weg und lädt die
ganze Datei erneut. Mit einer Adresse je Seite lädt der Browser nur, was er
zeigt: gemessen 105 statt 1387 Kilobyte, das Dreizehnfache weniger. Erst damit
lassen sich auch alle Seiten untereinander in einem Behälter zeigen, mit jedem
Rahmen fest in seiner Seite.

**WebP und nicht JPEG**, weil ein Dokument Text ist und kein Foto. JPEG setzt
an Buchstabenkanten Blockartefakte und wirft Farbschärfe weg — was ADR 0138
unter Offene Punkte selbst als Risiko für rote Stempel und blaue
Unterschriften notiert hat. Bei WebP stellt sich die Frage nicht, und das
Ergebnis ist kleiner. An den fünf Seiten der Betriebskostenabrechnung vom
2026-09-18, 2400 Bildpunkte längste Kante: WebP mit Güte 82 ergibt 526
Kilobyte für das ganze Dokument, JPEG mit Güte 85 ergibt 962. Die PDF-Datei
selbst ist 1387 Kilobyte groß — **die Anzeigefassung kostet also keinen
zusätzlichen Platz, sie spart welchen.**

**PDFium und nicht pdf.js**, weil pdf.js auf dem Server das Paket `canvas`
verlangt, das nativ auf dem Hoster gebaut werden muss. Das ist genau der
Grund, aus dem ADR 0138 ein natives libvips mit libheif abgelehnt hat: „ein
Build auf dem Hosting, den niemand pflegt." PDFium kommt als WebAssembly,
ohne eigene Abhängigkeiten, und startet in 18 Millisekunden.

**Zwölf Megabyte sind kein Preis.** ADR 0138 hat denselben Satz für die acht
Megabyte von `heic-decode` geschrieben, und er gilt hier aus demselben Grund:
sie liegen auf dem Server, nicht auf dem Handy des Vermieters.

## Verworfene Alternativen

**Bei der Ausnahme bleiben und nur den Betrachter am Scrollen hindern.** Eine
Zeile, und der falsche Rahmen wäre unmöglich. Aber das Blatt bliebe in seiner
Kastengröße gefangen: kein Hineinzoomen in das Kleingedruckte, keine
Textauswahl, und weiterhin ein zweiter Weg neben dem Bild. Es behebt den
Schaden, nicht die Ursache — brauchbar als Riegel für die Zeit bis zum Umbau,
nicht als Ziel.

**pdf.js im Browser.** Am 2026-09-20 im Issue zuerst freigegeben, am selben Tag
zurückgenommen, am 2026-09-23 noch einmal erwogen und wieder verworfen. Siehe
Begründung.

**mupdf.** Technisch der bequemste Weg, ein Paket ohne Abhängigkeiten, das PDF
direkt zu Bildpunkten macht. Steht unter **AGPL-3.0**. Bei einem Produkt, das
nicht quelloffen ausgeliefert wird, zieht das eine Offenlegungspflicht nach
sich. Ausgeschlossen, unabhängig von der Technik.

**`unpdf` oder `pdfjs-dist` auf dem Server.** Beide verlangen in Node das
Paket `canvas` mit nativem Bau. Siehe Begründung.

**Die Seiten beim Lesen vom Anbieter mitnehmen.** Der Lesedienst kann die
eingebetteten Bilder einer Seite zurückgeben (`includeImageBase64`), und bei
einem Scan ist jede Seite genau ein eingebettetes Bild — es gäbe sie also
umsonst. Bei einem digital erzeugten PDF gibt es sie nicht. Ein Weg, der nur
für die Hälfte der Dokumente trägt, ist keiner.

**Das Original in Bilder umwandeln und nur die ablegen.** Wie schon in ADR 0138
verworfen: das Modell liest das Original, die Ausrichtung und die Aufnahmezeit
kommen aus ihm.

**AVIF statt WebP.** Noch kleiner, aber deutlich langsamer zu schreiben und in
älterem Safari nicht zu sehen. Der Gewinn gegenüber WebP wiegt das bei
Textseiten nicht auf.

## Folgen

- 2026-09-23: Die Abhängigkeit `@hyzyla/pdfium` (MIT, ohne eigene
  Abhängigkeiten) kommt nach Regel 7 mit `FREIGABE=ja` in `package.json`.
  Freigegeben vom Projektinhaber am 2026-09-23, zusammen mit dem Wechsel auf
  WebP. `next.config.ts` nimmt sie wie `heic-decode` aus dem Bündel.
- 2026-09-23: Der Code kommt in einer eigenen Einreichung, getrennt von dieser
  Entscheidung und getrennt von der Oberfläche: die Oberfläche gehört nach
  `.github/CODEOWNERS` einem anderen und braucht dessen Freigabe.
- 2026-09-23: **PDFium liefert die Bildpunkte in der Reihenfolge, die `sharp`
  erwartet**, obwohl sein Typ den Farbraum `BGRA` nennt. Wer das „korrigiert"
  und die Kanäle tauscht, vertauscht Rot und Blau. An einem eigens gebauten
  Testdokument mit reinem Rot und reinem Blau geprüft; an einem
  schwarzweißen Scan wäre der Fehler unsichtbar geblieben.
- 2026-09-23: Eine Seite muss vor jedem Zeichnen frisch geholt werden
  (`getPage(i)`). Dieselbe Seite ein zweites Mal zu zeichnen bricht die
  WebAssembly mit `table index is out of bounds` ab.
- 2026-09-23: `seite_in_datei` in der Blattansicht verliert seinen Zweck,
  sobald jede Seite ihre eigene Adresse hat. Es bleibt vorerst stehen, bis die
  Oberfläche umgestellt ist, und fällt danach.
- 2026-09-23: Die Anzeigefassungen der Belege, die vor dieser Entscheidung
  angelegt wurden, liegen als `.jpg` und werden nicht nachgezogen. Der Weg über
  die Blattansicht erzeugt die fehlende `.webp` beim ersten Ansehen; die alten
  `.jpg` bleiben liegen, bis jemand sie aufräumt. Beim Entfernen eines Belegs
  gehen sie mit: das Aufräumen listet den Ordner auf, statt Pfade zu zählen,
  und sucht über die Belegkennung statt über die Endung.
- 2026-09-23: **Eine PDF-Seite wird immer auf die Zielgröße gezeichnet, auch
  nach oben.** Bei einem Bild wäre das falsch — ein kleines Foto wird nicht
  schärfer, wenn man es aufbläst —, und die erste Fassung des Codes hatte
  deshalb dieselbe Begrenzung wie dort. Das war ein Fehler: die Größe einer
  PDF-Seite ist ein physisches Maß in Punkten und keine Bildpunktzahl. A4 sind
  595 mal 842 Punkte, und ohne Hochskalieren entstand daraus ein Bild mit
  72 dpi, auf dem nichts zu lesen war. An den elf Dokumenten des Bestands fiel
  es nicht auf, weil deren eingebettete Bilder ohnehin groß sind; an einem
  digital erzeugten PDF sofort. Ein Test hält es fest.
- 2026-09-23: Die fünf iPhone-Fotos des Mietvertrags Grünleswiesen als Probe,
  dass der Umbau den bestehenden Weg nicht bricht: je Foto 3,0 bis 3,8
  Megabyte HEIC werden 440 bis 550 Kilobyte WebP, 1800 mal 2400, in knapp
  einer Sekunde. Sie kommen hochkant heraus, obwohl die Datei quer liegt —
  libheif richtet also weiterhin selbst auf, und `giltAlsAufgerichtet` gilt
  unverändert.

- 2026-11-11: Seit ADR 0490 gibt es die Fassung einer Seite auch gedreht nach
  ihrem Inhalt, mit der Drehung im Namen (`<beleg>-<seite>-d<grad>.webp`), und
  ein JPEG, PNG oder WebP bekommt eine Fassung, wenn es gedreht ist.

## Offene Punkte

- [x] 2026-09-23: Gedrehte Seiten. Ein PDF kann `/Rotate` tragen, und ob
  PDFium die Seite danach aufgerichtet zeichnet, entscheidet darüber, ob die
  Rahmen ein zweites Mal gedreht werden müssen. Das ist dieselbe Stelle, an der
  ADR 0138 zweimal danebenlag — bei HEIC sichtbar, bei TIFF wochenlang
  unbemerkt.
  **Gemessen an einem Testdokument mit einem roten Balken am oberen Rand, in
  allen vier Drehungen: PDFium wendet `/Rotate` an.** Ohne Angabe steht der
  Balken oben, bei 90 Grad rechts und die Seite liegt quer, bei 180 unten, bei
  270 links. Die Seite kommt also so heraus, wie ein Betrachter sie zeigt, und
  gilt damit als aufgerichtet — `giltAlsAufgerichtet` bejaht PDF, und die
  Rahmen werden nicht noch einmal gedreht.
- [ ] 2026-09-23: **Ob die Maße, die der Lesedienst meldet, zu einer gedrehten
  Seite passen.** Das ist der Rest der Frage oben, und er lässt sich hier nicht
  beantworten: die Rahmen liegen in Prozent von `dimensions` aus der Antwort
  des Anbieters, nicht in Prozent des Bildes, das PDFium zeichnet. Wendet der
  Anbieter `/Rotate` ebenfalls an, passen beide; wendet er es nicht an, liegen
  die Rahmen quer. Im Bestand trägt kein einziges Dokument `/Rotate`, also ist
  der Fall heute nicht zu beobachten. Zu prüfen, sobald ein gedrehtes PDF
  auftaucht — und bis dahin ein bekanntes Risiko und kein übersehenes.
- [ ] 2026-09-23: Die Auflösung für digital erzeugte PDFs. Alle elf Dokumente,
  an denen gemessen wurde, sind Scans — je Seite ein Bild, aus derselben
  Scanner-App; der Projektinhaber hat am 2026-09-23 bestätigt, dass er kein
  digital erzeugtes vorliegen hat.
  **An einem selbst gebauten vierseitigen Text-PDF gemessen:** 18 Kilobyte
  werden 1226 als WebP, also rund 300 je Seite und das Siebenundsechzigfache
  der Quelle. Der Text ist bei 2400 Bildpunkten gestochen scharf. Absolut ist
  das unbedenklich — 300 Kilobyte je Seite liegen in derselben Größenordnung
  wie ein Foto —, aber die Aussage aus der Begründung, die Anzeigefassung spare
  Platz, gilt **nur für Scans**. Ein selbst gebautes PDF ist kein Beleg für
  echte Rechnungen: die tragen Logos, Farbflächen und eingebettete Schriften.
  Offen bleibt deshalb, ob 2400 dort die richtige Wahl ist. Am ersten echten
  digital erzeugten Dokument nachzumessen.
- [ ] 2026-09-23: Die alten `.jpg`-Anzeigefassungen aufräumen. Solange niemand
  sie löscht, liegen zwei Fassungen desselben Blattes im Bucket.
