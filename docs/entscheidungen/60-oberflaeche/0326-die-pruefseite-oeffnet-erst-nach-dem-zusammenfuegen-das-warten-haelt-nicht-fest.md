---
id: 0326
titel: Die Prüfseite einer Station öffnet erst, wenn ihre Blätter gelesen und zusammengefügt sind; die Warteseite hält den Vermieter nicht fest, zeigt Fortschritt und eine Zeitspanne und leitet nur weiter, wenn er nichts anderes angefangen hat
status: entschieden
datum: 2026-10-09
bereich: oberflaeche
betrifft:
  - app/einrichtung/layout.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - components/lesevorgang.tsx
  - components/leseleiste.tsx
  - lib/server/belege.ts
  - lib/server/upload.ts
  - lib/beleg/restzeit.ts
  - lib/vertragsordnung.ts
grundlage: []
verwandt: [0163, 0168, 0218, 0278, 0310, 0311]
ersetzt: 0168
geprueft: entfaellt
---

## Kontext

ADR 0168 (2026-09-22) hat entschieden: **kein Knopf wartet auf das Lesen.** Die
Prüfseite füllt sich Blatt für Blatt, während der Vermieter weiterarbeitet.
Ihre Begründung war: „was er danach tut, hängt am Lesen nicht.“

ADR 0278 (2026-10-05) hat das Zusammenfügen geändert: Dokumente entstehen erst,
wenn **alle** Blätter einer Station gelesen sind (Punkt 5). Dort steht
außerdem, als Punkt 8: „Während des Lesens zeigt die Einrichtung einen Zähler
… und wartet auf dieser Seite.“ Damit war die Wahl aus ADR 0168 umgedreht, ohne
dass ADR 0168 ersetzt wurde. Beide standen als `entschieden` nebeneinander.

Die Einreichung #832 hat Issue #652 (dieselbe Wartefrage) mit dem Satz
geschlossen: „Die Einrichtung wartet auf der Seite gilt seit ADR 0168 und 0311
nicht mehr.“ Gebaut wurde ein Hinweis ab 200 Dateien; die Prüfseite öffnet
weiter sofort.

Der Testlauf vom 2026-10-08 hat die Folge gezeigt. 36 Verträge und Schreiben,
gelesen in 7 Minuten 19 Sekunden, zusammengefügt nach 8 Minuten 10 Sekunden.
Die Prüfseite stand von Anfang an offen. Ungelesene Blätter trugen die
Überschrift „Weder ein Mietvertrag noch ein Mieterhöhungsschreiben“, und
Karten ordneten sich nach dem Zusammenfügen neu. Der Vermieter dazu: erst wenn
alle Dokumente gelesen und geordnet sind, „sollte ich in den Prüfbildschirm
gelassen werden … auch wenn das bedeutet, dass es ein bisschen dauert.“

Am 2026-10-09 hat er zwischen drei Wegen gewählt: warten (Stillstand), nicht
warten (Zwischenstände) und eine Mischform. Gewählt ist die Mischform.

## Entscheidung

1. **Die Prüfseite einer Station öffnet erst, wenn alle ihre Blätter gelesen
   und zusammengefügt sind** (ADR 0278, Punkt 5). Bis dahin steht eine
   Warteseite. Das gilt für jede Station der Einrichtung, denn zusammengefügt
   wird je Station (Mietverträge, Rechnungen, Abrechnungen).
2. **Die Warteseite hält den Vermieter nicht fest.** Sie bietet an, was er
   inzwischen tun kann. Nach den Mietverträgen ist das: die
   Betriebskostenabrechnungen hochladen. Sie sagt ebenso, dass das auch später
   geht, nachdem Häuser und Wohnungen angelegt sind. Das Lesen läuft auf dem
   Server weiter (ADR 0311); die Seite darf geschlossen werden.
3. **Die Warteseite zeigt:**
   - wie viele Blätter gelesen sind, von wie vielen;
   - einen Fortschrittsbalken, der Blätter zählt und nie rückwärts läuft;
   - die Stufen Lesen, Zusammenfügen, Bereit zum Prüfen, mit der jeweils
     laufenden;
   - eine Zeitspanne in Minuten („noch etwa 4 bis 6 Minuten“);
   - den jüngsten Fund.
   Dauert es länger als geschätzt, sagt sie das und warum, etwa weil ein Blatt
   noch einmal versucht wird.
4. **Die Zeitspanne liefert der Server**, aus den gemessenen Dauern der schon
   gelesenen Blätter desselben Laufs, den offenen Blättern und der Zahl der
   gleichzeitigen Leser. Sie ist eine Spanne, auf Minuten gerundet, und wird
   nach jedem Blatt neu bestimmt. Solange zu wenig gemessen ist, heißt es
   „wird geschätzt“.
5. **Ist die Station bereit:**
   - Steht der Vermieter noch auf der Warteseite und hat dort nichts
     angefangen, geht es von selbst zur Prüfseite.
   - Ist er in einer anderen Station oder lädt gerade hoch, wird er nicht
     weitergeleitet. Die Leiste meldet „bereit zum Prüfen“ mit einem Knopf
     dorthin.
6. **Ein gescheitertes Blatt hält die Station nicht auf.** Es wird auf der
   Prüfseite als nicht gelesen genannt; die übrigen Dokumente sind prüfbar.
7. **Diese Entscheidung legt fest, was gezeigt wird, nicht wie.** Gestaltung
   und Wortlaut der Warteseite gehören dem, der die Oberfläche baut.

Aus ADR 0168 gilt unverändert weiter:
- „andere Knöpfe“ (Konto erstellen, Speichern, Abschließen) warten wie bisher;
- der Lauf und die Leiste wohnen über den Seiten der Einrichtung.

## Begründung

**Die Prämisse von ADR 0168 ist mit ADR 0278 gefallen.** Seit die Dokumente
erst nach dem letzten Blatt entstehen, hängt das Prüfen am Lesen. Eine
Prüfseite davor zeigt Zwischenstände, die sich ändern, während der Vermieter
sie liest. Das ist schlechter als Warten, denn er prüft womöglich etwas, das
gleich anders aussieht.

**Das Argument von ADR 0168 bleibt richtig:** minutenlanger Stillstand ist
teuer. Deshalb hält die Warteseite nicht fest, sondern bietet die nächste
Arbeit an. Seit ADR 0311 liest der Server ohne den Browser; das Angebot ist
deshalb keine leere Zusage mehr wie zur Zeit von ADR 0168.

**Eine Spanne statt einer Zahl,** weil die Dauer stark streut. Im Lauf vom
2026-10-08 dauerte ein Leseaufruf im Mittel 6 Sekunden; die langsamsten zehn
Prozent über 39 Sekunden, der längste 83 Sekunden. Eine sekundengenaue Angabe
wäre fast immer falsch. Eine falsche Zeitangabe kostet mehr Vertrauen als
keine.

**Fortschritt, Stufen und jüngster Fund** folgen bekannten Befunden zum Warten
an Oberflächen: ab etwa zehn Sekunden braucht es eine Fortschrittsanzeige.
Unklare und unerklärte Wartezeit fühlt sich länger an. Sichtbare Arbeit macht
Warten erträglicher. Das sind Gestaltungshinweise aus der Literatur, nicht im
Einzelnen nachgeprüft.

**Die Weiterleitung hängt an dem, was die Seite sieht.** Ob das Dateifenster
des Betriebssystems offen ist, erkennt ein Browser nicht verlässlich. Sicher
erkennbar ist, auf welcher Seite der Vermieter steht und ob ein Hochladen
läuft. Wer etwas anderes angefangen hat, wird nicht herausgerissen.

## Verworfene Alternativen

**Warten ohne Angebot (Weg 1).** Erfüllt „nur fertige Dokumente prüfen“, bringt
aber den Stillstand zurück, den ADR 0168 zu Recht abgeschafft hat.

**Sofort prüfen wie bisher und die Zwischenstände glätten (Weg 2).** Die Karten
ordnen sich nach dem Zusammenfügen trotzdem neu; jede Glättung bleibt ein
Zwischenstand.

**Immer weiterleiten, sobald bereit.** Reißt den Vermieter aus dem Hochladen der
Abrechnungen, mitten in der Dateiauswahl.

**Eine Zeitangabe auf die Sekunde oder ein Countdown.** Siehe Begründung: die
Streuung macht sie unehrlich.

**ADR 0278 Punkt 8 einfach gelten lassen und ADR 0168 auf `ersetzt` setzen,
ohne neue Entscheidung.** Punkt 8 sagt nur „wartet“, nicht wie lange, nicht
was der Vermieter inzwischen tun kann, nicht wann weitergeleitet wird. Genau
an dieser Lücke ist #652 geschlossen worden, ohne gebaut zu sein.

## Folgen

2026-10-09 ADR 0168 steht auf `ersetzt`. ADR 0278 Punkt 8 ist in diese
Entscheidung überführt; dort ist das unter Folgen vermerkt.

2026-10-09 Gebaut wird in zwei Hälften. Der Server liefert je Station den
Zustand (lesen, zusammenfügen, bereit), den Zähler und die Zeitspanne. Die
Oberfläche baut Warteseite, Weiterleitung und Leiste. Der Auftrag steht im
Issue aus dem Testlauf vom 2026-10-08.

2026-10-09 Die Serverhälfte steht (Issue #904). Der Lesestand trägt je
Station `zustand` (lesen, zusammenfuegen, bereit) und `restzeit` als Spanne
ganzer Minuten, gerechnet in `lib/beleg/restzeit.ts`. Gemessen wird der
Durchsatz des laufenden Laufs: wie viele Blätter seit dem Abschicken fertig
wurden, in welcher Zeit. Darin stecken Wiederholungen, Pausen und die Zahl
der gleichzeitigen Leser. Die Dauer eines Aufrufs (im Lauf vom 2026-10-08 im
Mittel 6 s) wäre um ein Vielfaches zu kurz gewesen. Dazu kommt für
Zusammenfügen und Nachlesen eine Minute, ein Erfahrungswert aus demselben
Lauf (51 s). Eine Zahl gibt es erst, wenn vier Blätter fertig sind; vorher
heißt es „wird geschätzt“. Die Spanne reicht ein Fünftel darunter und ein
Viertel darüber und ist mindestens eine Minute breit. Am nachgebauten Lauf
traf sie nach jedem Blatt die echte Restzeit; geeicht ist sie aber an genau
diesem Lauf. Ob sie an anderen trifft, zeigt erst der nächste große.

2026-10-29 Punkt 2 eingeschränkt für die Warteseite der Verträge (Issue #1325,
Lasse am 2026-10-22, Notiz 25): Die Abrechnungen bietet sie erst an, wenn alle
Verträge gelesen oder endgültig gescheitert sind, also beim Zusammenfügen, nie
während gelesen wird. Das Zuordnen der Abrechnung hängt an den Verträgen
(Objekt über die Anschrift, Einheit und Mietverhältnis über die Mietzeit);
angeboten, solange Verträge fehlen, würden ihre Blätter zu Rückfragen statt zu
Übernahmen. Dieselbe Regel gilt in der Weiche der Einrichtung
(`naechsterSchritt`, `mietvertragWirdGelesen`). Ein Blatt im Ausfall des
Lesedienstes ist nach dem ersten Versuch aufgegeben und hält nicht an
(ADR 0420). Gebaut mit PR #1439.

2026-10-29 Die Warteseite selbst ist neu gestaltet (Issue #1321, PR #1411):
Ring mit der Zahl, die eigenen Dokumente in einer Liste, kein Fehlersatz und
kein „Zuletzt gefunden“ während des Lesens, das Ergebnis am Ende oben auf der
Prüfseite. Der „jüngste Fund“ aus Punkt 3 steht damit nicht mehr da.

## Offene Punkte

- Eine Nachricht per E-Mail oder SMS, wenn die Station bereit ist (Wunsch des
  Vermieters, Testlauf 2026-10-08, Notiz 5). Bewusst später.
