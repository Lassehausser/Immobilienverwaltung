---
id: 0450
titel: Die Datenbank der Tester ist ein kostenloses Supabase-Projekt in Frankfurt; Datenbank und Dateien werden jede Nacht mit Lasses öffentlichem Schlüssel verschlüsselt, 180 Tage bei Fly in Frankfurt aufbewahrt, und der geübte Rücksprung läuft in eine Wegwerfdatenbank im GitHub-Lauf
status: entschieden
datum: 2026-10-30
bereich: betrieb
betrifft:
  - .github/workflows/
  - scripts/ziel.mjs
  - scripts/sicherung-zaehlung.sql
  - scripts/lege-person-an.mjs
  - scripts/lege-testnutzer-an.mjs
  - scripts/konto-zuruecksetzen.mjs
  - scripts/konto-entfernen.mjs
  - supabase/projekte.json
grundlage:
  - "Supabase, Pricing (abgerufen 2026-10-29, nach ADR 0440)"
  - "Supabase, Database Backups (abgerufen 2026-10-29, nach ADR 0440)"
  - "Tigris, Bucket Locations (abgerufen 2026-10-30)"
verwandt: [0003, 0005, 0016, 0017, 0438, 0439, 0441]
ersetzt: [0440]
geprueft: entfaellt
---

## Kontext

ADR 0440 hat am 2026-10-29 die Datenbank der Tester und ihre Sicherung
festgelegt: ein zweites kostenloses Supabase-Projekt, jede Nacht eine eigene
verschlüsselte Sicherung von Datenbank und Dateien, dreißig Tage aufbewahrt,
und erst ein geübter Rücksprung in ein Wegwerfprojekt zählt.

Am 2026-10-30, beim Planen des Baus, drei Dinge:

- **Lasse, Antwort 3:** länger als dreißig Tage, 180. Den Schlüssel hält er.
- **Ein Wegwerfprojekt gibt es auf dem kostenlosen Tarif nicht.** Er erlaubt
  zwei Projekte je Organisation (ADR 0440, Kontext). Das sind die
  Übungsdatenbank und die der Tester. Ein drittes kostet Geld oder hält eines
  der beiden an.
- **Wo die Sicherung liegt**, war in ADR 0440 offen: geplant ein Speicher bei
  Fly in Frankfurt. Fly bietet dafür Tigris an. Ein Eimer dort lässt sich auf
  einen einzigen Ort festlegen, auch Frankfurt (`fra`); dann verlassen die
  Daten diesen Ort nicht (Tigris, Bucket Locations).

## Entscheidung

**Die Datenbank der Tester ist ein zweites, kostenloses Supabase-Projekt in
der Region Frankfurt. Sie ist die Echtdatenbank aus ADR 0017. Sie wird jede
Nacht selbst gesichert, und die Sicherung bleibt 180 Tage.**

1. **Jede Nacht eine eigene Sicherung** der Datenbank und aller Dateien, als
   Lauf bei GitHub. Sie wird im Lauf verschlüsselt, bevor sie ihn verlässt.
2. **Verschlüsselt mit Lasses öffentlichem Schlüssel.** Der Lauf kennt nur
   den öffentlichen Teil und kann die eigene Sicherung nicht öffnen. Den
   privaten Teil hält Lasse. *(Von Claude festgelegt, zur Bestätigung.)*
3. **Abgelegt in einem Eimer bei Tigris, nur in Frankfurt**, und 180 Tage
   aufbewahrt. Was älter ist, entfernt der Lauf selbst.
4. **Kein Rücksprung auf die Minute.** Der Stand der letzten Nacht reicht.
5. **Erst der geübte Rücksprung zählt.** Die Sicherung erfüllt Stufe B
   Punkt 2 aus ADR 0016 erst, wenn sie einmal zurückgespielt und an
   Stichproben verglichen wurde: ein Konto, seine Dokumente, eine Datei.
   Zurückgespielt wird in eine **Wegwerfdatenbank im GitHub-Lauf**, dieselbe
   Art, die die Prüfung jeder Einreichung startet, und verglichen gegen ein
   Verzeichnis, das die Sicherung selbst mitschreibt. Das Datum steht dann
   unter Folgen. *(Von Claude festgelegt, zur Bestätigung.)*
6. **Wechsel auf Pro, sobald 70 % des Platzes für Dateien belegt sind.** Die
   nächtliche Sicherung meldet den Füllstand.
7. **Jedes Skript, das schreibt, nennt vorher sein Ziel** und verweigert die
   Datenbank der Tester ohne ausdrückliche Angabe (#1425). Welches Projekt
   welche Datenbank ist, steht in `supabase/projekte.json`.

## Begründung

**180 statt 30 Tage**, weil Lasse es so will. Ein Fehler, der erst nach Wochen
auffällt (ein Feld, das still leer geschrieben wurde), ist mit dreißig Tagen
nicht mehr zurückzuholen. Der Platz kostet wenig: die Datenbank ist auf dem
kostenlosen Tarif höchstens 500 MB groß, die Dateien höchstens 1 GB.

**Öffentlicher Schlüssel statt gemeinsamem Passwort**, weil sonst das
Passwort als Geheimnis bei GitHub läge und jeder, der das Repository
verwalten darf, die Sicherung öffnen könnte. So kann der Lauf schreiben, aber
nicht lesen. Das Werkzeug dafür (`openssl`) liegt auf dem Mac und im Lauf
schon da (ADR 0005, keine neue Abhängigkeit).

**Wegwerfdatenbank im Lauf statt Wegwerfprojekt**, weil der kostenlose Tarif
kein drittes Projekt hat und die Prüfung jeder Einreichung ohnehin eine
vollständige Supabase-Umgebung im Lauf startet (ADR 0024). Was dort
zurückgespielt und verglichen ist, beweist, dass die Sicherung vollständig und
lesbar ist. Für den Ernstfall geht der Rücksprung in die Datenbank der Tester
selbst, nach dem geübten Ablauf.

**Tigris in Frankfurt**, weil ADR 0439 Fly ohnehin wählt und so kein weiterer
Anbieter dazukommt. Ein Eimer mit nur einem Ort hält die Sicherung in der EU.

## Verworfene Alternativen

**30 Tage wie in ADR 0440.** Lasse, Antwort 3.

**Ein gemeinsames Passwort zum Verschlüsseln.** Siehe Begründung.

**Ein drittes Supabase-Projekt für den Rücksprung.** Kostet Geld oder hält die
Übungsdatenbank an. Siehe Begründung.

**Zurückspielen am eigenen Rechner.** Dort läuft keine Supabase-Umgebung
(kein Docker), und der Rücksprung wäre nicht wiederholbar.

**Die Sicherung als Ablage eines GitHub-Laufs.** GitHub hält sie höchstens 90
Tage, also weniger als verlangt.

## Folgen

Lasse erzeugt einmal ein Schlüsselpaar auf dem Mac. Der private Teil gehört an
zwei Orte, nicht an einen (ADR 0440, Folgen): Passwortmanager und Ausdruck.

Für den geübten Rücksprung braucht der Lauf den privaten Teil. Er steht dafür
nur für diesen einen Lauf als Geheimnis bei GitHub und wird danach entfernt.
Fehlt er, bricht der Lauf ab und sagt das.

Die nächtliche Sicherung braucht vollen Lesezugang zur Datenbank der Tester
und den Schlüssel zum Eimer. Beides steht als Geheimnis bei GitHub.

Die Grenzen des kostenlosen Tarifs gelten auch für die Klickspur (ADR 0441):
500 MB Datenbank.

2026-11-04: Die Wache aus Punkt 7 gilt jetzt auf allen Wegen; bisher galt sie
in den vier schreibenden Skripten (#1425, Durchsicht vom 2026-11-04). Die
Datenbanktests brechen vor der ersten Zeile ab, wenn `.env` auf die
Datenbank der Tester oder ein unbekanntes Projekt zeigt
(`tests/datenbank-ziel.mjs`). `lauf-sichern.mjs` fragt sie, bevor es ein
Konto auf den Rechner kopiert. Eine Adresse ausserhalb von `supabase.co`, die
nicht dieser Rechner ist, gilt als unbekanntes Projekt. „Online stellen“ und
die Sicherung vergleichen die Adressen bei GitHub mit `projekte.json`
(`scripts/tester-ziel.mjs`). Welche Skripte die Wache rufen, sucht
`tests/schreibziel.test.ts` selbst; eine feste Liste gibt es nicht mehr.

2026-11-04: Unter `betrifft` stand `scripts/sicherung-dateien.mjs`; die Datei
gab es nie, das Laden der Dateien steht im Lauf selbst. Berichtigt auf
`scripts/sicherung-zaehlung.sql`. Die Sicherung startet seit diesem Tag um
23:47 statt um 03:17 deutscher Zeit, weil GitHub die Läufe um sechs bis sieben
Stunden verspätet startete; sie trägt die Liste der Migrationen, zählt
`intern` und `laeufe` mit und meldet auch den Füllstand der Datenbank. Den
Ernstfall regelt ADR 0465.

## Offene Punkte

Ob der nächtliche Zugriff das Anhalten des kostenlosen Projekts nach sieben
Tagen verhindert. Solange Tester arbeiten, stellt sich die Frage nicht.
