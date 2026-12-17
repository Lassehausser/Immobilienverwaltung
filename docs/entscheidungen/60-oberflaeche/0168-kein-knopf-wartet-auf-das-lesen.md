---
id: 0168
titel: Kein Knopf wartet auf das Lesen
status: ersetzt
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/lesevorgang.tsx
  - components/leseleiste.tsx
  - components/upload.tsx
  - app/einrichtung/layout.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
verwandt: [0079, 0080, 0110, 0163]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0079 und 0080 liest der Server ein Blatt erst, wenn seine Station
abgeschickt ist, und dann je Beleg auf Anstoß. Am 2026-09-11 hat der
Projektinhaber entschieden, dass der Weiter-Knopf jeder Station das Lesen
abwartet: erst abschicken, dann alle Blätter der Reihe nach lesen lassen, dann
weitergehen. Der Grund war gut — wer zwölf Verträge abgelegt hat, sollte nicht
auf der Bestätigen-Seite ankommen, bevor der Server fertig ist.

Der Preis war die Wartezeit. Am 2026-09-18 kam deshalb ein Wartebildschirm
dazu, am 2026-09-22 zeigte er zusätzlich, was gefunden wird (ADR 0163). Beides
hat das Warten erträglicher gemacht und nicht kürzer: bei zwölf Verträgen sind
es Minuten, in denen die Anwendung stillsteht.

Am 2026-09-22 hat der Projektinhaber die Entscheidung vom 11.09. aufgehoben:
**kein Knopf wartet mehr auf das Lesen.**

## Entscheidung

**Das Lesen läuft neben der Einrichtung her.** Der Weiter-Knopf schickt die
Station ab, stößt das Lesen an und geht sofort weiter.

Vier Festlegungen dazu:

1. **Der Lauf wohnt über den Seiten**, in `app/einrichtung/layout.tsx`. Ein
   Layout überlebt den Wechsel zwischen den Seiten darunter, eine Seite nicht.
2. **Das Abschicken wartet weiterhin.** Es dauert einen Wimpernschlag, und ohne
   es bekäme das Lesen 409 (ADR 0079). Geht es nicht, bleibt die Seite stehen
   und nennt es.
3. **Eine Leiste sagt, was läuft** — auf jeder Seite der Einrichtung, mit dem
   Zähler und dem jüngsten Fund. Nach dem Lauf bleibt sie stehen, bis der
   Vermieter sie wegnimmt.
4. **Die Seiten laden nach jedem gelesenen Blatt neu.** Der Lesevorgang zählt
   einen Takt hoch, `useUpload` hängt sich daran. Die Prüfen-Seite füllt sich
   damit Blatt für Blatt, statt den Stand vom Augenblick ihres Aufrufs zu
   zeigen.

**Was dabei nicht gilt: andere Knöpfe.** „Konto wird erstellt", „Wird
gespeichert", „Wird abgeschlossen" warten weiter. Sie warten aus einem anderen
Grund — der nächste Bildschirm braucht das Ergebnis, und ein zweiter Klick legt
sonst doppelt an —, und sie dauern Sekunden und nicht Minuten. Diese
Entscheidung betrifft ausschließlich das Lesen.

## Begründung

**Die Wartezeit ist Serverarbeit und lässt sich nicht verkürzen.** Was sich
ändern lässt, ist, ob sie den Vermieter festhält. Sie tut es nicht: was er
danach tut — Objekte anlegen, Abrechnungen ablegen — hängt am Lesen nicht.

**Der Wartebildschirm hat die Frage gestellt, nicht beantwortet.** Ein
Bildschirm, auf dem man nichts tun kann, ist ehrlicher als ein eingefrorenes
Formular und bleibt ein Bildschirm, auf dem man nichts tun kann.

**Die Sichtbarkeit aus ADR 0163 bleibt und zieht um.** Die Fundliste war das
Gute am Wartebildschirm: der Vermieter sieht, was ihm abgenommen wird. Sie
steht jetzt in der Leiste, und damit sieht er es weiter — nur während er
arbeitet statt währenddessen zusehen zu müssen.

**Die Zusage hat eine Grenze, und die steht im Code.** Der Lauf ist im Browser
und nicht auf dem Server: ein geschlossener Reiter beendet ihn mitten im
Stapel. Was gelesen war, bleibt gelesen; der Rest wird beim nächsten „Weiter"
nachgeholt, weil ein geglückt gelesenes Blatt unverändert zurückkommt, ohne
erneut gelesen zu werden. Belastbar wird die Zusage erst mit einem
Auftragsstand auf dem Server. → Issue #311

## Verworfene Alternativen

**Beim wartenden Knopf bleiben, bis der Server einen Auftragsstand hat.** Wäre
der saubere Weg und heißt: nichts tun, bis jemand anderes etwas baut. Der
Zwischenschritt hier kostet wenig und ist auch dann nicht falsch, wenn der
Auftragsstand kommt — die Leiste und der Takt bleiben, nur die Quelle wechselt.

**Den Lauf in eine Seite legen und beim Verlassen abbrechen.** Genau das, was
heute passiert, nur ohne Wartebildschirm. Der Vermieter verlöre das Lesen, ohne
dass es ihm jemand sagt.

**Die Zusage „wir melden uns" ohne Auftragsstand geben.** Eine Zusage, die ein
geschlossener Reiter bricht. Die Leiste sagt deshalb „Sie können
weitermachen" — das gilt —, und nicht „wir melden uns".

**Die Leiste oben.** Dort stehen Schrittfolge und Überschrift, und die sagen,
wo der Vermieter ist. Was nebenher läuft, ist das Leisere von beidem.

## Folgen

2026-09-22 `components/lesevorgang.tsx` hält den Lauf: `starte(stufe, ids)`
schickt ab, kehrt zurück und liest danach im Hintergrund. Ein zweiter Aufruf
während eines laufenden Laufs wird abgewiesen — zwei Schleifen über dieselben
Blätter verdoppeln nur die Last auf dem Lesedienst, und der ist die Engstelle
(Issue #318).

2026-09-22 `components/leseleiste.tsx` zeigt Ring, Zähler und den jüngsten
Fund; danach die Bilanz und, wenn nötig, was nicht gelesen werden konnte. Sie
steht unten, über der Seite, und fängt keine Klicks ab, die dem Knopf darunter
gelten.

2026-09-22 `Lesebildschirm` ist entfallen. `useStationAbschicken` ist auf das
Abschicken zusammengeschrumpft und gibt den Knopftext nur noch für diesen einen
Augenblick.

2026-09-22 `app/einrichtung/layout.tsx` ist neu. Es tut nichts außer den Lauf
und die Leiste zu halten; die Seiten bringen ihren `Seitenrahmen` weiter selbst
mit.

2026-09-23 **Punkt 3 gilt für den Fehlerfall, nicht für den Erfolg.** „Bleibt
stehen, bis der Vermieter sie wegnimmt" ist für die Absage begründet — eine
Absage, die von allein verschwindet, hat niemand gesehen — und hat den Erfolg
mitgenommen, ohne dass es für ihn einen Grund gab. Beim Testen am 2026-09-22
musste „Fertig gelesen" auf jeder folgenden Seite erst weggeklickt werden
(Issue #334). `components/leseleiste.tsx` lässt den Erfolg jetzt nach vier
Sekunden von selbst gehen (`ERFOLG_STEHT_MS`); die Uhr beginnt, wenn das Lesen
zu Ende ist, und hält an, solange der Zeiger auf der Leiste liegt. Das Kreuz
bleibt. Ein Blatt, das nicht gelesen werden konnte, hält die Leiste weiter
stehen, bis der Vermieter sie wegnimmt.

2026-09-23 **Die Leiste deckt.** Sie liegt über wechselndem Inhalt, auch über
der weißen Seite eines Dokuments, und war dort im Dunkelmodus nicht mehr zu
lesen (Issue #335). Sie trägt jetzt `glas-deckt`, den Grund der schwebenden
Ebenen; siehe ADR 0153, Folgen vom selben Tag.

2026-10-02 **Die Leiste beginnt in der Mitte.** Ein neues Lesen meldet sich
zuerst groß in der Mitte des Bildschirms und zieht nach einigen Sekunden an den
unteren Rand. Unten bleibt der Ort, an dem sie das Lesen begleitet. → ADR 0249

## Offene Punkte

2026-09-22 **Die Prüfen-Seite kennt keinen eigenen Zustand „wird gerade
gelesen".** Sie zeigt ein noch ungelesenes Blatt so, wie sie es immer getan hat,
und füllt es, sobald der Takt sie neu laden lässt. Ob dort ein eigenes Zeichen
stehen sollte — der Ring an der Karte, die gerade an der Reihe ist —, ist nicht
entschieden.

2026-09-22 **Nicht am Bildschirm abgenommen.** Typen, Regelprüfung, Tests und
Bau sind grün; die Leiste im Lauf hat noch niemand gesehen. Der Weg dorthin
führt über ein gelesenes Blatt, und der Lesedienst wies am 2026-09-22 mit
HTTP 429 ab (Issue #318).

2026-10-09 Erledigt ist der erste Punkt, „wird gerade gelesen“: seit ADR 0326
öffnet die Prüfseite erst, wenn die Station gelesen und zusammengefügt ist.
Steht dort trotzdem ein ungelesenes Blatt (vor der Warteseite, oder nach
„Noch einmal lesen“), heißt es „noch nicht gelesen“ und nicht mehr „Weder ein
Mietvertrag noch ein Mieterhöhungsschreiben“; ein endgültig gescheitertes
hat einen eigenen Grund (Issue #904, Notiz 4).
