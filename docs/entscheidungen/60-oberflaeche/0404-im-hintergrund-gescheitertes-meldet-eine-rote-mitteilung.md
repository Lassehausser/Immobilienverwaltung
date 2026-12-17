---
id: 0404
titel: Was im Hintergrund scheitert, meldet eine rote Mitteilung oben rechts mit dem Weg zurück; nach einer Ablehnung geht sie von selbst, bleibt die Antwort aus, bleibt sie stehen
status: entschieden
datum: 2026-10-19
bereich: oberflaeche
betrifft:
  - components/mitteilung.tsx
  - components/rechnungsmaske.tsx
grundlage: []
verwandt: [0307, 0334, 0388]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0388 hat die Mitteilung oben rechts eingeführt: für Erledigtes, grün, sie
geht nach sechs Sekunden von selbst. Ausdrücklich nie für einen Fehler, denn
eine Mitteilung, die man verpasst, darf nichts kosten.

Mit #1195 speichert die Rechnungsmaske im Hintergrund. Der Vermieter kann
nach „Speichern“ weiterarbeiten oder die Seite verlassen, während der Server
noch prüft. Weist der Server die Rechnung ab, ist die Seite, an deren Feldern
die Mängel stünden, womöglich schon zu. Lasse hat am 2026-10-16 entschieden:
im Hintergrund speichern, eine Absage „geht nach ein paar Sekunden von
selber weg“; die Rechnung bleibt in der Liste „zu prüfen“, wenn sie
abgewiesen wurde. Nico hat am 2026-10-19 entschieden, dass die Meldung oben
rechts steht, wie die Mitteilung aus ADR 0388, und dass sie rot ist und
einen Weg zur Rechnung trägt.

## Entscheidung

**Scheitert eine Handlung, die im Hintergrund läuft, meldet das eine rote
Mitteilung oben rechts: mit einem Satz, was nicht ging, und dem Knopf zurück
zu dem, was gescheitert ist.** Für die Rechnung heißt der Knopf „Zur
Rechnung“.

1. **Nur für Handlungen im Hintergrund.** Was der Vermieter auf der Seite
   tut und dort abgewiesen wird, steht weiter an seiner Stelle (ADR 0307,
   ADR 0334). Die rote Mitteilung gibt es nur, wenn diese Stelle nicht mehr
   sicher zu sehen ist.
2. **Hat der Server abgelehnt, geht sie von selbst**, nach denselben sechs
   Sekunden wie jede Mitteilung (ADR 0388, Punkt 3); solange die Maus
   darauf steht oder der Fokus in ihr ist, bleibt sie, und sie lässt sich
   schließen. **Nichts geht verloren, auch wenn sie weg ist:** die
   abgelehnte Rechnung steht in der Liste weiter „zu prüfen“, und öffnet
   man sie, stehen die Mängel an ihren Feldern.
3. **Ist die Antwort ausgeblieben** (kein Netz, Zeitüberschreitung, die
   Anmeldung abgelaufen, ein Fehler des Servers), ist womöglich nichts
   gespeichert. Dann bleibt die rote Mitteilung stehen, bis man sie
   schließt, und die Angaben bleiben im Browser erhalten, bis ein neues
   Speichern gelingt. „Zur Rechnung“ führt zur Maske mit diesen Angaben.
   Für diesen Fall gibt es keine Liste, die es auffängt; deshalb geht die
   Mitteilung nicht von selbst.
4. **Rot nur hier.** Die rote Form ist für das Scheitern im Hintergrund da,
   nicht als zweiter Ort für Fehler, die eine Seite selbst zeigen kann.
5. **Angesagt wird sie sofort** (`role="alert"`, `aria-live="assertive"`),
   anders als die grüne, die höflich wartet: wer weiterarbeitet, soll vom
   Scheitern nicht erst nach dem nächsten Satz erfahren. Den Fokus nimmt
   sie trotzdem nicht.

Damit gilt ADR 0388, Punkt 4 („Nur Erledigtes“) für alles außer diesem
einen Fall.

## Begründung

**Wer die Seite verlassen hat, braucht den Weg zurück.** Ein Fehler am Feld
einer Seite, die nicht mehr offen ist, sieht niemand. Die Mitteilung steht
über jeder Seite, und ihr Knopf führt dorthin, wo es zu tun ist.

**Von selbst gehen darf sie nur, wo etwas sie auffängt.** Der Grund, aus
dem ADR 0388 Fehler aus der Mitteilung ausnahm, war: eine verpasste
Mitteilung darf nichts kosten. Bei einer Ablehnung bleibt das erfüllt,
solange die Rechnung in der Liste „zu prüfen“ heißt: die Mitteilung sagt es
früher, die Liste sagt es verlässlich. Bleibt die Antwort aus, gibt es
diese Liste nicht, und eine Mitteilung, die von selbst geht, nähme die
einzige Spur mit (Durchsicht vom 2026-10-19).

**Rot, weil grün „erledigt“ heißt.** Dieselbe Form in derselben Farbe für
Gelungenes und Gescheitertes ließe raten, was geschah.

## Verworfene Alternativen

**Die rote Mitteilung bleibt immer stehen, bis man sie schließt.** So hatte
Nico es am 2026-10-19 zuerst gewählt; Lasse hatte im Issue das Verschwinden
entschieden, mit der Liste als Absicherung. Nico hat sich danach für Lasses
Fassung entschieden. Sie gilt für die Ablehnung; wo keine Liste auffängt,
bleibt es beim Stehenbleiben (Punkt 3).

**Unten rechts**, wie Lasse in #1195 schrieb. Verworfen: die Mitteilung steht
oben rechts (ADR 0388), und eine zweite Stelle für dieselbe Form lernt man
nicht.

**Im Vordergrund speichern und nur schneller werden.** Verworfen von Lasse
(Frage 8) und Nico: der Server ist schneller geworden, aber das Warten blieb
der Punkt.

## Folgen

- `components/mitteilung.tsx` bekommt die Art „gescheitert“: rot, mit Knopf,
  sonst wie die Mitteilung aus ADR 0388.
- Die Rechnungsmaske meldet Erfolg und Scheitern des Speicherns im
  Hintergrund über die Mitteilung (#1195).

## Offene Punkte

- 2026-10-19: Ob weitere Handlungen im Hintergrund dazukommen (etwa das
  Erzeugen der Briefe), ist nicht entschieden.
