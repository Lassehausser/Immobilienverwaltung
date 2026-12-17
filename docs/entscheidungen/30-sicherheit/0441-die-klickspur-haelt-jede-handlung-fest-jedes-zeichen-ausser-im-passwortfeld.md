---
id: 0441
titel: Die Klickspur hält jede Handlung im System fest, auch jedes getippte und gelöschte Zeichen, nie den Inhalt eines Passwortfelds; sie bleibt bis zu einem Jahr und wird nur mündlich angekündigt
status: entschieden
datum: 2026-10-29
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - tests/isolation.test.ts
  - lib/server/messung.ts
  - app/api/
grundlage: []
verwandt: [0005, 0068, 0192, 0265, 0438, 0439, 0440, 0442]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Tester arbeiten nach der begleiteten Sitzung allein weiter (ADR 0438). Was
sie dabei tun, sehen wir nur zum Teil: `protokoll` hält fest, was am Server
gespeichert wird (ADR 0068), `feldabgleich` was am Gelesenen geändert wurde.
Es fehlt, wo jemand gewartet, gesucht, gezögert oder zurückgeklickt hat. Die
Ladezeiten aus `lib/server/messung.ts` landen nur am eigenen Rechner.

Issue #1428 schlug am 2026-10-29 eine Spur **ohne** eingegebenen Text vor.
Lasse hat das am selben Tag erweitert (Antworten 15 und 16, Rückfrage C):

- Jede Handlung wird festgehalten: wohin die Maus fährt, wo und wie schnell
  gescrollt wird, jedes getippte und jedes gelöschte Zeichen und was am Ende
  abgeschickt wurde.
- Aufbewahrt wird bis zu einem Jahr. Gelöscht wird danach erst, wenn er es
  ausdrücklich bestätigt.
- Ein Hinweis im System entfällt. Er sagt es jedem Tester mündlich.
- Passwortfelder werden nicht aufgezeichnet (ja). Mausbewegungen werden
  zusammengefasst (ok).

## Entscheidung

**Die Klickspur hält jede Handlung eines Kontos im System fest, je Sitzung und
mit Zeitpunkt.**

1. **Was festgehalten wird:**
   - Seitenaufrufe;
   - Klicks mit sichtbarer Beschriftung und Art des Elements;
   - die Lage der Maus und das Element darunter, höchstens zehnmal je
     Sekunde;
   - Lage und Geschwindigkeit beim Scrollen;
   - Betreten und Verlassen eines Feldes;
   - jedes getippte und jedes gelöschte Zeichen, mit dem Feld;
   - was am Ende abgeschickt wurde;
   - die Wartezeit auf jede Antwort des Servers, dazu die Ladezeiten am
     Server aus `lib/server/messung.ts`;
   - Zurück;
   - Fehler im Browser mit Meldung;
   - die Fenstergröße.
2. **Zwei Uhren je Ereignis:** die Uhr des Geräts, auf dem getippt wurde, und
   die Uhr des Servers beim Empfang. So lässt sich die Spur auf eine Aufnahme
   vom selben Gerät legen.
3. **Nie festgehalten:** was in einem Passwortfeld steht. Dort steht nur, dass
   getippt wurde. Nichts außerhalb des Systems.
4. **Ablage:** eine eigene Tabelle. Ein Konto darf nur eigene Zeilen anlegen,
   lesen geht nur mit dem Dienstschlüssel. Zugriffsregel in der Form aus
   ADR 0192, Isolationstest im selben Commit (Regel 6).
5. **Aufbewahrung:** bis zu einem Jahr nach der Aufzeichnung. Danach fragt
   eine Erinnerung Lasse. Gelöscht wird erst, wenn er zustimmt. Das
   Löschskript je Konto (#1427) nimmt die Spur sofort mit.
6. **Ankündigung:** keine im System. Lasse sagt es jedem Tester mündlich,
   bevor das Konto entsteht. Das ist ein von ihm getragenes Risiko
   (ADR 0438).
7. **Keine fremde Bibliothek zur Aufzeichnung** (ADR 0005). Die Seite im
   Browser baut Nico, Tabelle und Annahme am Server Lasse.

## Begründung

Die Spur soll zeigen, wo ein Tester allein hängen bleibt. Jedes Zeichen zeigt
mehr als ein Feldwechsel: wo jemand zögert, was er erst falsch tippt und
wieder löscht, was er am Ende doch nicht abschickt.

Das Passwortfeld ist ausgenommen, egal was jemand zustimmt. Ein lesbares
Passwort in einer Tabelle ist eine Lücke, und sie träfe auch fremde Dienste, wo
dasselbe Passwort benutzt wird.

Zehn Mausereignisse je Sekunde reichen, um eine Bewegung nachzuzeichnen.
Jedes einzelne aufzuzeichnen würde das System bremsen und den Platz des
kostenlosen Tarifs füllen (ADR 0440).

Zwei Uhren, weil die Uhr des Geräts und die des Servers auseinandergehen
können. Die Uhr des Geräts passt zu einer Aufnahme vom selben Gerät, die des
Servers zu allem, was am Server geschieht.

## Verworfene Alternativen

**Eine Spur ohne eingegebenen Text** (Vorschlag in #1428). Lasse, 2026-10-29.

**Ein Satz beim ersten Anmelden.** Vorgeschlagen, weil er später der Nachweis
wäre, dass angekündigt wurde. Lasse: mündlich.

**Sechs Monate Aufbewahrung, danach von selbst gelöscht.** Lasse: bis zu einem
Jahr, und nur mit seiner Bestätigung.

**Eine fremde Bibliothek zur Aufzeichnung.** ADR 0005.

## Folgen

Die Spur enthält, was Tester eintippen und wieder löschen: Namen von Mietern,
Anschriften, Kontonummern. Sie ist damit die empfindlichste Tabelle im System
und gehört zu jeder Sicherung (ADR 0440) und zu jedem Löschen.

Die Menge wächst mit jeder Sitzung. Die Datenbank der Tester hat 500 MB
(ADR 0440).

2026-11-04: Punkt 3 hielt nicht, sobald „Passwort anzeigen“ eingeschaltet war.
Erkannt wurde ein Passwortfeld allein am Typ des Felds, und der ist dann
`text` (#1548). Seitdem gilt ein Feld auch dann als Passwortfeld, wenn der
Baustein es so markiert, wenn der Browser es an `autocomplete` kennt oder wenn
seine Beschriftung ein Passwort nennt; Browser und Server prüfen mit derselben
Funktion (`klickereignisOhnePasswort` in `lib/vertrag.ts`). Auf Lasses
Antwort vom selben Tag bleibt es dabei, dass jedes Zeichen in jedem anderen
Feld festgehalten wird.

## Offene Punkte

Ob eine mündliche Ankündigung reicht, ist nicht geprüft. Es ist eine
Rechtsfrage.
