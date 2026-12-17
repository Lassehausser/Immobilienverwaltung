---
id: 0438
titel: Der Testnutzer-Start weicht befristet von Stufe C ab — höchstens fünfzehn eingeladene Konten, erst mit eigener Datenbank, geübter Sicherung und Löschskript, längstens bis zum 31.03.2027
status: entschieden
datum: 2026-10-29
bereich: sicherheit
betrifft:
  - scripts/lege-person-an.mjs
grundlage: []
verwandt: [0003, 0007, 0010, 0016, 0017, 0396, 0439, 0440, 0441]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0016 verlangt Stufe C vor dem ersten fremden Vermieter: die
Zugriffsregeln je Tabelle aus ADR 0007 und ein externes Sicherheitsreview aus
ADR 0007 und ADR 0010.

Am 2026-10-29 hat Lasse den Testnutzer-Start geplant (Meilenstein
„Testnutzer-Start“, Issue #1432). Rund zehn Vermieter aus Familie und
Freundeskreis arbeiten online mit ihren eigenen Unterlagen und an ihren
eigenen Geräten. Sie dürfen nach der begleiteten Sitzung allein weiterarbeiten.
Das sind fremde Vermieter im Sinne von ADR 0016.

Von den sieben „Sperren vor echten Daten“ in `docs/STAND.md` ist an diesem
Tag keine erledigt. Stufe C ist nicht erfüllt, und sie wird es vor dem Start
auch nicht: das externe Review braucht einen Prüfer von außen.

In den Unterlagen der Tester stehen die Daten ihrer Mieter. Die Mieter wissen
davon nichts. Ob und was sie erfahren müssen, führt ADR 0016 seit dem
2026-08-21 als offene Rechtsfrage.

Lasse am 2026-10-29, Antworten 1 bis 3 der Wunschrunde: vor Stufe C starten,
unter den genannten Bedingungen; die Frage der Mieter als offen und von ihm
getragen festhalten; die Übermittlung an US-Firmen in derselben Entscheidung
nennen.

## Entscheidung

**Der Testnutzer-Start beginnt vor Stufe C, als befristete Ausnahme von
ADR 0016. ADR 0016 bleibt in Kraft und wird nicht ersetzt.**

1. **Kreis.** Nur Konten, die der Betreiber anlegt (ADR 0396), für Menschen,
   die Lasse oder Nico persönlich kennen. Höchstens fünfzehn.
2. **Vorher erfüllt.** Das erste Testerkonto entsteht erst, wenn drei Dinge
   stehen:
   - eine eigene Datenbank für die Tester, getrennt von der Übungsdatenbank
     (die Echtdatenbank aus ADR 0017, früher als dort vorgesehen; #1425);
   - eine nächtliche Sicherung mit einem einmal tatsächlich geübten
     Rücksprung (ADR 0440). Das ist zugleich Stufe B Punkt 2 aus ADR 0016;
   - ein Skript, das alles zu einem Konto vollständig entfernt (#1427).
3. **Ende.** Die Ausnahme endet, sobald Stufe C erfüllt ist, spätestens am
   2027-03-31. Danach entsteht kein weiteres Testerkonto, bis Stufe C erfüllt
   ist oder eine neue Entscheidung die Ausnahme verlängert.
4. **Getragene Risiken.** Lasse trägt bewusst vier Risiken, die diese
   Ausnahme nicht auflöst:
   - Ob und was die Mieter der Tester erfahren müssen, bleibt offen
     (ADR 0016, Offene Punkte).
   - Supabase und Fly sind US-Firmen, auch wenn die Daten in Frankfurt liegen.
     Die Drittlandsfrage aus ADR 0003 bleibt offen und wird durch Fly
     (ADR 0439) nicht kleiner.
   - Ein externes Sicherheitsreview gibt es nicht. Die Trennung der Mandanten
     hängt an den Zugriffsregeln und ihren Isolationstests (Regel 6).
   - Die Klickspur zeichnet jede Eingabe auf und wird nur mündlich
     angekündigt (ADR 0441).

## Begründung

Der Start soll zeigen, ob das System echte Unterlagen fremder Vermieter trägt.
Mit vorbereiteten Unterlagen zeigt er das nicht. Und Stufe C abzuwarten hieße,
mit dem Start auf einen externen Prüfer zu warten, den es heute nicht gibt.

Stufe C schützt die Trennung zwischen Mandanten (ADR 0016, Begründung). Dieses
Schutzgut entsteht mit dem ersten fremden Konto, und es entsteht hier. Was die
Ausnahme tragfähig macht, ist nicht, dass das Risiko fehlt, sondern dass der
Schaden begrenzt ist: wenige Menschen, persönlich bekannt, eingeladen statt
registriert, und für jeden ein Weg zurück (Sicherung) und ein Weg hinaus
(Löschskript).

Die Frist verhindert, dass aus der Ausnahme still die Regel wird. Eine
Ausnahme ohne Ende ist eine Aufhebung von ADR 0016, und die wäre eine andere
Entscheidung.

## Verworfene Alternativen

**Erst Stufe C erfüllen.** Formal sauber. Der Start verschiebt sich dann um
Monate, auf einen Prüfer von außen, und bis dahin gibt es keinen Test mit
fremden Vermietern.

**Mit vorbereiteten statt eigenen Unterlagen starten.** Hielte die Tester bei
Stufe A. Lasse hat am 2026-10-29 eigene Unterlagen gewählt: nur sie zeigen, ob
das System trägt.

**Die Ausnahme ohne Frist.** Siehe Begründung.

**ADR 0016 ersetzen.** Die drei Stufen bleiben richtig. Nur ihre Reihenfolge
wird für einen kleinen Kreis und eine begrenzte Zeit durchbrochen.

## Folgen

Die sieben „Sperren vor echten Daten“ in `docs/STAND.md` bleiben stehen. Die
Ausnahme gilt neben ihnen, sie erledigt keine.

Die Obergrenze von fünfzehn Konten und die Frist prüft **nichts**. Wer ein
Testerkonto anlegt, zählt selbst.

## Offene Punkte

Ob und was die Mieter der Tester erfahren müssen (ADR 0016).

Die Drittlandsübermittlung an Supabase und Fly (ADR 0003).

Ein Verzeichnis der Verarbeitungstätigkeiten fehlt weiterhin (ADR 0016,
Offene Punkte).
