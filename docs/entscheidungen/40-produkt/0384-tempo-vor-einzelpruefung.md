---
id: 0384
titel: Tempo vor Einzelprüfung — kein Pflichtblick außer bei schweren Befunden, die Verantwortung liegt bei der Freigabe, Ungesehenes wird weder gesperrt noch markiert
status: entschieden
datum: 2026-10-16
bereich: produkt
betrifft:
  - lib/umlagepraxis.ts
  - components/umlagepraxis.tsx
  - components/positionstabelle.tsx
grundlage: []
verwandt: [0097, 0206, 0306, 0315, 0329, 0368]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Durchsicht der ungeprüften Regeln vom 2026-10-15 (Issue #1177) fand zwei
Stellen, an denen der Vermieter nicht sieht, was er bestätigt:

- Mit der Freigabe einer Abrechnung gelten die ohne Karte übernommenen
  Rechnungen als geprüft (ADR 0315, ADR 0206). Im Schritt „Kosten“ sind sie von
  den anderen nicht zu unterscheiden. Der Server liefert das Kennzeichen
  `ungeprueft_uebernommen`, die Oberfläche zeigt es nicht. Vorgeschlagen war
  eine Marke an diesen Rechnungen.
- Die Seite zur Umlagepraxis einer alten Abrechnung verlangt an auffälligen
  Zeilen das Kästchen „Geprüft — der Schlüssel stimmt so“ (ADR 0097: „Ein
  Haken ist nur bei Auffälligkeit fällig“). Gefragt war, ob dort Regel 9 gilt.

Lasse am 2026-10-16: „Wir sollten den Nutzer so schnell wie möglich zur
fertigen Abrechnung leiten. Natürlich müssen wir ihn ab und zu bitten sich was
anzuschauen aber wenn er die rechnungen hochgeladen hat, sie vom system
übernommen wurden dann hat er ja da schonmal draufgeschaut. Er sieht ja auch
bei der Abrechnung die Zahlen die übernommen wurden und eigentlich ist er hier
in der verantwortung zu überprüfen dass das alles stimmt er wird das
wahrscheinlich überfliegen und nur starke abweichungen erkennen aber das ist
ein risiko was wir zum benefit der schnelligkeit in kauf nehmen sollten.“

Auf den Vorschlag, ungesehene Rechnungen ohne Klick, aber mit einer leisen
Marke „nicht geöffnet“ zu kennzeichnen: „kein Nicht geöffnet hinweis ansonsten
ja“.

Dieselbe Linie stand schon in zwei Einzelentscheidungen: ein ohne Blick
übernommener Mietvertrag gilt als geprüft (ADR 0329), und wer eine Rechnung
übernimmt, hat ihren Schlüssel durchgesehen (ADR 0368). Hier wird sie als
Grundsatz für jeden Bildschirm festgehalten.

## Entscheidung

**1. Der Weg zur fertigen Abrechnung hat keinen Pflichtblick, außer bei einem
schweren Befund.** Was klar gelesen oder aus einer bestätigten Gewohnheit
vorbelegt ist, zählt ohne eigene Handlung. Angehalten wird nur, wo ohne
Antwort nicht gerechnet werden kann oder ein schwerer Befund steht (ADR 0306:
„prüfen“).

**2. Die Verantwortung liegt bei der Freigabe.** Der Vermieter sieht vor der
Freigabe die Zahlen, die in die Abrechnung gehen. Mit der Freigabe übernimmt er
sie, auch die, deren Dokument er nie geöffnet hat (ADR 0315, ADR 0206). Das
Produkt verlangt davor keinen weiteren Blick.

**3. Ungesehenes wird weder gesperrt noch markiert.** Eine ohne Karte
übernommene Rechnung steht in der Abrechnung wie jede andere. Es gibt keine
Marke „nicht geöffnet“ und keine Liste der ungesehenen Rechnungen vor der
Freigabe. Der Server darf das Kennzeichen weiter liefern; die Oberfläche zeigt
es nicht als Warnung.

**4. Eine Bestätigung ist die Handlung, die ohnehin geschieht.** Wo ein
Bildschirm heute ein eigenes Kästchen „Geprüft“ neben dem Übernehmen verlangt,
fällt es weg: Unklares trägt „prüfen“, und das Übernehmen bestätigt. Das gilt
ausdrücklich auch für die Umlagepraxis einer alten Abrechnung. Die Bedingung
aus ADR 0097 bleibt: eine Praxis entsteht nur durch eine Handlung des
Vermieters, nie durch das Lesen allein. Das Übernehmen ist diese Handlung.

## Begründung

**Wer nicht fertig wird, hat keinen Nutzen von der Genauigkeit.** Jeder
zusätzliche Blick kostet Zeit bei jeder Abrechnung, und eine Bestätigung, die
bei fast jeder Zeile gleich ausfällt, wird mechanisch gegeben (Begründung von
ADR 0368 und ADR 0306). Ein Vermieter, der die Abrechnung abbricht, hat am Ende
gar keine.

**Die Freigabe ist ein echter Prüfpunkt.** Dort stehen alle Zahlen
beieinander, und dort gibt der Vermieter das Dokument aus der Hand (Regel 8).
Wer prüfen will, prüft dort.

**Keine Marke, weil sie zur Pflicht wird.** Eine Marke an jeder ungesehenen
Rechnung sieht nach offener Arbeit aus und zieht den Blick auf genau die
Zeilen, die klar gelesen sind. Sie verschiebt die Prüfung zurück an die
Rechnung, statt sie bei der Freigabe zu lassen.

## Verworfene Alternativen

**Marke „nicht geöffnet“ im Schritt „Kosten“**, ohne Klick. Vorgeschlagen in
Issue #1177. Verworfen von Lasse, siehe Begründung.

**Liste der ungesehenen Rechnungen vor der Freigabe, mit Bestätigung.** Ein
Pflichtblick vor dem letzten Schritt; widerspricht Punkt 1.

**Kästchen „Geprüft“ an auffälligen Zeilen der Umlagepraxis behalten**, weil
dort entschieden und nicht gelesen wird. War die erste Empfehlung. Verworfen,
weil die Marke „prüfen“ den Blick schon an die Zeile führt und das Übernehmen
die Entscheidung ist.

## Folgen

- 2026-10-16: Bekanntes Restrisiko, mit dieser Entscheidung in Kauf genommen:
  Beim Überfliegen fallen falsche Beträge auf, ein falscher Verteilerschlüssel
  nicht. Die Summe bleibt gleich, nur zahlt ein Mieter den Anteil eines anderen.
  Ein falsch gelesener oder präparierter Betrag, der im erkannten Text steht,
  geht ohne Blick in die Abrechnung, wenn der Vermieter ihn bei der Freigabe
  übersieht (Issue #1177, Punkt 1).
- 2026-10-16: Issue #1177 Punkt 1 (Marke an den mitbestätigten Rechnungen) wird
  nicht gebaut. Punkt 6 (Umlagepraxis) folgt Punkt 4 oben: das Kästchen fällt
  (Nico). Der Server verlangt dafür heute kein eigenes Feld; `hakenFaellig` in
  `lib/umlagepraxis.ts` bleibt als Grund für die Marke „prüfen“.
- 2026-10-16: Issue #1177 Punkte 2 und 3, Serverhälfte. Damit „prüfen“ nur an
  Unklarem steht, liefert der Server jetzt auch dort Fundstelle und Zustand,
  wo sie bisher unterwegs verloren gingen. Mietanpassung: `felder` am
  Vorschlag der Belegseite und an jedem Schreiben unter dem Vertrag
  (`anpassungsfelder` in `lib/server/mietanpassung.ts`), je Angabe Wert,
  Sicherheit, Verankerung, Fundstelle, Zustand, Befunde und `klar` nach
  derselben Regel wie beim Mietvertrag. Messdienstabrechnung: an jedem
  zugeordneten Betrag je Einheit `quellen` (die Lesung und ihre Zeilen
  `einheitsbetrag.<n>`), der Ausschnitt und `lesezustand`
  (`zustandDesEinheitsbetrags` in `lib/lesezustand.ts`), in der Vorbelegung
  und beim Lesen des Entwurfs, nur solange die Lesung dieselbe ist; eine bestätigte
  Rechnung trägt sie nicht, dafür gibt es keine Spalte. Ob ein ganzes
  Schreiben oder eine ganze Messdienstabrechnung klar ist, bleibt offen
  (ADR 0306, Offene Punkte vom 2026-10-06). Die Anzeige baut Nico.

## Offene Punkte

- 2026-10-16: Schwere Befunde sind heute je Dokumentart definiert (ADR 0306
  und folgende). Ob es Fälle gibt, die als schwer gelten müssten und es heute
  nicht tun, etwa ein gewechselter Verteilerschlüssel gegenüber dem Vorjahr, ist
  nicht erhoben.
