---
id: 0436
titel: Nicht zwingend notwendige Informationen erscheinen als Benachrichtigung oben rechts, über der Seite, und bleiben, bis man sie wegklickt oder beantwortet
status: entschieden
datum: 2026-10-28
bereich: oberflaeche
betrifft:
  - components/benachrichtigungen.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx
  - app/globals.css
  - components/icons.tsx
grundlage: []
verwandt: [0388, 0404, 0307, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf Abrechnung vom 2026-10-28 (Notizen 1 und 3) standen auf der
Prüfen-Seite der Abrechnung über den Angaben drei bis vier Kästen: was das
Rechnen anhält, das fehlende Bankkonto für den Versand, die Frage nach der
Eigentümergemeinschaft. Der Projektinhaber nannte den Bildschirm „frustrierend
und erdrückend“. Was anhält, und was nur zur Kenntnis ist oder später
beantwortet werden kann, sah gleich aus.

Für Erledigtes gibt es seit ADR 0388 eine Mitteilung oben rechts, die nach
sechs Sekunden von selbst geht; Gescheitertes meldet sich dort rot (ADR 0404).
ADR 0388, Punkt 4, schließt alles andere davon aus: „etwas zu Prüfendes steht
nie in einer Mitteilung“, weil eine Mitteilung verschwindet. Für Hinweise, die
nichts anhalten, gab es keinen Ort außer einem weiteren Kasten auf der Seite.

Der Projektinhaber hat am 2026-10-28 festgelegt: „der ADR soll für alle nicht
zwingend notwendigen Infos genutzt werden also der Banner. Anstatt Info
zeichen sollte da so aussehen wie im Screen shot. Sollte auch so erscheinen
wie in dem screen recording“. Bild und Aufnahme zeigen die Mitteilung der
Webseite (`hausverwaltung-webseite`, `style.css` und `index.html`): eine
Glaskarte mit dem Zeichen von Tectum auf dunkler Kachel, „Tectum · jetzt“,
ein fetter Satz und ein Knopf, die von rechts hereinfliegt und nachfedert.
Zuvor hatte er zur Vorschau gesagt: „wichtig ist aber das der Banner nicht
andere sachen verschiebt im screen“.

## Entscheidung

**Alle nicht zwingend notwendigen Informationen erscheinen app-weit als
Benachrichtigung oben rechts.** Nicht zwingend notwendig heißt: sie halten
nichts an und verlangen keine sofortige Antwort (ADR 0307, Stufe 3, und
Fragen, deren Antwort warten kann).

1. **Ort:** oben rechts, über der Seite. Sie verschiebt nichts, weder beim
   Erscheinen noch beim Wegklicken.
2. **Dauer:** Sie bleibt, bis man sie wegklickt oder beantwortet. Sie geht
   nicht von selbst.
3. **Wegklicken speichert nichts.** Die Information gilt weiter; beim nächsten
   Besuch steht sie wieder da, solange der Server sie schickt.
4. **Aussehen:** wie die Mitteilung der Webseite — das Zeichen von Tectum auf
   dunkler Kachel statt eines Info-Zeichens, darüber klein „Tectum · jetzt“,
   ein fetter Satz, höchstens ein Knopf als Pille, das Schließen-Kreuz.
5. **Erscheinen:** Einflug von rechts mit kurzem Nachfedern und einem Ring,
   der vom Zeichen ausgeht; mehrere leicht versetzt nacheinander. Bei
   „Bewegung reduzieren“ nur Einblenden.
6. **Abgrenzung:** Was anhält, steht an seiner Stelle auf der Seite
   (ADR 0307, Stufen 1 und 2; ADR 0334). Erledigtes meldet die Mitteilung aus
   ADR 0388, Gescheitertes die aus ADR 0404.

## Begründung

**Ein Ort für das, was warten kann.** Wer sieht, dass oben rechts nur steht,
was nichts anhält, liest die Kästen auf der Seite als das, was zu tun ist.
Zwei gleich aussehende Kästen nebeneinander lassen ihn raten.

**Über der Seite, weil Verschieben stört.** Ein Kasten, der erscheint oder
verschwindet, lässt den Inhalt springen. Festlegung des Projektinhabers.

**Sie bleibt, weil sie eine Frage tragen kann.** Anders als Erledigtes darf
sie nicht von selbst gehen: eine Frage, die man verpasst, ist unbeantwortet.
Dass Wegklicken nichts speichert, hält die Frage offen, ohne sie aufzudrängen.

**Aussehen der Webseite, weil es das Bild des Projektinhabers ist.** Die
Webseite zeigt dem Kunden, wie Tectum meldet; die Anwendung soll gleich
aussehen.

## Verworfene Alternativen

**Die Mitteilung aus ADR 0388 erweitern.** Sie geht nach sechs Sekunden und
ersetzt die vorige; beides passt nicht zu einer Frage. Ihr Punkt 4 schließt
das ausdrücklich aus.

**Ein zusammengefasster Kasten „Zur Kenntnis“ über den Angaben.** Bleibt ein
zweiter Kasten über den Angaben; genau das hat der Testlauf beanstandet.

**Wegklicken dauerhaft merken.** Bräuchte eine Speicherstelle am Server, die es
nicht gibt, und ließe eine offene Frage still verschwinden.

## Folgen

- Baustein `components/benachrichtigungen.tsx`, über ein Portal an `<body>`
  fixiert, eine Ebene unter der Mitteilung aus ADR 0388.
- Heute angewandt auf die Prüfen-Seite der Abrechnung
  (`app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx`): was dem
  Versand fehlt (ADR 0369), die Frage nach der Eigentümergemeinschaft
  (ADR 0337) und die abweichende Wohnfläche (ADR 0385).
- Andere Seiten folgen, wenn sie berührt werden. Eine Liste der Stellen gibt
  es nicht; wer an einem Kasten mit einem Hinweis der Stufe 3 arbeitet, prüft,
  ob er hierher gehört.
- 2026-10-28: Bei „Bewegung reduzieren“ kürzt die allgemeine Regel in
  `app/globals.css` jede Bewegung auf null; die Karte steht dann sofort da,
  ohne Einblenden. Escape nimmt die oberste Karte nur, wenn der Fokus in ihr
  oder nirgends liegt; vorgelesen wird nur der Satz, ohne „Tectum · jetzt“.
  Unter 600 px steht sie rechts mit höchstens 22 rem.

## Offene Punkte

- Welche weiteren Seiten heute Hinweise ohne Sperre als Kasten zeigen, ist
  nicht erhoben.
- Der Kasten „Zur Kenntnis“ auf derselben Seite steht unter den Angaben und
  nicht als Benachrichtigung: er kann lang werden (eine Zeile je Rechnung).
  Ob er hierher gehört, ist nicht entschieden.
