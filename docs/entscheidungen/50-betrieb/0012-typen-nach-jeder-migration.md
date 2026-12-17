---
id: 0012
titel: Nach jeder Migration werden die Typen neu erzeugt und mitcommittet
status: entschieden
datum: 2026-08-07
bereich: betrieb
betrifft:
  - lib/database.types.ts
  - scripts/typen-aktuell.mjs
  - tests/typen-aktuell.test.ts
  - package.json
grundlage: []
verwandt: [0001, 0003]
ersetzt:
geprueft: entfaellt
---

## Kontext

`lib/database.types.ts` wird von `supabase gen types` aus dem Schema erzeugt und
beschreibt den Stand der Datenbank im Moment der Erzeugung. Der Compiler prüft
den gesamten Datenzugriff dagegen.

Diese Prüfung ersetzt das Code-Review, das in diesem Projekt nicht stattfindet.
Wird eine Migration angewendet und die Typdatei nicht neu erzeugt, prüft der
Compiler ab da gegen eine veraltete Wahrheit und meldet grün, obwohl der Code
Spalten anspricht, die es nicht mehr gibt, oder Spalten übersieht, die neu sind.

Das ist schlechter als keine Typen, weil auf die Prüfung vertraut wird.

## Entscheidung

`npx supabase db push` und `npx supabase gen types typescript --linked >
lib/database.types.ts` gehören zusammen. Die neu erzeugte Typdatei wird im
selben Commit wie die Migration eingecheckt.

Durchgesetzt wird das von `scripts/typen-aktuell.mjs`, eingebunden in
`npm run pruefe`. Das Skript vergleicht die Tabellennamen aus allen Migrationen
mit denen in der Typdatei und bricht ab, wenn eine fehlt.

## Begründung

Die Regel existierte vorher nur als mündlicher Hinweis. Genau diese Sorte Regel
hat sich in diesem Projekt als unzuverlässig erwiesen: gemessene
Befolgungsraten für Anweisungen in Konfigurationsdateien liegen bei etwa zwei
Dritteln, mit sinkender Tendenz innerhalb einer Sitzung. Eine Prosa-Regel ist
hier keine Regel.

## Verworfene Alternativen

**Die Typen im CI erzeugen und vergleichen.** Wäre vollständiger, verlangt aber
Datenbankzugangsdaten in der CI. Das ist ein eigenes Risiko und lohnt in dieser
Phase nicht.

**Nur ein Hinweis in AGENTS.md.** Genau der Zustand, der zu dieser ADR geführt
hat.

**Die Typdatei nicht committen.** Dann bräuchte die CI Datenbankzugang, um
überhaupt eine Typprüfung zu machen, und jeder Klon des Repositories ebenso.

## Folgen

Die Prüfung ist absichtlich grob. Sie erkennt neue und entfernte Tabellen,
keine Spalten- oder Enum-Änderungen. Eine Migration, die nur eine Spalte
ergänzt, fällt ihr nicht auf.

Damit bleibt ein Restrisiko, das bewusst hingenommen ist: der häufigste Fall
ist abgedeckt, der Aufwand für eine vollständige Prüfung stünde in keinem
Verhältnis.

- 2026-09-21: **Die beiden Absätze darüber sind überholt.** Die Prüfung
  vergleicht seit Wunsch #53 auch Spalten und Aufzählungswerte. Sie rechnet
  dafür aus allen Migrationen ein Modell des Schemas und hält es gegen die
  Typdatei — ohne Datenbank, ohne Zugangsdaten, damit sie in jedem Klon und in
  der CI läuft.

- 2026-09-21: **Sie schweigt nicht mehr, wenn sie etwas nicht versteht.** Jede
  Anweisung an einer Tabelle oder einem Aufzählungstyp, die sie nicht deuten
  kann, bricht ab statt durchzugehen. Das ist die eigentliche Änderung: eine
  Prüfung, die ihre eigene Lücke verschweigt, ist schlechter als keine.

- 2026-09-21: **Was sie weiterhin nicht kann**, und das steht jetzt auch im
  Kopf des Skripts: sie kennt keine Spaltentypen, nur Namen. Eine Spalte, die
  von `bigint` auf `text` wechselt, fällt ihr nicht auf. Und SQL, das erst zur
  Laufzeit entsteht, liest sie nicht.

- 2026-09-21: **Beim ersten scharfen Lauf ist sie rot geworden.**
  `eigene_abrechnung.gesamtflaeche_m2` stand in Migration 0039 und fehlte in
  der Typdatei: Commit 89055af hat die Spalte am 19.09. von Hand aus der
  erzeugten Datei gestrichen, gemeint war die gleichnamige Spalte an `objekt`
  aus Migration 0043. Zwei Tage lang war eine Spalte für den Code unsichtbar,
  und keine Prüfung hat etwas gesagt. Die drei Zeilen sind wiederhergestellt.

## Offene Punkte

- 2026-09-21: ~~Ausbau auf Spalten- und Enum-Vergleich, sobald es schmerzt.~~
  Erledigt mit Wunsch #53. Es hat geschmerzt.

- 2026-09-21: Die Typdatei wird weiter von Hand geändert werden, obwohl sie
  erzeugt ist — der Vorfall oben ist der Beleg. Die Prüfung merkt es jetzt,
  solange die Änderung von den Migrationen abweicht. Eine Änderung, die zu
  ihnen passt, merkt sie nicht.
