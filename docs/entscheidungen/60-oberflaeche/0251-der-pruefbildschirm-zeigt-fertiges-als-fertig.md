---
id: 0251
titel: Der Prüfbildschirm zeigt Fertiges als fertig, jede Angabe endet mit Haken und Stift, und ein Widerspruch zu eigenen Angaben fragt im Fenster
status: entschieden
datum: 2026-10-02
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/klarzeile.tsx
  - components/abgleich-vermieter.tsx
  - components/blattpruefer.tsx
  - components/vertragsmieter.tsx
  - components/feldabgleich.tsx
  - components/dokument-dateien.tsx
  - app/anbindung/mock.ts
verwandt: [0117, 0145, 0202, 0208, 0223]
ersetzt:
geprueft: nein
---

## Kontext

Der Projektinhaber ist am 2026-10-02 den Prüfbildschirm des Mietvertrags Stück
für Stück an einem echten Vertrag durchgegangen. Was er vorfand:

- Jede Angabe stand als Eingabefeld da, auch eine sicher gelesene. Der
  Bildschirm sah aus wie ein Formular mit vierzehn Fragen.
- Unter fast jeder Zeile standen Sätze: „Seite 2“, „Nicht sicher gelesen.“,
  „Zu dieser Angabe gibt es keine Fundstelle.“, „Diese Angabe wird gelesen,
  aber noch nicht übernommen.“ und der Text des Hinweises. Unten folgten alle
  Hinweise noch einmal unter „Was Sie kurz prüfen sollten“.
- Aus „prüfen“ kam man nicht heraus. Das Feld blieb gelb, auch wenn der Wert
  stimmte.
- Farbe und Marke widersprachen sich: Eine scharf gelesene Kaltmiete stand
  grün umrandet da und darunter rot „bitte kurz prüfen“. Gefüllte Felder
  ohne Ton aus dem Lesen färbte die Ampel grün, auch unter „prüfen“.
- Ein Vertrag mit einem anderen Vermieter als im Profil wurde mit einem Satz
  unter der Zeile vermerkt, obwohl das eine Frage an den Vermieter ist.

Seine Rückmeldung: „Wir haben den Wert richtig ausgelesen, also soll der da
auch so stehen“, „zu viel Text, das ist für den User overwhelming“ und „alles
einmal strikt regulieren, so dass es überall einheitlich ist“.

## Entscheidung

**Jede Angabe des Prüfbildschirms folgt denselben vier Regeln**, in der
Hauptliste, unter „Weitere Angaben (optional)“ und bei den weiteren Personen
im Vertrag:

1. **Klar gelesen, unverändert und ohne Hinweis:** eine fertige Zeile. Die
   Beschriftung trägt einen grünen Haken, darunter steht der Wert als Text,
   rechts ein Stift. Erst der Stift macht daraus ein Feld.
2. **Sonst:** das Feld, oder Text, wo nichts übernommen wird. Darunter links
   die Marke („prüfen“, „nicht gefunden“, „bitte kurz prüfen“), rechts
   **„Bestätigen“**, sobald ein Wert dasteht.
3. **Nach „Bestätigen“:** dieselbe fertige Zeile wie unter 1, mit dem Wert,
   der dasteht. Der Stift öffnet sie wieder. Die Bestätigung gilt bis zum
   Neuladen der Seite, wie die Eingaben selbst.
4. **Der Rahmen folgt der Marke.** Gelb nur zusammen mit „prüfen“, grün nie
   unter einer Marke. Ein Hinweis geht der Lesesicherheit vor: Eine Angabe
   mit Hinweis ist nie grün und zeigt mindestens „prüfen“.

Dazu:

- **Hinweistexte stehen hinter einem Info-Knopf neben der Marke**, nicht als
  Satz unter der Zeile. Die Sammelliste „Was Sie kurz prüfen sollten“ entfällt
  auf diesem Bildschirm. Ein Hinweis ohne Zeile, etwa die freie Anmerkung des
  Lesemodells, erscheint nicht mehr.
- **Entfallen** sind „Seite N“ (die Zeile führt beim Zeigen und beim Fokus
  zur Stelle), „Nicht sicher gelesen.“, „Zu dieser Angabe gibt es keine
  Fundstelle.“, „Seite 1 von 8, 9 Stellen“ über dem Blatt und die Seitenzahl
  im Kopf der Karte.
- **Widerspricht ein Dokument dem, was der Vermieter selbst angegeben hat,
  fragt ein Fenster in der Mitte**, statt dass ein Satz unter der Zeile
  steht. Als Erstes für den Vermieter gegen das Profil
  (`vertrag_anderer_vermieter`), mit drei Antworten: „Das bin ich oder meine
  Gesellschaft“ (das Profil wird angepasst, fehlende Pflichtangaben im
  Fenster), „Ein früherer Eigentümer, der Mieter wohnt noch dort“ und „…, der
  Mieter ist ausgezogen“ (weiter zu „Mieter ausgezogen“).
- **Die Summenprobe (`vertrag_gesamtmiete`) zeigt der Bildschirm nicht**, bis
  Issue #590 sie richtigstellt. Sie zählte eine einmalige Ablöse als
  Monatsmiete mit, und eine richtig gelesene Kaltmiete stand rot da.

## Begründung

Ein Prüfbildschirm, der Fertiges wie eine Aufgabe zeigt, lässt den Vermieter
alles prüfen und nichts erkennen. Mit der fertigen Zeile sieht er auf einen
Blick, was erledigt ist, und die Felder, die übrig bleiben, sind die Arbeit.

„Bestätigen“ gibt jeder Angabe ein Ende. Ohne die Handlung blieb eine
unsicher gelesene, aber richtige Angabe dauerhaft gelb, und der Bildschirm
wurde nie fertig.

Dieselben Regeln an jeder Stelle, weil jede Ausnahme an einer Stelle als
Fehler gelesen wurde: gelb ohne „prüfen“ unter den freiwilligen Angaben, grün
unter „prüfen“ bei den weiteren Personen.

Der Text hinter dem Info-Knopf statt unter der Zeile: Der Grund für „prüfen“
bleibt erreichbar, steht aber nicht vierzehnmal auf dem Bildschirm. Ganz
entfernen hätte bedeutet, dass „prüfen“ an der Anschrift nicht mehr sagt,
was fehlt.

Die Summenprobe vorerst nicht zu zeigen hat einen Preis, und er ist
angenommen: Ein echter Lesefehler bei Beträgen, den nur die Summe verrät,
fällt bis #590 auf diesem Bildschirm nicht auf. Ein falscher roter Hinweis an
einer richtigen Zahl ist eine Abbruchstelle.

Ein Widerspruch zu den eigenen Angaben ist eine Frage an den Vermieter und
nicht eine Auskunft über das Lesen. Drei Antworten statt „übernehmen“, weil
ein abweichender Vermieter oft ein Voreigentümer ist. Wer dann übernimmt,
stellt das ganze Konto auf den Namen des Verkäufers.

## Verworfene Alternativen

**Die Summenprobe als Frage über der Liste** („Passen die Beträge zur
Gesamtmiete?“). Am 2026-10-02 gebaut und verworfen: Sie stellte eine richtig
gelesene Kaltmiete trotzdem infrage.

**Den Hinweistext ganz entfernen.** Dann sagt „prüfen“ nicht mehr, was zu
prüfen ist.

**Das Vermieter-Fenster nur mit „Bestätigen“.** Würde beim Vertrag eines
Voreigentümers das Profil auf den falschen Namen setzen.

**„Passt“ als Wort für den Knopf.** Dem Projektinhaber nicht recht.
„Bestätigen“ steht im Produkt schon für dieselbe Handlung.

## Folgen

2026-10-02 Gebaut im Zweig `pruefbildschirm-ruhiger`. `components/klarzeile.tsx`
trägt die fertige Zeile, den Knopf „Bestätigen“ und den Info-Knopf für
beide Listen und die weiteren Personen. `components/abgleich-vermieter.tsx`
ist das Fenster zum Vermieter. Der Mock erzeugt den Vermieter-Hinweis jetzt
auch.

2026-10-04 Regel 2 ist durch ADR 0267 geändert: Eine Marke steht nur an einer
Angabe, die sich auf diesem Bildschirm ändern lässt. Text ohne Feld trägt keine
Marke und kein „Bestätigen“. ADR 0267 überträgt die Regeln außerdem auf den
Prüfbildschirm der Abrechnung und auf die Zeit nach der Übernahme.

2026-10-04 Regel 2 und 3 sind durch ADR 0274 erneut geändert: An der Zeile
gibt es kein „Bestätigen“ mehr. Bestätigt wird beim Übernehmen, mit einer
Rückfrage, nur wenn noch etwas auf „prüfen“ steht.

## Offene Punkte

2026-10-02 **Die Antworten im Vermieter-Fenster merkt sich nur der
Browser.** „Früherer Eigentümer …“ kommt in einem anderen Browser wieder.
Dauerhaft braucht es ein Feld am Server. → Issue #589

2026-10-02 **Die Summenprobe kommt zurück**, sobald #590 die Ablöse
herausnimmt. Dann die Ausnahme in `Vertragspruefung` wieder entfernen.

2026-10-02 **Weitere Widersprüche zu eigenen Angaben bekommen noch kein
Fenster:** `vertrag_mieter_laeuft_schon` und `vertrag_lage_vorhanden`. Welche
Antworten das Fenster dort anbietet, ist nicht festgelegt.

2026-10-02 **Die Prüfung der Abrechnungen** (`components/abrechnungspruefung.tsx`)
zeigt die Sammelliste unten noch und folgt den vier Regeln nicht. Ob sie
nachzieht, ist nicht entschieden.

2026-10-04 **Erledigt:** Die Antworten im Vermieter-Fenster liegen seit
ADR 0256 am Server (#589, gebaut in #620).

2026-10-04 **Erledigt:** Die Summenprobe ist zurück, seit ADR 0257 die Ablöse
herausnimmt (#590, gebaut in #620).

2026-10-04 **Erledigt:** Die Prüfung der Abrechnungen folgt den Regeln, siehe
ADR 0267 (#623).
