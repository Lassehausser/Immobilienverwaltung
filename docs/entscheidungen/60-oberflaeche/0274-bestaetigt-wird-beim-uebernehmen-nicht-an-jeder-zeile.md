---
id: 0274
titel: Bestätigt wird beim Übernehmen mit einer Rückfrage, nicht an jeder Zeile, und ist alles klar gelesen, sagt eine Erfolgsmeldung das
status: ersetzt
datum: 2026-10-04
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - components/vertragsmieter.tsx
  - components/rueckfrage.tsx
  - components/klarzeile.tsx
verwandt: [0203, 0216, 0251, 0267]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0251 (Regeln 2 und 3) und ADR 0267 haben festgelegt: Eine Angabe, die
nicht klar gelesen ist, trägt unter ihrem Feld links die Marke „prüfen“ und
rechts den Knopf „Bestätigen“. Nach „Bestätigen“ steht sie als fertige Zeile
da. ADR 0267, Punkt 4, verlangt dazu, dass die Vorauszahlung Betriebskosten
immer bestätigt wird, auch klar gelesen.

Am 2026-10-04 sah der Projektinhaber beide Prüfbildschirme mit diesem Knopf an
jeder offenen Zeile durch. Seine Entscheidung: „Können wir den
Bestätigen-Button wieder rausnehmen? Sobald man auf Weiter klickt, hat man
alles bestätigt. Dann kommt ein kurzes Fenster: Sind die Angaben alle
richtig?“ Und: „Wenn in einem Upload alles klar gelesen wird, muss der User ja
nicht bestätigen. Eine kleine Erfolgsnachricht, dass wir alles Wichtige klar
ausgelesen haben.“

Eingewandt wurde vorher: Mit einem Knopf je Zeile sieht der Vermieter jede
unsichere Angabe einmal bewusst an. Bei einem einzigen Fenster klickt man
leicht durch, ohne die gelben Felder zu prüfen. Vorgeschlagen war deshalb ein
Fenster, das die offenen Angaben nennt. Der Projektinhaber hat das Fenster nur
mit der Frage gewählt, für beide Prüfbildschirme.

## Entscheidung

**An der Zeile gibt es kein „Bestätigen“ mehr.** Das ändert Regel 2 und 3 aus
ADR 0251 und Punkt 4 aus ADR 0267. Eine nicht klar gelesene Angabe steht
weiter als Feld mit der Marke „prüfen“ da. Fertig wird sie, wenn der Vermieter
übernimmt.

**Beim Übernehmen fragt ein kurzes Fenster**, nur wenn noch eine Angabe mit
Wert nicht klar ist: „Sind alle Angaben richtig? Mit dem Übernehmen bestätigen
Sie alle Angaben auf diesem Bildschirm, auch die gelb markierten.“ Darunter
stehen „Zurück“ und „Ja, übernehmen“. Eine Liste der offenen Angaben gibt es
nicht.

**Ist alles klar gelesen, kommt kein Fenster.** Oben steht grün „Alles
Wichtige ist klar gelesen – Sie können direkt übernehmen.“

**Ein ohne Prüfbildschirm übernommenes Dokument** (ADR 0203, ADR 0216) zeigt
dieselbe Erfolgsmeldung statt eines gelben „Ohne Prüfung übernommen“. Beim
Vertrag entfällt „Jetzt bestätigen“. Bestätigt wird er am Abschluss der
Einrichtung mit „Angaben bestätigen“ oder im Abrechnungslauf mit „Vertrag
bestätigen“.

Das gilt für beide Prüfbildschirme, Mietvertrag und alte
Betriebskostenabrechnung, und für die weiteren Personen im Vertrag.

## Begründung

Ein Knopf an jeder offenen Zeile macht aus dem Prüfbildschirm eine Liste von
Aufgaben, auch dort, wo der Vermieter den Wert nur ansieht und für richtig
hält. Die Marke „prüfen“ und der gelbe Rahmen sagen schon, wo er hinsehen soll.
Die Handlung, mit der er das Gesehene bestätigt, ist das Übernehmen.

Die Rückfrage macht diese Handlung ausdrücklich. Wer übernimmt, während etwas
gelb ist, wird einmal gefragt und weiß, dass er damit auch das Gelbe bestätigt.

Ohne offene Angabe ist nichts zu fragen. Ein Fenster, das jedes Mal kommt,
wird nach dem dritten Mal weggeklickt und schützt dann auch dort nicht mehr,
wo es gebraucht wird.

Die Erfolgsmeldung sagt, was die Software geleistet hat: Sie hat alles
Wichtige sicher gelesen. Ein gelber Kasten „Ohne Prüfung übernommen“ sah für
dasselbe Ergebnis aus wie ein Versäumnis.

## Verworfene Alternativen

**„Bestätigen“ an jeder Zeile behalten** (ADR 0251, 0267). Das ist der Zustand,
den der Projektinhaber herausnehmen wollte.

**Ein Fenster mit der Liste der offenen Angaben.** Vorgeschlagen, weil der
Vermieter dann sieht, was er bestätigt, etwa die Frage, ob die Heizkosten in
der Vorauszahlung Betriebskosten stecken. Vom Projektinhaber nicht gewählt.
Die offenen Angaben stehen gelb auf dem Bildschirm darüber.

**Immer ein Fenster, auch ohne offene Angabe.** Es würde zur Gewohnheit, die man
wegklickt.

**Übernehmen sperren, solange etwas auf „prüfen“ steht.** Ein unsicher
gelesener, aber richtiger Wert hielte den Vermieter dann fest. Genau das hatte
ADR 0251 mit „Bestätigen“ gelöst, und die Rückfrage löst es hier.

## Folgen

2026-10-04 Gebaut in #645, zusammen mit den Knöpfen zur Einmalzahlungs-Frage
(ADR 0257).
- `components/rueckfrage.tsx` ist das Fenster.
- `zuPruefen()` zählt in beiden Prüfbildschirmen die offenen Angaben mit Wert,
  nach denselben Regeln wie die fertige Zeile.
- Der Baustein `Bestaetigenknopf` in `components/klarzeile.tsx` hat keinen
  Aufrufer mehr.
- Die Mengen `geprueft` in den beiden Prüfbildschirmen bleiben leer.

2026-10-04 Die Frage zur Vorauszahlung Betriebskosten (ADR 0267, Punkt 4) steht
weiter hinter dem Info-Knopf neben „prüfen“. Die Zeile bleibt offen, bis
übernommen wird, und löst damit die Rückfrage aus.

2026-10-10 In der Einrichtung steht die Vorauszahlung Betriebskosten nicht mehr
von selbst offen (ADR 0333), und die Frage zum gemeinsamen Betrag steht dort
nicht mehr hinter dem Info-Knopf. Das Häkchen bleibt unter dem Feld.

2026-11-09 Ersetzt durch ADR 0477 (#1606): Die Rückfrage beim Übernehmen
entfällt auf allen Prüfbildschirmen. Das übrige dieser Entscheidung übernimmt
ADR 0477 unverändert.

## Offene Punkte

2026-10-04 Ob ohne Liste im Fenster tatsächlich durchgeklickt wird, ist nicht
gemessen. Zeigt sich das, wäre die Liste der verworfene Vorschlag von oben.

2026-10-04 `Bestaetigenknopf` und die leeren Mengen `geprueft` können entfernt
werden, wenn kein neuer Aufrufer dazukommt.

2026-10-04 **Erledigt:** `Bestaetigenknopf` und die leeren Mengen `geprueft`
sind entfernt, die Zeile ohne Feld steht nur noch in `components/klarzeile.tsx`
(#649).
