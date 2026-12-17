---
id: 0248
titel: Die Tour beginnt auf dem Start, kommt nur nach der Einrichtung oder auf Wunsch und bewegt sich
status: entschieden
datum: 2026-10-01
bereich: oberflaeche
betrifft:
  - components/tour/rundgang.tsx
  - components/tour/schritte.ts
  - components/tour/anker.ts
  - components/start-uebersicht.tsx
  - app/(anwendung)/dokumente/page.tsx
  - app/(anwendung)/finanzen/page.tsx
  - app/(anwendung)/hilfe/page.tsx
  - app/globals.css
verwandt: [0076, 0082, 0110, 0239, 0247]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Tour aus ADR 0076 stammt vom 2026-09-09 und ist seither nur nachgezogen
worden. Am 2026-10-01 haben der Projektinhaber und Claude sie mit echten
Daten durchgeklickt. Dabei zeigte sich:

- Die Leiste links, über die man zwischen allen Bereichen wechselt, wurde
  nirgends erklärt.

- Das Angebot erschien auf dem Start, die Tour sprang aber sofort zu den
  Objekten. Die Startseite, auf der der Vermieter jeden Tag beginnt und die
  seit ADR 0082 Kennzahlen und Aufgaben zeigt, kam nicht vor.
- Die Finanzen kamen nicht vor.
- Der Schritt zu den Einstellungen beschrieb eine Seite, die es so nicht
  mehr gibt.
- Sieben von vierzehn Schritten standen auf den Dokumenten, vier davon für
  einzelne Spalten. Dafür schaltete die Tour die Seite auf „Rechnungen" und
  sperrte die übrigen Schalter. Ohne Tour öffnet die Seite mit „Alle", und
  dort heißen die Spalten anders: Wer die Tour hinter sich hatte, fand das
  Erklärte nicht wieder.
- Das Angebot kam von selbst, sobald der Browser sich keinen Stand gemerkt
  hatte. Das galt in jedem neuen Browser und nach jedem Leeren der
  Browserdaten, auch für jemanden, der die Software seit Monaten nutzt. Am
  2026-10-01 lag es in einem frischen Browser über dem Tagesgruß (ADR 0247).

Der Projektinhaber hat dazu festgelegt: elf Schritte, nach dem ersten
Durchsehen um die Leiste ergänzt zu zwölf und um einen Auftakt davor, die normale Ansicht der
Dokumente, die Beispielzeile bleibt, und die Tour kommt nur beim ersten Mal
nach dem Onboarding. Dazu „interaktiv mit ein paar passenden Animationen,
damit es dem Nutzer nicht langweilig wird".

## Entscheidung

1. **Zwölf Schritte, beginnend auf dem Start, davor ein Auftakt.** Beginnt
   die Tour von vorn, steht zuerst „Bereit für die Tour?" mit einer Zeile
   darunter über der Zentrale. Die Seite bleibt dahinter sichtbar, unter
   einem Schleier in der Grundfarbe, damit der Satz im Hellen wie im Dunkeln
   gleich gut steht. Nach 8,8 Sekunden vergeht der Satz, und darunter baut
   sich der erste Schritt auf: Abdunklung, Rahmen, Karte. Ohne eigenen Schein
   und ohne Zeichen: eine Fassung mit dem Aufbau des Willkommensbildschirms
   legte einen zweiten Schein über den der Anwendung, und im Hellmodus malte
   Dia harte Kanten und keinen Satz. Ein eigener Schritt mit Karte dafür ist
   verworfen: eine kleine Karte mitten auf der hellen Seite wirkte wie ein
   versehentlich aufgegangener Hinweis. Ein zweites „Willkommen" auch: das sagt der
   Bildschirm davor. Danach vier Schritte auf der Zentrale (die ganze
   Seite, Direkt loslegen, Aufgaben, Auf einen Blick - in der Reihenfolge
   der Seite), einer zur Leiste links,
   je einer zu Objekten,
   Abrechnungen, Finanzen, Einstellungen und Hilfe, zwei zu den Dokumenten.
   Die Texte stehen in `components/tour/schritte.ts`.
2. **Die Dokumente werden in der Ansicht erklärt, die man ohne Tour sieht**
   („Alle"). Die Tour schaltet nichts mehr um und sperrt nichts. Ist keine
   Rechnung da, steht oben in der Tabelle die gekennzeichnete
   Beispielrechnung, auch neben anderen Dokumenten.
3. **Die Tour bietet sich nicht mehr von selbst an.** Sie beginnt mit „Kurze
   Tour" auf dem Willkommensbildschirm (ADR 0239), den es genau einmal gibt,
   oder von Hand auf der Hilfeseite. Eine unterbrochene oder mitten im Lauf
   neu geladene Tour setzt weiterhin fort.
4. **Die Tour bewegt sich, je Schritt einmal und nie dauerhaft:** Die Karte
   kommt aus der Richtung, in die man geht. Titel und Text folgen um einen
   Takt versetzt. Der Rahmen um das Ziel blendet auf, und ein Lichtring löst
   sich einmal von ihm. Ein Fortschrittsbalken an der Oberkante der Karte
   wächst mit. Über dem Titel steht der Bereich („Zentrale", „Dokumente"). Die
   Pfeiltasten blättern vor und zurück.
5. Im Nutzertext heißt sie durchgehend **„Tour"**, nicht mehr „Rundgang".
6. **Der Start heißt im Nutzertext „Zentrale"**: in der Leiste, im Kopf der
   Seite und in der Tour. Die Adresse bleibt `/start`. Der erste Schritt sagt
   „Das ist Ihre Zentrale", statt den Vermieter ohne Einordnung mitten in die
   Seite zu setzen. Ein zweites Willkommen gibt es nicht, das stand schon
   davor. Seine Karte steht neben der Seite wie jede andere; mittig über der
   Seite verdeckte sie, was sie erklärt.
7. **Außerhalb der Zentrale liegt immer die ganze Seite im Licht**, mit
   einem leisen Rahmen um sie. Erklärt ein Schritt etwas Bestimmtes – das
   erste Objekt, die Tabelle der Dokumente, die Spalte „Stand", die erste
   Abrechnung –, bekommt das darin einen eigenen, kräftigeren Rahmen mit
   dem Lichtring. Allgemeine Schritte (Finanzen, Einstellungen, Hilfe) haben
   nur den Rahmen der Seite.
8. **Wechselt die Tour die Seite, wird der Bildschirm kurz schwarz** und erst
   wieder hell, wenn die neue Seite steht – wie beim Willkommensbildschirm.
   Vorher sah man die Seite laden und das Licht an seinen Platz springen.
9. **Der Punkt der Leiste, zu dem die Seite eines Schritts gehört, bleibt
   hell** und bekommt einen leisen Rahmen, damit man sieht, in welchem Bereich
   man sich gerade bewegt. Ohne Lichtring: er zeigt den Ort, nicht den
   Gegenstand.

## Begründung

- **Der Start zuerst**: Dort landet der Vermieter nach der Einrichtung und an
  jedem weiteren Tag. Eine Tour, die ihn dort abholt und von da aus dem Weg
  einer Abrechnung folgt, erklärt zuerst das, was er am häufigsten sieht.
- **Die normale Ansicht**: Eine Erklärung, deren Gegenstand nach der Tour
  verschwindet, ist keine. Die Beispielzeile bleibt, weil ein Rahmen um eine
  leere Tabelle nichts zeigt (Entscheidung vom 2026-09-10, `tour/laeuft.ts`).
- **Kein Angebot von selbst**: Der Browserspeicher aus ADR 0076 kann nicht
  unterscheiden, ob jemand neu ist oder nur den Browser gewechselt hat. Der
  Willkommensbildschirm kann es: Ihn gibt es nur unmittelbar nach dem
  Abschluss der Einrichtung. Damit gilt „nur beim ersten Mal nach dem
  Onboarding", ohne dass der Server etwas speichern muss.
- **Bewegung je Schritt, nicht dauerhaft**: Das Designsystem verbietet
  Dauerbewegung und lässt beim Auftritt Opazität und Verschiebung zu. Die
  Karte und ihr Inhalt halten sich daran, mit Weg und Dauer des Auftritts
  einer Seite. Der Lichtring ist die eine Ausnahme: Er wächst um 6 %. Er ist
  ein Zeiger, der einmal vergeht, kein Element, das seinen Platz ändert. Bei
  reduzierter Bewegung entfällt er.
- **Zwei Löcher in der Abdunklung**: das Ziel und der Punkt der Leiste. Liegt
  der Punkt im Ziel - beim Schritt zur Leiste -, entfällt er; zwei Löcher
  übereinander füllten sich im Pfad gegenseitig wieder.
- **Keine Schrittzahl, aber ein Balken**: „Schritt 1 von 14" ist am
  2026-09-10 gestrichen worden, weil die angekündigte Menge erdrückte. Der
  Balken sagt, wie weit man ist, ohne vorzurechnen, wie viel noch kommt.

## Verworfene Alternativen

- **Ein Merker „Tour gesehen" am Server**: Er wäre die genaue Lösung für
  „nur beim ersten Mal", braucht aber eine Spalte an `profil`, eine Route und
  einen Eintrag im Datenvertrag, also Arbeit in Lasses Bereich. Der
  Willkommensbildschirm leistet dasselbe ohne sie.
- **Die vier Spaltenschritte behalten**: Sie erklärten eine Ansicht, die man
  nur während der Tour sah.
- **Ein pulsierender Rahmen um das Ziel**: Er wäre Dauerbewegung und liefe,
  solange man liest.
- **Die Seite im Loch bedienbar machen** („Probieren Sie es aus"): Ein Klick
  auf einen Verweis im Loch verließe die Seite mitten im Schritt, und die Tour
  zöge den Vermieter zurück. Möglich für einzelne Knöpfe ohne Verweis, etwa
  das Zeichen ⓘ. Das ist nicht in dieser Fassung, siehe Offene Punkte.

## Folgen

2026-10-01: Wer den Willkommensbildschirm mit „Zur Übersicht" verlässt oder
das Fenster schließt, wird nicht noch einmal gefragt. Sein Weg ist die
Hilfeseite.

2026-10-01: Eine Tour, die von der Hilfeseite aus beginnt oder fortsetzt,
lädt jetzt ebenfalls die Datenlage. Bis dahin tat das nur der Start über das
Angebot, und von der Hilfeseite aus galten immer die gefüllten Texte.

2026-10-01: Die Marken an Objektkopf, Statusmarke, Abrechnungskopf,
Rechnungstabelle und den vier Rechnungsspalten sind entfernt. Neu sind die
Marken auf dem Start, an der Spalte „Stand" der Dokumente und am Kopf der
Finanzen.

2026-10-16: Nach der Einrichtung startet die Tour nicht mehr vom
Willkommensbildschirm aus. Die Ankunft fragt „Bereit für eine Tour?" und
zeigt auf Ja einen Film (ADR 0386); die geschriebene Tour beginnt nur noch
von Hand auf der Hilfeseite (Punkt 3). Die Ausnahme von Punkt 4 für den
Film steht dort.

## Offene Punkte

2026-10-01: **Ausprobieren im Loch.** Ob einzelne Ziele während der Tour
bedienbar sein sollen, etwa das Zeichen ⓘ bei „Auf einen Blick", ist nicht
entschieden.

2026-10-01: **Der Finanzen-Schritt ist allgemein gehalten**, weil der Bereich
noch ausgebaut wird. Steht der Bereich, kann er genauer werden.
