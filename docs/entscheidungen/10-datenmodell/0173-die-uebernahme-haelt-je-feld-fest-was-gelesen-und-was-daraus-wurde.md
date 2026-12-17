---
id: 0173
titel: Die Übernahme hält je Feld fest, was gelesen wurde und was daraus wurde
status: entschieden
datum: 2026-09-22
bereich: datenmodell
betrifft:
  - supabase/migrations/0055_feldabgleich.sql
  - lib/beleg/abgleich.ts
  - lib/server/feldabgleich.ts
  - lib/server/uebernahme.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/bestaetigen.ts
  - app/api/belege/[id]/feldabgleich/route.ts
  - components/feldabgleich.tsx
grundlage: []
verwandt: [0037, 0042, 0068, 0083, 0091, 0092]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Modell liest ein Blatt, der Vermieter prüft die Werte auf dem
Prüfbildschirm und übernimmt sie, berichtigt, wo er berichtigt (ADR 0091,
0092, 0117). Bis heute war die Übernahme der Schritt, an dem die wertvollste
Auskunft über das Lesen verschwand: **ob** er berichtigt hat. Übrig blieb das
Ergebnis in `mietverhaeltnis`, `eigene_abrechnung` oder `beleg`, und dem
sieht niemand mehr an, was das Modell vorher gesagt hatte, wie sicher es
sich war und wo auf dem Blatt es den Wert gefunden hat.

Die Extraktion (`beleg_extraktion`) bewahrt zwar die Lesung samt Verankerung
(ADR 0083) und das Protokoll die Handlung (ADR 0068). Aber keine der beiden
legt gelesen und übernommen nebeneinander, und wer es nachträglich aus den
Tabellen rekonstruieren will, muss die Zuordnung Vorschlagsfeld zu Spalte
für jeden Fragebogen kennen und gegen Zeilen rechnen, die inzwischen
weitergepflegt sein können.

Dazu kommt eine Zahl, die seit ADR 0037 und 0042 ausdrücklich offen ist:
`SCHWELLE_KLAR` in `lib/vertrag.ts`, ab welcher Wortsicherheit ein Feld als
klar gilt. Sie ist gesetzt und nicht gemessen, ADR 0091 führt sie als offenen
Punkt. Gemessen werden kann sie nur an Paaren aus Sicherheit und Ausgang:
wie oft blieb ein Feld mit 0,85 stehen, wie oft wurde eines mit 0,95
berichtigt. Diese Paare gab es nirgends.

Anstoß des Projektinhabers vom 2026-09-22, im Wortlaut der Anforderung: eine
Funktion, „bei der wir tracken wenn ein ausgelesenes Feld korrigiert wird",
mit der Stelle im Dokument, dem Eingegebenen, den nicht gelesenen Feldern,
und der Konfidenz „auch bei den Feldern die nicht ausgefüllt wurden weil die
Konfidenz zu niedrig war", damit die Schwelle später definiert werden kann.

## Entscheidung

**Bei jeder Übernahme eines gelesenen Blattes entsteht je Feld eine Zeile in
`feldabgleich`**, mit dem, was das Modell gelesen hat (`gelesen`), dem, was
dem Vermieter vorgelegt wurde (`vorgeschlagen`), dem, was er übernommen hat
(`eingegeben`), dem Ausgang (`bestaetigt`, `korrigiert`, `ergaenzt`,
`geleert`), der kleinsten Wortsicherheit des Feldes, ob es verankert war,
und der Fundstelle auf dem Blatt als Kasten in Prozent der Seite.

Fünf Festlegungen dazu:

1. **Auch unveränderte Felder bekommen eine Zeile.** Ein stehengelassener
   Wert ist der Messpunkt dafür, dass das Modell mit dieser Sicherheit recht
   hatte. Nur Berichtigungen zu führen hieße, die halbe Verteilung
   wegzuwerfen, und genau die Verteilung braucht die Schwelle.
2. **Der Server vergleicht, nicht die Oberfläche.** Die Übernahme hat den
   Rumpf mit dem Bestätigten und holt sich die Lesung dazu, die den
   Bildschirm gefüllt hat. Im Rumpf ändert sich nichts. Was gelesen wurde,
   kommt damit aus der abgelegten Extraktion und nicht aus dem Browser.
3. **Nur Felder, die der Vermieter ändern konnte.** Ein Feld, das der
   Bildschirm zeigt und unverändert durchreicht, stünde immer auf
   `bestaetigt` und sähe aus wie ein Urteil. Beim Vertrag zählt die
   Anschrift nur, wenn ein neues Objekt entsteht; wer ein vorhandenes wählt,
   hat die gelesene Anschrift übergangen, nicht bestätigt.
4. **`gelesen` und `vorgeschlagen` sind zwei Spalten.** Heute sind sie
   gleich: kein Prüfbildschirm hält einen Wert wegen seiner Sicherheit
   zurück, er markiert ihn. Die zweite Spalte steht für den Tag, an dem ein
   schwach gelesener Wert nicht mehr vorgelegt wird. Dann sagt `gelesen`
   weiter, was das Modell gesagt hatte, und ob der Vermieter dasselbe tippt,
   ist genau die Messung, die die Schwelle prüft.
5. **Nur einfügen und lesen.** Wie beim Protokoll: ein Messwert, der sich
   nachträglich ändern lässt, ist keiner.

Der Abgleich ist die Nebensache und die Übernahme die Hauptsache. Schlägt das
Ablegen fehl, ist die Übernahme trotzdem geschehen; der Fehler geht auf die
Serverkonsole.

## Begründung

**Der Vergleich gehört an die Übernahme, weil dort beide Seiten zugleich
vorliegen.** Vorher gibt es nur den Vorschlag, nachher nur das Ergebnis, und
das Ergebnis wird weitergepflegt. Nur in diesem einen Aufruf steht das
Bestätigte neben der Lesung, aus der es entstand.

**Feste Spalten statt eines JSON im Protokoll**, weil die Auswertung eine
Abfrage sein soll: alle Felder unter 0,9, die stehen blieben; alle über 0,9,
die berichtigt wurden. Im Protokoll wäre dasselbe ein Feld in
`einzelheiten`, und jede Auswertung finge mit dem Auspacken an.

**Eine eigene Tabelle statt einer Spalte an der Extraktion**, weil ein
Abgleich je Extraktion mehrfach entstehen kann: Bestätigung zurückgenommen,
erneut übernommen. Die Extraktion beschreibt die Lesung und ändert sich nicht
mehr; der Abgleich beschreibt eine Handlung darauf.

**Die drei Werte als Text**, weil ein Feld Betrag, Datum oder Name sein
kann und der Vergleich ein Zeichenvergleich ist. Die Form ist die des
Vorschlags, also Cent, Hundertstel, JJJJ-MM-TT: so hat die Oberfläche den
Wert bekommen, und so lässt er sich ohne Umrechnung neben das Ergebnis
legen. Wo der Rumpf eine andere Einheit führt, Wohnfläche in Quadratmetern,
Personen in Hundertsteln, rechnet der Server den Rumpf in die Form des
Vorschlags um, mit Multiplikation und nicht mit Division.

## Verworfene Alternativen

**Die Oberfläche schickt je Feld mit, was sie gezeigt hat.** Verworfen. Es
wäre ein weiteres Feld in jedem Übernahmerumpf, und „was gelesen wurde" käme
aus dem Browser. Der Server hat die Lesung selbst und braucht die Auskunft
nicht.

**Nur berichtigte Felder festhalten.** Verworfen, siehe Festlegung 1. Der
Name der Anforderung sagt „korrigiert", die Absicht dahinter, die Schwelle
zu messen, braucht beide Seiten der Verteilung.

**Ein Trigger auf den Zieltabellen**, der jede Änderung mitschreibt.
Verworfen aus demselben Grund wie in ADR 0068: er fängt mehr und sagt
weniger. Ein Trigger auf `mietverhaeltnis` sieht eine Zeile entstehen und
weiß nicht, dass sie aus einem Vorschlag kam, geschweige denn aus welchem
Feld.

**Auch die Positionen einer Rechnung und die Kostenarten einer Abrechnung
abgleichen.** Zurückgestellt, nicht verworfen. `PositionEingang` trägt keine
Verbindung zur gelesenen Zeile, aus der er entstand, und die Kostenart einer
Abrechnung wird gedeutet und nicht gelesen. Beides braucht erst eine
Kennung je Zeile, und das ist eine eigene Entscheidung.

**Die Rahmen nicht abzulegen, sondern beim Ansehen neu zu bilden**, wie es
der Vorschlag tut (ADR 0092). Verworfen für diese Tabelle: der Abgleich soll
sagen, wo der Wert stand, als er verglichen wurde. Wird die Extraktion
später neu gelesen oder gelöscht, bleibt die Stelle im Abgleich stehen.

## Folgen

- 2026-09-22: Migration 0055 legt `feldabgleich` an, mit Zugriffsregel für
  `select` und `insert` und Isolationstest im selben Commit (Regel 6).
- 2026-09-22: `lib/beleg/abgleich.ts` fällt das Urteil, rein und ohne
  Abhängigkeit. `lib/server/feldabgleich.ts` führt je Fragebogen die
  Zuordnung Vorschlagsfeld zu Rumpffeld und legt ab. Die drei Übernahmen,
  Vertrag, eigene Abrechnung, Rechnung, rufen es zuletzt auf.
- 2026-09-22: **Die Zuordnung steht zweimal**, einmal in `eingabe()` der
  Prüfbildschirme und einmal auf dem Server. Wer auf dem Bildschirm ein Feld
  dazunimmt, nimmt es auf dem Server dazu, sonst fehlt es im Abgleich.
  `tests/feldabgleich.test.ts` hält die Serverliste gegen den Vorschlag, nicht
  gegen den Bildschirm.
- 2026-09-22: `GET /api/belege/[id]/feldabgleich` liest, die Dokumentseite
  zeigt den jüngsten Abgleich mit Rahmen auf dem Blatt.
- 2026-09-22: Die Rechnungsbestätigung wird von der heutigen Oberfläche nicht
  aufgerufen; der Abgleich dort läuft, sobald sie es tut.
- 2026-09-22: Der Bereich Oberfläche (`components/`, `app/`) ist mit
  angefasst. Nach `.github/CODEOWNERS` gibt der frei, der ihn baut.
- 2026-09-24: Eine Übernahme ohne Blick eines Menschen (ADR 0203) wird mit
  `angesehen` falsch abgelegt, und die spätere Bestätigung schreibt einen
  zweiten Abgleich. Der Ausgang behält seine vier Werte. → ADR 0206

## Offene Punkte

- 2026-09-22: **Die Schwelle ist damit messbar, aber nicht gemessen.** Wer
  sie misst, ändert `SCHWELLE_KLAR` und hakt den Punkt in ADR 0091 ab. Die
  Auswertung dazu, welche Sicherheit welchen Ausgang hatte, ist noch nicht
  gebaut; `zusammenfassung()` in `lib/beleg/abgleich.ts` ist ein Anfang.
- 2026-09-22: **Ob ein „korrigiert" dem Modell anzulasten ist**, sagt der
  Abgleich nicht. Der Vermieter kann einen richtig gelesenen Wert ändern,
  weil der Vertrag veraltet ist. Eine Auswertung muss das
  auseinanderhalten, etwa über die Fundstelle: steht der übernommene Wert
  auf dem Blatt, war die Lesung falsch.
- 2026-09-22: Positionen und Kostenarten, siehe verworfene Alternativen.
