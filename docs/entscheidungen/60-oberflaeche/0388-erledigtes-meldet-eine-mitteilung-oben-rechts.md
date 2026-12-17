---
id: 0388
titel: Erledigtes meldet eine Mitteilung oben rechts, die von selbst wieder geht
status: entschieden
datum: 2026-10-16
bereich: oberflaeche
betrifft:
  - components/mitteilung.tsx
  - components/rechnungsmaske.tsx
grundlage: []
verwandt: [0307, 0334, 0135]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0307 legt vier Stufen für Meldungen fest. Stufe 4, „Erledigt“, ist „grün
und kurz, und sie steht nicht länger da als bis zum nächsten Schritt“. Wo
sie steht, sagt die Entscheidung nicht, und einen Baustein dafür gab es
nicht. Jede Seite hat die Bestätigung selbst gesetzt, meist als grüne Zeile
neben dem Knopf.

Im Testlauf vom 2026-10-16 hat Lasse „Zeilen zusammenfassen“ in der
Prüfmaske einer Rechnung gedrückt und war überrascht, dass sich die Liste
änderte: „wir brauchen eine kleine Success-Nachricht irgendwo, sonst ist
man überrascht“ (#1198, Notiz 3). In #1195 wünscht er nach dem Speichern
einer Rechnung, das im Hintergrund weiterläuft, eine Meldung „unten rechts“.

Der Projektinhaber hat dazu ein Bild gezeigt: eine Karte, die oben rechts
in der Anwendung hereinkommt, mit dem Zeichen von Tectum, „Tectum · jetzt“,
einem Satz und einem Knopf. Er hat entschieden: oben rechts, wie im Bild.

## Entscheidung

**Eine erledigte Handlung (ADR 0307, Stufe 4) meldet sich mit einer
Mitteilung oben rechts in der Anwendung.** Sie kommt herein, steht einige
Sekunden und geht von selbst wieder.

1. **Ort:** oben rechts über dem Inhalt, nicht unten rechts. Auf schmalen
   Geräten oben über die ganze Breite, mit dem Seitenrand.
2. **Inhalt:** das Zeichen, darüber klein „Tectum · jetzt“, ein Satz von
   höchstens einer Zeile. Höchstens ein Knopf, wo es einen nächsten Schritt
   gibt, sonst keiner.
3. **Dauer:** Sie geht nach sechs Sekunden von selbst. Solange die Maus
   darauf steht oder der Fokus in ihr ist, bleibt sie. Sie lässt sich
   schließen. Folgt eine zweite, ersetzt sie die erste; gestapelt wird
   nicht.
4. **Nur Erledigtes.** Ein Fehler, etwas, das anhält, und etwas zu Prüfendes
   steht nie in einer Mitteilung, sondern an der Stelle, zu der es gehört
   (ADR 0307, Stufen 1 bis 3; ADR 0334). Eine Mitteilung, die man verpasst,
   darf nichts kosten.
5. **Statt, nicht neben.** Wo eine Mitteilung meldet, steht dieselbe
   Bestätigung nicht noch einmal als Zeile auf der Seite.
6. **Vorlesbar:** Die Mitteilung wird angesagt, ohne den Fokus zu nehmen.

Die erste Stelle ist das Zusammenfassen von Positionen in der Prüfmaske einer
Rechnung (#1198).

## Begründung

**Ein Ort für alle Bestätigungen.** Wer einmal gesehen hat, wo die Software
„erledigt“ sagt, sucht dort beim nächsten Mal. Grüne Zeilen an wechselnden
Stellen lernt man nicht.

**Oben rechts, weil das Bild es so zeigt und der Blick dort ist.** Seitenkopf
und Hauptknopf stehen oben; unten rechts liegt auf großen Bildschirmen weit
außerhalb des Blicks. Entschieden hat der Projektinhaber.

**Sie geht von selbst, weil Stufe 4 es verlangt.** „Nicht länger als bis zum
nächsten Schritt“: eine stehende grüne Meldung wird nach dem zweiten Mal
überlesen, und mit ihr alles daneben.

**Nur Erledigtes, weil eine Mitteilung verschwindet.** Was etwas verlangt,
muss stehen bleiben, bis es getan ist. Ein Fehler in einer Karte, die nach
sechs Sekunden weg ist, ist ein Fehler, den niemand gelesen hat.

## Verworfene Alternativen

**Unten rechts**, wie Lasse in #1195 schrieb. Verworfen vom Projektinhaber,
der das Bild oben rechts gezeigt hat.

**Die grüne Zeile am Knopf behalten.** Sie steht dort, wo geklickt wurde, und
das spricht für sie. Aber jede Seite bräuchte ihre eigene, und eine Zeile,
die bis zum nächsten Schritt steht, verschiebt den Inhalt darunter. Die
Mitteilung tut beides nicht.

**Stapeln mehrerer Mitteilungen.** Wer zwei Dinge kurz hintereinander
erledigt, braucht die erste Bestätigung nicht mehr, wenn die zweite kommt.
Ein Stapel wäre ein Verlauf, und den gibt es woanders.

**Auch Hinweise wie „Alle Belege für 2026 sind da.“** mit Knopf, wie im
Bild. Das ist kein Erledigtes nach einer Handlung des Vermieters, sondern ein
Anlass vom Server, Stufe 3. Ob und wie solche Anlässe als Mitteilung kommen,
entscheidet eine eigene ADR, wenn der Server sie liefert.

## Folgen

- `components/mitteilung.tsx`: der Baustein, mit `mitteilen(satz, knopf?)`
  aus jeder Seite.
- Die Prüfmaske der Rechnung meldet „Positionen zusammengefasst.“ als
  Mitteilung statt als grüne Zeile (#1198).
- #1195 (Rechnung speichern im Hintergrund) nutzt denselben Baustein, oben
  rechts.
- 2026-10-19: Für das Scheitern einer Handlung im Hintergrund gibt es eine
  rote Form mit Weg zurück (ADR 0404). Punkt 4 gilt für alles andere weiter.
- 2026-11-16: In „Rechnungen prüfen“ steht die Mitteilung nach „Übernehmen“
  sofort da, mit „wird gespeichert“, und wird mit der Antwort grün oder rot
  (ADR 0505, #1724). Abweichung von Punkt 4 für diesen Fall.

## Offene Punkte

- 2026-10-16: Dauer und Verhalten bei Maus und Fokus hat Claude gesetzt, der
  Projektinhaber hat Ort und Form entschieden. Stimmen die sechs Sekunden
  nicht, wird das hier fortgeschrieben.
- 2026-10-16: Welche bestehenden grünen Bestätigungszeilen auf die
  Mitteilung umziehen, ist nicht durchgesehen.
