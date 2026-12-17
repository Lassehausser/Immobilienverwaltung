---
id: 0333
titel: Die Vertragskarte der Einrichtung wechselt nicht von selbst die Ansicht, klappt nach der letzten Antwort sofort mit Haken zu, und die Vorauszahlung Betriebskosten wird dort nach ihrer Lesesicherheit markiert wie jede Angabe
status: entschieden
datum: 2026-10-10
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/rueckfragen.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/globals.css
grundlage:
verwandt: [0203, 0206, 0267, 0274, 0297, 0329]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Einrichtungslauf vom 2026-10-08 (Nico, Issue #934, Notizen 8b, 16, 17 und
26; Issue #939, Notiz 3) war der Prüfbildschirm der Mietverträge unruhig:

- Welche Ansicht eine Vertragskarte zeigt, hing allein am zuletzt geholten
  Vorschlag. Nach jeder Übernahme eines Vertrags holt die Seite die Vorschläge
  aller offenen Verträge neu, und eine Karte sprang ohne Übergang von der
  Prüfseite zur kurzen Frage oder zurück. Eingaben auf der Prüfseite gingen
  dabei verloren.
- Stand ein Vertrag auf „ohne Prüfseite“, zeigte die Karte trotzdem die volle
  Prüfseite, bis die Seite ihn übernommen hatte. Nach „Stimmt“ auf die letzte
  Frage stand so erst einige Sekunden die Frage mit grauen Knöpfen, dann kurz
  die Prüfseite, dann klappte die Karte zu. Danach war unklar, ob man noch beim
  selben Vertrag ist.
- Die Vorauszahlung Betriebskosten stand auf jeder Prüfseite mit „prüfen“, auch
  klar gelesen (ADR 0267, Punkt 4, seit ADR 0274 bestätigt mit dem
  Übernehmen). In allen 20 Verträgen des Laufs mit Vorauszahlung war sie klar
  gelesen; ihr „prüfen“ kam allein aus dieser Regel.

Nico hat am 2026-10-09 entschieden (#934, Antworten 8, 9 und 12; #939,
Antwort 14 mit Nachtrag):

- „Wenn einfach nur eine Frage gestellt wird wie im Screenshot die man
  bestätigen muss. Dann soll die von Anfang an da sein und nicht wechseln“.
- Nach „Stimmt“ sofort zuklappen, mit Erfolgsmoment.
- Allein übernommene Verträge: „auf der Karte sollte stehen wir haben alles
  notwendige sicher gelesen mit einem grünen hacken.“
- Zur Vorauszahlung: „das sollte nicht mehr im Onboarding flow geprüft werden“
  und „das kann beim Abrechnungslauf gemacht werden“.

Am 2026-10-10, nach zwei Durchsichten der Einreichung, hat Nico nachgeschärft:

- Nach der letzten Antwort steht zuerst „Wird übernommen …“, und erst nach der
  Antwort des Servers „Übernommen“. Dasselbe gilt für einen still übernommenen
  Vertrag: „sicher gelesen“ erst, wenn der Server übernommen hat.
- Ist eine Folgefrage absehbar, klappt die Karte gar nicht zu.
- Den Satz „sicher gelesen“ bekommt nur ein Vertrag, den der Server als geprüft
  führt.

## Entscheidung

Für die Vertragskarte auf dem Prüfbildschirm der Einrichtung gilt:

1. **Eine Karte, die der Vermieter ansieht oder in die er etwas eingetragen
   hat, wechselt nicht von selbst zwischen kurzer Frage und Prüfseite.**
   Angesehen heißt: sie steht im sichtbaren Teil des Fensters. Ändert sich der
   Vorschlag dahinter, bleibt die Ansicht stehen. Eine solche Karte übernimmt
   die Seite auch nicht von selbst. Wechseln darf die Ansicht, wenn der
   Vermieter selbst etwas tut: eine Frage beantworten, eine Antwort ändern,
   „Stattdessen alle Angaben prüfen“, eine Anschrift am Objekt berichtigen.
   Dann gilt der neue Stand. Stellt sich eine festgehaltene Frage am Server
   nicht mehr, wird sie freigegeben.
2. **Steht ein Vertrag auf „ohne Prüfseite“, zeigt die Karte nie die volle
   Prüfseite als Zwischenstand**, sondern gleich die zugeklappte Karte mit
   grünem Haken und „Wird übernommen …“, ohne Marke. Erst wenn der Server
   übernommen hat, steht dort „Wir haben alles Notwendige sicher gelesen“ mit
   der Marke „übernommen“. Lehnt der Server die Übernahme ab, geht die Karte
   mit der Prüfseite auf, nennt den Grund, und die Seite rollt zu ihr.
3. **Nach der letzten Antwort klappt die Karte sofort zu**, ohne auf Antwort
   oder Übernahme zu warten. Ein grüner Haken erscheint kurz groß und setzt
   sich, darunter „Wird übernommen …“, und die Seite rollt sanft zum nächsten
   offenen Vertrag. Erst wenn der Server übernommen hat, steht dort
   „Übernommen – Ihre Antwort ist eingetragen“ mit der Marke „übernommen“.
   Ist eine Folgefrage absehbar (ein neues Objekt bringt die Frage nach der
   Eigentümergemeinschaft, „keines davon“ die Prüfseite), klappt die Karte
   nicht zu. Führt die Antwort doch nicht zur Übernahme, lehnt der Server ab
   oder lässt sich der neue Stand nicht laden, geht die Karte wieder auf, nennt
   den Grund, und die Seite rollt zu ihr zurück. Weder die Marke „übernommen“
   noch ein Satz, der von einer Übernahme spricht, steht vor der Antwort des
   Servers. Bei eingestellter reduzierter Bewegung steht der
   Haken ohne Animation da, und die Seite springt statt zu rollen.
4. **Nach einer beantworteten Frage steht nirgends „klar gelesen“.** „Wir
   haben alles Notwendige sicher gelesen“ steht nur an einem Vertrag, den der
   Server als geprüft mit dem Vermerk der automatischen Übernahme führt
   (ADR 0329), oder den er in dieser Sitzung eben ohne Blick übernommen hat. Ein Vertrag aus der
   Zeit davor, der noch ungeprüft ist, zeigt weiter „Noch nicht bestätigt“ mit
   dem Knopf „Angaben bestätigen“, auch in der Einrichtung.
5. **In der Einrichtung wird die Vorauszahlung Betriebskosten markiert wie
   jede andere Angabe, nach ihrer Lesesicherheit.** Klar gelesen steht sie als
   fertige Zeile da. Das Häkchen „Betriebs- und Heizkosten in einem Betrag“
   bleibt darunter bedienbar. Das ändert ADR 0267, Punkt 4, für die
   Einrichtung. Außerhalb der Einrichtung, auf der Seite eines Dokuments, gilt
   Punkt 4 weiter.

## Begründung

Eine Ansicht, die sich unter dem Blick verwandelt, nimmt dem Vermieter die
Orientierung und kann Eingaben verwerfen. Dass sich der Stand eines Vertrags
mit dem Bestand ändert, ist gewollt (ADR 0297, Punkt 6). Für die Karte, die
gerade niemand ansieht, darf das weiter sichtbar werden: Dort verliert
niemand etwas, und eine Prüfseite kann zur kurzen Frage werden.

Die Antwort des Servers dauerte im Lauf bis zu 5,4 s, die Übernahme danach
weitere 2 s. Auf beides zu warten, bevor die Karte zugeht, ist die Pause, die
Nico als Fehler gemeldet hat. Der Haken an der Stelle des Blicks und das Rollen
zum nächsten Vertrag beantworten die Frage „bin ich noch beim selben Vertrag“.
Geht die Karte nach einer Ablehnung wieder auf, geht nichts verloren.

„Klar gelesen“ nach einer Frage zu einem unsicher gelesenen Wert ist falsch,
und der Vermieter hielt den Vertrag deshalb für etwas anderes, als er war.

Bei der Vorauszahlung hat die Regel aus ADR 0267 den Vermieter gelehrt, gelb zu
übergehen (#939: von 69 gelb markierten Werten hat er keinen ändern müssen).
Was vom gemeinsamen Betrag abhängt, bleibt über das Häkchen erreichbar.

## Verworfene Alternativen

**Nach jeder Übernahme alle Karten neu aufbauen und dafür einen Hinweis
zeigen.** Es bliebe der Wechsel unter dem Blick, nur angekündigt.

**Erst nach der Antwort des Servers zuklappen.** Das ist der Zustand, den die
Notiz 8b beschreibt.

**Sofort „Übernommen“ zeigen, bevor der Server geantwortet hat.** So stand es
in der ersten Fassung dieser Einreichung. Geht die Karte danach wieder auf,
hat der Vermieter „übernommen“ gelesen und hält den Vertrag für erledigt.

**Den ungeprüften Bestand ebenfalls „sicher gelesen“ nennen.** Er bliebe am
Server ungeprüft, und die Abrechnung hielte später an einem Vertrag an, den die
Karte erledigt genannt hatte.

**Den Wechsel ganz verbieten, auch für Karten außer Sicht.** Dann bliebe ein
Vertrag auf der Prüfseite, obwohl er nach der Übernahme eines anderen mit
einer kurzen Frage auskäme (Notiz 16).

**Die Vorauszahlung weiter „prüfen“ lassen und nur die Farbe ändern.** Eine
Marke ist eine Aufforderung (ADR 0267, Begründung); eine Aufforderung ohne
Anlass bleibt eine.

## Folgen

2026-10-10: ADR 0267 und ADR 0274 tragen je eine datierte Folge mit Verweis auf
diese Entscheidung.

2026-10-10: Diese Entscheidung und ihr Code stehen in derselben Einreichung,
anders als ABLAUF.md („Eine Einreichung mit einer Entscheidung enthält keinen
Code“) es vorsieht. Beides liegt in Nicos Pfaden, eine wartende fremde Freigabe
sperrt also nichts. Ausnahme aus dem Testlauf-Kreislauf, abgestimmt mit dem
Auftraggeber.

2026-10-10: Die Karten der Einrichtung stehen in einer flachen Liste mit der
Kennung des Dokuments als Schlüssel. Legt eine Übernahme ein Objekt oder eine
Einheit an, wird keine Karte neu aufgebaut, und Eingaben und Festhalten
bleiben.

## Offene Punkte

2026-10-10: Ob ein Vertrag nach Rückfragen oder still übernommen wurde, liefert
der Server nach dem Neuladen nicht. Nach dem Neuladen zeigt ein so übernommener
Vertrag deshalb „Wir haben alles Notwendige sicher gelesen“, auch wenn eine
Frage beantwortet wurde. Zulässig, weil der Server ihn als geprüft führt.
