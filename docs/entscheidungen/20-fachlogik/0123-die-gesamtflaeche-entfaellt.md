---
id: 0123
titel: Die Gesamtfläche des Hauses entfällt — der Nenner ist die Summe der Wohnungen
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - supabase/migrations/0043_gesamtflaeche_entfaellt.sql
  - lib/vertrag.ts
  - lib/server/stammdaten.ts
  - lib/modell.ts
grundlage:
  - "§ 556a Abs. 1 BGB"
  - "WoFlV"
verwandt: [0026, 0103]
ersetzt:
geprueft: nein
---

## Kontext

`objekt.gesamtflaeche_m2` stand seit Migration 0001 als Pflichtfeld am Haus. Der
Kommentar an der Spalte beschreibt sie als „Gesamtfläche für die Umlage. Nicht
zwingend die Summe der Einheiten: gewerbliche Teilflächen oder nicht vermietete
Bereiche können abweichen" — und verlangt, dass der Vermieter eine Abweichung
von der Summe der Wohnungen ausdrücklich bestätigt. Diese Rückfrage wurde am
2026-09-14 gebaut.

Beim Testdurchlauf am 2026-09-18 störte die Pflicht: die Zahl steht meist auf
der Betriebskostenabrechnung, die der Vermieter ohnehin gleich hochlädt, und
wird trotzdem vorher verlangt.

Beim Nachsehen zeigte sich mehr. **Mit der Zahl wird nirgends gerechnet.** Die
Umlage nach Fläche teilt über die Summe der Wohnungsflächen
(`lib/abrechnung/umlage.ts`), und eine Einheit lässt sich nicht ausnehmen. Die
von Hand eingetippte Zahl speiste allein die Rückfrage, die sie mit sich selbst
verglich.

Und die Begründung an der Spalte trägt nicht:

**Leerstand oder selbstgenutzte Wohnung.** Der Vermieter trägt das
Leerstandsrisiko; die Wohnung bleibt im Nenner, ihr Anteil fällt ihm zu. Genau
so rechnet die Software schon (ADR 0026). Kein Grund, die Fläche zu verkleinern.

**Gewerbe, das separat abrechnet.** Das Mittel ist der **Vorwegabzug** — die auf
das Gewerbe entfallenden Kosten werden vorweg aus dem Topf genommen, nicht die
Fläche verkleinert. Er fehlt in dieser Software und ist als Issue #158 gestellt.

## Entscheidung

**Die Spalte `objekt.gesamtflaeche_m2` entfällt** (Migration 0043), ebenso das
Feld im Vertrag und die Pflicht im Formularmodell.

**Der Nenner der Flächenumlage ist die Summe der Wohnflächen aller Einheiten
des Hauses.** Sie wird gerechnet und nicht erfasst. Wo eine Gesamtfläche
angezeigt werden soll, ist sie diese Summe.

**Die Rückfrage bei Flächenabweichung entfällt mit** — sie verglich zwei Zahlen,
von denen es nur noch eine gibt.

Rechtlich **ungeprüft**: die Einordnung beruht auf einer Recherche vom
2026-09-19.

## Begründung

**Eine Rechengröße wird kein Stammdatum.** Das ist wörtlich die Regel aus
ADR 0103, dort für die Bezugsgröße einer fremden Abrechnung. Hier derselbe Fall
in der anderen Richtung: der Nenner der Umlage ist eine Rechengröße und keine
Eigenschaft des Hauses.

**Zwei Zahlen für dieselbe Sache laufen auseinander.** Die Summe der Wohnungen
ändert sich, sobald eine Wohnung dazukommt oder ihre Fläche berichtigt wird. Die
eingetippte Zahl ändert sich nicht mit. Von beiden ist nur eine die, mit der
gerechnet wird — und es war nie die eingetippte.

**Die Pflicht hielt den Vermieter auf, ohne etwas zu bewirken.** Er musste eine
Zahl heraussuchen, bevor er sein erstes Haus anlegen konnte, und sie floss in
keine Abrechnung ein.

**Sie wurde sogar geraten.** Beim Übernehmen eines Vertrags für ein neues Haus
füllte die Oberfläche das Feld mit der Fläche der **einen** Wohnung, wenn der
Vermieter nichts eintippte. Eine geratene Zahl, die danach wie eine erfasste
aussah.

## Verworfene Alternativen

**Die Zahl erst nach der Betriebskostenabrechnung verlangen.** Der ursprüngliche
Wunsch aus dem Testdurchlauf. Verworfen, weil er die falsche Frage beantwortet:
wenn nirgends mit ihr gerechnet wird, ist nicht der Zeitpunkt das Problem,
sondern das Feld.

**Die Spalte stehen lassen und nicht mehr benutzen.** Verworfen: eine Spalte,
die niemand liest, ist eine Falle für den Nächsten, der sie findet und für
bedeutsam hält. Entscheidung des Projektinhabers vom 2026-09-19 — löschen.

**Den Nenner aus der Umlagefläche nehmen statt aus der Summe.** Das hätte die
Beschreibung an der Spalte wahr gemacht. Verworfen, weil es die Rechtslage
verfehlt: maßgeblich ist das Verhältnis der Wohnfläche zur tatsächlichen
Gesamtwohnfläche der Wirtschaftseinheit, und für das Gewerbe ist der
Vorwegabzug das vorgesehene Mittel.

## Folgen

- 2026-09-19: Migration 0043 löscht die Spalte. Was Vermieter dort eingetragen
  hatten, geht verloren — es hat nie gerechnet.
- 2026-09-19: `flaechenabweichung` und `abweichungsabsage` entfallen aus
  `lib/server/stammdaten.ts`, ebenso `flaechenabweichung_bestaetigt` aus dem
  Vertrag. Zwei Testblöcke fallen mit.
- 2026-09-19: Das Formularmodell verlangt die Zahl nicht mehr. Das **Feld**
  steht dort vorerst weiter, weil `app/` es liest; entfernt wird es mit
  Issue #159, und danach fällt es auch aus `lib/modell.ts`.
- 2026-09-19: Der Vorwegabzug fehlt weiterhin. Er war der einzige Fall hinter
  dem Feld, der wirklich existiert — Issue #158.

## Offene Punkte

- 2026-09-19: Die Rechtslage ist recherchiert und nicht anwaltlich geprüft. Sie
  steht damit auf der Liste in `docs/entscheidungen/KARTE.md`.
- 2026-09-19: `docs/fachwissen/` hat keinen Eintrag zum Verteilungsmaßstab. Die
  Aussagen dieser Entscheidung gehören dorthin, sobald jemand sie prüft.
- 2026-09-19: Ob eine angezeigte „Gesamtfläche des Hauses" überhaupt gebraucht
  wird, ist nicht entschieden. Gerechnet wird ohne sie.
