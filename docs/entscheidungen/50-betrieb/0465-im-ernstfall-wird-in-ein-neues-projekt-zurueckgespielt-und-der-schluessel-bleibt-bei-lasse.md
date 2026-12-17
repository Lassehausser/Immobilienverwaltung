---
id: 0465
titel: Im Ernstfall wird die Sicherung in ein neues, leeres Projekt zurückgespielt, nie in die beschädigte Datenbank; die Anwendung steht dabei still, und der private Schlüssel bleibt allein bei Lasse
status: entschieden
datum: 2026-11-04
bereich: betrieb
betrifft:
  - docs/betrieb/ruecksprung-im-ernstfall.md
  - .github/workflows/sicherung.yml
  - .github/workflows/ruecksprung.yml
  - scripts/sicherung-zaehlung.sql
grundlage:
  - "Tigris, Object Lifecycle Rules (abgerufen 2026-11-04)"
  - "Tigris, Authentication & Authorization (abgerufen 2026-11-04)"
verwandt: [0016, 0438, 0450]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0450 legt die nächtliche Sicherung fest und den geübten Rücksprung in eine
Wegwerfdatenbank im GitHub-Lauf. Für den Ernstfall sagt sie nur „in die
Datenbank der Tester selbst, nach dem geübten Ablauf“. Die Durchsicht vom
2026-11-04 (#1426) fand vier Lücken: wie die Dateien zurück in die Ablage
kommen, was mit einer Datenbank geschieht, die nicht leer ist, wie Anwendung
und Läufe auf ein anderes Projekt umgestellt werden, und dass die Liste der
eingespielten Migrationen nicht in der Sicherung lag.

Dazu zwei Fragen an den Schlüssel: Er liegt allein bei Lasse, und ein Zugang,
der nur schreiben und nicht löschen darf, hätte die Sicherungen gegen einen
gestohlenen Zugang geschützt.

## Entscheidung

1. Zurückgespielt wird in ein neues, leeres Projekt, nach
   `docs/betrieb/ruecksprung-im-ernstfall.md`. Die beschädigte Datenbank wird
   nicht überschrieben.
2. Vorher steht die Anwendung still (`fly scale count 0`), bis alles
   umgestellt ist.
3. Die Sicherung trägt die Liste der eingespielten Migrationen; die Übung
   prüft, dass sie da ist, und zählt die Bereiche `intern` und `laeufe` mit.
4. Der private Schlüssel bleibt allein bei Lasse, im Passwortmanager und als
   Ausdruck (Lasse, Antwort 3a vom 2026-11-04).
5. Der Zugang zur Ablage bleibt einer, der auch löschen darf. Einen Zugang
   nur zum Schreiben belegt Tigris nicht.

## Begründung

In eine Datenbank zurückzuspielen, in der schon Zeilen stehen, gibt
Zusammenstöße ohne klare Regel, was gilt. Ein leeres Projekt ist derselbe Weg
wie die Übung und damit der einzige, der wenigstens zum Teil erprobt ist.

Während des Zurückspielens schreibt sonst womöglich ein Tester in eine halbe
Datenbank, und was er schreibt, fehlt danach in keiner Zählung.

Zum Schlüssel: Eine zweite Person verringert das Risiko des Verlusts und
erhöht das des Missbrauchs. Lasse hat sich für einen Halter entschieden.

Zum Zugang: Tigris kennt Ablaufregeln je Eimer, und die Rolle „Editor“
schließt das Löschen ein. Eine Rolle nur zum Schreiben steht in der Anleitung
nicht. Ohne sie bringt eine Ablaufregel keinen Schutz, weil der Lauf dann
weiter löschen dürfte.

## Verworfene Alternativen

**In die beschädigte Datenbank zurückspielen.** Siehe Begründung.

**Ein eigener Lauf bei GitHub für den Ernstfall.** Der Ernstfall tritt selten
ein und braucht Entscheidungen von Hand (welche Nacht, welches Projekt). Ein
Lauf, der nie läuft, veraltet unbemerkt; eine Anleitung ebenso, aber sie sagt
von sich, dass sie ungeübt ist.

**Den Schlüssel bei einer zweiten Person hinterlegen.** Von Lasse am
2026-11-04 nicht gewählt.

## Folgen

Für ein drittes Projekt reicht der kostenlose Tarif nicht (ADR 0450). Im
Ernstfall wird das beschädigte Projekt gelöscht oder die Organisation für
diese Zeit auf Pro gestellt.

Die Anleitung ist ungeübt und sagt das. Schritt 5 (Liste der Migrationen) und
Schritt 6 (Dateien) beruhen auf Vermutungen über die CLI und die Ablage.

Geht der private Schlüssel verloren, sind alle Sicherungen unlesbar. Ein neues
Schlüsselpaar schützt nur die folgenden Nächte.

## Offene Punkte

- 2026-11-04: Ob Tigris über Richtlinien einen Zugang nur zum Schreiben
  erlaubt. Die Anleitung nennt Richtlinien für Mitglieder; ob sie das Löschen
  ausschließen können, ist nicht nachgesehen.
- 2026-11-04: Die Anleitung einmal ganz durchlaufen, in ein Wegwerfprojekt,
  und das Datum hier unter Folgen eintragen.
