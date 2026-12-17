---
id: 0422
titel: Steht ein Wert mehrmals im Mietvertrag, zeigt der Rahmen auf die Stelle neben seiner Beschriftung, sonst auf eine Stelle im Vertrag selbst, sonst gibt es keinen; die Sicherheit bleibt beim schwächsten Vorkommen
status: ersetzt
datum: 2026-10-26
bereich: fachlogik
betrifft:
  - lib/beleg/bloecke.ts
  - lib/beleg/schreiben.ts
  - lib/beleg/vertragsangaben.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/blatt.ts
grundlage: []
verwandt: [0092, 0219, 0285]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1240, Testlauf vom 2026-10-16, Notizen 6 und 8. Fährt man auf dem
Prüfbildschirm über einen Wert, zeigt der Rahmen auf dem Blatt manchmal auf
eine andere Stelle mit derselben Zahl oder auf ein mitgeschicktes Schreiben.
Der Server nahm von mehreren Vorkommen das am schwächsten gelesene der ersten
Seite, auf der der Ausschnitt stand. Für die Sicherheit ist das gewollt, für
den Ort zufällig.

Lasse am 2026-10-26 (Wunschrunde): der Rahmen zeigt auf das Vorkommen mit der
passenden Beschriftung in derselben Zeile, sonst auf eine Seite des Vertrags,
sonst gibt es keinen Rahmen. Die Sicherheit bleibt beim schwächsten
Vorkommen.

Die Einzelheiten unten hat Claude getroffen. **Von Claude getroffen, zur
Bestätigung durch Lasse.**

## Entscheidung

**Beim Mietvertrag sind Ort und Sicherheit des Rahmens getrennt.**

1. **Die Sicherheit** ist die wie bisher: die der Zeile des schwächsten
   Vorkommens auf der ersten Seite, auf der der Ausschnitt steht.
2. **Der Ort**, der Reihe nach: das erste Vorkommen, in dessen Zeile eine
   Beschriftung des Feldes steht (`BESCHRIFTUNG_IM_VERTRAG`), zuerst auf den
   Seiten des Vertrags; sonst das erste Vorkommen auf einer Seite des
   Vertrags; sonst kein Rahmen. Steht der Ausschnitt nur einmal da, bleibt der
   Rahmen, wo er war, außer auf einer fremden Seite.
3. **Eine Seite des Vertrags** ist jede, die nicht zu einem anderen Schreiben
   gehört (`seitenFremderSchreiben`): fremd sind die Seiten ab einem zweiten
   Schreiben in derselben Datei (dieselben Merkmale wie der Hinweis auf ein
   zweites Schreiben) und die erste Seite einer Datei, die als Brief beginnt
   und endet. Wäre damit jede Seite fremd, ist keine es.
4. **Ohne Rahmen geht die Sicherheit nicht verloren.** Der Zustand des Feldes
   nimmt die Sicherheit, die die Fundstelle getragen hätte, in die
   Verankerung des Feldes; „klar“ und „prüfen“ ändern sich dadurch nicht.
5. **Beschriftet** sind Kaltmiete, die beiden Vorauszahlungen, Gesamtmiete,
   Kaution, Mietbeginn, Mietende, Wohnfläche, Zimmer und Personenzahl. Ein
   Feld ohne Eintrag nimmt die erste Stelle im Vertrag.
6. **Nur beim Mietvertrag**, im Vorschlag und auf der Belegseite. Rechnung,
   Mietanpassung und eigene Abrechnung bleiben, wie sie sind.

## Begründung

Die Sicherheit bleibt, weil mehr Sicherheit zu behaupten, als belegt ist,
derselbe Fehler wäre wie das Aufrunden einer Sicherheit (`verankere` in
`lib/beleg/verankerung.ts`). Der Ort ist eine andere
Frage: er soll die gemeinte Stelle zeigen, und die Beschriftung in derselben
Zeile sagt, welche das ist.

Zuerst die Seiten des Vertrags auch bei der Beschriftung, weil ein
Anschreiben dieselben Wörter tragen kann („ab dem 01.06.2017“) und der
Vermieter den Vertrag prüft.

Die Sicherheit in die Verankerung, weil ohne Fundstelle sonst nur die
Sicherheit des Ausschnitts zählte und ein Feld ohne Rahmen klarer gelesen
erschiene als mit.

## Verworfene Alternativen

**Alle Vorkommen zeigen** (Vorschlag im Issue). Ein Rahmen sagt „hier steht
es“; mehrere sagen es nicht.

**Kein Rahmen, sobald der Ausschnitt mehrmals dasteht.** Lasse am
2026-10-26: eine Stelle im Vertrag, wo es eine gibt.

**Das sicherste Vorkommen für den Ort.** Ebenso zufällig wie das schwächste.

## Folgen

- Ein Feld ohne Rahmen zeigt auf dem Prüfbildschirm keine Stelle. Wo eine
  Rückfrage zu ihm sagt, dass sie die Stelle nicht findet, ist das jetzt
  richtig.
- Tests in `tests/rahmen-im-vertrag.test.ts`.
- 2026-10-28: Zeigt der Rahmen auf ein jüngeres Schreiben derselben Datei, weil
  dort die Beschriftung in der Zeile steht, ist das gewollt: der Rahmen zeigt
  auf den aktuellsten Betrag (ADR 0428, Lasse am 2026-10-28, #1240).

## Offene Punkte

- Die Beschriftungen sind aus Vordrucken des Testlaufs zusammengestellt, nicht
  an allen Verträgen gemessen.
- Ob Lasse die Punkte 2 bis 6 so will: von Claude getroffen, zur Bestätigung
  durch Lasse.
- 2026-10-30: Ersetzt durch ADR 0445. Die Regel gilt jetzt für jede
  Dokumentart (Lasse am 2026-10-29, Antwort 24).
