---
id: 0386
titel: Nach der Einrichtung fragt die Ankunft „Bereit für eine Tour?" – ja heißt ein Film, der jede Seite erklärt, nein die Zentrale; die geschriebene Tour gibt es unter Hilfe
status: entschieden
datum: 2026-10-16
bereich: oberflaeche
betrifft:
  - components/willkommen.tsx
  - components/tour-film.tsx
  - components/tour-film.css
  - app/filmklang.ts
  - app/willkommensklang.ts
  - app/vorschau/tour-film/page.tsx
verwandt: [0217, 0239, 0248, 0382]
ersetzt: 0382
geprueft: entfaellt
---

## Kontext

ADR 0382 hat nach der Einrichtung einen Film eingeführt, der mit der Wahl
zwischen „Kurze Tour" und „Zur Zentrale" endet. Am selben Tag hat der
Projektinhaber ihn mehrfach angesehen und Folgendes festgestellt:

- Der Mietvertrag am Anfang war fehl am Platz: „der User ist gerade erst
  durch das Onboarding gelaufen".
- Mit der Leiste der Anwendung wirkten die Szenen gedrängt.
- „Die Bildschirme werden nicht erklärt. Ich checke nicht, was da
  passiert, wenn ich es das erste Mal sehe."
- Die Wahl am Ende ist überflüssig: „Ich will, dass man danach in der
  Anwendung landet. Wenn man dann nochmal will, kann man auch das
  schriftliche Tutorial machen."
- „Ich fände es cool, wenn die Sachen noch ein bisschen lebhafter wären."
- „Auch wenn man die Seite lädt, weiß man nicht, was genau jetzt gezeigt
  wird." Sein Vorschlag: schwarzer Bildschirm, „Hallo, Name" tippt sich mit
  Tastaturgeräusch, löscht sich wieder, an derselben Stelle tippt sich
  „Bereit für eine Tour?", und der Vermieter sagt ja zum Film oder nein und
  kommt ohne Tour in die Anwendung.

## Entscheidung

Nach „Angaben bestätigen" wird es schwarz. „Hallo, Vorname." tippt sich,
nur mit dem Klang der Tasten, löscht sich wieder, und an derselben Stelle
tippt sich „Bereit für eine Tour?". Darunter stehen der echte Satz über die
eigenen Objekte und zwei Knöpfe: „Tour ansehen" und „Direkt zur Zentrale".

„Tour ansehen" startet einen Film von rund 33 Sekunden in sechs Kapiteln:
Objekt, Rechnungen ablegen, Abrechnung, Prüfen und freigeben, Finanzen,
Zentrale. Jedes Kapitel hat oben Titel und Nummer („2 von 6"), unten einen
Satz, was geschieht, und einen Lichtrahmen um das, wovon der Satz spricht.
Der Film endet in der Zentrale und verblasst; darunter steht die echte
Zentrale. „Direkt zur Zentrale" führt sofort dorthin. Die geschriebene Tour
startet von der Ankunft aus nicht mehr; es gibt sie unter Hilfe.

## Begründung

- **Erklären statt zeigen.** Eine Seite, die vorbeizieht, sagt jemandem,
  der sie zum ersten Mal sieht, nichts. Titel, Satz und Rahmen sagen, wo er
  ist, was geschieht und wohin er schauen soll.
- **Nichts aus der Einrichtung.** Der Vermieter hat sie eben selbst
  durchlaufen; der Film zeigt, was danach kommt.
- **Erst sagen, was kommt, dann zeigen.** Die Frage vorab sagt, was der
  Film ist, und lässt den Vermieter entscheiden. Ein Film, der ungefragt
  beginnt, lässt ihn raten, was er sieht.
- **Danach in die Anwendung, nicht vor eine zweite Frage.** Der Film endet
  dort, wo der Vermieter ab jetzt jeden Tag beginnt.
- **Die geschriebene Tour bleibt, aber auf Wunsch**, unter Hilfe.
- **Tippen statt Einblenden.** Text, der sich schreibt und löscht, liest
  sich wie ein Gegenüber, und der Klang der Tasten ist das Einzige, was
  vor der Frage zu hören ist.
- **Lebhaft, aber nicht hektisch.** Seiten schwenken von rechts herein und
  nach links hinaus, die Kamera fährt während einer Szene langsam heran,
  Teile federn leicht nach, und ein vorgeführter Zeiger zieht die Rechnung
  herein, öffnet einen Verteilerschlüssel und drückt „Freigeben". Die
  Kapitel dauern rund fünf Sekunden, damit der Satz gelesen werden kann.
- Was aus ADR 0382 bleibt: Die Szenen sind den echten Seiten nachgebaut,
  die Beispieldaten haben keinen Hinweis, der Ton ist im Browser erzeugt,
  der Film lässt sich überspringen und entfällt bei reduzierter Bewegung.

## Verworfene Alternativen

- **Die Wahl „Kurze Tour" oder „Zur Zentrale" nach dem Film** (ADR 0382):
  überflüssig, siehe Kontext.
- **Der Film ohne Frage vorab, direkt nach der Einrichtung**: man weiß
  nicht, was gezeigt wird.
- **Der Mietvertrag als erste Szene**: wiederholt die Einrichtung.
- **Die Leiste der Anwendung in jeder Szene**: nimmt den Szenen den Platz.
- **Szenen ohne Erklärung, nur mit einer kurzen Zeile darunter**: nicht
  verständlich beim ersten Ansehen.
- **Der Gruß als erste Szene des Films**: Er steht jetzt vor der Frage und
  gehört nicht zum Film.

## Folgen

- `components/willkommen.tsx` zeigt die Frage und auf Wunsch den Film. Am
  Ende des Films verblasst die Bühne eine Sekunde lang, dann geht es nach
  `/start`; der Schlussakkord klingt dabei aus. Die Taste zum Löschen hat
  einen eigenen, etwas dunkleren Klang (`app/filmklang.ts`).
- Die Ankunft setzt den Stand der Tour auf „abgebrochen". So bietet sich
  die Tour auf dem Start nicht an; unter Hilfe bleibt sie erreichbar.
- Bei reduzierter Bewegung steht die Frage sofort da, ohne Tippen; „Tour
  ansehen" führt dann ohne Film in die Zentrale.
- Der Film läuft dauerhaft in Bewegung und langsamer als der Rest der
  Anwendung. Das bleibt eine Ausnahme von ADR 0248, Punkt 4, und gilt nur
  für die Ankunft.
- 2026-10-16: Schwarz ist es nur kurz; der Vorhang hebt sich wie beim
  Willkommensbildschirm vorher, und der Text tippt sich auf dem Grund der
  Anwendung in der Textfarbe, mit dem Farbband des Scheins über dem fertigen
  Gruß und der fertigen Frage. Der Satz über die eigenen Objekte unter der
  Frage entfällt (Nico); es bleiben die beiden Knöpfe.
- 2026-10-16: Der Film dauert rund 1:40 statt 33 Sekunden (Nico: „30
  Sekunden ist zu schnell ... ruhig länger und langsamer, so dass der User
  wirklich ein Verständnis bekommt"). Jedes Kapitel hat mehrere Takte, jeder
  mit eigenem Satz und eigenem Lichtrahmen, rund 4,5 Sekunden je Satz. Er
  beginnt in der Zentrale; zwischen den Bereichen klickt sich der Zeiger
  über die Leiste der Anwendung, und die Seite rückt für sie zur Seite. In
  den Dokumenten wird die Tabelle zur Ablage, wenn die Rechnung darüber
  hängt, wie auf der echten Seite. Am Ende steht die Zentrale mit dem
  Hinweis auf die Hilfe.
- 2026-10-16: Die Tour läuft wie ein Spiel statt wie ein Film (Nico: „wie
  so ein Videospiel ... so dass der User entscheiden kann, wie lange er
  welchen Text liest"). Jeder Satz bleibt stehen, bis man „Weiter" drückt
  oder die Pfeiltaste; „Zurück" geht einen Satz zurück. An mehreren Stellen
  handelt man selbst: in der Leiste auf den nächsten Bereich klicken, die
  Rechnung auf die Liste ziehen, den ersten Schlüssel öffnen, jede
  Abrechnung freigeben. „Zeigen" macht es dort vor. Ein Schalter
  „Automatisch weiter", anfangs aus, lässt sie wieder von selbst laufen.
  Musik und Bilder bleiben die des Films; der Akkord hält, solange man
  liest. Der Fortschritt ist ein Strich, über den ein Licht läuft, und der
  Text steht ohne Kasten auf dem Grund.
- 2026-10-16: Nach „In die Zentrale“ geht der Bildschirm ins Schwarz und
  die Zentrale blendet aus dem Schwarz auf (Nico: „einmal den Bildschirm
  schwarz und dann wieder hell, damit der Übergang smoother ist“). Die Tour
  merkt sich das für die Sitzung; der Rahmen der Anwendung zeigt die
  Aufblende genau einmal.

## Offene Punkte

- Ob die sechs Sätze für einen Vermieter beim ersten Ansehen genügen, ist
  nicht geprüft.
- Ob ein Vermieter die Beispielbeträge für seine eigenen hält, ist nicht
  geprüft.
- Ob der nachgebaute Tastenklang echt genug klingt, ist offen.
- Wie flüssig der Film auf schwächeren Geräten läuft, ist nicht gemessen.
