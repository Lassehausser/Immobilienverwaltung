---
id: 0354
titel: Ist die Nutzung im Vertrag nicht gelesen, bleibt das Feld auf dem Prüfbildschirm leer und wird vor der Übernahme gewählt
status: entschieden
datum: 2026-10-13
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
grundlage: []
verwandt: [0128, 0149, 0337, 0341, 0346, 0348, 0353]
ersetzt:
geprueft: entfaellt
---

## Kontext

Auf dem Prüfbildschirm eines Mietvertrags steht das Feld „Nutzung“ mit drei
Antworten: Wohnen, Gewerbe, Garage. Hat die Texterkennung keine Nutzung
gelesen, zeigt das Feld heute „Wohnen“, und mit „Wohnen“ geht der Vertrag in
die Übernahme. Das geschieht an zwei Stellen in
`components/pruefbildschirm.tsx`: beim Füllen des Feldes aus dem Gelesenen
(`bildschirmwert`) und beim Zusammenstellen der Übernahme
(`uebernahmeeingabe`). Beide machen aus allem, was nicht Gewerbe oder Garage
ist, Wohnen, auch aus einem leeren Feld. Eine gelesene Nutzung Wohnen,
Gewerbe oder Garage ist vorgewählt; daran ändert diese Entscheidung nichts.
Ein gelesenes „sonstiges“ wird heute ebenfalls zu Wohnen (siehe Offene
Punkte).

Die Garage ist seit ADR 0346 eine eigene Antwort und wird nicht mehr zu
„Wohnen“. Issue #937 schlägt seit dem 2026-10-09 vor (Punkt 6), dass
„Garage“ und ein leeres Feld nicht still zu „Wohnen“ werden; Lasse hat es am
2026-10-11 als offen für die Anzeige bestätigt: „‚Garage‘ und leer nicht
still zu ‚Wohnen‘“. Was für das leere Feld stattdessen gilt, blieb offen.

Dieselbe Abwägung ist schon mehrmals getroffen worden, bei anderen Feldern:
der Verbrauchsanteil (ADR 0128), die Heizungsart (ADR 0149), die
Eigentümergemeinschaft (ADR 0337) und das Abrechnungsprinzip (ADR 0348 und
ADR 0353). Jedes Mal: eine Vorbelegung sieht aus wie eine getroffene
Entscheidung.

## Entscheidung

1. **Keine Vorwahl.** Hat die Texterkennung keine Nutzung gelesen, steht das
   Feld „Nutzung“ leer, ohne gewählte Antwort.
2. **Gewählt wird vor der Übernahme.** Solange das Feld leer ist, lässt sich
   der Vertrag nicht übernehmen; der Prüfbildschirm nennt das Feld als
   fehlende Angabe.

Nico am 2026-10-13.

## Begründung

Die Nutzung entscheidet mit, wie eine Einheit in der Abrechnung behandelt
wird; eine Garage etwa zählt bei keiner Verteilung (ADR 0346). Ein still
eingesetztes „Wohnen“ ist deshalb keine Bequemlichkeit, sondern eine Aussage
über den Vertrag, die niemand getroffen hat. Steht dort „Wohnen“, liest der
Vermieter es als gelesen und prüft es nicht.

Ein leeres Pflichtfeld kostet einen Klick und zeigt genau die Stelle, an der
die Software nichts weiß.

## Verworfene Alternativen

- **„Wohnen“ vorbelegen und als „prüfen“ markieren.** Die Markierung sagt,
  dass etwas zu prüfen ist, aber der Wert steht schon da, und ein Klick auf
  „Übernehmen“ nimmt ihn. Es bliebe dieselbe Vorwahl mit einem Hinweis
  daneben; ADR 0348 hat die Vorwahl aus demselben Grund verworfen („Nur den
  Satz streichen und die Vorwahl lassen“).

## Folgen

- Die Oberfläche baut das im Zweig `pruefbildschirm-rest`: `bildschirmwert`
  und `uebernahmeeingabe` lassen ein leeres Feld leer, und die Nutzung kommt
  zu den Angaben, ohne die nicht übernommen wird.
- Die Pflicht gilt, wenn der Vertrag eine neue Einheit anlegt. Bei einer
  vorhandenen Einheit geht die Nutzung nicht mit; die Zeile steht dort ohne
  Auswahl, wie die Anschrift bei einem vorhandenen Objekt.
- Der Feldabgleich am Server (`lib/server/feldabgleich.ts`) legt für die
  Nutzung heute „wohnen“ als vorgelegt fest, sobald nicht „gewerbe“ gelesen
  ist. Ob er für ein leeres Feld angepasst werden muss, ist Lasses Teil und
  hier nicht entschieden.
- 2026-10-14: Liest die Texterkennung „sonstiges“, gilt dasselbe wie bei
  einer nicht gelesenen Nutzung: Das Feld bleibt leer und ist Pflicht, wenn
  der Vertrag eine neue Einheit anlegt. Gebaut wird das im Zweig
  `pruefbildschirm-rest`.

## Offene Punkte

- [x] 2026-10-14: Die Texterkennung kann außer den drei Antworten auch
  „sonstiges“ liefern (`lib/beleg/mietvertrag-schema.json`). Ob das Feld dann
  ebenfalls leer bleibt oder ob es eine eigene Antwort braucht, entscheidet
  diese ADR nicht. Antwort (Nico, 2026-10-14): Es bleibt leer und ist
  Pflicht, wie bei einer nicht gelesenen Nutzung. Eine eigene Antwort gibt
  es nicht.
