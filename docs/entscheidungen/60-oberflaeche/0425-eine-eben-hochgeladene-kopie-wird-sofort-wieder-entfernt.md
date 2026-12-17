---
id: 0425
titel: Eine eben hochgeladene Kopie einer vorhandenen Datei wird sofort wieder entfernt, und das vorhandene Exemplar tritt an ihre Stelle
status: entschieden
datum: 2026-10-28
bereich: oberflaeche
betrifft:
  - components/upload.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - components/objekt-aus-unterlagen.tsx
grundlage: []
verwandt: [0130, 0365, 0367, 0080]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Anlegen eines Objekts aus Unterlagen (`/objekte/neu`) legt jede Datei ein
neues Dokument an, auch wenn dieselbe Datei schon im Konto liegt. Der Server
erkennt das am Fingerabdruck und meldet es an der Zeile (`dieselbe_datei`, ADR
0130). Die Seite zeigt dazu den Satz „Diese Datei liegt schon vor …“, übernimmt
die Kopie aber trotzdem in die Liste, die sie lesen lässt.

Im Testlauf vom 2026-10-28 hat Nico denselben Stapel zweimal hochgeladen, weil
der erste Durchgang nur zwei von sechzehn Dateien gelesen hatte (behoben im
Zweig `knopf-nach-uploads`). Beim zweiten Mal trugen fast alle Zeilen den
orangen Satz. Was davon schon geprüft war, was nur gelesen und was noch gar
nicht, sagte die Seite nicht. In die Prüfung gingen die Kopien und nicht die
Originale. Eine noch ungelesene Kopie wird außerdem noch einmal gelesen und
kostet noch einmal.

Nico, 2026-10-28: „Wie könnte man das besser machen, sodass die Unterlagen, die
schon mal hochgeladen wurden, gleich aussortiert werden und dann nur die neuen
Dokumente gezeigt werden? Außerdem: Was ist, wenn jemand Dokumente hochlädt, die
zwar schon mal hochgeladen, aber nicht geprüft wurden? Die sollten ja dann
immer noch geprüft werden.“

## Entscheidung

Gilt für **jedes Hochladen über die Ablagefläche** (`components/upload.tsx`),
in der Einrichtung wie in der Anwendung, und nur für neue Uploads. Meldet der
Server an einer eben hochgeladenen Datei `dieselbe_datei` mit Grund
`hochgeladen`, gilt:

**Erstens: Die Kopie geht wieder.** Die Ablagefläche entfernt die eben
angelegte Kopie sofort (`belegEntfernen`). In ihrer Liste steht an ihrer Stelle
das vorhandene Exemplar (`dieselbe_datei.beleg_id`) mit einem Satz, dass die
Datei schon da war.

**Zweitens: Was mit dem vorhandenen Exemplar geschieht, hängt an seinem Stand.**

- **Nicht geprüft:** Es zählt für die Seite wie eine neue Datei. Beim Anlegen
  aus Unterlagen kommt es mit in die Prüfung. Gelesen wird es nur, wenn es noch
  ungelesen ist.
- **Geprüft oder übernommen:** Es kommt nicht noch einmal in die Prüfung. Die
  Zeile sagt in einem Satz, wo es schon steht, mit einem Verweis darauf.

**Drittens: Beim Anlegen aus Unterlagen steht über der Liste, was aus dem
Stapel geworden ist.** Ein Satz wie „16 Dateien: 11 neu, 3 schon da und noch zu
prüfen, 2 schon übernommen.“ Fehlt eine der Gruppen, fehlt auch ihr Teil im
Satz.

**Viertens: Was schon doppelt im Konto liegt, bleibt.** Entfernt wird nur die
Kopie, die eben in diesem Hochladen entstanden ist. Ältere Kopien behalten
ihren Hinweis (ADR 0365) und die Duplikat-Seite (ADR 0367).

Grund `uebernommen`, also dieselbe Datei in einem anderen Objekt, bleibt wie in
ADR 0130: Die Kopie bleibt, der Hinweis steht, und der Vermieter entscheidet.

## Begründung

**Wer etwas noch einmal hochlädt, will in aller Regel weitermachen und nichts
verdoppeln.** Die Kopie hat keinen eigenen Wert: Sie ist Byte für Byte das
vorhandene Dokument. Behält man sie, liegen zwei Exemplare im Konto, die später
jemand auf der Duplikat-Seite (ADR 0367) wieder zusammenführen muss.

**Geprüft wird das Original, weil an ihm schon Arbeit hängt.** Ein gelesenes
Original kostet nichts mehr, der Server gibt sein Ergebnis zurück
(`lib/server/lesen.ts`, `liesEinmal`). Eine Kopie würde dieselbe Arbeit noch
einmal anstoßen.

**Kein Widerspruch zu ADR 0130.** Dort geht es um ähnliche Rechnungen (gleiche
Nummer, gleicher Betrag). Bei ihnen ist nicht sicher, dass es dieselbe ist, und
deshalb steht ein Hinweis und keine Sperre. Hier ist die Datei nachweislich
dieselbe. Gesperrt wird nichts: Der Vermieter verliert kein Dokument, er
bekommt das, das er schon hat.

**An einer Stelle und überall.** Nico, 2026-10-28: „Die Kopie, also jedes
Duplikat, sollte doch ab jetzt automatisch gelöscht werden.“ Jede Seite lädt
über dieselbe Ablagefläche hoch. Sitzt die Regel dort, gilt sie für die
Einrichtung, die Dokumente, die Rechnungen und das Anlegen aus Unterlagen
zugleich, und eine neue Seite bekommt sie von allein.

**Nicht rückwirkend.** Eine ältere Kopie kann schon geprüft, einem Objekt
zugeordnet oder in eine Abrechnung eingegangen sein. Sie still zu entfernen
hieße, an einem Stand zu rühren, den der Vermieter bestätigt hat. Dafür gibt es
die Duplikat-Seite.

**Nur in der Oberfläche.** Der Server liefert alles, was gebraucht wird: den
Grund und die Kennung des Kopfes schon in der Antwort des Hochladens
(`lib/server/belege.ts`), an der Belegliste `vom_nutzer_geprueft` und
`automatisch_uebernommen_am`. Entfernen gibt es schon, und es lässt sich
zurückholen. Kein Eingriff in fremde Pfade.

## Verworfene Alternativen

- **Die Kopie gar nicht erst ablegen**, also am Server vor dem Speichern
  abweisen. Das wäre sauberer, weil nichts angelegt und wieder entfernt wird.
  Es ändert aber `lib/server/belege.ts` und die Antwort des Hochladens, also
  Lasses Pfade. Kann später kommen, siehe Offene Punkte.
- **Nur den Hinweis deutlicher machen.** Das löst nicht, dass die Kopie statt
  des Originals in die Prüfung geht.
- **Doppelte stillschweigend weglassen, ohne Satz.** Dann fragt sich der
  Vermieter, wo seine Datei geblieben ist.

## Folgen

- Nach einem Hochladen steht jede Datei genau einmal in der Liste der
  Ablagefläche, als neues oder als vorhandenes Exemplar.
- `onHochgeladen` meldet der Seite bei einer entfernten Kopie die Kennung des
  vorhandenen Exemplars, damit die Seite mit ihm weitermacht.
- `ObjektAusUnterlagen` bekommt die Kennungen der vorhandenen, ungeprüften
  Exemplare mit. Geprüfte bekommt es nicht.

## Offene Punkte

- Ob der Server eine Kopie desselben Kontos schon beim Hochladen abweisen
  soll, statt sie anzulegen. Das wäre ein Issue für Lasse.
- Ob die Antwort des Hochladens selbst sagt, dass das andere Exemplar geprüft
  ist. Heute liest die Seite es aus der Belegliste nach.

## Status

Entschieden am 2026-10-28 von Nico.
