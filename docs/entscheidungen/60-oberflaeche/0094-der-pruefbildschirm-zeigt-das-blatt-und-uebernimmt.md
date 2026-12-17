---
id: 0094
titel: Der Prüfbildschirm zeigt das Blatt mit Rahmen und übernimmt auf einen Klick — Stufe 2
status: entschieden
datum: 2026-09-12
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
  - app/einrichtung/upload/bestaetigen/page.tsx
  - components/objektformular.tsx
  - app/anbindung/typen.ts
  - app/anbindung/client.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
  - app/anbindung/index.ts
  - docs/oberflaeche/designsystem.md
  - docs/oberflaeche/projekt.md
grundlage: []
verwandt: [0002, 0005, 0045, 0072, 0077, 0089, 0091, 0092]
geprueft: nein
---

## Kontext

Stufe 1 des Prüfbildschirms (ADR 0091) zeigt je Mietvertrag, was gelesen
wurde, und übernimmt nichts — weil der Server damals weder einen Weg zur
Datei noch die Blöcke mit Koordinaten noch eine Route hatte, die aus einem
bestätigten Vertrag ein Mietverhältnis macht. ADR 0091 nennt genau das unter
„Offene Punkte" als Stufe 2.

Mit ADR 0092 (PR #79) liegt alles drei vor: `GET /api/belege/[id]/blatt` gibt
je Seite eine signierte URL auf die abgelegte Datei; jedes `Vertragsfeld` trägt
eine `fundstelle` mit dem Kasten seines Blockes in Prozent der angezeigten
Seite und der kleinsten Wortsicherheit im ganzen Block; `POST
/api/belege/[id]/uebernahme` legt aus dem Rumpf Haus, Wohnung und
Mietverhältnis an und vermerkt `vom_nutzer_geprueft` am Blatt. Dazu
`objekt_vorschlag`: das Haus im Bestand, dessen Anschrift der Vertrag selbst
nennt. Der Server fällt kein Urteil und zieht keine Schwelle — beides bleibt
in der Oberfläche.

Entscheidungen des Projektinhabers vom 2026-09-12: Übernehmen direkt auf der
Karte je Vertrag, kein eigener Teilschritt; das Blatt links, die Werte rechts.

## Entscheidung

**Das Blatt liegt neben den Werten, mit einem Rahmen je gelesener Stelle.**
Ab Tablet-Breite zweispaltig, das Blatt bleibt beim Rollen stehen; am Handy
untereinander. Ein Rahmen ist ein Kasten in Prozent der Seite — `left: 12%` ist
eine Zuweisung, keine Rechnung (ADR 0045). Zeile und Rahmen zeigen aufeinander:
über die Zeile fahren hebt den Rahmen hervor, ein Klick auf den Rahmen die
Zeile; die Zeile nennt die Seite und blättert dorthin. **Ein Feld ohne
Fundstelle bekommt keinen Rahmen und nicht den nächstbesten**; die Zeile sagt
„keine Stelle zu zeigen".

**Ein Foto ist ein Bild, ein PDF ist der Betrachter des Browsers.** Auf ein
Bild legt die Oberfläche die Rahmen. Ein PDF zeichnet der Browser selbst, mit
eigener Leiste und eigenem Maßstab — darauf lässt sich kein Rahmen legen, ohne
die Seite selbst zu rendern, und der Server gibt ausdrücklich die Datei heraus
und kein gerendertes Bild (ADR 0092). Bei einem PDF nennt die Zeile die Seite,
der Betrachter blättert dorthin, und ein Satz unter dem Blatt sagt, warum kein
Rahmen da ist.

**„Am Blatt nachsehen" entscheidet sich am Block, nicht am Wort.** Gibt es eine
Fundstelle, zählt für die Marke das Minimum aus der Sicherheit des Feldes und
der des ganzen Blockes. Korrigiert wird je Block: wer den Betrag abtippt, tippt
die Zeile ab, und ein sauber gelesener Betrag in einer verlesenen Beschriftung
ist mitzutippen. Die Schwelle bleibt `SCHWELLE_KLAR` an ihrer einen Stelle
(ADR 0091).

**Übernehmen steht auf der Karte, unter den Werten.** Was ein Vertrag nicht
nennt, fragt die Software; alles Übrige kommt aus dem Vorschlag, vorbelegt und
berichtigbar — der Server nimmt, was der Vermieter schickt, nicht, was er
gelesen hat (ADR 0092). Gefragt wird:

- **Das Haus.** Vorgeschlagen ist `objekt_vorschlag`, mit dem Grund (Straße
  und Hausnummer, oder dazu die Postleitzahl). Wählbar ist jedes vorhandene
  Haus oder „ein neues Haus" mit der Anschrift aus dem Vertrag.
- **Bei einem neuen Haus** die drei Dinge, die kein Vertrag nennt und die
  Abrechnung braucht: Heizungsart, Wirtschaftsjahr, Verbrauchsanteil — dazu
  die Gesamtfläche, die im Schema Pflicht ist und keinen Vorgabewert hat
  (vorbelegt mit der Wohnfläche aus dem Vertrag, wenn es eine gibt).
- **Die Wohnung:** neu mit Lage und Fläche aus dem Vertrag, oder eine
  vorhandene des gewählten Hauses. Für die Wohnung gibt es keinen Vorschlag
  (ADR 0092).

Das Mietverhältnis entsteht aus den gelesenen Feldern: Hauptmieter, Beginn,
Ende, die Kaltmiete **als Stufe ab Vertragsbeginn** und nicht als nackter
Betrag (Issue #44, ADR 0077), Vorauszahlungen und Personen als je eine Stufe ab
Beginn, Kaution. Ein Knopf „Übernehmen und anlegen"; die Antwort des Servers
wird als Satz gezeigt, und die Karte trägt danach „Übernommen" ohne Formular.
Fehlt etwas, nennt die Oberfläche es vor dem Abschicken, und der Server nennt
danach alle Mängel auf einmal — `ApiFehler` trägt sie jetzt als Liste.

**Der Schritt „Häuser" zeigt das Übernommene als bestehend.** Er lädt den
Bestand, wie er es seit dem 2026-09-07 tut; wer nicht übernommen hat, legt dort
von Hand an. Beides führt zum selben Ergebnis.

**Die Oberfläche kopiert und rechnet nicht.** Hundertstel zu Metern und „70"
zu 0,7 sind Schreibweisen, keine Rechnung; Summen, Anteile und Stufen bildet
allein der Server.

**Der Satz „übernimmt nichts" aus ADR 0091 gilt nicht mehr.** Alles Übrige aus
0091 — der eigene Teilschritt, die vier Lesezustände, die Marken, die Schwelle
— bleibt.

## Begründung

Auf der Karte statt in einem eigenen Teilschritt, weil der Vermieter an genau
einer Stelle prüft und bestätigt: Blatt, Werte und Knopf im selben Blick. Ein
Schritt danach hieße, sich zu merken, was man eben gesehen hat. Und die
Entscheidung, ob ein Vertrag zu einem vorhandenen Haus gehört, fällt am
leichtesten neben der Anschrift, die er nennt.

Zweispaltig, weil ein Rahmen nur nützt, wenn Wert und Stelle zugleich zu sehen
sind. Ein Blatt in einem Aufklapper unter den Werten wäre ein zweiter Blick
statt eines Vergleichs.

Kein Rahmen auf einem PDF, weil ein falsch liegender Rahmen schlimmer ist als
keiner: er behauptet eine Stelle. Die Seite selbst zu rendern hieße eine
Bibliothek dafür — verboten nach ADR 0005 — oder gerenderte Seiten vom Server,
die ADR 0092 verworfen hat. Die Seite zu nennen ist das Ehrliche, was ohne
beides geht.

Der Block statt des Wortes für „am Blatt nachsehen", weil ADR 0092 das
ausdrücklich so vorsieht („die Zahl, an der sich am Blatt nachsehen
entscheidet") und weil die Korrektur je Zeile passiert. Das Minimum aus beiden,
damit die Marke nie milder wird, als Stufe 1 sie zeigte.

Die Kaltmiete als Stufe, weil ein nackter `kaltmiete_cent` die Mietgeschichte
einebnet (Issue #44) — der Server kann nicht heilen, was ihm undatiert
geschickt wird.

Gesamtfläche und die drei Angaben zum Haus werden gefragt und nicht erraten,
weil der Server sie verlangt und sie im Vertrag nicht stehen. Ein Vorgabewert,
den niemand gesehen hat, sähe aus wie eine Entscheidung.

## Verworfene Alternativen

**Ein eigener Teilschritt „Übernehmen".** Trennt Prüfen und Bestätigen, die
zusammengehören; der Vermieter müsste sich merken, was er eben verglichen hat.

**Das Blatt in einem Aufklapper unter den Werten.** Kein Vergleich, nur ein
Nachsehen; der Rahmen verlöre seinen Zweck.

**PDF-Seiten mit `pdfjs-dist` rendern.** Eine Abhängigkeit für eine Anzeige —
ADR 0005 lässt keine dazukommen, und der Server hat gerenderte Seiten
verworfen.

**Rahmen ungefähr auf den PDF-Betrachter legen.** Ein Rahmen, der neben der
Stelle liegt, ist eine falsche Aussage. Lieber keiner.

**Vorbelegen der Formulare in „Häuser" und „Mieter" statt einer Übernahme.**
Zwei Seiten, zwei Bestätigungen, und der Beleg wüsste nicht, dass etwas aus ihm
entstanden ist — `vom_nutzer_geprueft` und `mietverhaeltnis.beleg_id` blieben
leer.

**Den Ist-Zustand im Mock als echtes Bild ablegen.** Der Browserspeicher trägt
kein Foto; das Beispielblatt ist als SVG gezeichnet, und seine Zeilen sind die
einzige Quelle für Text und Kasten zugleich.

## Folgen

2026-09-12: `Vertragsfeld` trägt `fundstelle`, `Vertragsvorschlag` trägt
`objekt_vorschlag`; neu `Fundstelle`, `Kastenanteil`, `Objektvorschlag`,
`Blattseite`, `Blattansicht`, `Uebernahmeeingabe`, `Uebernommen` — übersetzt
aus `lib/server/blatt.ts`, `lib/server/uebernahme.ts` und
`lib/beleg/bloecke.ts`. `vertragsblatt` und `vertragUebernehmen` stehen in
`ANGEBUNDEN`, im selben Bündel wie `vertragsvorschlag`.

2026-09-12: `ApiFehler` trägt `maengel`, und `ruf()` in `http.ts` reicht sie
aus `MaengelGefunden` durch. Vorher stand am Bildschirm nur der Obersatz.

2026-09-12: `lesezustand()` nimmt das Minimum aus Feld- und Blocksicherheit.
Ein Feld ohne Fundstelle wird bewertet wie in Stufe 1.

2026-09-20: **„Signierte URL auf die abgelegte Datei, kein gerendertes Bild"
gilt für die Formate, die der Browser zeigt.** Für HEIC, HEIF und TIFF nennt
die Blattansicht eine Anzeigefassung als JPEG, die der Server neben dem
Original ablegt — sonst sah der Vermieter mit iPhone-Fotos in Chrome gar
nichts (Issue #221). Das Original bleibt das, was gelesen wird. → ADR 0138

2026-09-12: Der Mock zeichnet ein dreiseitiges Beispielblatt — als SVG je
Seite, wenn ein Bild abgelegt wurde, als von Hand gebautes dreiseitiges PDF,
wenn ein PDF abgelegt wurde; die Zeilen darauf sind die eine Quelle für Text
und Kasten. So lässt sich die Probe mit dem PDF-Betrachter im Mock ansehen.
Er legt bei
`vertragUebernehmen` an wie der Server, nennt dieselben Mängel und setzt
`vom_nutzer_geprueft`. `anteil()` aus `objektformular.tsx` ist ausgeführt.

2026-09-12: Die Einleitung der Prüfen-Seite und die Hinweise in „Häuser" und
„Bestätigen" sagen, dass ein Haus aus dem Übernehmen kommt oder von Hand.

2026-09-12: In ADR 0091 ist der offene Punkt „Stufe 2" abgehakt.

2026-09-12, abends: **Der Absatz „ein PDF ist der Betrachter des Browsers"
oben ist ausgesetzt, bevor er je galt.** Noch am selben Tag wollte der
Projektinhaber sehen, wie genau Rahmen im PDF-Betrachter liegen, bevor er
entscheidet — ansehen vor umbauen. Die Oberfläche legt die Rahmen seither
auch auf ein PDF: die Seite mit `view=Fit` und ohne Leiste in einem Kasten mit
dem Seitenverhältnis der Seite, die Rahmen darauf, und ein Satz darunter, dass
sie nur ungefähr sitzen. Das ist eine Probe, keine Endfassung; der offene Punkt
unten nennt die zwei Ausgänge. Die verworfene Alternative „Rahmen ungefähr auf
den PDF-Betrachter legen" ist damit genau das, was probiert wird — der Grund
dort (ein falscher Rahmen behauptet etwas) bleibt richtig und ist der Grund
für den Satz darunter.

2026-09-18: **Zwei Sätze oben gelten nicht mehr** — „das Blatt links, die Werte
rechts" als Größenverhältnis und „Übernehmen steht auf der Karte, unter den
Werten". ADR 0117 legt sie neu: die Prüfseite ist breit, das Blatt ist die
breitere Spalte, und Prüfen und Übernehmen sind eine Liste, in der jede gelesene
Zeile ihr Feld trägt. Der Grund ist der Satz von hier: „vorbelegt und
berichtigbar" galt nur für einen Teil der Werte. Alles Übrige aus dieser
Entscheidung bleibt.

## Offene Punkte

2026-09-12: **Auf einem PDF liegen die Rahmen nur ungefähr — eine Probe.**
Der Projektinhaber sieht sich an, wie genau der Betrachter des Browsers die
Seite in den Kasten legt. Sitzen die Rahmen daneben, braucht es gerenderte
Seitenbilder vom Server (ADR 0092 hat sie verworfen, könnte sie wieder
aufnehmen) — oder die Rahmen fallen auf PDFs weg, und die Zeile nennt nur die
Seite. Zu entscheiden nach der Probe, zu messen am Bestand, wie oft Verträge
als PDF kommen.

2026-09-12: **Die Übernahme lässt sich nicht zurücknehmen.** ADR 0092 nennt
den fehlenden Weg; die Oberfläche zeigt nach der Übernahme „Übernommen" ohne
Knopf und verweist auf „Häuser" und „Mieter".

2026-09-12: **Ein Hauptmieter, keine Umlagevereinbarung, kein
Verteilerschlüssel.** Die offenen Punkte aus ADR 0089 und 0092 bleiben; die
Übernahme legt an, was die Stammdatenmaske führt.

2026-09-12: **Eine Mietanpassung wird gezeigt, nicht übernommen.** Der Server
hat dafür keinen Vorschlags-Endpunkt (bestellt in Issue #47); die Karte sagt,
dass die Stufe in „Mieter" einzutragen ist.

2026-09-12: **Die Zahl der Rahmen ist nicht gemessen** (ADR 0092). Zeigt sich,
dass viele Felder ohne Fundstelle bleiben, ist „keine Stelle zu zeigen" die
häufigste Zeile — dann wäre zu fragen, ob die Brücke Feld → Block zu streng
ist.
