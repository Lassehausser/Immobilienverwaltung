---
id: 0200
titel: Der Mieterschritt verlangt die Vorauszahlung und stellt den Rest zurück
status: ersetzt
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/mietverhaeltnisse-erfassung.tsx
  - app/einrichtung/mietverhaeltnisse/page.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - lib/server/stammdaten.ts
grundlage:
verwandt: [0090, 0125, 0126, 0132, 0142, 0170, 0183, 0188, 0198]
ersetzt:
geprueft: nein
---

## Kontext

Der Projektinhaber fragt am 2026-09-24, ob der Mieterschritt im Einrichtungs-
ablauf zwangsläufig nötig ist und welche Angaben er einholt, damit die
Abrechnung alles hat.

Die Durchsicht am Code ergibt: **die Maske fragt weitgehend anderes, als die
Abrechnung braucht.**

`rechneAbrechnung` in `lib/abrechnung/abrechnung.ts` nimmt von einem
Mietverhältnis vier Dinge entgegen — die Einheit, `von`/`bis`, die
`vorauszahlungen` und die `belegungen` für den Schlüssel „Personen". Die
Kaltmiete steht daneben und ist ausdrücklich freiwillig; die Datei sagt selbst,
warum: „die Kaltmiete geht in **keine** Betriebskostenabrechnung ein — Miete
ist keine Betriebskosten". Sie wird für den Abgleich der Einnahmen gebraucht,
und das ist der Bereich Finanzen. Die Kaution geht in gar keine Rechnung ein;
sie steht am Mietverhältnis, weil man sie dort sucht (ADR 0132), und sie ist
die Gegenprobe zu § 551 BGB beim Lesen des Vertrags.

**Die eine harte Bedingung wird nirgends verlangt.** Ohne Vorauszahlung bricht
`vorauszahlungImZeitraum` ab — „Unbekannt ist nicht null: ohne Angabe wäre die
Nachzahlung um den gesamten vorausgezahlten Betrag zu hoch". Der
Abrechnungslauf fängt es vorher ab und verweigert den Start mit
`keine_vorauszahlung` (`lib/server/abrechnung.ts`). Abgefragt als Pflicht wird
sie an keiner Stelle:

- `offeneFelder` in der Maske verlangt Vorname, Nachname, Beginn und eine
  Rolle — die Vorauszahlung nicht;
- `mietverhaeltnismaengel` auf dem Server prüft Namen, Rollen und Daten — die
  Vorauszahlung nicht;
- die Lückenliste des Abschlusses nennt seit ADR 0188 Anschrift, Name und
  Mietbeginn — die Vorauszahlung nicht.

Man kommt also durch die ganze Einrichtung, sieht den Erfolgsbildschirm, und
die erste Abrechnung startet nicht.

Dazu kommt, was der Schritt an Fläche kostet: je Mietverhältnis stehen Kaution,
Miete, sonstige Miete mit ihrer Bezeichnung, Vorauszahlung und Personen
untereinander, jede Gruppe mit Stichtagen und einem „Anpassung ab einem
Stichtag". Drei dieser fünf Gruppen braucht die erste Abrechnung nicht.

## Entscheidung

Der Mieterschritt der Einrichtung zeigt, was die erste Abrechnung braucht, und
stellt den Rest zurück — ohne ihn zu streichen.

**Sichtbar:** die Mieter mit Rolle, die Laufzeit, und die Vorauszahlung.

**Zurückgestellt**, hinter einem zugeklappten „Weitere Angaben aus dem
Vertrag": Kaution, Miete laut Vertrag, Personen. Steht in einer dieser Gruppen
schon ein Wert — der Regelfall nach einer Vertragsübernahme —, ist sie von
selbst aufgeklappt: Zugeklapptes, in dem etwas steht, ist verborgen und nicht
zurückgestellt.

**Die Vorauszahlung der Betriebskosten wird Pflicht**, in der Maske und in der
Lückenliste des Abschlusses. `0,00` ist eine zulässige Antwort und heißt
„nichts vorausgezahlt"; leer heißt „unbekannt", und das ist der Zustand, den
die Abrechnung nicht tragen kann.

**Nichts davon gilt in der Anwendung.** Derselbe Baustein steht unter
`/objekte/[id]/mietverhaeltnisse` und zeigt dort weiterhin alles offen: das ist
der Ort zum Pflegen, und dort ist Vollständigkeit der Zweck (ADR 0132).

## Begründung

Die Linie ist die von ADR 0090 und ADR 0188: die Einrichtung fragt, was **jede**
Abrechnung braucht, und alles Weitere wird dort verlangt, wo es wirkt. Bisher
war sie hier genau verkehrt herum angewandt — drei freiwillige Gruppen standen
offen, die eine notwendige war nicht einmal markiert.

**Warum Pflicht und nicht nur ein Hinweis.** Ein Hinweis sagt, dass etwas fehlt;
er hält nicht auf. Diese Angabe hält später ohnehin auf, nur an der
unbequemeren Stelle: nicht im Formular, in dem der Vertrag noch aufgeschlagen
daneben liegt, sondern Wochen darauf beim ersten Abrechnungslauf. Eine Pflicht
dort, wo die Antwort in Reichweite ist, ist die kleinere Reibung.

**Warum zurückgestellt und nicht entfernt.** Die Miete trägt den Bereich
Finanzen und die Mietanpassung (ADR 0125, 0126); die Kaution trägt die
Gegenprobe zu § 551 BGB. Sie zu entfernen hieße, einen anderen Bereich zu
beschädigen, um diesen zu entlasten.

**Warum sie von selbst aufklappen, wenn etwas drinsteht.** Was aus dem Vertrag
gelesen wurde, ist vorgelegt und will geprüft werden — das ist die Linie aus
ADR 0021 und dem Prüfschritt. Ein gelesener Wert hinter einer zugeklappten
Fläche wäre ein Wert, den niemand bestätigt hat.

## Verworfene Alternativen

**Den Mieterschritt ganz streichen.** Die Frage des Projektinhabers. Er kann
nicht weg, solange die Vorauszahlung nirgends sonst eingeholt wird — und sie
steht in keinem der Schritte davor. Aus dem Mietvertrag wird sie gelesen
(`vorauszahlung_betriebskosten` im Feldverzeichnis), aber gelesen ist nicht
bestätigt, und nicht jeder lädt einen Vertrag hoch.

**Die Vorauszahlung auf dem Server zur Pflicht machen.** Sie wäre dort gut
aufgehoben — `mietverhaeltnismaengel` prüft schon Namen und Daten. Der Server
gehört nicht der Oberfläche; die Änderung ist als Wunsch gestellt. Bis dahin
trägt die Maske die Regel allein, und das heißt: ein anderer Weg zum selben
Server kann sie umgehen.

**Kaution und Miete auf eine eigene Seite legen.** Ein Schritt mehr statt
weniger, und die Übernahme aus dem Vertrag füllt beide Gruppen — sie gehören
neben die Angaben, aus denen sie stammen.

**Die Personenzahl mit sichtbar lassen.** Sie war vom 2026-09-22 bis zum
2026-09-23 Pflicht und ist aus gutem Grund wieder freiwillig: die Zahl beim
Einzug sagt nichts darüber, wer im Abrechnungszeitraum dort wohnt (ADR 0183).
Etwas Freiwilliges, das meist falsch ist, gehört nicht in die erste Reihe.

## Folgen

- 2026-09-24: `MietverhaeltnisseErfassung` bekommt einen Umfang. Der Baustein
  hat damit zwei Gestalten, und wer ihn ändert, muss an beide denken.
- 2026-09-24: `offeneFelder` verlangt die Vorauszahlung nur im Umfang der
  Einrichtung. In der Anwendung bleibt sie ungeprüft — dort wird gepflegt, und
  eine Maske, die beim Nachtragen einer Telefonnummer eine Vorauszahlung
  verlangt, hielte am falschen Ort auf.
- 2026-09-24: Die Lückenliste des Abschlusses wächst um einen vierten Eintrag.
  Sie ist damit nicht wieder die Sackgasse aus ADR 0188: die Maske verlangt
  dasselbe schon vorher, der Eintrag ist der Fangriemen.

## Offene Punkte

- 2026-09-24: `mietverhaeltnismaengel` in `lib/server/stammdaten.ts` prüft die
  Vorauszahlung nicht. Als Wunsch gestellt; bis dahin steht die Regel nur in
  der Oberfläche.
- 2026-09-24: Ob die drei zurückgestellten Gruppen im Alltag vermisst werden,
  ist nicht gemessen und vor echten Nutzern nicht messbar.
