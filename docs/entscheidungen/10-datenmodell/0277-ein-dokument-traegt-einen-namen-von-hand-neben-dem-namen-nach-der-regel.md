---
id: 0277
titel: Ein Dokument trägt neben dem Namen nach der Regel einen Namen von Hand und seinen Dateinamen; der Name von Hand gilt überall, leer setzt zurück
status: entschieden
datum: 2026-10-05
bereich: datenmodell
betrifft:
  - supabase/migrations/0087_name_von_hand.sql
  - lib/beleg/benennung.ts
  - lib/server/belege.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - lib/database.types.ts
  - app/api/belege/[id]/name/route.ts
grundlage: []
verwandt: [0068, 0088, 0113, 0150, 0218, 0278]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein Dokument heißt seit ADR 0113 nach dem, was auf ihm steht, und seit
ADR 0150 nach dem Mieter, wo es an einem Mietverhältnis hängt. Der Name wird
bei jeder Abfrage neu gebildet und nie gespeichert (`benenne()`,
`lib/beleg/benennung.ts`). ADR 0113 hat das Umbenennen von Hand ausdrücklich
offen gelassen: „Ein Feld zum Umbenennen bleibt später möglich; es braucht dann
die Spalte, die hier verworfen wurde.“

Im Testlauf der Einrichtung vom 2026-10-04 (Issue #651) hießen die Dokumente
„Hausgeldabrechnung 1“ bis „4“, „Gebührenbescheid 1“ bis „6“,
„Messdienstabrechnung 1“ bis „3“, „Wirtschaftsplan 1“ und „2“, „Rechnung 1“,
„Betriebskostenabrechnung 1“ und „2“. Keines war einem Haus zugeordnet, und
ohne Haus stehen weder Jahr noch Absender noch Anschrift im Namen; gleichartige
Dokumente werden nur durchgezählt. Der Vermieter hatte seine Dateien auf dem
Rechner unter eigenen Namen abgelegt und erkannte sie nicht wieder. Notiz 1 des
Laufs, wörtlich: „ich muss die Dokumente umbennenung ändern“.

Der Dateiname steht seit jeher als `beleg.original_dateiname` in der
Datenbank. Die Liste liefert ihn mit, gezeigt wird er nirgends.

Lasse hat am 2026-10-04 festgelegt, und den Sollwert am 2026-10-05 bestätigt:

1. Beim Hochladen gilt der Dateiname.
2. Ab dem Prüfen steht die vorgeschlagene Überschrift da, klein darunter der
   Dateiname des Vermieters.
3. In der Dokumentenliste gilt die Namensregel (ADR 0113, ADR 0150).
4. Immer von Hand umbenennbar. Ein Name von Hand gilt dann überall, auch in der
   Liste. Leer setzt auf die Regel zurück.

ADR 0113 und ADR 0150 liegen im Bereich der Oberfläche (`60-oberflaeche/`) und
werden hier nicht fortgeschrieben, sondern ergänzt.

## Entscheidung

**1. Eine Spalte für den Namen von Hand, am Kopf.** Migration 0087 gibt `beleg`
die Spalte `name_von_hand` (Text, nie leer, höchstens 240 Zeichen). Null heißt:
der Name nach der Regel gilt. Gespeichert wird **nur** der Name von Hand; der
Name nach der Regel bleibt abgeleitet und ungespeichert, wie ADR 0113 es
entschieden hat.

**2. Der Name von Hand gehört dem Dokument, nicht der Datei, und wandert
nicht.** Er wird am Kopf geschrieben. Wird später ein anderes Blatt Kopf
(Umhängen nach ADR 0115 und ADR 0218, Zusammenfügen nach ADR 0278), bleibt die
Spalte, wo sie ist; die Liste nimmt den Namen von Hand des Kopfes, sonst den
ersten Namen von Hand seiner angehängten Blätter in Seitenreihenfolge. Kein
Schreibweg muss ihn nachziehen, und keiner kann ihn verlieren.

**3. Die Liste liefert vier Angaben** an jedem Dokument (`Beleg` in
`lib/vertrag.ts`):

- `name` — der Name von Hand, sonst der nach der Regel;
- `name_von_hand` — ob `name` von Hand kommt;
- `name_nach_regel` — der Name nach der Regel, auch wenn ein Name von Hand
  gilt, damit die Oberfläche ihn beim Umbenennen anbieten kann;
- `original_dateiname` — wie bisher.

Welcher Name wo steht, gehört der Oberfläche und folgt Lasses Festlegung oben:
beim Hochladen und Lesen `original_dateiname`, ab dem Prüfen `name` mit
`original_dateiname` klein darunter, in der Liste `name`. Auch an anderer
Stelle, an der der Server ein Dokument beim Namen nennt (`dieselbe_datei`),
gilt `name`.

**4. Umbenannt wird über `PUT /api/belege/[id]/name`** mit `{ "name": … }`,
in derselben Form wie die übrigen Routen unter `app/api/belege/[id]/`:

- Nur an einem Kopf. An einem angehängten Blatt weist der Server ab und nennt
  den Kopf.
- Der Name wird an den Rändern gekürzt, und Leerraum in ihm wird zu einem
  Leerzeichen. Steuerzeichen werden abgewiesen. Höchstens 120 Zeichen.
- Leer, nur Leerraum oder `null` setzt zurück: die Spalte wird am Kopf und an
  allen angehängten Blättern geleert.
- Ein Name setzt die Spalte am Kopf und leert sie an den angehängten Blättern
  desselben Dokuments, damit danach genau dieser Name gilt.
- Auch an einem bestätigten Dokument. Der Name ist keine Angabe aus dem Blatt,
  er geht an keinen Mieter und in keine Rechnung; Regel 8 und ADR 0218,
  Entscheidung 7, betreffen ihn nicht.
- Die Antwort nennt `name`, `name_von_hand` und `name_nach_regel`.
- Jede Änderung steht im Protokoll (ADR 0068) als `beleg.umbenannt`, mit
  `von_hand` (gesetzt oder zurückgesetzt) und ohne den Namen selbst.

## Begründung

**Warum doch eine Spalte.** ADR 0113 hat sie verworfen, weil ein gespeicherter
Name veraltet, sobald das Blatt besser gelesen oder einem Haus zugeordnet wird.
Das gilt für den Namen nach der Regel und bleibt deshalb so. Ein Name von Hand
veraltet nicht: er ist eine Angabe des Vermieters, und genau die soll sich
nicht von selbst ändern. ADR 0113 hat diesen Weg selbst offen gelassen.

**Warum ein Name von Hand überall gilt.** So hat Lasse es festgelegt. Wer einem
Dokument einen Namen gibt, sucht es danach unter diesem Namen; ein Name, der
nur auf einer Seite gilt, wäre ein zweiter Name.

**Warum der Name nicht mitwandert, sondern beim Lesen gesucht wird.** Ein
Dokument wechselt seinen Kopf an drei Stellen: beim Umhängen während des
Lesens, beim Aufteilen und beim Zusammenfügen. Ein Name, der mitwandern muss,
braucht an jeder davon eine Zeile Code, und die vierte Stelle vergisst ihn.
ADR 0113 hat dasselbe Argument für den Namen nach der Regel geführt:
abgeleitet schlägt gemerkt. Abgeleitet wird hier nur, an welcher Zeile er
steht.

**Warum der Name nach der Regel mitgeht.** Die Oberfläche zeigt ihn beim
Umbenennen als Vorschlag und braucht ihn, wenn der Vermieter zurücksetzen will;
ohne ihn müsste sie den Namen nach der Regel selbst bilden, und die Oberfläche
rechnet nicht (AGENTS.md).

**Warum auch an einem bestätigten Dokument.** Regel 8 schützt, was nach außen
geht, und ADR 0218 schützt die Lesung, die der Vermieter bestätigt hat. Ein
Name ist keines von beiden. Ihn nach der Bestätigung zu sperren, hieße, dem
Vermieter für alle übernommenen Dokumente den Namen zu nehmen, den er wählen
wollte.

**Warum der Name nicht ins Protokoll.** Er kann den Namen eines Mieters
tragen. Das Protokoll hält fest, dass etwas geschah (ADR 0068); was genau,
steht im Verlauf aus Migration 0084, der den alten Wert beim Überschreiben
festhält.

## Verworfene Alternativen

**Den Dateinamen als Namen nehmen, bis der Vermieter etwas anderes sagt.** Das
war der Zustand vor ADR 0113, und „IMG_9436.HEIC“ sagt in einer Liste nichts.
Lasse hat die Namensregel für die Liste ausdrücklich beibehalten.

**Den Namen nach der Regel speichern und überschreibbar machen.** Eine Spalte
für beides. Verworfen aus dem Grund von ADR 0113: der gespeicherte Name nach
der Regel veraltet, und man sähe ihm nicht an, ob ihn der Vermieter gewählt
hat oder eine frühere Lesung.

**Den Namen von Hand beim Kopfwechsel mitziehen.** Siehe Begründung.

**Eine eigene Tabelle für Namen.** Je Dokument gibt es höchstens einen Namen
von Hand, und er lebt und stirbt mit der Zeile. Dieselbe Abwägung wie beim
Entwurf in Migration 0079.

**Umbenennen über `PATCH /api/belege/[id]`.** Die Route trägt heute nur das
Entfernen. Ein eigener Pfad je Handlung ist die Form der übrigen Routen unter
`app/api/belege/[id]/` und hält Protokoll und Prüfung getrennt.

## Folgen

2026-10-05: Migration 0087 gibt `beleg` die Spalte `name_von_hand` mit einer
Prüfregel (nicht leer, höchstens 240 Zeichen). Keine neue Tabelle, keine neue
Zugriffsregel. `lib/database.types.ts` ist von Hand nachgetragen, weil der
Arbeitsbaum keine verknüpfte Datenbank hat; nach `npx supabase db push` werden
die Typen nach ADR 0012 neu erzeugt.

2026-10-05: Die Oberfläche baut Nico: der Stift zum Umbenennen auf der
Dokumentseite und im Prüfbildschirm, der Dateiname klein unter der Überschrift
und der Dateiname beim Hochladen und Lesen. Der Server liefert zusätzlich und
bricht nichts; `name` bleibt das Feld, das die Oberfläche heute schon zeigt.

2026-10-05: Entscheidung und Code stehen in derselben Einreichung, entgegen
`ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
Das ist die Ausnahme, die Lasse für Einreichungen aus einem Testlauf
festgelegt hat.

## Offene Punkte

2026-10-05: Ob der Name von Hand auch auf Dokumenten an den Mieter erscheinen
soll, etwa als Bezeichnung einer Anlage, ist nicht gefragt. Heute erscheint er
nur in der Oberfläche.
