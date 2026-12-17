---
id: 0220
titel: Der Bestand in der Anwendung ist eine Übersicht mit Stift, ohne Lesemarken
status: entschieden
datum: 2026-09-29
bereich: oberflaeche
betrifft:
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/objekte/[id]/mietverhaeltnisse/page.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - components/objektformular.tsx
  - components/icons.tsx
verwandt: [0132, 0167, 0202, 0210, 0217]
ersetzt:
geprueft: nein
---

## Kontext

Unter „Objekte" stehen die Stammdaten eines Hauses und seine
Mietverhältnisse als offene Formulare: jede Angabe in einem Eingabefeld, und
an jedem gelesenen Wert eine Marke „klar gelesen" oder „Prüfen" (ADR 0202).

Der Projektinhaber am 2026-09-29, mit einem Bildschirmfoto der
Mietverhältnisse: die Angaben sind im Onboarding geprüft worden und stehen
trotzdem als „zu prüfen" und „klar gelesen" da. Und sie stehen so da, „als
müsste man sie noch bearbeiten". Gewünscht ist eine Übersicht, in der die
Daten fest stehen, und ein Stift daneben, falls man etwas ändern will.

Der Befund dahinter: die Marken kommen aus dem Feldabgleich (ADR 0173) und
wissen nichts davon, dass der Vermieter am Abschluss bestätigt hat
(ADR 0217). In der Anwendung gibt es keinen Wert mehr, der ungesehen
übernommen wäre: was aus der Einrichtung kommt, ist am Abschluss bestätigt,
und ein Mietvertrag, der später in der Anwendung hochgeladen wird, geht über
den Prüfbildschirm (ADR 0210).

## Entscheidung

**In der Anwendung stehen Objekt, Einheiten und Mietverhältnisse als
Übersicht. Ein Stift je Block öffnet genau diesen Block als Formular.
Lesemarken gibt es nur in der Einrichtung.**

1. **Übersicht:** je Angabe Bezeichnung und Wert, nicht bearbeitbar. Gilt
   für die Objektseite (Objekt und Einheiten) und für die Mietverhältnisse.
2. **Ein Stift je Block** - Objekt, Einheit, Mietverhältnis. Er macht diesen
   einen Block zum bekannten Formular, mit „Speichern" und „Abbrechen".
   Danach steht er wieder als Übersicht. Nicht je Feld: zwanzig Stifte auf
   einer Seite wären wieder ein Formular.
3. **Keine Marken „klar gelesen" und „Prüfen" in der Anwendung**, weder in
   der Übersicht noch im geöffneten Formular.
4. **Was fehlt, bleibt sichtbar**, leise: der Wert heißt „fehlt", in Taupe,
   an seiner Zeile - statt eines Hinweiskastens über dem Block.
5. **Das Anlegen bleibt ein Formular.** Ein neues Objekt, eine neue Einheit
   und ein neues Mietverhältnis haben noch nichts zu übersehen.

## Begründung

**Die Anwendung verwaltet, sie erfasst nicht mehr.** Nach der Einrichtung
sieht der Vermieter seinen Bestand weit öfter an, als er ihn ändert. Ein
Formular sagt „hier ist etwas zu tun"; eine Übersicht sagt, was gilt.

**Eine Marke, die nach der Bestätigung noch „Prüfen" sagt, ist falsch.** Sie
fordert eine Handlung, die schon geschehen ist, und nimmt der echten Prüfung
am Abschluss ihr Gewicht: wer lernt, dass „Prüfen" auch danach dasteht,
liest es bald nicht mehr.

**Der Stift je Block und nicht je Feld**, Entscheidung des Projektinhabers.
Die Angaben eines Mietverhältnisses hängen zusammen - ein neuer Beginn
verschiebt die Stufen - und werden ohnehin zusammen gespeichert.

## Verworfene Alternativen

**Die Marken nach der Einrichtung behalten, aber „bestätigt" statt „Prüfen"
sagen.** Mehr Marken, und keine davon verlangt etwas. Die Herkunft eines
Wertes bleibt auf der Dokumentseite sichtbar (Feldabgleich, ADR 0173).

**Einen Stift je Feld.** Vom Projektinhaber gegen den Block abgewogen und
verworfen.

**Die Änderungskarte des Abschlusses (ADR 0217) wiederverwenden.** Sie kennt
nur die Angaben, mit denen gerechnet wird. In der Anwendung ist alles zu
pflegen - Kaution, Mietstufen, Mitvermietetes -, und dafür gibt es die
Formulare schon.

## Folgen

- Das Formular der Mietverhältnisse und das des Objekts bekommen je eine
  Übersichtsform; in der Einrichtung bleibt es beim Formular mit Marken.
- `components/icons.tsx` bekommt einen Stift, von Hand gezeichnet wie die
  übrigen Symbole.

- 2026-09-29: Gebaut. Zeile und Stift in `components/uebersicht.tsx`, die
  Objektblöcke in `components/objekt-uebersicht.tsx`. `ObjektFormular` nimmt
  `teil` („objekt" oder „einheit"); gespeichert wird je Block auf dem frisch
  geholten Bestand. Mietverhältnisse speichern je Stück; der Server legt die
  Mietverhältnisse einer Einheit dabei neu an, ein zweites offenes derselben
  Einheit steht danach wieder als Übersicht.

## Offene Punkte

- 2026-09-29: **Erledigt: nicht gespeichert heißt nicht gespeichert.** Wer
  einen geöffneten Block verlässt, ohne zu speichern, verliert die Änderung;
  es wird nicht nachgefragt. So verhält sich die Seite heute schon.
  Entscheidung des Projektinhabers. Der Punkt darunter beschreibt den Stand
  davor.
- 2026-09-29: Ob ein Block, der gerade geöffnet ist, beim Verlassen der Seite
  ungespeicherte Änderungen verliert oder nachfragt, ist nicht entschieden.
