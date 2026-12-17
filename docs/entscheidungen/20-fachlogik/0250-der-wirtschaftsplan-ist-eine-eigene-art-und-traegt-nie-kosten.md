---
id: 0250
titel: Der Wirtschaftsplan einer WEG ist eine eigene Dokumentart im Sperrfach; er wird als Unterlage abgelegt und nie als Kosten geführt, auch wenn er in der Stufe „Rechnungen“ hochgeladen wird
status: entschieden
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/einordnung-schema.json
  - lib/beleg/rechnung-schema.json
  - lib/server/belege.ts
grundlage: []
verwandt: [0040, 0073, 0230, 0234, 0237, 0242]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-10-02 hat Lasse für ein Haus mit vermietetem Wohnungseigentum die
Unterlagen der WEG-Verwaltung hochgeladen. Darunter waren zwei
**Wirtschaftspläne 2027**, einer für die Wohnung und einer für die Garage
(Issue #577). Die Software hat beide als `hausgeldabrechnung` gelesen. Diese
Art trägt Kosten (ADR 0242), beide Blätter kamen damit als „Rechnung zu
prüfen“ auf den Prüfbildschirm und wären bestätigbar gewesen. Beim Plan der
Wohnung wurde die Summenzeile „Ausgaben Voranschlag“ zusätzlich als eigene
Position gelesen.

Die Einordnung tut damit, was ihr gesagt wird. Die Beschreibung von
`hausgeldabrechnung` in `einordnung-schema.json` und `rechnung-schema.json`
nennt ein Blatt, auf dem „Wirtschaftsplan“ steht, ausdrücklich als Merkmal
einer Hausgeldabrechnung. Eine eigene Art für den Wirtschaftsplan gibt es in
`feldverzeichnis.ts` nicht.

Ein Wirtschaftsplan ist keine Abrechnung. Die Verwaltung schätzt darin die
Kosten des **kommenden** Jahres und setzt daraus das Hausgeld fest, das der
Eigentümer ab Januar vorauszahlt. Er enthält Planzahlen, keine angefallenen
Kosten. Die Hausgeldabrechnung dagegen rechnet ein abgelaufenes Jahr ab und
ist beim vermieteten Wohnungseigentum die Quelle der umlagefähigen Kosten
(ADR 0230, ADR 0242). Beide kommen vom selben Absender, haben dieselben
Spalten „Gesamt“ und „Ihr Anteil“ und dieselben Verteilerschlüssel. Am Aufbau
allein sind sie kaum zu unterscheiden.

Lasse hat am 2026-10-02 entschieden: ein Wirtschaftsplan wird als Unterlage
abgelegt und nie als Kosten geführt.

## Entscheidung

**Der Wirtschaftsplan ist eine eigene Dokumentart, `wirtschaftsplan`,
Kategorie `sperrfach`. Aus ihm entsteht nie eine Kostenzeile, und er führt nie
auf den Prüfbildschirm einer Rechnung, gleich in welcher Stufe er hochgeladen
wurde. Er wird unter den Unterlagen des Hauses abgelegt.**

Im Einzelnen:

1. **Erkannt am Blatt, nicht am Aufbau.** Merkmale des Wirtschaftsplans sind
   die Überschrift („Wirtschaftsplan“, „Einzelwirtschaftsplan“), ein Zeitraum
   in der Zukunft oder im laufenden Jahr, Spalten wie „Voranschlag“ und als
   Ergebnis ein neues Hausgeld je Monat, Vierteljahr oder Jahr. Merkmale der
   Hausgeldabrechnung sind „Abrechnung“ oder „Jahresabrechnung“, ein
   abgelaufener Zeitraum und als Ergebnis eine Nachzahlung oder ein Guthaben
   gegenüber den Vorauszahlungen.
2. **„Wirtschaftsplan“ ist kein Merkmal der Hausgeldabrechnung mehr.** Die
   Beschreibung von `hausgeldabrechnung` in beiden Fragebögen verliert das Wort
   und verweist stattdessen auf die neue Art. Eine Jahresabrechnung, die den
   Wirtschaftsplan nur erwähnt (etwa „Zuführung lt. Wirtschaftsplan“), bleibt
   eine Hausgeldabrechnung.
3. **Sperrfach, nicht `ohne_geld`.** Auf dem Blatt stehen Beträge, und sie sind
   etwas wert: das neue Hausgeld und die Zuführung zur Rücklage. Lesen ist
   erlaubt, buchen nicht (ADR 0040).
4. **Die Stufe ändert daran nichts.** Wird ein Wirtschaftsplan in der Stufe
   „Rechnungen“ hochgeladen, gilt wie sonst die Lesung vor der Stufe
   (ADR 0073). Er ist kein Kostenbeleg.
5. **Der Vermieter kann die Art bestätigen oder ändern** wie jede andere
   (ADR 0234). Hält er einen als Wirtschaftsplan gelesenen Bogen für eine
   Jahresabrechnung, setzt er die Art um, und erst dann trägt er Kosten.

## Begründung

**Planzahlen sind keine Kosten.** Ein bestätigter Wirtschaftsplan legte
geschätzte Beträge eines künftigen Jahres auf den Mieter um. Der Fehler fiele
nicht auf: die Summen gehen auf, die Schlüssel stimmen, nur das Jahr und die
Natur der Zahlen sind falsch.

**Eigene Art statt eines Befunds an der Hausgeldabrechnung.** Ein Hinweis
„könnte ein Wirtschaftsplan sein“ verlässt sich darauf, dass ihn jemand liest,
und das Blatt bliebe ein Kostenbeleg. Nur eine eigene Art nimmt ihn aus der
Rechnungsliste und gibt ihm einen Namen in der Ablage.

**Sperrfach, weil die Zahlen später gebraucht werden.** Was monatlich an die
WEG geht, ist eine Zahl für die Finanzen. Mit `ohne_geld` würde die Art
behaupten, auf dem Blatt stehe kein Geld, und das stimmt nicht.

**Die Ursache liegt in der Beschreibung, also wird sie dort behoben.** Solange
die Beschreibung der Hausgeldabrechnung das Wort „Wirtschaftsplan“ als ihr
Merkmal nennt, kann keine neue Art gewinnen.

## Verworfene Alternativen

**Den Wirtschaftsplan weiter als Hausgeldabrechnung lesen und beim Bestätigen
abweisen.** Er stünde weiter im Stapel der zu prüfenden Rechnungen, und die
Abweisung müsste am Zeitraum erkennen, was die Einordnung schon am Blatt sieht.

**Ihn als `sonstiges` einordnen.** Kein eigener Name in der Ablage, und
`sonstiges` fällt in der Stufe „Rechnungen“ auf den Kostenbeleg zurück, solange
der Vermieter die Art nicht bestätigt (ADR 0234).

**Das neue Hausgeld gleich in die Finanzen übernehmen.** Nicht entschieden und
nicht Gegenstand dieses Falls. Die Art verbaut es nicht, siehe Offene Punkte.

## Folgen

- Die neue Art braucht eine Migration: `beleg_dokumentart_bekannt` und
  `beleg_bestaetigte_art_bekannt` kennen sie sonst nicht (wie bei ADR 0242).
- Beide Fragebögen ändern ihren Text. Vor dem Zusammenführen wird an den
  beiden Wirtschaftsplänen und an den Hausgeldabrechnungen vom 2026-09-30
  gemessen, dass die Pläne als `wirtschaftsplan` und die Abrechnungen weiter als
  `hausgeldabrechnung` gelesen werden.
- Die Ablage unter den Unterlagen des Hauses und der Name der Art auf der Seite
  „Dokumente“ gehören der Oberfläche (ADR 0237). Sie folgen, sobald der Server
  die Art kennt.
- Bereits gelesene Wirtschaftspläne bleiben als `hausgeldabrechnung` in der
  Datenbank, bis sie neu gelesen oder vom Vermieter umgesetzt werden.

## Offene Punkte

- Ob das neue Hausgeld aus dem Wirtschaftsplan in die Finanzen übernommen wird
  und in welcher Form, ist nicht entschieden.
- Ob ein Wirtschaftsplan, der in der Stufe „Rechnungen“ hochgeladen wird, einen
  Befund zur Stufe bekommt oder still abgelegt wird, ist nicht entschieden.
