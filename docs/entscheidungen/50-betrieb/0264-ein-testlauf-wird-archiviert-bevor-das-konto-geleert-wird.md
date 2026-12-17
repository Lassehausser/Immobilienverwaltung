---
id: 0264
titel: Ein Testlauf wird in der Datenbank archiviert, bevor das Konto geleert wird
status: entschieden
datum: 2026-10-02
bereich: betrieb
betrifft:
  - supabase/migrations/0083_laeufe.sql
  - scripts/konto-zuruecksetzen.mjs
  - scripts/laeufe.mjs
  - tests/laeufe.test.ts
  - .claude/skills/testlauf/
grundlage: []
verwandt: [0007, 0010, 0016, 0046, 0055, 0058]
ersetzt:
geprueft: entfaellt
---

## Kontext

Lasse und Nico testen die Einrichtung mit ihren eigenen Konten, und zwar
immer wieder von vorn. Dafür wird das Konto geleert: das Profil fällt, und
per Kaskade fällt alles mit, was daran hängt.

Mit dem Konto verschwand bisher auch das, woran sich die Qualität des Lesens
messen lässt: `beleg_extraktion` (was das Modell gelesen hat), `feldabgleich`
(gelesen, vorgeschlagen, eingegeben), `zuordnungsabgleich` und `protokoll`.
Es gab zwei Sicherungen, und beide waren schwach:

- `lauf-sichern.mjs` im Testlauf-Skill. Er schreibt nur in einen Ordner auf
  dem Rechner dessen, der zurücksetzt. Der andere sieht diesen Lauf nicht, und
  ein Vergleich über mehrere Läufe geht nur über Dateien.
- Das Sichern ist ein eigener Schritt und wird vergessen. Am 2026-09-29 wurde
  geleert, ohne vorher zu sichern.

Dazu kam: `konto-leeren.mjs` leerte nur den Eimer `belege`. Die Dokumente an
Mieter im Eimer `ausgang` (Migration 0072) blieben liegen.

## Entscheidung

Zurückgesetzt wird nur noch über `scripts/konto-zuruecksetzen.mjs`, und dieser
archiviert vorher den ganzen Lauf in der Datenbank. Das Archiv ist das Schema
`laeufe` mit einer Zeile je Lauf (wer, wann, Code-Stand, Notiz) und jeder
verschwundenen Zeile unverändert als jsonb. Die Dateien liegen als Kopie im
Eimer `laeufe`. Einpacken, Prüfen und Leeren laufen in einer Transaktion.
Stimmt in irgendeiner Tabelle die Zahl der verschwundenen Zeilen nicht mit
der Zahl der archivierten überein, wird nichts gelöscht.

Es bleibt nur die Anmeldung. Das Profil geht mit, damit die Einrichtung bei
Schritt 1 beginnt wie für einen neuen Kunden.

## Begründung

**Vollständig durch Aufbau, nicht durch eine Liste.** Archiviert wird jede
Tabelle mit `benutzer_id`, und dazu jede Tabelle ohne `benutzer_id`, deren
Zeilen per Kaskade an einer archivierten hängen. Danach wird nachgezählt. Eine
Tabelle, die später dazukommt, ist damit ohne Änderung dabei, oder sie hält
das Zurücksetzen laut an. Eine Liste der Tabellen dagegen veraltet still, und
genau so fehlte `zuordnungsabgleich` beim ersten Abzug am 2026-09-29.

**In der Datenbank, weil beide daran messen.** Wie oft ein gelesener Betrag
stehen blieb, lässt sich über alle Läufe mit einer Abfrage zählen, gleich wer
sie gemacht hat. `scripts/laeufe.mjs` zeigt das je Lauf.

**Eine Transaktion statt zweier Schritte.** Wer vergessen kann zu sichern,
wird es vergessen. Hier gibt es kein Leeren ohne Archiv.

**Nicht über die Schnittstelle erreichbar.** Das Archiv enthält echte
Mieterdaten aus Lasses und Nicos Beständen (ADR 0016). Es steht in keinem
freigegebenen Schema, `anon` und `authenticated` haben kein Recht darauf, und
Row Level Security ist ohne Regel eingeschaltet, also verweigert sie jede
Rolle außer dem Eigentümer (ADR 0007). Gelesen wird mit der Supabase-CLI.

**`--wirklich` nur im eigenen Terminal.** Das Skript fragt nach der Adresse
und verweigert ohne Terminal. Ein Agent kann damit die Probe ausführen, das
endgültige Zurücksetzen aber nicht.

## Verworfene Alternativen

**Sichern als Ordner auf dem Rechner, automatisch vor dem Leeren.** Das wäre
ohne Migration gegangen. Verworfen, weil es die Läufe beim jeweiligen Rechner
lässt und Vergleiche über Läufe Dateiarbeit bleiben (Lasse am 2026-10-02).

**Den Lauf in ein Archivkonto umziehen**, also `benutzer_id` auf ein neues
Konto umschreiben, das man öffnen und durchklicken könnte. Verworfen: die
Pfade der Dateien tragen die Kennung des Kontos und stehen in Zeilen, und
Auslöser wie `intern.abrechnung_bleibt` (Migration 0058) sperren das Ändern
freigegebener Zeilen. Das Umschreiben wäre an vielen Stellen zerbrechlich.

**Ein Auslöser, der vor jedem Löschen eines Profils archiviert.** Er hätte
jeden Weg erfasst, auch die Route `/api/konto/zuruecksetzen`. Verworfen, weil
dann auch ein echter Vermieter, der sein Konto löscht, archiviert würde. Das
widerspräche dem, was er mit dem Löschen verlangt.

**Ein Knopf in der Anwendung.** Lasse am 2026-10-02: nur ein Befehl.

## Folgen

- `konto-leeren.mjs` im Testlauf-Skill entfällt. Der Skill verweist auf die
  beiden Skripte im Repository. `lauf-sichern.mjs` bleibt für den
  Vorher-Stand eines Laufs, der nicht bei null beginnt.
- Das Zurücksetzen hält jede Tabelle in `public` für die Dauer der Transaktion
  gegen Schreiben fest, sonst würde ein gleichzeitiges Schreiben eines anderen
  Kontos die Zählung verfälschen. Es wartet dabei nie auf eine Sperre, sondern
  versucht es neu, damit es sich nicht mit fremden Schreibvorgängen verhakt;
  nach zwanzig Sekunden gibt es ohne Löschen auf. Wer in dieser Zeit schreibt,
  wartet kurz. Das ist für ein Werkzeug der Übungsumgebung vertretbar.
- Die Probe läuft durch dieselbe Funktion und nimmt sich selbst zurück: die
  Funktion wirft am Ende eine Ausnahme mit dem Ergebnis im Text. Damit hängt
  die Rücknahme nicht daran, wie die CLI Transaktionen behandelt.
- Das Archiv wächst mit jedem Lauf. Eine Rohantwort des Lesedienstes liegt
  schnell bei einem Megabyte.
- Das Archiv kann nur aufheben, was die Anwendung festhält. Was während eines
  Laufs überschrieben oder gar nicht gespeichert wird, fehlt auch dort. Die
  Durchsicht vom 2026-10-02 zählt diese Lücken auf; sie kommen als Wünsche.

## Offene Punkte

- [x] 2026-10-02: Die Route `/api/konto/zuruecksetzen` (Wunsch #421) leerte
  weiterhin ohne Archiv. Sie entfällt, Lasse am 2026-10-02 → ADR 0265.
- Wie lange ein Lauf aufbewahrt wird und wie er gezielt gelöscht wird, ist
  nicht geregelt. Heute geht das nur per Hand mit `delete from laeufe.lauf`
  und Entfernen der Dateien im Eimer `laeufe`.
- Der Code-Stand im Archiv ist der des Rechners, der zurücksetzt, nicht
  zwingend der, mit dem gelesen wurde.
