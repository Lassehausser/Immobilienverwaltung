---
id: 0501
titel: Was nach dem letzten gelesenen Blatt noch kommt, wird mit 16 Sekunden und einer Sekunde je Blatt geschätzt, nicht mit einer festen Minute
status: entschieden
datum: 2026-11-16
bereich: betrieb
betrifft:
  - lib/beleg/restzeit.ts
  - lib/beleg/__tests__/restzeit.test.ts
  - lib/server/__tests__/zusammenfuegen.test.ts
grundlage:
verwandt: [0326, 0489]
ersetzt:
geprueft:
---

## Kontext

Beim Warten auf „Objekt anlegen“ nennt der Server eine Restzeit. Nach dem
letzten gelesenen Blatt rechnet er für Zusammenfügen, Nachlesen und Übernahme
pauschal 60 Sekunden (`NACH_DEM_LESEN_S`). Der Wert stammt aus dem Lauf vom
2026-10-08: 36 Blätter, 51 Sekunden vom letzten Blatt bis „fertig“ (ADR 0326,
Folgen).

Im Testlauf vom 2026-11-15 waren es 128 Fotos und 141 Sekunden. Die Anzeige
stand fast drei Minuten auf „noch etwa 1 bis 2 Minuten“, und es bewegte sich
nichts (Issue #1715). Lasse hat am 2026-11-15 entschieden, dass die Angabe
sich nach der Zahl der Fotos richtet und hält, was sie sagt.

## Entscheidung

Was nach dem letzten gelesenen Blatt noch kommt, schätzt der Server mit
16 Sekunden und einer Sekunde je Blatt der Station. Eine Station, die nicht
zusammengefügt wird, weil sie mehr Blätter hat, als zusammengefügt werden,
bekommt den Grundwert von 16 Sekunden und keinen Zuschlag je Blatt.

## Begründung

Die beiden Läufe, die es gibt, liegen auf dieser Geraden: 36 Blätter ergeben
52 Sekunden (gemessen 51), 128 Blätter ergeben 144 Sekunden (gemessen 141).
Die feste Minute traf den kleinen Lauf und verfehlte den großen um mehr als
das Doppelte. Zusammenfügen und Nachlesen gehen über alle Blätter, also
wächst die Zeit mit ihnen.

Die Zahl ist an zwei Läufen geeicht und kein Mittel. Sie soll nicht genau
sein, sondern die Spanne, die der Vermieter liest, so legen, dass sie hält.

## Verworfene Alternativen

**Feste Minute behalten, nur die Anzeige ändern.** Dann stünde während des
Zusammenfügens nur ein Satz statt einer Zeit. Das hilft bei großen Stapeln
nicht, solange noch gelesen wird: dort steckt die Minute schon in der
Restzeit und macht sie zu knapp.

**Die Zeit am Server messen und mitlernen.** Genauer, aber ein neuer
Speicherort und eine neue Rechnung je Konto. Für eine Wartezeitangabe zu
viel, solange zwei Messpunkte auf einer Geraden liegen.

**Den Beginn des Zusammenfügens am Server vermerken.** Braucht eine neue
Spalte. Der Beginn ist schon bekannt: das letzte erledigte Blatt.

## Folgen

- `lib/beleg/restzeit.ts`: Die Pauschale hängt an der Zahl der Blätter, an
  beiden Stellen, an denen sie heute steht (im Zustand „lesen“ als Zuschlag,
  im Zustand „zusammenfuegen“ als Rest). Kein neues Feld, keine Migration.
- Die Tests mit der 60-Sekunden-Pauschale werden nachgezogen
  (`lib/beleg/__tests__/restzeit.test.ts`,
  `lib/server/__tests__/zusammenfuegen.test.ts`), dazu ein Fall mit 128
  Blättern.
- Die Anzeige zeigt im Zustand „zusammenfuegen“ einen Satz wie „Seiten werden
  zusammengefügt“ statt einer Spanne. Das gehört zur Oberfläche (Issue #1715).
- Gebaut wird von Nico mit Freigabe im Voraus nach ADR 0387 (Issue #1715).

## Offene Punkte

- Der nächste große Lauf zeigt, ob die Gerade auch bei 50 bis 100 Blättern
  trifft. Liegt er mehr als ein Viertel daneben, wird die Zahl neu geeicht.
