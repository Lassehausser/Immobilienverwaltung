---
id: 0179
titel: Das Abrechnungspaket des Messdienstes hat seinen Prüfbildschirm auf der Dokumentseite, und die Heizungsart daraus ist eine Rückfrage, die bestätigt oder verworfen wird
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/paketpruefung.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
  - app/anbindung/typen.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
  - components/objektformular.tsx
grundlage: []
verwandt: [0037, 0074, 0083, 0089, 0128, 0141, 0149, 0152]
ersetzt:
geprueft: nein
---

## Kontext

Der Kern liest und prüft das Abrechnungspaket eines Messdienstes seit
ADR 0083 als eigene Form: Gesamtkosten je Kostenart gegen die Beträge je
Einheit (die Probe, die die ausgelassene Einheit fängt, Issue #37), die
Befunde, und seit ADR 0149 den Vorschlag für die Heizungsart aus dem
Brennstoff, mit dem Wortlaut vom Dokument als Fundstelle. Auf diesem Dokument
stehen rund die Hälfte der umlagefähigen Jahreskosten.

Die Oberfläche zeigte davon nichts (Issue #267). Der Vorschlag kam bis an die
Anbindung und blieb dort stehen — die Belegliste des Servers trägt die jüngste
Extraktion ungetypt in `vorschlag` (ADR 0083), und kein Bildschirm las sie.
Der Vermieter musste die Heizungsart weiter selbst nachschlagen, obwohl sie
auf einem Dokument steht, das er ohnehin hochlädt.

## Entscheidung

**Der Ort ist die Dokumentseite.** Jedes abgelegte Dokument hat seit ADR 0141
eine eigene Seite; für ein Messdienstpaket steht dort unter dem Dokument der
Prüfbildschirm (`Paketpruefung`). Kein eigener Teilschritt der Einrichtung:
Das Paket kommt mit den Rechnungen herein und hat dort keinen eigenen Platz.

**Die Anbindung typisiert das Paket an `form`.** `Beleg.paket` ist das
geprüfte Paket, wenn die Extraktion der Liste `form: "messdienstabrechnung"`
trägt, sonst null (`paketAus()`). Der Typ ist ein handgepflegter Spiegel von
`GeprueftesPaket` aus dem Kern: `lib/beleg/` läuft serverseitig und darf von
der Oberfläche nicht importiert werden (ADR 0045).

**Der Bildschirm zeigt den Kopf, die Proben und die Befunde.** Messdienst,
Objekt laut Dokument, Zeitraum, Einheiten, Kostenarten, Brennstoff; je
Kostenart die Summe je Einheit gegen die Gesamtkosten mit der Marke „geht
auf" oder „geht nicht auf", und der Satz, dass der häufigste Grund eine
ausgelassene Einheit ist. Die Befunde wie auf jedem Prüfbildschirm.

**Die Heizungsart ist eine Rückfrage, nie ein Eintrag.** Liegt ein Vorschlag
vor und ist die Heizungsart des zugeordneten Objekts noch leer, fragt der
Bildschirm mit dem Wortlaut vom Dokument: „Auf dem Dokument steht ‚Erdgas'.
Soll die Heizungsart auf ‚Zentralheizung, Gas' gesetzt werden?" —
„Übernehmen" speichert sie über den Schreibweg des Objektformulars, „Nicht
übernehmen" lässt sie offen. Ein Nein wird nicht gespeichert; die Heizungsart
bleibt der offene Punkt am Objekt, den ADR 0149 vorsieht.

**Ein Widerspruch ist ein Befund, keine Berichtigung.** Ist am Objekt eine
andere Heizungsart eingetragen, sagt der Bildschirm beides und verweist zum
Objekt; geändert wird nichts. Dasselbe Muster wie bei der erklärten
Uploadstufe (ADR 0074). Stimmen beide überein, steht es als Marke da.

**Kein Vorschlag heißt nie „keine gemeinsame Heizung".** Fehlt er, sagt der
Bildschirm, dass aus dem Brennstoff nichts folgt, und verweist auf das Objekt
(ADR 0149).

## Begründung

Auf der Dokumentseite, weil sie der eine Ort ist, an dem jedes Dokument
erreichbar ist, und weil das Paket keine Rechnung ist: Es hat keinen
Lieferanten mit Positionen, sondern Kostenarten mit Beträgen je Einheit. Die
Rechnungsseite passt nicht, und ein neuer Teilschritt für ein Dokument, das
einmal im Jahr kommt, wäre zu viel Gewicht.

Ein handgepflegter Spiegel statt eines Imports, weil der Riegel aus ADR 0045
den Import verbietet — und zu Recht: `lib/beleg/` zieht `node:zlib`. Der
Preis ist bekannt (ADR 0083 nennt ihn für `BelegGelesen`): Was abweicht,
fällt erst am Bildschirm auf.

Übernehmen über den Schreibweg des Objektformulars, weil ein eigener Zugang
für ein einzelnes Feld ein zweiter Weg für dieselbe Zeile wäre. Das Objekt
wird mit seinen Einheiten so geschrieben, wie es dasteht, nur die Heizungsart
anders.

Das Nein nicht speichern, weil es keine Spalte dafür gibt und weil ein
vermerktes Nein die Frage beim nächsten Dokument unterdrücken würde — das
nächste Paket könnte einen anderen Brennstoff nennen.

## Verworfene Alternativen

**Den Vorschlag still ins Objekt schreiben.** Regel 8 und ADR 0089: Aus einem
gelesenen Dokument wird ein Vorschlag, der bestätigt wird.

**Bei Widerspruch die Heizungsart am Objekt ändern.** Eine stille
Berichtigung aus einer Modelllesung — genau das, was ADR 0021 aus den Feldern
verbannt hat.

**Einen eigenen Zugang `GET /api/belege/[id]/paketvorschlag` bestellen.** Die
Belegliste trägt die Extraktion schon; ein zweiter Weg zu denselben Daten
wäre Serverarbeit ohne Gewinn. Sollte die Liste die Extraktion einmal nicht
mehr tragen, ist das der Weg.

**Den Verbrauchsanteil aus dem Paket gleich mitnehmen.** In Issue #267 als
„billig mitzunehmen" genannt; der Spiegel des Pakets trägt ihn heute nicht.
Offener Punkt.

## Folgen

Die Objektseite und die Einrichtung fragen die Heizungsart weiter; dieser
Bildschirm ist ein zweiter Weg dorthin, kein Ersatz.

`HEIZUNGSARTEN` aus dem Objektformular ist exportiert: Die Rückfrage nennt
dieselben Worte.

Der Mock macht aus einem Dateinamen mit „messdienst" oder „heizkosten" ein
Paket mit Beispielwerten, darunter eine Probe, die nicht aufgeht, und den
Brennstoff „Erdgas".

## Offene Punkte

2026-09-22: **Der Verbrauchsanteil aus `grundanteil_prozent`** (ADR 0128,
0152) hat auf diesem Bildschirm noch keinen Platz; der Spiegel des Pakets
führt das Feld nicht. Sobald der Kern es am Paket führt, gehört die Frage
hierher.

2026-09-22: **Der Bildschirm ist nur über die Dokumentseite erreichbar.** Ob
der Wartebildschirm der Einrichtung nach dem Lesen direkt dorthin führt, ist
nicht entschieden.
