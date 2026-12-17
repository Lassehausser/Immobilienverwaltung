---
id: 0469
titel: Das Feedback dunkelt die Seite ab, schließt mit einem Tipp daneben und lässt die gewählte Stelle erst bestätigen
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - components/feedback.tsx
grundlage: []
verwandt: [0442, 0468]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Feedback (ADR 0442, #1429) oeffnete eine kleine Wahl, „Etwas auf der
Seite zeigen“ oder „Allgemein“, und nach einem Klick auf eine Stelle sofort
das Fenster zum Schreiben. Geschlossen wurde die Wahl mit Escape oder
einem zweiten Druck auf den Knopf.

Lasse am 2026-11-05, am Handy: Die Wahl liess sich nicht wegklicken, denn
Escape gibt es dort nicht, und der Knopf steht seit ADR 0468 in der Leiste.
Das Fenster nahm rund ein Drittel des Bildschirms. Im Zeige-Modus fing die
Seite jeden Tipp ab, und der Hinweis mit „Abbrechen“ stand oben, wo man ihn
uebersieht. Wer sich beim Zeigen vertippt, landete ohne Rueckfrage beim
Schreiben.

## Entscheidung

1. Hinter der Wahl und den Fenstern ist die Seite abgedunkelt. Ein Tipp
   daneben schliesst, beim Schreiben nur, solange noch kein Text dasteht.
   Die Wahl hat ein Kreuz.
2. Nach dem Tipp auf eine Stelle steht sie im Rahmen, alles andere ist
   abgedunkelt, und ein kleines Fenster fragt „Meinen Sie diese Stelle?“ mit
   „Andere Stelle“ und „Ja“. Erst „Ja“ fuehrt zum Schreiben.
3. Am Handy steht der Hinweis im Zeige-Modus unten ueber der Leiste, die
   Fenster stehen oben unter der Kopfzeile, ueber die ganze Breite, und das
   Textfeld ist flacher (76 px).

Den Wortlaut „Meinen Sie diese Stelle?“, „Andere Stelle“, „Ja“ und „Tippen
Sie auf das, was Sie meinen.“ hat Claude festgelegt, zur Bestaetigung.

## Begründung

Ein Fenster, das sich nur mit einer Taste schliessen laesst, die es am
Geraet nicht gibt, ist eine Falle. Die Abdunkelung sagt, dass gerade etwas
anderes dran ist als die Seite, und gibt dem Tipp daneben eine Bedeutung.
Die Rueckfrage kostet einen Tipp, erspart aber ein Feedback zur falschen
Stelle.

Oben stehen die Fenster am Handy, weil unten die Tastatur aufgeht.

## Verworfene Alternativen

- **Die Wahl als Blatt von unten, das sich wegwischen laesst.** Mehr Bau,
  und Wischen braucht trotzdem eine sichtbare Alternative.
- **Die gewaehlte Stelle im Fenster nennen statt bestaetigen.** Lasse hatte
  die Zeile am 2026-11-04 herausgenommen, weil sie meist abgeschnitten war;
  der Rahmen zeigt die Stelle deutlicher.

## Folgen

- Die Rueckfrage gilt auch am Computer: dort ist ein Verklicken seltener,
  aber genauso moeglich.
- Geprueft in components/__tests__/feedback-1429.test.ts.
- 2026-11-05: In der Rueckfrage gibt es keine Flaeche mehr, die mit einem
  Tipp schliesst. Ein Tipp auf eine andere Stelle waehlt diese, die Rueckfrage
  bleibt (Lasse). Geschlossen wird dort mit dem Kreuz.
