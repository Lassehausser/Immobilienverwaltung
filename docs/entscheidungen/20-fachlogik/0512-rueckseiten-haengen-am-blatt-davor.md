---
id: 0512
titel: Eine Rückseite ohne eigene Angaben hängt an dem Blatt, das direkt davor aufgenommen ist, bis 15 Sekunden danach oder später mit einem zweiten Hinweis; ein Beispielsatz wie „Höhe von 464 m“ ist keine Anschrift
status: entschieden
datum: 2026-11-16
bereich: fachlogik
betrifft:
  - lib/beleg/rueckseite.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/stapel-zuordnen.ts
  - lib/anschrift.ts
grundlage: []
verwandt: [0228, 0278, 0485, 0492, 0511]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-11-15 hat Lasse eine Jahresrechnung des Versorgers in drei
Fotos aufgenommen, binnen zehn Sekunden: Vorderblatt, Rückseite
(„Kundeninformation“ mit zwölf Ziffern allgemeiner Erläuterungen) und
Folgeblatt (Issue #1722). Vorder- und Folgeblatt hat das Zusammenfügen zu einer
Rechnung gebunden, weil sie dieselbe Nummer und dasselbe Datum tragen
(ADR 0492, Punkt 8). Die Rückseite trägt beides nicht und blieb allein. Das
Lesen hatte sie selbst „nur die Rückseite“ genannt.

Allein blieb sie ohne Haus. Ein Beispielsatz darauf („Abnahmestelle in … mit
einer geographischen Höhe von 464 m“) wurde als Anschrift „Höhe von 464m“
gelesen. Die Rückseite stand deshalb in „Rechnungen prüfen“ mit „Passt zu
keinem Ihrer Objekte: Höhe von 464m.“, und daneben stand ein Knopf, der ein
Haus dieses Namens anlegen wollte.

## Entscheidung

1. **Was eine Rückseite sein kann:** ein Blatt, das das Lesen als
   Informationsblatt einordnet und das keine eigenen Angaben trägt: keinen
   Betrag, kein Datum, keine Rechnungsnummer, keinen Empfänger, keine
   Positionen.
2. **Wohin sie gehört:** an das Dokument des Blattes, das im Stapel direkt
   davor liegt, gleich hinter dieses Blatt.
   - Bis **15 Sekunden** nach dem Blatt davor aufgenommen: angehängt.
   - Später, oder ohne Aufnahmezeit (eine Datei): nur mit einem **zweiten
     Hinweis**. Das ist derselbe Absender wie auf dem Blatt davor, ein Verweis
     auf die Rechnung („umseitig“, „Rückseite“) oder die fortgesetzte
     Seitenzahl.
   - Sonst bleibt sie allein.
   - Ein Blatt, das das Zusammenfügen schon mit anderen verbunden hat, bleibt,
     wo es ist. Ebenso eine Rückseite am Anfang des Stapels.
   - Der Anschlussgrund ist `rueckseite`.
3. **Bleibt sie allein,** wird sie gespeichert, ist aber keine Aufgabe. Der
   Stapel führt sie nicht unter „ohne Objekt“.
4. **Keine Anschrift aus einem Beispielsatz.** Eine Zahl mit einer Einheit
   dahinter („464 m“, „12 l“) ist keine Hausnummer. Ein Name ohne bekannte
   Endung, der mit einem kleinen Vorwort endet („Höhe von“), ist keine Straße.
   Ohne Anschrift ist der Grund „keine Anschrift“ und nicht „kein Objekt
   angelegt“, und es entsteht kein Knopf „… anlegen“.

## Begründung

Lasse, 2026-11-16: auf die Frage, ob das System eine Rückseite selbst an ihr
Dokument hängen soll, „ja“, auch für die Rückseite eines Bescheids, der mehrere
Häuser nennt (an das Blatt, das direkt davor fotografiert wurde). Zu den
Merkmalen: „ja aber threshold ist 15 sec (viellciht die sekunden nicht als
hard requirement sondern nur als signal machen?)“, und zum zweiten Hinweis
„oder auch die seitenzahl wird fortgestzt“. Zum Blatt ohne Zusammenhang hat er
gefragt, ob es nicht einfach herausbleiben könne. Vorgelegt war, es nicht zu
verwerfen, aber nicht als Aufgabe zu führen: „ja“.

Auf das Wort „Rückseite“ in der Anmerkung des Lesens wird nicht gebaut. Das ist
freier Text eines Modells, und ob er so dasteht, ist Zufall. Die fehlenden
eigenen Angaben sind Felder und lassen sich prüfen.

Falsch angehängt, ist eine Rückseite mit „Aufteilen“ wieder zu lösen. Sie
trägt keinen Betrag, also ändert sie an der Rechnung nichts.

## Verworfene Alternativen

- **Die Zeit als feste Grenze.** Dann wäre eine Datei vom Computer nie
  angehängt worden. Von Lasse als Hinweis statt Pflicht gewünscht.
- **Ein Blatt ohne Zusammenhang verwerfen.** Was der Vermieter hochgeladen
  hat, verschwindet nicht still; ob nichts Wichtiges darauf steht, schätzt
  das Lesen nur ein.
- **Auch an das Blatt danach anhängen** (Rückseite vor dem Vorderblatt
  fotografiert). Nicht gebaut: die Reihenfolge „vorn, dann hinten“ ist die
  übliche, und zwei Richtungen machen eine Rückseite zwischen zwei fremden
  Dokumenten mehrdeutig.

## Folgen

- `lib/beleg/rueckseite.ts` (rein): `kannRueckseiteSein`, `gehoertZumBlattDavor`,
  `haengeRueckseitenAn`. Aufgerufen in `fuegeZusammenNachDemLesen` nach
  `bindeGleicheRechnung`.
- `zaehleDenStapel` nimmt die allein gebliebenen Informationsblätter ohne
  eigene Angaben aus `ohne_objekt`.
- In `lib/anschrift.ts` lehnt `anschriftAmAnfang` eine Zahl mit Einheit ab,
  `strasseVorDerNummer` einen Namen mit kleinem Wort am Ende.

## Offene Punkte

- [ ] 2026-11-16: „Rechnungen prüfen“ zeigt die Rückseite als Blatt der
  Rechnung und kein allein stehendes Informationsblatt ohne eigene Angaben als
  Aufgabe. Oberfläche, Nico.
