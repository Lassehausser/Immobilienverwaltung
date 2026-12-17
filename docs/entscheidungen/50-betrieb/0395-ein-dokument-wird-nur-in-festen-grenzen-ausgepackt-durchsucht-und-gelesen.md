---
id: 0395
titel: Ein Dokument wird nur in festen Grenzen ausgepackt, durchsucht und gelesen — 2 MiB je eingebettetem Strom und 16 MiB zusammen, der Vorspann einer XML nur am Anfang, höchstens 50 Seiten fürs Lesen — und eine XML, die keine Rechnung ist, wird nicht abgelegt
status: entschieden
datum: 2026-10-18
bereich: betrieb
betrifft:
  - lib/beleg/sortierung.ts
  - lib/beleg/__tests__/sortierung.test.ts
  - lib/server/belege.ts
  - lib/server/modell.ts
  - lib/server/lesen.ts
  - lib/server/anzeige.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0038, 0039, 0050, 0079, 0081, 0187, 0298, 0334, 0361]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Sicherheitsdurchsicht vom 2026-10-15 (Issue #1174, `main` 83e3e300, nur
gelesen, Zeiten lokal gemessen) hat drei Stellen gefunden, an denen eine
einzige präparierte Datei den Server für alle Konten anhält. Am Code auf
`origin/main` e6487840 nachgesehen:

1. **Eingebettete Ströme ohne Grenze.** `holeEingebettetesXml`
   (`lib/beleg/sortierung.ts:134-174`) entpackt jeden `stream … endstream`
   eines PDF mit `inflateSync` und `inflateRawSync` (`:163`) ohne
   `maxOutputLength`. 200 MB Nullen packen sich auf 199 KB; eine Datei an der
   Uploadgrenze von 25 MiB (ADR 0361, Punkt 1) entpackt sich auf rund 25 GB.
2. **Der Vorspann wird im ganzen Text gesucht.** `ohneVorspann`
   (`sortierung.ts:104-111`) läuft mit `/<\?[\s\S]*?\?>/g`, dem Ausdruck für
   Kommentare und dem für `<!DOCTYPE` über den ganzen Text, obwohl
   `istRechnungsXml` danach nur 1000 Zeichen braucht (`:117`). Ohne
   schließendes `?>` ist die Suche quadratisch: 39 KB 119 ms, 156 KB 2,0 s,
   bei 25 MiB Stunden, auf dem einen Faden von Node.
3. **Jede Datei, die mit `<` beginnt, gilt als XML** (`sortierung.ts:74`) und
   wird abgelegt, bevor die Sortierung sie abweist. Ein SVG oder XHTML liegt
   dann im Bucket und öffnet sich über die signierte Adresse auf der Herkunft
   von Supabase. Heute ohne erkennbare Wirkung.

Dass eine abgewiesene Datei liegen bleibt, ist gewollt: ADR 0079, Folgen vom
2026-09-10, „Eine Datei, die die Sortierung abweist, wird nicht mehr
weggeräumt … Der Vermieter sieht, was er abgelegt hat, und nimmt es selbst
weg.“

Dazu aus Issue #1175, Punkt 3: fürs Lesen gibt es keine Seitengrenze.
`lib/server/modell.ts:420-424` schickt das ganze Dokument an die
Texterkennung. Für die Anzeige gilt eine Notbremse von 50 Seiten
(`lib/server/anzeige.ts:153`, `HOECHSTENS_SEITEN`), fürs Lesen nichts. Jede
Seite kostet beim Anbieter.

Lasse am 2026-10-18 (Antworten 6, 7 und 15): eingebettete Rechnungsdaten
höchstens 2 MiB je Strom und 16 MiB zusammen; eine XML, die keine Rechnung ist,
wird nicht abgelegt; jetzt nur eine Seitengrenze fürs Lesen (das Zählen je
Konto steht in ADR 0397).

## Entscheidung

**Ein Dokument wird nur in festen Grenzen ausgepackt, durchsucht und gelesen.
Wird eine Grenze erreicht, hört das System an dieser Stelle auf und sagt es;
es rechnet nicht weiter, bis der Speicher oder die Zeit ausgeht.**

1. **Eingebettete Ströme: 2 MiB je Strom, 16 MiB zusammen.** Ein Strom wird
   höchstens bis 2 MiB entpackt. Wird es mehr, ist er kein Rechnungs-XML und
   wird übergangen wie heute ein Strom, der sich nicht entpacken lässt. Über
   alle Ströme eines PDF zusammen werden höchstens 16 MiB entpackt; danach
   wird nicht weiter gesucht, und das PDF geht den Weg eines PDF ohne
   eingebettetes XML (ADR 0038). Ein echtes Rechnungs-XML liegt weit darunter.
2. **Der Vorspann wird nur in einem Fenster am Anfang gesucht.** Alle drei
   Ausdrücke — Verarbeitungsanweisung `<?`, Kommentar `<!--` und `<!DOCTYPE` —
   laufen nur über ein festes Fenster am Anfang des Textes, nie über den
   ganzen Text. Wie groß das Fenster ist, legt der Bau fest; es muss den
   üblichen Vorspann und danach die 1000 Zeichen tragen, in denen
   `istRechnungsXml` das Wurzelelement sucht. Steht das Wurzelelement nicht in
   diesem Fenster, ist es keine Rechnung.
3. **Eine XML, die keine Rechnung ist, wird nicht abgelegt.** Die Sortierung
   entscheidet bei XML vor dem Ablegen. Was als XML beginnt, aber kein
   Rechnungs-XML nach ADR 0038 ist, bekommt beim Hochladen eine Absage mit
   Kennung aus dem Katalog (ADR 0334) und liegt danach nirgends. Für jede
   andere Datei bleibt es bei ADR 0079: auch ein abgewiesenes PDF oder Bild
   bleibt liegen, bis der Vermieter es wegnimmt.
4. **Gelesen werden höchstens 50 Seiten je Dokument, wie die Anzeige.** Hat
   ein Dokument mehr Seiten, wird es nicht an die Texterkennung geschickt.
   Der Vermieter bekommt eine Absage mit Kennung, die sagt, dass das Dokument
   zu lang zum Lesen ist. Es wird nicht still nach Seite 50 abgeschnitten
   (ADR 0298, Punkt 4, übernommen in ADR 0361: keine Liste wird still
   abgeschnitten).

## Begründung

**Grenzen vor dem Auspacken, wie bei den Bildern.** ADR 0298 hat für Bilder
festgehalten, dass Verkleinern Auspacken verlangt und die Grenze deshalb davor
stehen muss. Für Ströme und reguläre Ausdrücke gilt dasselbe: die Gefahr ist
das Rechnen selbst, nicht das Ergebnis.

**2 und 16 MiB (Lasse, Antwort 6).** Ein ZUGFeRD- oder XRechnungs-XML einer
Handwerkerrechnung hat Kilobytes. 2 MiB lassen das Hundertfache Luft und
begrenzen einen einzelnen Strom auf eine Größe, die der Server ohne Mühe
trägt. Die Summe von 16 MiB hält ein PDF mit tausend kleinen Strömen auf,
deren jeder unter der Einzelgrenze bleibt.

**Ein Fenster am Anfang statt eines besseren Ausdrucks.** Gebraucht werden ohnehin
nur die ersten Zeichen nach dem Vorspann. Ein Fenster macht jeden der drei
Ausdrücke unschädlich, auch einen, den später jemand dazuschreibt; ein
umgeschriebener Ausdruck schützt nur sich selbst.

**Die XML nicht ablegen (Lasse, Antwort 7), obwohl ADR 0079 das Gegenteil
begründet.** „Der Vermieter sieht, was er abgelegt hat“ gilt für ein Dokument,
das er lesen und wiedererkennen kann: ein Foto, ein PDF. Eine XML ohne
Rechnung zeigt ihm die Anwendung nicht als Dokument; er erkennt darin nichts
wieder und hat nichts davon, dass sie liegt. Liegen bleibt sie aber im Bucket
und öffnet sich über die signierte Adresse als Seite auf fremder Herkunft. Der
Nutzen ist null, das Risiko klein, aber nicht null.

**50 Seiten, wie die Anzeige.** Ein Dokument, das sich nicht ganz anzeigen
lässt, soll auch nicht ganz gelesen werden; zwei verschiedene Grenzen wären
zwei Antworten auf dieselbe Frage. Die längsten Dokumente im Bestand sind die
Abrechnungen der Messdienste mit 18 Seiten (ADR 0361) und ein Bündel aus 13
Mieterabrechnungen (Issue #941). 50 trägt beide.

**Eine Absage statt der ersten 50 Seiten.** Wer die ersten 50 Seiten liest,
bekommt einen Vorschlag, dem ein Teil fehlt, und niemand sieht welcher. Bei
einem Bündel von Abrechnungen fehlten ganze Wohnungen.

## Verworfene Alternativen

**10 MB je Strom, wie im Issue vorgeschlagen.** Trägt dasselbe, lässt aber fünfmal
mehr Speicher je Strom zu, als ein Rechnungs-XML je braucht.

**Kommentare mit `indexOf` überspringen statt eines Fensters.** Behebt die
quadratische Suche für einen Ausdruck und lässt die anderen beiden stehen.

**Die abgewiesene XML ablegen und nur nicht ausliefern.** Hielte ADR 0079 auch
hier ein, verlangt aber eine eigene Sperre an der signierten Adresse für einen
Fall, in dem das Ablegen niemandem nützt.

**Die Typerkennung auf `<?xml` verengen und sonst nichts.** Ein SVG beginnt
mit `<?xml` genauso. Die Verengung hilft, ersetzt aber nicht, dass vor dem
Ablegen entschieden wird.

**Die ersten 50 Seiten lesen und den Rest melden.** Siehe Begründung.

**Eine eigene, höhere Grenze fürs Lesen.** Die Anzeige zeigte dann weniger, als
gelesen ist, und der Vermieter könnte nicht prüfen, was das Lesen vorschlägt.

## Folgen

- `holeEingebettetesXml` bekommt `maxOutputLength` je Aufruf und zählt über
  alle Ströme mit. Ein Überlauf ist kein Fehler, sondern „hier kein XML“.
- `ohneVorspann` arbeitet nur noch auf dem Fenster. Fälle mit beiden
  präparierten Bauarten kommen nach `lib/beleg/__tests__/` mit einer
  Zeitgrenze (vermutet: `sortierung.test.ts`).
- `nimmBelegAn` (`lib/server/belege.ts`) fragt bei XML die Sortierung vor dem
  Ablegen. Eine neue Absage mit Kennung in `lib/meldungen.ts`; der Wortlaut
  auf Nicos Bildschirm ist ein Platzhalter.
- Die Seitengrenze sitzt vor dem Aufruf der Texterkennung
  (`lib/server/modell.ts` oder `lib/server/lesen.ts`, vermutet). Gezählt wird
  am Dokument, nicht an der Antwort des Anbieters, damit die Grenze vor den
  Kosten greift. Bei einem Foto gilt eine Seite.
- Nach dem Bau zu messen: ob ein Dokument im Bestand an eine der Grenzen
  stößt. Erwartet: keines.

2026-11-04: Die Annahme prüfte bei XML nur das erste Element. Eine Datei mit
`<Invoice>` vorn und einem Skript darunter wurde abgelegt, und „Datei öffnen“
zeigte sie im Browser auf der Adresse der Ablage (#1550). Seitdem weist
`nimmBelegAn` eine XML-Datei ab, die Elemente aus dem Namensraum von XHTML oder
SVG oder ein `script` trägt (`xmlTraegtSeite` in `lib/beleg/sortierung.ts`,
dieselbe Kennung `xml_keine_rechnung`), und der signierte Link zu einer
XML-Rechnung lädt sie herunter statt sie anzuzeigen (`lib/server/blatt.ts`).
Offen bleibt: der Eimer erlaubt XML weiter, und wer mit seinem Zeichen direkt
ablegt und sich selbst einen Link ohne `download` signiert, kann einem anderen
eine solche Datei schicken. Dagegen hülfe, XML im Eimer als
`application/octet-stream` abzulegen; nicht gebaut.

## Offene Punkte

- 2026-10-18: `sharp` 0.35.5 (#1174, Punkt 4) ist nicht Teil dieser
  Entscheidung; es liegt auf dem Zweig `sharp-0355` und braucht die Freigabe
  nach Regel 7.
- 2026-10-18: Ob ein Dokument über 50 Seiten geteilt angenommen werden soll
  (etwa je Wohnung eines Bündels), ist nicht entschieden. Heute liest es der
  Vermieter in Teilen ein.
- 2026-10-18: Wie viel ein Konto im Monat lesen darf, steht nicht hier,
  sondern in ADR 0397 (zählen jetzt, begrenzen später).
- 2026-10-18: **Ein einzelnes echtes Dokument über 50 Seiten hat heute keinen
  Weg** (Lasse, Frage 42), etwa eine große Abrechnung der
  Eigentümergemeinschaft. Teilen hilft nur, wenn die Datei mehrere Dokumente
  enthält; der Satz zu `zu_viele_seiten` sagt das seit diesem Tag so und rät
  nicht mehr pauschal zum Teilen. Die Grenze erst nach einer Messung an
  echten Dokumenten anheben oder anders lösen.
