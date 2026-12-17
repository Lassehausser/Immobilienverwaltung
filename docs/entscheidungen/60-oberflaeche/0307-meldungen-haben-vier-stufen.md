---
id: 0307
titel: Meldungen haben vier Stufen; rot ist nur, was anhält, und was nur zu prüfen ist, ist keine Meldung
status: entschieden
datum: 2026-10-06
bereich: oberflaeche
betrifft:
  - components/schale.tsx
  - components/hinderniswege.tsx
  - components/klarzeile.tsx
  - components/feld.tsx
  - app/texte/
grundlage: []
verwandt: [0049, 0135, 0145, 0155, 0208, 0251, 0306]
ersetzt:
geprueft: nein
---

## Kontext

Im Lauf vom 2026-10-06 hat Lasse in einer Sitzung mehr als ein Dutzend
Meldungen gesehen, die ihm nichts sagten, falsch waren, zu lang waren oder ihn
ohne Weg ließen (Issue #798, gesammelt aus den Notizen 1, 9, 12, 20, 23, 24,
27, 29, 33, 36, 38 und den Befunden B4, B5). Beispiele: ein roter Kasten mit
vier Punkten, die wie einer aussahen (Notiz 29); ein Satz, der die
Programmlogik erklärt statt zu sagen, was zu tun ist (Notiz 33); vier
Verweise unter einem einzigen Mangel, drei davon ohne Bezug (Notiz 36);
interne Feldnamen und „von Ihnen gelöscht“ zu etwas, das niemand gelöscht hat
(Notiz 23).

Die Oberfläche hat die Bausteine für Abstufungen schon: `Hinweis` mit den
Arten `fehler`, `pruefen`, `neutral` und `erfolg` (`components/schale.tsx`),
die Ampel am Feld (ADR 0208), die Lesemarke und „Klar gelesen ist fertig“
(ADR 0251, ADR 0306). Es gab aber keine Regel, welche Art wann gilt. Jede
Seite hat für sich entschieden, und vieles, das nur zu prüfen ist, steht in
einem Kasten wie ein Fehler.

Lasse hat am 2026-10-06 entschieden (Frage j), dass Nico alle Meldungen
einmal von einer Hand durchsieht, und die Regel dafür Nico überlassen. Nico
dazu: „Ich finde es kommt auf die Fehlermeldung an. Wenn was nur zu prüfen
ist, zum Beispiel, braucht man keine Fehlermeldung.“

## Entscheidung

Jede Meldung gehört zu genau einer von vier Stufen. Die Stufe bestimmt Farbe,
Ort und Ton.

1. **Hält an.** Es geht nicht weiter, bis der Vermieter etwas tut. Rot
   (`Hinweis art="fehler"` oder die rote Ampel am Feld). Ein Satz, was fehlt,
   und **immer ein Weg** dazu: ein Knopf, wo nur bestätigt oder abgelehnt
   wird, sonst ein Verweis genau dorthin, wo es zu tun ist. Stehen mehrere
   Punkte an, stehen sie oben getrennt und nummeriert, jeder mit seinem Weg.
2. **Zu prüfen.** Es geht weiter, aber eine Angabe ist unsicher, ungewöhnlich
   oder widerspricht etwas. **Keine Meldung**, sondern eine Marke an der
   Stelle selbst (taupe, wie die Ampel und die Lesemarke). Oben steht
   höchstens eine Zahl („3 Angaben prüfen“), kein Kasten mit Sätzen.
3. **Zur Kenntnis.** Etwas, das der Vermieter wissen sollte, ohne etwas tun zu
   müssen. Neutral (`Hinweis art="neutral"` oder ein kleiner Satz), an der
   Stelle, zu der er gehört, nie als Sammelkasten über der Seite.
4. **Erledigt.** Die Bestätigung nach einer Handlung. Grün und kurz, und sie
   steht nicht länger da als bis zum nächsten Schritt.

Dazu der **Systemfehler** (der Server antwortet nicht oder unerwartet): ein
fester Satz mit „Noch einmal versuchen“, ohne Technik
(`app/texte/serverfehler.ts`).

Für alle Stufen gilt:

- **Kein Feldname, kein Code, kein Fachwort der Software** im Satz. Was der
  Vermieter liest, steht in seinen Worten und nach der Wortliste (ADR 0145).
- **Keine Begründung der Programmlogik.** Der Satz sagt, was los ist und was
  zu tun ist, nicht, warum die Software so gebaut ist.
- **Keine Schuld beim Vermieter.** Fehlt bei uns etwas, heißt es „nicht
  erfasst“ oder „nicht übernommen“, nicht „von Ihnen gelöscht“.
- **Höchstens zwei Sätze.** Was darüber hinausgeht, steht hinter dem
  Info-Knopf (ADR 0135).
- **Rot erst nach einer Handlung**, nicht beim ersten Öffnen (ADR 0208).
- **Eine Meldung der Stufe 1 ohne Weg ist keine Stufe 1**, sondern eine Lücke:
  dann fehlt ein Knopf in der Oberfläche oder eine Kennung vom Server, und das
  wird gebaut oder als Wunsch gestellt, nicht mit einem Satz zugedeckt.

## Begründung

Die Stufen folgen dem, was ausgereifte Designsysteme gemeinsam haben (das
Designsystem der britischen Verwaltung, die Leitlinien der Nielsen Norman
Group, Material Design; aus dem Gedächtnis, nicht in dieser Fassung
nachgeschlagen): Fehler nur, wo etwas nicht weitergeht; eine Zusammenfassung
oben mit dem Weg an der Stelle selbst; keine Schuldzuweisung; konkret sagen,
was zu tun ist.

Für dieses Produkt kommt dazu: der Vermieter prüft viel, und das meiste davon
ist richtig gelesen (ADR 0306). Stünde jede unsichere Angabe als Meldung da,
wäre der Bildschirm voller Kästen, und die eine Meldung, die wirklich anhält,
ginge darin unter. Was nur zu prüfen ist, gehört deshalb an die Angabe selbst
und nicht in einen Kasten.

Die Regel „Stufe 1 hat immer einen Weg“ ist der Kern: im Lauf waren die
schlimmsten Stellen die, an denen der Vermieter wusste, dass etwas fehlt,
aber nicht, wo er es nachträgt.

## Verworfene Alternativen

**Eine Regel für alle Meldungen** (ein Satz, immer ein Weg, an der Stelle).
Erster Vorschlag in der Sitzung. Verworfen, weil er nicht unterscheidet: eine
Angabe, die nur zu prüfen ist, braucht keinen Weg und keine Meldung, und eine
Bestätigung braucht keinen Weg.

**Drei Stufen ohne „Zur Kenntnis“.** Dann landen Hinweise, die nichts
verlangen, entweder rot oder als Prüfmarke, und beides behauptet zu viel.

**Meldungen nur am Feld, nie oben.** Bei einer Abrechnung mit vier
Hindernissen auf verschiedenen Seiten fände der Vermieter sie nicht. Oben
steht deshalb die Übersicht, am Punkt der Weg.

## Folgen

- Alle Meldungen der Oberfläche werden nach diesen Stufen durchgesehen und
  umgebaut, in Paketen je Bereich (Rechnung, Prüfseiten, Abrechnung,
  Einrichtung). Issue #798.
- Wo eine Meldung der Stufe 1 heute nur als Satz vom Server kommt und die
  Oberfläche den Weg am Wortlaut erkennen muss, wird beim Server eine Kennung
  gewünscht (etwa für die Mängel beim Erzeugen der Mieterabrechnung, #796).
- Sätze, die nur zur Kenntnis sind, verlieren den roten oder taupen Kasten.
- 2026-10-12: Über den Rückfragen eines gelesenen Dokuments steht ein grüner
  Kasten „Sicher gelesen“ (Stufe 4) statt des taupen Kastens „Eine kurze
  Frage“. Gemeldet wird, was erledigt ist: das Lesen. Die Frage darunter ist
  keine Meldung; sie trägt ihre Antworten als Knöpfe (ADR 0334, Punkt 5), und
  der Kasten geht mit der letzten Antwort. Wunsch Lasse, Wortlaut Nico, #922
  (Notizen 24 und 43).
- 2026-10-21: In der Prüfmaske der Rechnung steht Stufe 2 oben als Kasten
  „Prüfen Sie die markierten Angaben.“ und am Feld als Pille „prüfen“; der
  Erfolg heißt dort „Klar gelesen“ (ADR 0409, Lasse, #1198). Die übrigen
  Bildschirme folgen weiter dieser Entscheidung.

## Offene Punkte

- Ob „Zu prüfen“ oben eine Zahl zeigt oder gar nichts, entscheidet sich je
  Bildschirm beim Umbau.
- Wie lange eine Bestätigung der Stufe 4 stehen bleibt (bis zum nächsten
  Schritt oder einige Sekunden), ist nicht festgelegt.
