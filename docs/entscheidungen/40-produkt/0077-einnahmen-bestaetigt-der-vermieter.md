---
id: 0077
titel: Eine Erhöhung trägt zwei Daten, und die Einnahmen bestätigt der Vermieter
status: entschieden
datum: 2026-09-09
bereich: produkt
betrifft:
  - lib/abrechnung/abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
  - supabase/migrations/0030_einnahmen_bestaetigt.sql
grundlage:
  - "§ 558 BGB"
  - "§ 560 BGB"
verwandt: [0002, 0021, 0025, 0061, 0070, 0075]
ersetzt:
geprueft: nein
---

## Kontext

Migration 0028 hat die Kaltmiete zur Zeitreihe gemacht, die Vorauszahlung war
es seit Migration 0010. Eintragen ließ sich eine Erhöhung damit noch nicht: die
Schnittstelle führte für die Miete einen einzelnen Betrag, und jedes Speichern
ebnete die Reihe ein (Issue #44).

Beim Nachsehen kam ein zweiter Befund dazu. Beide Reihen tragen ein
`erstellt_am` mit Vorgabe `now()`. Weil `ersetzeMietverhaeltnisse()` löscht und
neu anlegt, stand dort nach jedem Speichern der heutige Tag — die Spalte sagte,
wann zuletzt gespeichert wurde, nicht wann die Erhöhung eingetragen wurde.

Und für die Einnahmenseite gab es nichts. Ob ein Mieter gezahlt hat, was er
zahlen sollte, konnte niemand fragen: es fehlte die Sollrechnung, und es fehlte
der Ort für die Antwort.

## Entscheidung

**Eine Stufe trägt zwei Daten.** `gueltig_ab` sagt, ab wann sie gilt;
`erfasst_am` sagt, wann sie eingetragen wurde. Beide gehen an die Oberfläche,
für die Miete wie für die Vorauszahlung. Der Server trägt `erfasst_am` über das
Löschen hinweg, zugeordnet über den Stichtag.

**Was im Zeitraum zu zahlen war, rechnet `sollEinnahmenImZeitraum()`** —
Kaltmiete und beide Vorauszahlungen, anteilig über die Stufen. Die
Kalenderarithmetik dafür ist aus `vorauszahlungImZeitraum()` herausgelöst und
heißt `betragImZeitraum()`; beide benutzen sie.

**Ob die Einnahmen eingegangen sind, sagt der Vermieter.** Am Ende der
Abrechnung hakt er ab, dass er erhalten hat, was er erhalten sollte.
`abrechnung.einnahmen_bestaetigt_am` hält wann, `einnahmen_bestaetigt_soll_cent`
hält, **was** dabei als Sollbetrag genannt wurde.

Die Software zeigt den Sollbetrag, bevor er hakt.

## Begründung

**Warum zwei Daten.** Der Stichtag entscheidet die Rechnung — eine Erhöhung
nach § 558 BGB gilt ab ihm und nicht rückwirkend. Das Erfassungsdatum
entscheidet nichts und beantwortet trotzdem die Frage, die im Streitfall
gestellt wird: seit wann wusste man davon. Zwei verschiedene Fragen, zwei
Spalten.

**Warum `erfasst_am` künstlich am Leben gehalten wird.** Es stand schon da und
war wertlos. Eine Spalte, die aussieht wie eine Auskunft und keine ist, ist
schlechter als keine Spalte: sie wird geglaubt.

**Warum die Kalenderarithmetik herausgelöst wird.** Die Kaltmiete braucht
dieselbe Rechnung wie die Vorauszahlung — Monat für Monat, volle Monate ohne
Division, angebrochene nach Tagen, und an einer Stufengrenze zerfällt der Monat.
Zwei Fassungen davon laufen auseinander, und die schlechtere merkt niemand.
Dasselbe Argument, mit dem ADR 0050 die doppelte Kette im Messskript
aufgeräumt hat.

**Warum die Einnahme eine Angabe des Vermieters ist.** Es gibt keine
Bankanbindung (ADR 0002), und solange es sie nicht gibt, weiß nur er, was
angekommen ist. ADR 0070 hat das für die Rechnungsseite entschieden — der
Zahlungsstand ist seine Angabe, Bankdaten füllen sie später von selbst. Die
Einnahmenseite dieselbe Frage anders zu beantworten hieße, zwei Muster für
denselben Fall zu haben.

**Warum der Sollbetrag mitgeschrieben wird.** Ein bloßer Zeitstempel sagt „er
hat bestätigt" und nicht, was. Ändert danach jemand eine Mietstufe, stünde die
Bestätigung unverändert da und deckte eine Zahl, die es nicht mehr gibt. Mit dem
Betrag daneben ist die Bestätigung nachprüfbar: weicht er vom heute gerechneten
ab, ist sie überholt.

**Warum die Software den Sollbetrag zeigt.** Ein Haken ohne Zahl daneben ist
eine Bestätigungsabfrage, und AGENTS.md sagt über den Prüfschritt ausdrücklich,
dass er keine sein darf. Wer bestätigen soll, dass er bekommen hat, was er
bekommen sollte, muss lesen können, was das war.

**Warum eine unbekannte Miete nicht null ist.** `mieteBekannt` steht neben dem
Betrag. Eine fehlende Angabe als Null zu zeigen machte aus „wir wissen es nicht"
ein „es war nichts zu zahlen" — dieselbe Falle, wegen der
`vorauszahlungImZeitraum()` bei fehlender Vorauszahlung wirft statt null
anzunehmen.

## Verworfene Alternativen

**Nur den Stichtag führen.** Weniger Felder, und für die Rechnung genügt er.
Ausgefallen an der Frage des Gründers: er will nachvollziehen können, wann eine
Erhöhung eingetragen wurde, und das steht nirgends sonst.

**`erfasst_am` aus dem Protokoll ableiten.** `protokoll` hält seit Migration
0026 fest, wer wann was getan hat. Ausgefallen, weil dort Vorgänge stehen und
keine Stufen: aus „Stammdaten gespeichert" ist nicht zu lesen, welche Stufe
dabei neu war.

**Die Bestätigung ohne Sollbetrag.** Eine Spalte weniger. Ausgefallen, weil eine
Bestätigung, die nicht sagt, worauf sie sich bezog, im Zweifel nichts wert ist —
und der Zweifel ist genau der Fall, für den sie da ist.

**Die Bestätigung je Mietverhältnis statt je Abrechnung.** Genauer, und näher an
`abrechnung_position.freigegeben_am`. Ausgefallen, weil der Gründer eine einzige
Frage am Ende wollte und die Abrechnung ohnehin als Ganzes freigegeben wird.
Bleibt offen, falls sich zeigt, dass die Antwort je Wohnung verschieden ausfällt.

**Auf die Bankanbindung warten.** Dann wäre die Frage gemessen statt behauptet.
Ausgefallen, weil es sie nicht gibt und die Abrechnung trotzdem entsteht — und
weil ADR 0070 denselben Weg für die Rechnungsseite schon gegangen ist.

## Folgen

Die Kaltmiete steht im Rechenkern als **freiwilliges** Feld. Sie geht in keine
Betriebskostenabrechnung ein; sie wird nur für die Einnahmenrechnung gebraucht.
Fehlt sie, fällt die Miete aus der Summe, und `mieteBekannt` sagt das.

`betragImZeitraum()` ist herausgelöst und öffentlich. Wer eine dritte Stufenreihe
baut, benutzt sie und schreibt die Monatslogik nicht neu.

**Die Bestätigung ist noch nicht abfragbar.** Die Spalten stehen, die Rechnung
steht, die Route dazu nicht. Sie gehört zur Ansicht, die den Sollbetrag zeigt,
und die ist Oberfläche.

**`erfasst_am` ist erst ab dieser Änderung verlässlich.** Was vorher gespeichert
wurde, trägt das Datum des letzten Speicherns. Rückwirkend lässt sich das nicht
herstellen.

2026-10-07: „Fehlt“ heißt keine Stufe, an jeder Stelle. Am Server
umgesetzt mit der Einreichung zu ADR 0318 (#744): eine Stufe ohne Betrag wird
nicht mit 0 geschrieben, der Feldabgleich vermerkt eine fehlende Kaltmiete
nicht als 0, und die Finanzen nennen die Mietverhältnisse ohne Kaltmiete und
rechnen aus ihr keine Verhältniszahl. Nicht umgesetzt ist die Oberfläche
(Nico): der Mieterschritt der Einrichtung schickt einen nicht lesbaren Betrag
weiter als 0, und daraus entsteht eine echte Stufe mit 0. → ADR 0318, Punkt 6
und Offene Punkte

## Offene Punkte

2026-09-09: **Die Oberfläche führt die Mietstufen noch nicht.** Solange sie den
einzelnen Betrag schickt, entsteht weiterhin eine Stufe ab Vertragsbeginn und
eine vorhandene Reihe wird eingeebnet. Der Server kann das nicht heilen: er kann
nicht erraten, ab wann ein Betrag gelten soll, den ihm niemand datiert.
Issue #44.

2026-09-09: **Der Ist-Wert fehlt vollständig.** Diese Entscheidung rechnet das
Soll und nimmt eine Bestätigung entgegen. Was tatsächlich eingegangen ist, weiß
das System nicht — `zahlung` wird von Hand gefüllt, und `kontoumsatz` aus
Migration 0023 hat noch keinen Weg zur Miete. Der Abgleich, den der Gründer im
Blick hat, entsteht erst mit der Bankanbindung nach ADR 0061.

2026-09-09: **Ob § 560 BGB die Vorauszahlungserhöhung deckt, ist ungeprüft.**
Der Paragraph steht als Grundlage dabei, weil eine Anpassung der Vorauszahlung
nach einer Abrechnung der übliche Fall ist. Anwaltlich geprüft ist er nicht,
wie keiner in diesem Repository.

2026-09-11: **Eine Mieterhoehung kann jetzt gelesen werden.** ADR 0085 fuehrt
die Mietanpassung als Dokumentart mit eigenem Fragebogen ein: alt, neu,
Stichtag, Zustimmung. Was daraus eine Stufe macht, fehlt weiterhin — der
Bildschirm zum Bestaetigen (Issue #40, #47).
