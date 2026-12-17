---
id: 0471
titel: Der Tagesgruß entfällt, es bleibt der Wochenrückblick mit Anlass
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - components/tagesgruss.tsx
  - app/tagesgruss.ts
verwandt: [0377, 0406, 0454]
ersetzt: 0247
geprueft: entfaellt
---

## Kontext

ADR 0247 hat zwei Vollbilder gebaut: beim ersten Öffnen eines Tages den
Tagesgruß, beim ersten Öffnen einer Woche den Wochenrückblick. Den
Wochenrückblick regeln seit ADR 0377 und ADR 0406 eigene Entscheidungen, und
er kommt nur, wenn es einen Anlass gibt. Für den Tagesgruß galt ADR 0247
weiter: „Guten Tag, ‹Name›.“ und darunter, was seit dem letzten Besuch
dazugekommen ist, notfalls „ist nichts dazugekommen“.

Lasse wollte am 2026-11-05 zuerst den Gruß nur noch zeigen, wenn es
Neuigkeiten gibt. Als neu zählt der Tagesgruß aber nur Dokumente und
Rechnungen, die seit dem letzten Öffnen in diesem Browser erfasst wurden. Das
sind fast immer die eigenen Uploads vom Vortag. Andere Neuigkeiten kennt er
nicht. Lasse hat daraufhin entschieden, den Tagesgruß ganz wegzulassen.

## Entscheidung

Den Tagesgruß gibt es nicht mehr. Beim Öffnen der Anwendung kommt nur noch
der Wochenrückblick aus ADR 0406, und nur mit Anlass.

Wird der Rückblick fällig, sieht die Anwendung still nach, und die Seite
bleibt dabei sichtbar. Erst wenn ein Anlass feststeht, legt sich der
Rückblick darüber. Ohne Anlass und wenn das Laden scheitert, kommt nichts,
und die Woche bleibt offen wie bisher.

`?tagesgruss=zeigen` entfällt, `?tagesgruss=woche` bleibt zum Ansehen.

## Begründung

Ein Vollbild vor der Arbeit muss etwas sagen, das der Vermieter noch nicht
weiß. Das ist dieselbe Begründung wie in ADR 0377 für den Rückblick. Die
eigenen Uploads kennt er, und „ist nichts dazugekommen“ sagt nichts. Was
seit gestern dazukam, zeigt die Zentrale ohnehin (ADR 0454).

## Verworfene Alternativen

- **Den Tagesgruß nur zeigen, wenn seit dem letzten Besuch ein Dokument
  dazukam.** Lasses erster Wunsch. Verworfen von ihm selbst, als klar war,
  dass das fast nur die eigenen Uploads sind.
- **Andere Neuigkeiten als Anlass suchen** (etwa im Hintergrund fertig
  gelesene Dokumente). Nicht beauftragt. Ein solcher Anlass würde den
  Rückblick erweitern, nicht den Tagesgruß zurückholen.

## Folgen

- Der Vermieter sieht beim täglichen Öffnen sofort die Zentrale.
- Datei und Komponente heißen weiter `tagesgruss`, weil `app/tagesgruss.ts`
  auch den Besuch und die Woche führt und der Speicherschlüssel im Browser
  daran hängt.
- Der Rückblick legt sich jetzt immer erst nach dem Laden über die Seite.
  Bisher geschah das nur, wenn heute schon gegrüßt worden war.
- 2026-11-06: Aus ADR 0247 gilt für den Wochenrückblick unverändert weiter:
  die Sätze sind feste Vorlagen mit den Daten, kein Sprachmodell (Regel 3),
  Beträge kommen vom Server, wann er zuletzt kam, merkt sich der Browser,
  und beim Schließen geht es auf den Start (Nico in #1573).
- 2026-11-06: `?tagesgruss=woche` holt den Rückblick auch in einer Woche,
  die ihn schon hatte; gezeigt wird er auch dann nur mit Anlass.
