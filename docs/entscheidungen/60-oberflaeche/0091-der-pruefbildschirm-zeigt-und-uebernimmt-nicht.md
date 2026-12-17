---
id: 0091
titel: Der Prüfbildschirm zeigt, was gelesen wurde, und übernimmt nichts — Stufe 1 mit vier Lesezuständen und einer gesetzten Schwelle
status: entschieden
datum: 2026-09-11
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - components/upload.tsx
  - app/anbindung/typen.ts
  - app/anbindung/client.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0002, 0037, 0042, 0072, 0073, 0083, 0084, 0089]
geprueft: nein
---

## Kontext

Seit ADR 0089 stellt der Server aus einem gelesenen Mietvertrag einen
Vorschlag für die Stammdaten bereit: `GET /api/belege/[id]/vertragsvorschlag`
liefert flache Felder, jedes mit Wert, kleinster Wortsicherheit, ob der
Ausschnitt auf dem Blatt wiedergefunden wurde, und — falls es fehlt — dem Satz,
wofür es gebraucht wird. Die Schwelle, ab der ein Feld als klar gilt, zieht
der Server ausdrücklich nicht (ADR 0037, 0042, 0083: „gesetzt und nicht
gemessen, an Sollwerten, die es noch nicht gibt").

Die Oberfläche hatte für all das keinen Ort. Nach dem Hochladen ging der
Vermieter von der Ablage direkt zu den Häusern; die gelesenen Werte lagen
ungeprüft herum. Nach ADR 0002 und 0072 ist die Prüfung durch den Vermieter
aber ein Pflichtschritt — aus einem Vorschlag wird erst ein Mietverhältnis,
wenn er ihn gesehen und bestätigt hat.

Issue #40 beschreibt den Bildschirm mit dem Blatt als Bild und Rahmen um die
gelesenen Stellen. Dafür fehlen serverseitig ein Weg zur Datei und die Blöcke
mit Pixelkoordinaten (ADR 0089, Offene Punkte). Es gibt keine Nutzer; ein
Zwischenstand schadet niemandem.

## Entscheidung

**Ein eigener Teilschritt „Prüfen"** zwischen „Mietverträge" und „Häuser",
`/einrichtung/upload/mietvertraege/pruefen`. „Weiter" auf der Mietvertragsseite
liest die Blätter und führt dorthin; ohne Vertrag direkt zu den Häusern.

**Stufe 1 zeigt und erklärt, sie übernimmt nichts.** Je Vertrag eine Karte
(`Vertragspruefung`) mit den gelesenen Angaben und den Befunden der
Gegenrechnung. Kein Formular, kein Knopf, kein Schreibweg: der Vermieter
trägt die Werte wie bisher in „Häuser" und „Mieter" ein, mit dem gelesenen
Vertrag als Vorlage vor Augen. Entscheidung des Projektinhabers vom
2026-09-11.

**Vier Lesezustände, nicht drei**, aus `wert`, `sicherheit` und `verankert`
des Vorschlags:

| Zustand | Bedingung | Marke |
|---|---|---|
| klar gelesen | Wert da, wiedergefunden, Sicherheit ≥ Schwelle | `erfolg`, Haken |
| am Blatt nachsehen | Wert da, aber nicht wiedergefunden oder Sicherheit < Schwelle | `pruefen`, Dreieck, Taupe |
| nicht gefunden | kein Wert — mit dem Satz aus dem Feldverzeichnis, wofür er gebraucht wird | `neutral`, Minus |
| gelesen, ohne Aussage | Wert da, keine Sicherheit (das Feld hat keine eigene Fundstelle) | `neutral`, Minus |

Ein schwerer Befund am Feld setzt die Marke auf `fehler` (Kreuz). **Rot bleibt
dem Fehler vorbehalten; Unsicherheit ist Taupe.** Das ist die Ikonografie des
Designsystems und wird nicht geändert.

**Die Schwelle ist 0,9 — gesetzt, nicht gemessen.** Sie steht genau einmal, als
`SCHWELLE_KLAR` in `components/pruefbildschirm.tsx`, und ist dieselbe Zahl wie
in den Messwerkzeugen des Kerns. Wer sie misst, ändert diese eine Zeile.

**Es zählt das Minimum, nie der Durchschnitt.** Eine einzige verlesene Ziffer
ist der ganze Schaden; ein Mittelwert deckt sie zu. Der Server liefert das
Minimum, die Oberfläche rechnet nichts nach.

**Der Widerspruch ist eine Frage ohne Knopf.** Ein Blatt aus der Station
„Mietverträge", das als etwas anderes gelesen wurde, bekommt einen Hinweis
„Ist das wirklich ein Mietvertrag?" mit beiden Aussagen — in Stufe 1 gibt es
nichts zu entscheiden, weil nichts übernommen wird. Unlesbar ist kein
Widerspruch, sondern eine Bitte um eine bessere Aufnahme (ADR 0073).

## Begründung

Der Ort war im Code zweimal vorgezeichnet: die Ablagefläche verweist den
Widerspruch „auf den Prüfbildschirm, Issue #40", der Datenvertrag der
Oberfläche ebenso. Nach dem Lesen liegt das Ergebnis genau dort vor; auf der
Häuser-Seite wäre es eine Seite alt, und die trägt mit dem Objektformular
schon einen eigenen Gegenstand.

Übernehmen wäre in Stufe 1 ein Versprechen, das der Server nicht deckt: es
gibt keine Route, die aus einem bestätigten Vertrag ein Mietverhältnis macht,
und die Zuordnung zu einer Wohnung müsste der Vermieter raten. Ein
Vorbelegen sähe aus wie eine Entscheidung — die Regel der Belegseite gilt
auch hier. Ansehen ohne Schreibweg ist vollständig additiv: nichts kann falsch
übernommen werden, und der Pflichtschritt aus ADR 0002 ist erfüllt.

Vier Zustände statt drei, weil „kein Wert" zwei Ursachen hat, die für den
Vermieter verschieden sind: das Modell hat das Feld nicht gelesen (der Fall
aus ADR 0084, eine handschriftliche Kaltmiete mit 0,989 Wortsicherheit,
viermal nicht gelesen), oder der Vertrag nennt es nicht. Und „Wert ohne
Sicherheit" ist kein schwacher Wert, sondern einer ohne eigene Fundstelle —
ihn als unsicher zu markieren wäre eine Behauptung ohne Grundlage.

0,9 statt einer gemessenen Zahl, weil es die Sollwerte zum Messen noch nicht
gibt und der Bildschirm ohne Schwelle keinen Zustand „schwach" hätte. Die Zahl
an einer Stelle zu haben ist die Bedingung dafür, dass die Messung sie später
ersetzen kann, ohne dass jemand drei Stellen sucht.

## Verworfene Alternativen

**Innerhalb von „Häuser bestätigen".** Zwei Gegenstände auf einer Seite, zwei
Datenquellen mit zwei Lebensdauern (Bestand gegen Beleg), und das Ergebnis
eine Seite zu spät.

**Werte in die Formulare übernehmen.** Braucht eine Zuordnung Vertrag →
Wohnung, die es ohne Lage nicht gibt, und einen Schreibweg, den der Server
nicht hat. Kommt als Stufe 2, wenn ADR 0089 seine offenen Punkte abträgt.

**Auf die Schwelle warten.** Drei Entscheidungen sagen, sie sei vor dem
Prüfbildschirm zu bestimmen — und dass es die Sollwerte dafür nicht gibt. Ein
weiterer Blocker ohne absehbares Ende.

**Drei Zustände.** Verdeckt genau den Fall, der ADR 0084 ausgelöst hat.

## Folgen

2026-09-11: `TEILSCHRITTE` hat sieben Einträge; die Kopfkommentare der
Upload-Seiten zählen entsprechend. `dateienJeTeilschritt` führt „Prüfen" wie
„Häuser" und „Bestätigen" ohne Haken.

2026-09-11: `Beleg` in der Oberfläche trägt `dokumentart` und `lesefehler`;
`vertragsvorschlag` steht in `ANGEBUNDEN`. Der Mock liefert einen
Beispielvertrag, der alle vier Zustände und einen leichten Befund zeigt, und
ordnet jedes zweite Blatt der Station als Rechnung ein, damit der Widerspruch
erreichbar ist.

2026-09-11: `Vertragspruefung` steht in der Komponentenliste des
Designsystems.

2026-10-13: **Erste Messung der Schwelle 0,9 an 21 echten Verträgen**
(Einrichtungslauf vom 2026-10-08, #939). Zeilen der ersten Übernahme: 362,
davon mit gelesenem Wert 247: klar 177 (72 %), schwach 68, ohne Aussage 2.
Vom Vermieter korrigiert: 0. Nicht klar, trotzdem unverändert übernommen: 69,
davon im Feld selbst unter 0,9: 48 (26 unter 0,8), nur wegen des
Zeilenminimums (Feld ≥ 0,9, Zeile < 0,9; ADR 0285): 20. Gegen das Papier, die
69 nicht klaren und unverändert übernommenen Werte: 65 richtig (94 %), 3
falsch, alle unter der Schwelle und trotzdem übernommen, 1 nicht prüfbar.
Unter den 177 klaren Werten ist mindestens einer sicher falsch. Bei 0,9 waren
69 von 247 Werten nicht klar, 65 davon richtig. Die 3 falschen lagen unter der
Schwelle, die Schwelle hat sie aber nicht aufgehalten. Die Stichprobe ist eine
einzige: 16 der 21 Verträge stammen aus derselben Vorlage. Schluss
(Lasse, 2026-10-10): Die Schwelle bleibt 0,9. Die Stichprobe reicht noch
nicht. Der offene Punkt zur Schwelle bleibt offen.

## Offene Punkte

2026-09-11: **Die Schwelle 0,9 ist gesetzt und nicht gemessen.** Zu bestimmen
an Sollwerten aus echten Verträgen (ADR 0037, 0042, 0083). Bis dahin steht sie
an genau einer Stelle.

2026-09-11: **Stufe 2 — das Blatt als Bild mit Rahmen, und Übernehmen.**
Braucht vom Server einen Weg zur Datei (signierte URL oder gerenderte Seiten)
und die Blöcke mit Koordinaten aus der Rohantwort (ADR 0089, Offene Punkte),
und eine Entscheidung, wie ein bestätigter Vertrag zur Wohnung findet.
2026-09-12: Erledigt. Der Server liefert alles drei (ADR 0092), die Oberfläche
zeigt das Blatt und übernimmt (ADR 0094). Der Satz „übernimmt nichts" gilt seit
dem nicht mehr; die vier Zustände, die Marken und die Schwelle bleiben.

2026-09-11: **Umlagevereinbarung und Verteilerschlüssel** fehlen im
Vorschlag (ADR 0089). Der Bildschirm zeigt sie, sobald sie kommen; die Zeilen
sind vorgesehen.

2026-09-11: **Mehrere Mieter.** Der Vorschlag nennt den Hauptmieter und die
Anzahl; der Bildschirm zeigt beides. Ob ein zweiter gleichberechtigter Mieter
eine eigene Zeile braucht, entscheidet die Stammdatenmaske.
