---
id: 0048
titel: Die Form der Fachdaten und die Mechanik ihrer Zwischenlagerung liegen in getrennten Dateien
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - lib/modell.ts
  - app/speicher.ts
  - app/erfassung.tsx
grundlage: []
verwandt: [0019, 0043, 0045]
ersetzt:
geprueft: entfaellt
---

## Kontext

`lib/modell.ts` trug 852 Zeilen und darin zwei verschiedene Dinge.

Das eine ist die **Form der Fachdaten**: welche Felder ein Objekt, eine
Einheit, ein Mietverhaeltnis und ein Beleg haben, und was an ihnen noch fehlt.
Die Feldnamen entsprechen absichtlich denen der Migrationen, damit beim Wechsel
des Speicherorts die Formulare unveraendert bleiben (ADR 0019). Das ist
Fachwissen und haengt am Datenbankschema.

Das andere ist die **Mechanik der Zwischenlagerung**: Browserspeicher,
Sicherungsdatei, das Nachziehen aelterer Bestaende. Das gehoert zur Oberflaeche
und aendert sich mit ihr.

Solange beides in einer Datei lag, war jede neue Eingabemaske zugleich eine
Schemafrage. Nach ADR 0043 gehoert `lib/` dem Gruender und `app/` der
Oberflaeche — die Datei lag also vollstaendig auf der falschen Seite fuer ihre
eine Haelfte, und wer die Oberflaeche baut, brauchte fuer jede Aenderung eine
Freigabe.

## Entscheidung

`lib/modell.ts` behaelt die Form: Typen, Vorlagen, die Geldhilfen und die vier
`offenePunkte*`-Funktionen.

`app/speicher.ts` bekommt die Mechanik: `SCHLUESSEL`, `UMBENANNTE_CODES`,
`normalisiere`, `ladeBestand`, `speichereBestand`, `alsSicherung`,
`ausSicherung`, `Sicherungsbefund` und `neueId`.

Die Abhaengigkeit geht **nur in eine Richtung**: `app/speicher.ts` kennt
`lib/modell.ts`, `lib/` kennt `app/` nicht.

Der Umzug ist zeichenweise. Keine Zeile wurde beim Verschieben geaendert.

## Begruendung

Der Schnitt folgt der Zustaendigkeit und nicht der Technik. Beide Haelften sind
reiner Zustandscode ohne Netz; man koennte sie beliebig anders teilen. Die
Frage, die zaehlt, ist: **wer entscheidet, wenn sich das aendert?** Ein neues
Feld am Objekt ist eine Schemafrage und gehoert dem Gruender. Ob der Bestand im
`localStorage` oder woanders liegt, ist eine Frage der Oberflaeche.

`neueId` geht mit der Mechanik, obwohl es nach Fachwissen aussieht. Die Vorlagen
nehmen die Kennung als Argument entgegen und erzeugen sie nicht selbst; wer
eine Zeile anlegt, entscheidet ueber die Kennung, und das sind die Oberflaeche
und das Nachziehen.

Die vier `offenePunkte*`-Funktionen bleiben bei der Form, obwohl sie deutsche
Saetze ausgeben und damit an der Oberflaeche sichtbar werden. Was fehlt, ist
eine fachliche Aussage — dass ein Mietverhaeltnis ohne Beginn nicht rechenbar
ist, gilt unabhaengig davon, wie es angezeigt wird. Dass die Saetze selbst
dort stehen, ist ein zweites Problem und wird hier nicht geloest.

`app/speicher.ts` und nicht `lib/speicher.ts`, weil der Ort den Besitz
entscheidet. In `lib/` waere die Datei nach ADR 0043 weiterhin
freigabepflichtig, und die Trennung haette nichts bewirkt.

## Verworfene Alternativen

**Alles in `lib/modell.ts` lassen und `CODEOWNERS` je Datei feiner schneiden.**
Ginge nicht: `CODEOWNERS` kennt Dateien, nicht Zeilenbereiche. Eine Datei
gehoert einer Seite.

**Die Form ebenfalls nach `app/` verschieben.** Kuerzester Weg zu „die
Oberflaeche kann arbeiten" und falsch: die Feldnamen haengen am Schema, und ein
Feld dort umzubenennen, ohne die Migration anzufassen, ist genau der Fehler,
den ADR 0019 vermeiden will.

**Erst die Trennung, dann den Speicherort wechseln, in einem Schritt.** Haette
zwei Umbauten vermengt. Ein zeichenweiser Umzug ist pruefbar — man vergleicht
die Bloecke —, ein Umzug mit gleichzeitiger Aenderung nicht mehr.

**`neueId` bei der Form lassen.** Vertretbar, weil eine Kennung zur Zeile
gehoert. Faellt aus, weil dann `normalisiere` und die Oberflaeche aus zwei
Dateien importieren muessten, ohne dass jemand etwas gewinnt.

## Folgen

`lib/modell.ts` schrumpft von 852 auf 613 Zeilen, `app/speicher.ts` hat 270.
`app/erfassung.tsx` importiert jetzt aus zwei Quellen statt aus einer; kein
Aufrufer hat sich sonst geaendert.

`tests/mietverhaeltnis.test.ts` zieht `ausSicherung` aus `@/app/speicher`. Die
Golden Tests zum Umzug aus Fassung 1 bleiben unveraendert und gruen — sie sind
der Nachweis, dass der Umzug nichts verschoben hat.

**`.github/CODEOWNERS` musste nicht geaendert werden.** `app/` steht dort nicht
und ist damit frei; `lib/` steht dort und bleibt geschuetzt. Der Besitz wandert
allein durch den Umzug der Datei. Das ist der Beleg dafuer, dass der Zuschnitt
nach Ordnern funktioniert, sobald die Ordner stimmen.

Nach ADR 0045 Pruefung 2 darf `app/` nicht unmittelbar aus `lib/server/`,
`lib/beleg/` oder `lib/abrechnung/` importieren. `app/speicher.ts` importiert
aus `lib/modell.ts` und faellt nicht darunter.

## Offene Punkte

**Die deutschen Saetze stehen weiterhin im Kern.** Die vier
`offenePunkte*`-Funktionen geben fertige Saetze aus, ebenso `hindernisse()` in
`lib/rechnen.ts` und die geworfenen Meldungen in `lib/abrechnung/zeit.ts` und
`umlage.ts`. Wer die Oberflaeche baut, kann sie damit nicht umformulieren, ohne
den Kern anzufassen. Eigene Entscheidung, hier nur benannt.

**`app/speicher.ts` liegt unter `app/` und ist damit ungeschuetzt.** Solange nur
eine Person schreibt, ist das folgenlos. Sobald ein zweiter Zugang besteht, ist
die Datei aenderbar, ohne dass jemand mitliest — beabsichtigt, aber es heisst
auch, dass ein Fehler im Nachziehen aelterer Bestaende dort unbemerkt entstehen
kann. Die Golden Tests dazu liegen in `tests/` und sind geschuetzt.

**Ob die Grenze an der richtigen Stelle liegt**, zeigt die erste
Oberflaechenaenderung, die trotzdem `lib/modell.ts` anfassen muss. Bis dahin ist
der Schnitt eine begruendete Vermutung.
