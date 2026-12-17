---
id: 0244
titel: Das PDF entsteht auf dem Server mit pdfmake als PDF/A mit eingebetteter Schrift, aus einer Beschreibung, die eine reine Funktion liefert
status: entschieden
datum: 2026-10-01
bereich: grundlagen
betrifft:
  - package.json
  - lib/server/
grundlage: []
verwandt: [0005, 0045, 0047, 0243]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach ADR 0243 entsteht je Mietverhältnis ein PDF, das gespeichert, freigegeben
und unverändert heruntergeladen wird. Es trägt eine Tabelle, die über eine
Seite hinausgehen kann; ihr Kopf soll auf jeder Seite wiederkehren. Und es soll
nachvollziehbar bleiben, auch Jahre später.

Im Projekt steht nichts, was ein PDF erzeugt. `@hyzyla/pdfium` liest und
zeichnet vorhandene PDFs für die Belegerfassung, setzt aber keinen Text und
keine Tabelle. Eine neue Abhängigkeit ist nach Regel 7 und ADR 0005 eine
Entscheidung des Nutzers. Lasse hat am 2026-10-01 den Weg über eine Bibliothek
gewählt, eine Recherche über die Möglichkeiten verlangt und danach pdfmake mit
eingebetteter Schrift und PDF/A zugestimmt.

Verglichen am 2026-10-01 (npm, GitHub, Herstellerdokumentation):

| Weg | Fassung | Lizenz | Tabellen über Seiten, Kopf wiederholt | PDF/A | was darunter liegt |
|---|---|---|---|---|---|
| pdfmake | 0.3.11 | MIT | ja (`headerRows`) | ja, mit eingebetteter Schrift | 3 direkte Abhängigkeiten, darunter pdfkit |
| @react-pdf/renderer | 4.9.0 | MIT | nein, Wiederholung als offener Fehler gemeldet | seit 4.9.0 | 13 direkte Abhängigkeiten, eigener React-Abgleicher |
| pdfkit, pdf-lib | 0.20.2, 1.17.1 | MIT | nein, Umbruch von Hand | pdfkit ja | pdf-lib ohne neue Fassung seit über vier Jahren |
| Chrome druckt HTML | puppeteer-core, @sparticuz/chromium | Apache-2.0, MIT | ja (`thead`) | nein, nur mit Nachbearbeitung | rund 70 MB, Kaltstart einige Sekunden |
| Typst | 0.15.1 | Apache-2.0 | ja | ja, eingebaut | eigene Satzsprache, natives Programm |
| Fremder Dienst | z. B. Gotenberg, DocRaptor | verschieden | ja | ja | eigener Dienst im Betrieb oder Mieterdaten beim Anbieter |

## Entscheidung

**pdfmake**, eingebunden ausschließlich auf dem Server.

Das Dokument wird in zwei Schritten erzeugt. Eine **reine Funktion** macht aus
dem festgehaltenen Stand, den Stammdaten und der Textvorlage eine
Dokumentbeschreibung — ein gewöhnliches Objekt, ohne Abhängigkeit, ohne
Datenbank. Erst ein zweiter, dünner Schritt übergibt sie an pdfmake und erhält
die Datei.

Das PDF wird als **PDF/A-2b** erzeugt, mit einer **eingebetteten Schrift**
unter freier Lizenz. Die eingebauten Standardschriften werden nicht verwendet.

## Begründung

**Tabellen mit Seitenumbruch sind eingebaut.** Genau das braucht die
Aufschlüsselung, und genau das müsste man bei pdf-lib und pdfkit selbst
schreiben — Zeilenhöhen messen, umbrechen, den Kopf wiederholen. Das ist der
fehleranfällige Teil, nicht der, an dem sich das Produkt unterscheidet.

**Die Beschreibung ist prüfbar, ohne ein PDF zu öffnen.** pdfmake nimmt ein
Objekt entgegen. Was im Dokument steht — welcher Empfänger, welche Zeile,
welcher Betrag, welcher Pflichttext —, lässt sich damit am Objekt testen wie
jede andere reine Funktion. Der Test muss kein PDF lesen.

**Wenig darunter, nichts außer Haus.** Kein Browser, kein natives Programm,
kein fremder Dienst: das PDF entsteht im selben Serverprozess in etwa einer
Sekunde, und Mieterdaten verlassen das System nicht.

**PDF/A, weil das Dokument bleiben soll.** ADR 0243 bewahrt jede Fassung auf,
damit nachvollziehbar bleibt, was der Mieter bekommen hat. PDF/A ist das Format,
das dafür gemacht ist: alles, was zur Darstellung nötig ist, steckt in der
Datei, und sie sieht in Jahren noch genauso aus.

**Eine eingebettete Schrift, weil PDF/A sie verlangt** — und weil sie die Lücke
der Standardschriften schließt. Deren Zeichensatz kennt Umlaute, ß und das
Euro-Zeichen, aber nicht jeden Buchstaben eines Mieternamens. Eine Schrift mit
erweitertem lateinischem Zeichensatz druckt auch diese.

**Nur auf dem Server**, weil das PDF dort gespeichert und seine Prüfsumme dort
festgehalten wird (ADR 0243), und weil die Oberfläche nicht rechnet und keine
Dokumente zusammensetzt (ADR 0045, 0047). Im Browserpaket landet nichts davon.

## Verworfene Alternativen

**@react-pdf/renderer.** Hätte erlaubt, das Dokument wie eine Seite der
Oberfläche zu schreiben. Aber es hat keine Tabelle, und dass sich ihr Kopf über
Seiten wiederholt, ist als offener Fehler gemeldet — genau der Teil, auf den es
hier ankommt. Mehr Abhängigkeiten für weniger Tabelle.

**pdf-lib oder pdfkit allein.** Kein Tabellensatz; der Umbruch wäre eigener
Code. pdf-lib ist zudem seit über vier Jahren nicht fortgeschrieben.

**Chrome druckt HTML.** Am freiesten gestaltbar, aber schwer, langsam beim
ersten Aufruf, ohne PDF/A und am ehesten ausfallgefährdet. Die Spielart im
Browser des Vermieters hat Lasse in der ersten Frage schon abgewählt.

**Typst.** Das beste Schriftbild und PDF/A eingebaut, aber eine eigene
Satzsprache und ein natives Programm. Bleibt der zweite Anlauf, wenn bei
späteren Dokumenten wie dem Mietvertrag das Schriftbild wichtiger wird.

**Ein fremder Dienst.** Entweder ein weiterer Dienst im eigenen Betrieb oder
Mieterdaten bei einem Anbieter. Beides für etwas, das im Serverprozess geht.

**Ohne Bibliothek, das PDF von Hand setzen.** Möglich, aber Textbreiten,
Umbruch und Tabellen wären eigener Code an einer Stelle, die mit Recht nicht
zum Kern gehört. Von Lasse abgewählt.

**Die eingebauten Standardschriften.** Stand im ersten Entwurf dieser
Entscheidung: keine Schriftdatei zu pflegen. Abgewählt, weil PDF/A eingebettete
Schriften verlangt und die Standardschriften nicht jeden Namen drucken.

## Folgen

2026-10-01: **Entschieden, noch nicht eingebaut.** Die Änderung an
`package.json` kommt mit der Einreichung, die das PDF erzeugt, und wird dort
mit `FREIGABE=ja` committet. pdfmake gehört nicht nach `lib/abrechnung/`
(Regel 2); die reine Funktion, die die Beschreibung liefert, braucht pdfmake
nicht und darf deshalb neben dem Rechenkern liegen.

2026-10-01: **Die Schrift muss beim Erzeugen ausdrücklich angemeldet sein.**
Laut Recherche bleibt pdfmake sonst ohne Fehlermeldung hängen. Der Bau prüft
das mit einem Test, der ein PDF tatsächlich erzeugt.

2026-10-01: **Eingebaut, noch ohne Aufrufer.** `pdfmake` 0.3.11, genau
gepinnt, mit Freigabe von Lasse. `lib/ausgang/betriebskostenabrechnung.ts` ist
die reine Funktion, `lib/server/pdf.ts` der dünne Schritt. Die Schnitte
Regular und Bold von Commissioner 1.012 liegen mit `OFL.txt` in
`lib/server/schrift/` und werden einmal je Prozess in das virtuelle
Dateisystem von pdfmake gelegt; Zugriffe auf Dateien des Servers und auf
Adressen im Netz sind pdfmake verboten. Eigene Typen in
`lib/server/pdfmake.d.ts` statt `@types/pdfmake`. Ligaturen sind aus, sonst
liest eine Suche „Wohnfäche“. `tests/abrechnungsdokument.test.ts` erzeugt ein
echtes PDF und prüft die Kennung PDF/A-2b und die eingebettete Schrift.
Aussehen und Texte hat Lasse an drei Entwürfen abgenommen.

## Offene Punkte

2026-10-01: **Welche Schrift.** Eine Schrift mit freier Lizenz und erweitertem
lateinischem Zeichensatz; welche, entscheidet der Bau. Ein Zeichen, das auch sie
nicht kennt, darf nicht still falsch gedruckt werden: die Erzeugung bricht dann
mit einer Meldung ab, statt ein falsches PDF zu speichern.

2026-10-01: **Erledigt, die Schrift ist Commissioner** (Kostas Bartsokas,
SIL Open Font License, mit erweitertem lateinischem Zeichensatz), auf Wahl von
Lasse. Eingebettet werden die **statischen** Schnitte, Regular und Bold, aus
der Fassung 1.012 des Herstellers (github.com/kosbarts/Commissioner), nicht die
variable Datei aus Google Fonts: deren voreingestellter Schnitt ist der
dünnste, und ob pdfkit eine variable Schrift im gewünschten Gewicht einbettet,
ist nicht geprüft. Die Lizenzdatei kommt mit den Schriftdateien ins Repository.
Der Satz oben über das Zeichen, das die Schrift nicht kennt, gilt weiter.

2026-10-01: **Ob die Datei wirklich PDF/A ist, prüft keine Maschine.** Ein
Prüfprogramm wie veraPDF wäre ein weiteres Werkzeug. Bis das entschieden ist,
wird die erste erzeugte Datei einmal von Hand geprüft und das Ergebnis hier
unter Folgen eingetragen.

2026-10-01: **Ob die Schriftdateien beim Ausliefern mitkommen**, ist offen.
`lib/server/pdf.ts` liest sie über `process.cwd()`; ob die Bündelung von Next
sie in die Serverfunktion aufnimmt, zeigt erst der erste Aufruf auf dem Server.
Fehlen sie, bricht die Erzeugung mit einem Fehler ab, statt ein PDF ohne
Schrift zu speichern.
