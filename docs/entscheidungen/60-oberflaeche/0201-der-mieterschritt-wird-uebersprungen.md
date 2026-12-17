---
id: 0201
titel: Der Mieterschritt wird übersprungen, wenn der Vertrag alles hergegeben hat
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/upload.tsx
  - components/objektformular.tsx
  - app/einrichtung/objekt/page.tsx
  - components/mietverhaeltnisse-erfassung.tsx
grundlage:
verwandt: [0094, 0132, 0173, 0188, 0198, 0200]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0198 hat für die Objektmaske entschieden, was der Projektinhaber am
2026-09-24 für den Mieterschritt nachfordert: „Ich find der Mieter schritt kann
übersprungen werden falls aus dem Mietvertrag upload alles ausgelesen wurde."

Die Lage ist dieselbe. Seit ADR 0094 legt ein übernommener Mietvertrag Haus,
Wohnung **und Mietverhältnis** an; der Vermieter hat die gelesenen Angaben auf
dem Prüfbildschirm einzeln vor sich gehabt und mit „Übernehmen und anlegen"
bestätigt. Danach führt ihn der Ablauf in eine Maske, die genau diese Angaben
noch einmal zeigt — und in der nichts mehr zu tun ist.

Was den Mieterschritt vom Objektschritt unterscheidet: er ist ein Punkt in der
Fortschrittsleiste und nicht eine Teilseite darunter. Übersprungen wird damit
ein sichtbarer Schritt.

Dazu die zweite Hälfte derselben Rückmeldung: „Und es soll immer alles was aus
mietvertrag ausgelesen wird im Mieterteil angezeigt und auch gezeigt ob gut
gelesen oder nicht."

## Entscheidung

**Der Mieterschritt wird übersprungen, wenn an keinem Mietverhältnis mehr etwas
einzuholen ist.** Vollständig heißt hier dasselbe wie in der Maske: Vor- und
Nachname eines Hauptmieters, Mietbeginn, und eine Vorauszahlung (ADR 0200).
Fehlt an einem einzigen Mietverhältnis eines davon, wird der Schritt gezeigt.
Gibt es gar kein Mietverhältnis, wird er erst recht gezeigt.

Die Fortschrittsleiste hakt „Mieter" dann ab und lässt ihn anklicken — wie
jeden erledigten Schritt. Wer nachbessern will, kommt hin.

**Was aus dem Vertrag übernommen wurde, steht im Mieterschritt immer offen da.**
Der Aufklapper aus ADR 0200 hält nur, was leer ist. Sobald in einer Gruppe ein
Wert steht — der Regelfall nach einer Übernahme —, ist sie aufgeklappt. Ein
gelesener Wert hinter einer Fläche, die man erst öffnen muss, wäre ein Wert,
den niemand ansieht.

**Wie gut gelesen wurde, wird dort ebenfalls gezeigt** — sobald es geht. Die
Auskunft liegt fertig vor: der Feldabgleich aus ADR 0173 führt je Feld
`gelesen`, `eingegeben`, `ausgang` und `sicherheit`. Sie ist heute nicht
erreichbar, weil die Oberfläche zu einem Mietverhältnis die Kennung seines
Blattes nicht bekommt. Siehe Offene Punkte.

## Begründung

Der Maßstab ist der aus ADR 0198: ein Schritt rechtfertigt sich, wenn er etwas
einholt, das die Einrichtung noch nicht hat. Nach einer vollständigen Übernahme
holt der Mieterschritt nichts ein.

**Warum dieselbe Vollständigkeit wie in der Maske und keine strengere.** Ein
übersprungener Schritt, dessen Bedingung strenger wäre als das, was die Maske
verlangt, würde nie übersprungen — und eine laxere führte in die Sackgasse, vor
der ADR 0188 steht: durchgewinkt, und am Abschluss steht doch eine Lückenliste.
Die drei Angaben sind genau die, die auch der Abschluss nennt.

**Warum der Schritt bei einer einzigen Lücke ganz erscheint** und nicht nur für
das eine unvollständige Mietverhältnis. Die Maske zeigt den Bestand je Objekt
und Wohnung; ein Ausschnitt daraus wäre eine vierte Ansicht desselben, und
wer eine Angabe nachträgt, sieht gern, was daneben steht.

**Warum das Anzeigen des Gelesenen hierher gehört und nicht nur auf den
Prüfbildschirm.** Der Prüfbildschirm zeigt es einmal, im Augenblick der
Übernahme. Danach steht in der Maske ein Feld mit einem Wert, und dem Wert ist
nicht anzusehen, woher er kommt. Genau dieser Unterschied trägt: ein sicher
gelesener Wert darf stehen bleiben, ein unsicherer will angesehen werden.

## Verworfene Alternativen

**Den Schritt aus der Fortschrittsleiste nehmen**, wie es ADR 0139 mit dem
Upload getan hat. Der Upload war ein Weg zum Objekt; die Mietverhältnisse sind
ein eigener Bestand, und wer sie nie in der Leiste sieht, weiß nicht, dass die
Software sie führt. Übersprungen ist nicht dasselbe wie unsichtbar: der Punkt
bleibt stehen, abgehakt.

**Überspringen, sobald ein Vertrag übernommen wurde**, ohne die Angaben zu
prüfen. Das wäre die Bedingung, nach der der Projektinhaber gefragt hat
(„falls aus dem Mietvertrag upload alles ausgelesen wurde"), aber sie ist
schwächer als sie klingt: eine Übernahme kann Felder offen lassen, die das
Modell nicht gefunden hat. Gemessen wird deshalb am Bestand und nicht an der
Herkunft — dasselbe Ergebnis in dem Fall, den er meint, und kein Durchwinken in
dem, den er nicht meint.

**Nur die unsicheren Felder zeigen** und den Rest verbergen. Dann hinge die
Vollständigkeit der Ansicht an der Sicherheit eines Modells, und der Vermieter
sähe je nach Scanqualität eine andere Maske.

## Folgen

- 2026-09-24: `mietverhaeltnisseVollstaendig` tritt neben `haeuserVollstaendig`
  in `components/objektformular.tsx`. Beide Weichen fragen dasselbe: ist hier
  noch etwas einzuholen.
- 2026-09-24: `useUploadVerlassen` und der Weiter-Knopf der Objektmaske
  entscheiden jetzt zwischen drei Zielen statt zwei: Objekt, Mieter, Abschluss.
- 2026-09-24: Wer den Mieterschritt überspringt, sieht ihn nie — auch die
  Angaben nicht, die er zeigt. Das ist beabsichtigt und der Grund, aus dem die
  Bedingung dieselbe ist wie die Lückenliste des Abschlusses: was dort fehlte,
  hält hier auf.
- 2026-10-10: Wie die Mietverhältnisse im Mieterschritt dastehen, regelt jetzt
  ADR 0328: Mietverhältnisse aus Verträgen stehen dort zugeklappt mit Haken,
  nicht mehr „immer offen“. Und ADR 0328, Punkt 8, ändert, wann der Schritt
  erscheint: die Vorauszahlung holt ihn nicht mehr herbei, er erscheint, wenn
  eine Karte wirklich offen stünde. Die Bindung an die Lückenliste des
  Abschlusses aus der Folge vom 2026-09-24 gilt damit nicht mehr.

## Offene Punkte

- 2026-09-24: **Wie gut gelesen wurde, ist noch nicht zu sehen.**
  `alsMietverhaeltnis` in `lib/server/stammdaten.ts` gibt `beleg_id` nicht
  heraus, obwohl die Spalte seit Migration 0038 steht und mitgelesen wird. Ohne
  sie kommt die Oberfläche nicht an den Feldabgleich des Blattes. Die Datei
  gehört nicht der Oberfläche; als Wunsch gestellt. Ein Mietverhältnis über
  Namen und Datum einem Blatt zuzuordnen wäre eine Vermutung, die wie eine
  Auskunft aussieht, und kommt nicht in Frage.
- 2026-09-24: Ob ein abgehakter Schritt, den man nie gesehen hat, als erledigt
  gelesen wird oder als übergangen, ist nicht gemessen.
