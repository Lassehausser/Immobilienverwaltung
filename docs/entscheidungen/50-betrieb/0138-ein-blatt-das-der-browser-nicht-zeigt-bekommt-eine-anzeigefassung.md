---
id: 0138
titel: Ein Blatt, das der Browser nicht zeigt, bekommt eine Anzeigefassung als JPEG
status: ersetzt
datum: 2026-09-20
bereich: betrieb
betrifft:
  - lib/server/anzeige.ts
  - lib/server/belege.ts
  - lib/server/blatt.ts
  - package.json
  - next.config.ts
  - tests/anzeige.test.ts
grundlage: []
verwandt: [0005, 0032, 0088, 0094]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Prüfbildschirm lebt davon, dass das Blatt neben den gelesenen Werten steht
(ADR 0094, 0117). Der Upload nimmt an, was Kameras und Scanner liefern —
`image/heic` und `image/heif` vom iPhone, `image/tiff` vom Scanner (Migration
0022) —, und das Modell liest alle drei. Der Browser aber nicht: Chrome,
Firefox und Edge zeigen weder HEIC noch TIFF. Am 2026-09-20 hat der
Projektinhaber mit echten iPhone-Fotos geprüft und links nur das kaputte
Bildzeichen gesehen (Issue #221). Seit #223 sagt die Oberfläche in dem Fall,
was los ist; sehen kann der Vermieter sein Blatt damit trotzdem nicht.

ADR 0094 hat für die Blattansicht „signierte URL auf die abgelegte Datei, kein
gerendertes Bild" festgelegt, mit zwei Gründen (`lib/server/blatt.ts`,
Kopfkommentar): eine Bildbibliothek kommt nach ADR 0005 nicht dazu, und der
Vermieter soll **seine** Aufnahme sehen, keine Nachbildung. Der zweite Grund
trägt nicht, wenn er sonst gar nichts sieht. Der erste ist eine Freigabefrage
nach Regel 7, und der Projektinhaber hat sie am 2026-09-20 beantwortet: „Ich
gebe die Abhängigkeit frei."

Was im Baum schon liegt: `sharp` 0.35 kommt mit Next und kann TIFF lesen und
JPEG schreiben — HEIC aber nicht, weil sein vorgebautes libvips den
HEVC-Decoder aus Patentgründen nicht enthält (geprüft am 2026-09-20 mit einer
HEIC-Datei: „bad seek"). `heic-decode` bringt libheif samt libde265 als
WebAssembly mit, ohne nativen Build, und liefert die Bildpunkte.

## Entscheidung

**Ein Blatt in einem Format, das der Browser nicht zeigt, bekommt eine
Anzeigefassung als JPEG.** Sie liegt neben dem Original im Bucket `belege`
unter `<benutzer>/anzeige/<beleg>.jpg`, im selben ersten Pfadabschnitt und
damit unter derselben Zugriffsregel (Migration 0011). Das Original bleibt, was
es ist: es wird gelesen, es trägt EXIF, es wird beim Zuordnen verschoben. Die
Anzeigefassung wird nur angezeigt.

**Erzeugt wird sie beim Anlegen des Belegs und, falls sie fehlt, beim ersten
Abruf der Blattansicht.** So haben auch die Belege, die vor dieser Entscheidung
hochgeladen wurden, ein Blatt, sobald jemand es ansieht. Scheitert die
Erzeugung, scheitert nichts sonst: der Beleg wird angelegt, die Blattansicht
nennt das Original, und die Oberfläche sagt, dass der Browser es nicht zeigt.

**Die Blattansicht nennt die Anzeigefassung, wenn es eine gibt**: `url` zeigt
auf sie, `medientyp` sagt `image/jpeg`. Die Oberfläche braucht nichts zu
wissen. JPEG, PNG, WebP und PDF bekommen keine Anzeigefassung.

**Zwei Abhängigkeiten, beide mit Zweck (ADR 0005, Folgen):** `heic-decode`,
um HEIC und HEIF zu Bildpunkten zu machen; `sharp`, um aus Bildpunkten und aus
TIFF ein JPEG zu schreiben. `sharp` liegt ohnehin im Baum, weil Next es für
seine Bildoptimierung mitbringt; es steht jetzt ausdrücklich in `package.json`,
weil eigener Code es aufruft. Freigegeben vom Projektinhaber am 2026-09-20.

**Was die Anzeigefassung nicht ist:** kein Ersatz für das Original im Modell,
keine gerenderte PDF-Seite. Ein PDF zeigt der Browser selbst; die Frage der
Rahmen auf PDF-Seiten (ADR 0094, Offene Punkte) bleibt, wie sie ist.

## Begründung

Ein JPEG neben dem Original, weil das Original unberührt bleiben muss: das
Modell liest es, die EXIF-Ausrichtung kommt aus ihm, die Aufnahmezeit ordnet
die Blätter (ADR 0088). Das Original umzuwandeln hieße, all das aufs Spiel zu
setzen, um ein Anzeigeproblem zu lösen.

Beim Anlegen und beim Abruf, weil beides für sich nicht reicht: nur beim Anlegen
ließe die vorhandenen Belege leer, nur beim Abruf machte den ersten Blick auf
ein Blatt langsam. Zusammen ist der Normalfall schnell und der Altfall gedeckt.

Nichts sonst scheitert, weil die Anzeigefassung Bequemlichkeit ist und der
Beleg Bestand. Ein Foto, das sich nicht umwandeln lässt, ist immer noch ein
Beleg mit gelesenen Werten.

`heic-decode` und nicht ein natives libvips mit libheif, weil das einen Build
auf dem Hosting verlangte, den niemand pflegt. WebAssembly läuft überall gleich,
und acht Megabyte auf dem Server sind kein Preis.

Unter `<benutzer>/anzeige/` und nicht neben dem Original, weil das Original
beim Zuordnen zu einem Haus verschoben wird (`ordneBelegZu`) und die
Anzeigefassung dann jedes Mal mitmüsste. Ein fester Ort je Beleg braucht das
nicht.

## Verworfene Alternativen

**Bildtransformation der Ablage (`createSignedUrl` mit `transform`).** Keine
Abhängigkeit, aber nur im Pro-Tarif, und ob HEIC als Quelle geht, sagen die
Unterlagen nicht. Eine Lösung, die vom Tarif abhängt, ist keine.

**Umwandlung im Browser vor dem Upload.** Chrome kann HEIC nicht dekodieren,
also bräuchte es dieselbe WebAssembly im Browser, acht Megabyte auf dem Handy,
für jeden Upload. Und das Original ginge verloren.

**Das Original in JPEG umwandeln und nur das ablegen.** Verliert EXIF und
Aufnahmezeit, siehe Begründung.

**Den Vermieter bitten, sein iPhone auf JPEG zu stellen.** Das ist die Hilfe
für heute, keine Lösung: die Software soll nehmen, was die Kamera liefert.

## Folgen

- 2026-09-20: Der Code kommt in einer eigenen Einreichung: `lib/server/anzeige.ts`
  (Umwandlung, Pfad), `nimmBelegAn` erzeugt und legt ab, `entferneBeleg` räumt
  mit auf, `blattansicht` signiert die Anzeigefassung und erzeugt sie bei Bedarf;
  `package.json` mit `FREIGABE=ja`; `next.config.ts` nimmt die WebAssembly aus
  dem Bündel; `tests/anzeige.test.ts` mit einer kleinen synthetischen HEIC-Datei.
- 2026-09-20: `docs/STAND.md` zählt acht statt sechs Abhängigkeiten.
- 2026-09-20: ADR 0094 und ADR 0005 werden in ihren Folgen fortgeschrieben; die
  Sätze „kein gerendertes Bild" und „keine Bildbibliothek" gelten für die
  Formate, die der Browser zeigt, weiter.
- 2026-09-20: „Beim Anlegen" heißt nicht „in der Wartezeit des Vermieters".
  Die Umwandlung lief im Rumpf der Upload-Anfrage und hielt sie fünf bis sieben
  Sekunden je Foto auf; weil die Oberfläche eine Datei nach der anderen
  hochlädt, waren das bei zwölf Verträgen rund eine Minute mit dem
  Fortschrittsbalken auf 100 Prozent. Sie läuft jetzt über `after` aus
  `next/server`, also nachdem die Antwort abgesendet ist. `nimmBelegAn` nimmt
  dafür einen Parameter `nachher` entgegen, statt Next selbst zu importieren —
  dieselbe Richtung wie beim Modellaufruf in `lib/beleg/verarbeitung.ts`,
  `lib/` kennt Next nicht (ADR 0045). Schneidet der Hoster die Nacharbeit ab,
  fängt der Weg über die Blattansicht das auf.
- 2026-09-20: `sharp` steht mit `^0.35.4` in `package.json` und nicht mit
  `^0.35.3`. Der Eintrag mit der niedrigeren Grenze hatte das Paket, das als
  Beigabe von Next bereits mit 0.35.4 im Baum lag, beim Auflösen auf 0.35.3
  zurückgestuft — eine stille Rückstufung, und damit das Gegenteil dessen, was
  ADR 0005 über Aktualisierungen sagt. Freigegeben vom Projektinhaber am
  2026-09-20.
  **Und es ist nicht nur Versionspflege.** Alles unter 0.35.4 trägt die offene
  Sicherheitsmeldung GHSA-g89c-p67h-r497 und GHSA-2jg2-4ch7-h545, Schweregrad
  hoch: Schwachstellen in **libheif**. Das ist dieselbe Bibliothek, die diese
  Entscheidung für HEIC hereingeholt hat, und sie bekommt seither jedes
  hochgeladene Foto zu lesen — also fremde Dateien, deren Inhalt niemand
  geprüft hat. Ein Bild-Decoder an dieser Stelle ist die empfindlichste Stelle
  des ganzen Weges. Die Meldung besteht seit dem 2026-09-09; mit 0.35.4 liegt
  der Baum außerhalb des verwundbaren Bereichs.
- 2026-09-20: Die Blattansicht wandelt die Blätter eines Dokuments
  nebeneinander um und nicht nacheinander. Bei einem Dokument aus zehn
  abfotografierten Seiten, das seine Anzeigefassungen noch nicht hat, lief die
  Anfrage sonst ab, bevor die letzte zurück war.

## Offene Punkte

- [x] 2026-09-20: Die Ausrichtung. libheif richtet ein HEIC nach seinen eigenen
  Drehangaben auf; ob die EXIF-Ausrichtung, die `liesAusrichtung` aus demselben
  Blatt liest, danach noch einmal anzuwenden ist oder doppelt drehte, ist an
  einem echten iPhone-Foto zu prüfen, bevor die Rahmen darauf liegen.
  **Geprüft am selben Tag am echten Foto: sie drehte doppelt** — Kasten quer,
  Rahmen als schmale Balken. Seither gilt ein HEIC als aufgerichtet
  (`giltAlsAufgerichtet` in `lib/server/blatt.ts`, `ausrichtung: 1` beim
  Anlegen); der Projektinhaber hat die Rahmen danach als richtig sitzend
  bestätigt. Für JPEG und TIFF bleibt EXIF maßgeblich.
  **Nachtrag vom 2026-09-20:** der letzte Satz stimmte für TIFF nicht. `sharp`
  richtet ein TIFF beim Umwandeln nach EXIF auf und entfernt die Angabe dabei;
  die Anzeigefassung liegt also richtig herum, während in der Datenbank
  weiterhin die Drehung des Originals stand — die Rahmen wären ein zweites Mal
  gedreht worden, derselbe Fehler wie bei HEIC, nur unbemerkt, weil noch
  niemand einen gedrehten Scan geprüft hat. `giltAlsAufgerichtet` fragt
  seither nicht mehr nach zwei Formaten, sondern nach `brauchtAnzeige`: wer
  eine Anzeigefassung bekommt, bekommt sie aufgerichtet. Maßgeblich bleibt
  EXIF damit für JPEG, PNG und WebP.
- [x] 2026-09-20: Die Größe. Ein 12-Megapixel-Foto wird ohne Verkleinerung ein
  JPEG von einigen Megabyte; ob die Anzeigefassung auf eine Kantenlänge
  begrenzt wird, entscheidet der erste Eindruck am Prüfbildschirm.
  **Entschieden mit dem Code: 2400 Bildpunkte längste Kante, ohne zu
  vergrößern, JPEG mit Güte 85** (`LAENGSTE_KANTE` in `lib/server/anzeige.ts`).
  Das hält ein Blatt unter einem Megabyte und entspricht auf A4 rund 200 dpi.
- [ ] 2026-09-20: Die Lesbarkeit bei voller Vergrößerung. 200 dpi reichen zum
  Überfliegen; ob sie für das Kleingedruckte eines Mietvertrags reichen, wenn
  der Vermieter hineinzoomt, ist am echten Vertrag zu sehen und nicht am
  Schreibtisch zu entscheiden. Dazu gehört die Farbunterabtastung: JPEG wirft
  Farbschärfe weg, was bei einem Foto nicht auffällt, bei roten Stempeln,
  blauen Unterschriften und farbigen Tabellenlinien aber schon.
  `chromaSubsampling: '4:4:4'` stellt sie ab und kostet rund ein Zehntel mehr
  Dateigröße. Erst messen, dann ändern.
