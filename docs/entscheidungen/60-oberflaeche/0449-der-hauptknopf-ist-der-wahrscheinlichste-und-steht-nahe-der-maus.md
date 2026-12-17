---
id: 0449
titel: Der Hauptknopf ist der, der am wahrscheinlichsten geklickt wird, und steht nahe der Maus; „Zurück" und bewusste Entscheidungen stehen fest
status: entschieden
datum: 2026-10-30
bereich: oberflaeche
betrifft:
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0153]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Designsystem sagt, dass es je Ansicht höchstens einen Hauptknopf gibt
(Marineblau, Abschnitt Farbe), und dass er im Seitenkopf rechts oben steht
(Abschnitt Seitenkopf: „der einzige Ort für den primären Button"). Es sagt
nicht, welcher Knopf der Hauptknopf ist, und nichts über Rückfragen mitten auf
der Seite.

Im Testlauf vom 2026-10-15 (#1169, Notiz 36) kam im Abschluss einer Abrechnung
nach „Ansehen" und „Neu erzeugen" die Rückfrage „Haben Sie die Abrechnung vom …
schon verschickt?" mit zwei gleich gewichteten Antworten, weit weg von der
Stelle, an der die Maus war. Lasse: „Hier sollte die Nein eingabe den button
bekommen und links stehen. Der Button wird wahrscheinlich häufiger geklickt."

Lasse hat die Regel am 2026-10-15 und am 2026-10-27 in #1169 festgelegt. Nico
schreibt sie auf (Aufteilung im Issue).

## Entscheidung

**1. Grundregel: Häufigkeit und Nähe.** Der Knopf, der am wahrscheinlichsten
geklickt wird, ist der Hauptknopf. Er steht dem Ort am nächsten, an dem die Maus
davor war: bei einer Rückfrage direkt bei der Stelle, die sie ausgelöst hat.

**2. Ausnahme „Zurück".** „Zurück" steht immer an derselben Stelle, gleich wie
oft er geklickt wird.

**3. Ausnahme: bewusste Entscheidungen.** Diese Handlungen werden nicht an die
Maus gerückt, ihre Knöpfe stehen immer an derselben Stelle:

- Konto entfernen oder zurücksetzen
- Abrechnung freigeben
- Versand eintragen
- Dokument entfernen

Auch sie tragen einen hervorgehobenen Hauptknopf (Lasse am 2026-10-27): ohne
ihn klicken Nutzer, die sicher sind und fertig werden wollen, den falschen Knopf
und müssen es wiederholen. Die Rückfrage vor dem Versand fällt darunter.

**4. Die Häufigkeit wird heute geschätzt und künftig gemessen.** An jeder
Messung steht, ob sie aus Nicos oder aus Lasses Testkonten kommt (Lasse am
2026-10-27).

**Im Seitenkopf** steht rechts oben die Hauptaktion der Seite. Eine Rückfrage
trägt ihren eigenen Hauptknopf neben dem Auslöser; mehr als ein Hauptknopf
zugleich bleibt ein Fehler.

## Begründung

Der Knopf, den man meistens will, soll der schnellste sein: hervorgehoben und
dort, wo die Hand schon ist. Wo eine feste Stelle mehr hilft als Nähe — beim
Zurückgehen, das man blind greift, und bei Handlungen, die nicht aus Versehen
geschehen dürfen —, gilt die feste Stelle.

Dass auch eine bewusste Entscheidung einen Hauptknopf trägt, ist Lasses
Abwägung: Reibung ohne Hervorhebung trifft vor allem die, die sicher sind.

## Verworfene Alternativen

**Bewusste Entscheidungen ohne Hauptknopf, beide Antworten gleich gewichtet.**
So stand Ausnahme 3 am 2026-10-15. Lasse hat sie am 2026-10-27 für die
Rückfrage vor dem Versand verworfen, mit der Begründung oben.

**Ein Analysedienst zum Messen.** Wäre eine neue Abhängigkeit (Regel 7,
ADR 0005). Gemessen wird am eigenen Server.

## Folgen

- `docs/oberflaeche/designsystem.md`: die Regel im Abschnitt Farbe beim
  Hauptknopf, der Satz im Abschnitt Seitenkopf angepasst.
- Bestehende Knöpfe folgen der Regel erst, wenn sie angefasst werden; die
  Rückfrage zum Versand zuerst, in einer eigenen Einreichung.

## Offene Punkte

- Das Messen der Klicks braucht einen Schreibweg am Server und liegt bei Lasse
  (#1169). Bis dahin wird die Häufigkeit geschätzt.
- Ob weitere Handlungen unter Ausnahme 3 fallen (im Issue genannt, nicht
  entschieden: Rechnung zurücknehmen).
