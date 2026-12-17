---
id: 0483
titel: Jeder Prüfbildschirm trägt „Art ändern“, und „nur ablegen“ ist ein Eintrag der Wahl
status: entschieden
datum: 2026-11-10
bereich: oberflaeche
betrifft:
  - components/artwahl.tsx
  - components/rechnungsmaske.tsx
  - components/abrechnungspruefung.tsx
  - components/anpassungspruefung.tsx
  - components/pruefbildschirm.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
grundlage: []
verwandt: [0234, 0306, 0480]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0480, Punkt 4, hat festgelegt, dass sich die Art jedes Dokuments ändern
lässt, solange aus ihm nichts übernommen ist. Gebaut wurde das an zwei
Stellen: auf der Seite eines Dokuments und in der Prüfung des Mietvertrags.

Es fehlte dort, wo am meisten eingeordnet wird:

- **In der Rechnungsmaske**, auf der Seite einer Rechnung und in der
  Sammelprüfung. Ein Lieferschein oder ein Angebot, das als Rechnung gelesen
  war, ließ sich dort nur entfernen. Wer umordnen wollte, musste wissen, dass
  es die Seite des Dokuments gibt.
- **In der eigenen Abrechnung während der Einrichtung.** Die Wahl stand nur,
  wenn die gelesene Art nicht passte. Ein anderes Dokument, das als eigene
  Abrechnung gelesen war, blieb eine eigene Abrechnung.

Der Grund war derselbe an beiden Stellen. Die Wahl saß in der Seite um den
Prüfbildschirm, nicht im Prüfbildschirm selbst. Wo derselbe Bildschirm in
einer anderen Seite stand, fehlte sie.

Nico am 2026-11-10, nach dem Entwurf: „ja, mach es so“.

## Entscheidung

1. **Jeder Prüfbildschirm trägt „Art ändern“ selbst**, als kleinen Verweis
   oben rechts neben „Seite nachreichen“ und „Entfernen“. Das gilt für die
   Rechnungsmaske, die eigene Abrechnung, die Mietanpassung und den
   Mietvertrag, an jeder Stelle, an der der Bildschirm steht. Die Seite um
   ihn herum zeigt die Wahl nicht noch einmal.
2. **Aufgeklappt** steht „Gelesen als: …“ und darunter eine Liste der
   anderen Arten mit „Bestätigen“. Die Bestätigung ist die aus ADR 0234,
   mit dem Satz beim Verlassen der eigenen Abrechnung.
3. **„Nur ablegen“ ist ein Eintrag der Liste**, nicht ein eigener Knopf:
   „Sonstiges – nur ablegen, nichts übernehmen“. Es bestätigt das Dokument
   als `sonstiges`, wie ADR 0480, Punkt 5, es festlegt, und gilt damit für
   jede Art, nicht nur für Vertrag und Anpassung.
4. **Nur solange aus dem Dokument nichts übernommen ist.** Danach steht der
   Verweis nicht. Der Server weist ohnehin ab (ADR 0234, Punkt 5).
5. **Ein Test hält die Liste der Prüfbildschirme**, wie bei Regel 9: jeder
   Bildschirm in der Liste aus ADR 0306 trägt „Art ändern“. Kommt ein
   Prüfbildschirm dazu, wird der Test rot, bis er es auch trägt.

## Begründung

Eine Entscheidung der Maschine, die sich nur an einer anderen Stelle
berichtigen lässt, ist für den Vermieter keine berichtigbare Entscheidung. Er
sieht den Fehler dort, wo er prüft, und dort muss der Weg stehen.

Im Prüfbildschirm selbst sitzt die Wahl überall, wo der Bildschirm steht. Die
Einrichtung, die Sammelprüfung und die Seite eines Dokuments bekommen sie,
ohne dass jede Seite daran denken muss.

„Nur ablegen“ und „Sonstiges“ waren schon dieselbe Bestätigung. Als Eintrag
der Liste kostet es keine weitere Zeile auf dem Bildschirm, und es steht auch
bei einer Rechnung, die keine ist.

## Verworfene Alternativen

- **„Nur ablegen“ als eigener Knopf auf jedem Prüfbildschirm**, wie heute
  beim Vertrag. Zwei Knöpfe und ein Erklärsatz an jeder Rechnung, für einen
  Fall, der selten ist.
- **Die Wahl offen zeigen, ohne Verweis zum Aufklappen.** Der Vermieter
  braucht sie bei wenigen Dokumenten; offen stünde sie an jedem.
- **Nur auf der Seite des Dokuments, mit einem Verweis dorthin.** So war es,
  und genau so ist der Weg verloren gegangen.

## Folgen

- `ArtAendern` (`components/artwahl.tsx`) zeigt nur noch den Verweis und die
  aufgeklappte Wahl. Der Knopf „Nur ablegen“ und sein Satz entfallen.
- Die Seite eines Dokuments zeigt „Art ändern“ nur noch für Dokumente ohne
  eigenen Prüfbildschirm. Für die anderen trägt es der Bildschirm.
- `components/__tests__/klar-gelesen-fertig.test.ts` oder ein eigener Test
  prüft, dass jeder Prüfbildschirm „Art ändern“ trägt.

## Offene Punkte

- In der Sammelprüfung am Handy, während der Prüfkarten, steht die Zeile mit
  „Entfernen“ heute nicht. Ob „Art ändern“ dort fehlen darf oder in die
  Karten gehört, ist nicht entschieden.
