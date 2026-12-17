# Alle Texte der Einrichtung (Onboarding)

Stand: 2026-09-19, Zweig `infotexte-reinfassung` (nach der Reinfassung der Info- und Hilfetexte). Jede Zeile nennt, **wo** der Text steht, den **Wortlaut** und die **Quelle** (Datei, Zeile).

Reihenfolge wie im Ablauf: Rahmen → Konto → Profil → Objekt, darin der Upload mit 8 Teilschritten (ADR 0139) → Mieter → Abschluss → Fertig. Die Anmeldeseite steht am Ende, weil sie nur der Einstieg für Bestandsnutzer ist.

Platzhalter in geschweiften Klammern (`{Objekt}`, `{n}`) werden zur Laufzeit gefüllt.

---

## 0. Rahmen, der auf jeder Seite steht

Quelle: `components/seitenrahmen.tsx`, `components/fortschritt.tsx`, `components/feld.tsx`

- **Wortmarke oben links (Kopfzeile, Versalien):** „Nebenkostenabrechnung" — seitenrahmen.tsx Z. 59
- **Fortschrittsleiste, Beschriftung für Vorlesehilfen:** „Fortschritt der Einrichtung" — seitenrahmen.tsx Z. 70
- **Fortschrittsleiste, die fünf Schritte:** „Konto" · „Profil" · „Objekt" · „Mieter" · „Abschluss" — fortschritt.tsx Z. 51–64
- **Fortschrittsleiste, unsichtbarer Zusatz am aktuellen Schritt:** „(aktueller Schritt)" — fortschritt.tsx Z. 140
- **Legende über Formularen:** „* Pflichtfeld" — feld.tsx Z. 58
- **Info-Knopf neben einer Feldbeschriftung (Vorlesetext):** „Wozu dient {Beschriftung}?" — feld.tsx Z. 227, Z. 328
- **Info-Knopf neben einer Gruppenüberschrift (Vorlesetext):** „Was bedeutet {Titel}?" — feld.tsx Z. 378
- **Auge-Knopf im Passwortfeld (Vorlesetext):** „Passwort anzeigen" — feld.tsx Z. 125
- **Fußzeile, linker Knopf auf fast jeder Seite:** „Zurück"
- **Fußzeile, stiller Verweis neben „Zurück" (ab Schritt 2):** „Später weitermachen" — seitenrahmen.tsx, Funktion `Fusszeile`
- **Hinweis beim Wiedereinstieg (einmal, auf der Seite, an der es weitergeht), Titel/Text:** „Weiter, wo Sie aufgehört haben" / „Ihr Stand ist gespeichert. Es geht an dieser Stelle weiter." — seitenrahmen.tsx, Funktion `Seitenrahmen`
- **Allgemeiner Fehlertext, wenn der Server etwas Unerwartetes meldet (auf fast jeder Seite):** „Unerwarteter Fehler."

Die Seite hinter „Später weitermachen" (`app/einrichtung/spaeter/page.tsx`):

- **Kleine grüne Zeile:** „Ihr Stand ist gespeichert" — Z. 51
- **Überschrift (H1):** „Bis später" — Z. 53
- **Text:** „Sie können dieses Fenster jetzt schließen. Wenn Sie sich das nächste Mal anmelden, geht es genau dort weiter, wo Sie aufgehört haben." — Z. 55–56
- **Knopf:** „Weitermachen" — Z. 60

---

## 1. Schritt „Konto" – Konto erstellen

Quelle: `app/einrichtung/konto/page.tsx`

- **Überschrift (H1):** „Konto erstellen" — Z. 139
- **Einleitung unter der Überschrift:** „Mit Ihrer E-Mail-Adresse und einem Passwort beginnt die Einrichtung. Danach laden Sie Ihre ersten Belege hoch." — Z. 140
- **Feld 1, Beschriftung:** „E-Mail-Adresse" (Pflicht) — Z. 154
- **Feld 1, Platzhalter:** „name@beispiel.de" — Z. 160
- **Feld 2, Beschriftung:** „Passwort" (Pflicht) — Z. 168
- **Feld 2, Hilfetext** (steht von Anfang an da, nicht erst im Fehlerfall): „Mindestens 10 Zeichen." — sobald zehn Zeichen stehen, grün mit Haken
- **Hauptknopf:** „Konto erstellen und fortfahren" — immer Navy, nie gesperrt
- **Satz unter dem Knopf** (seit dem 2026-09-22 statt zweier Häkchen, ADR 0160): „Mit dem Klick akzeptieren Sie die Allgemeinen Geschäftsbedingungen und bestätigen, die Datenschutzhinweise gelesen zu haben." (beide Verweise stehen im Satz)
- **Hauptknopf während des Speicherns:** „Konto wird erstellt …" — Z. 257
- **Satz unter dem Knopf:** „Bereits registriert? Anmelden" (Anmelden ist ein Link) — Z. 270–271

Fehlertexte (erscheinen unter dem jeweiligen Feld, erst nach Verlassen des Feldes oder nach dem Drücken):

- **E-Mail leer:** „Die E-Mail-Adresse fehlt." — Z. 75
- **E-Mail ungültig:** „Eine E-Mail-Adresse hat die Form name@beispiel.de." — Z. 77
- **Passwort leer:** „Das Passwort fehlt." — Z. 81
- **Passwort zu kurz:** „Mindestens 10 Zeichen." — Z. 83
**Die beiden Einwilligungsfehler gibt es nicht mehr** („Bitte akzeptieren Sie
  die AGB …", „Bitte willigen Sie in die Datenverarbeitung ein …", Wortlaut des
  Projektinhabers vom 2026-09-19). Mit den Häkchen ist auch ihr Anlass
  entfallen — ADR 0160.

---

## 2. Schritt „Profil" – Persönliche Angaben

Quelle: `app/einrichtung/profil/page.tsx` (Rahmen und Fußzeile) und
`components/profilformular.tsx` (die Felder — seit ADR 0132 derselbe Baustein
wie unter „Einstellungen", Abschnitt „Ihre Angaben")

- **Überschrift (H1):** „Persönliche Angaben" — page.tsx Z. 113
- **Legende:** „* Pflichtfeld" — page.tsx Z. 124
- **Feld:** „Vorname" (Pflicht), Platzhalter „Maria" — Z. 179, 183
- **Feld:** „Nachname" (Pflicht), Platzhalter „Musterfrau" — Z. 189, 193
- **Feld:** „Telefonnummer", Platzhalter „+49 170 1234567" — Z. 201, 206 — **nur unter „Einstellungen"**, in der Einrichtung entfällt es (ADR 0162)
- **Info-Text zur Telefonnummer (hinter dem i-Knopf):** „Dieses Feld ist freiwillig. Wenn Sie möchten, informieren wir Sie später per SMS über wichtige Schritte, etwa wenn eine Abrechnung zur Prüfung bereitliegt. Ohne Ihre Zustimmung geschieht das nicht." — Z. 209 — **nur unter „Einstellungen"**, in der Einrichtung entfällt es (ADR 0162)
- **Feld:** „Weitere E-Mail-Adresse", Platzhalter „verwaltung@beispiel.de" — Z. 214, 218 — **nur unter „Einstellungen"**, in der Einrichtung entfällt es (ADR 0162)
- **Info-Text dazu:** „Eine zweite Adresse neben der, mit der Sie sich anmelden. Über sie kann die Verwaltung laufen, etwa wenn eine Hausverwaltung, ein Angehöriger oder Ihr Steuerberater mitlesen soll. Diese Angabe ist freiwillig und jederzeit änderbar." — Z. 221
- **Auswahlgruppe, Beschriftung:** „Rechtsform" — Z. 224
- **Auswahl 1:** „Privatperson", Untertitel „Einzeleigentümer" — Z. 231–232
- **Auswahl 2:** „Gesellschaft", Untertitel „GbR, GmbH, WEG" — Z. 240–241

Nur bei „Gesellschaft":

- **Abschnittsüberschrift:** „Angaben zur Gesellschaft" — Z. 250
- **Info-Text zum Abschnitt:** „Unter diesem Namen erscheint die Gesellschaft auf jeder Abrechnung. Er muss mit dem Namen im Mietvertrag übereinstimmen. Ihre eigenen Angaben bleiben als Ansprechpartner gespeichert. An den Mieter geht die Abrechnung im Namen der Gesellschaft." — Z. 251
- **Feld:** „Name der Gesellschaft" (Pflicht), Platzhalter „Musterfrau Immobilien GbR" — Z. 255, 259
- **Liste:** „Rechtsform der Gesellschaft" — Z. 267
- **Listeneinträge:** „GbR (nicht eingetragen)" · „eGbR (im Gesellschaftsregister eingetragen)" · „Erbengemeinschaft" · „WEG – Wohnungseigentümergemeinschaft" · „GmbH" · „GmbH & Co. KG" · „UG (haftungsbeschränkt)" · „AG" · „Andere Rechtsform" — Z. 66–74
- **Feld (nur bei eingetragenen Formen):** „Registernummer", Platzhalter „HRB 12345" — Z. 279, 281
- **Info-Text dazu:** „{Registerhinweis}. Die Nummer steht in Ihrem Registerauszug." — Z. 284
- **Die Registerhinweise je Form:** „Gesellschaftsregister, z. B. GsR 1234" (eGbR) · „Handelsregister, z. B. HRB 12345" (GmbH, UG, AG) · „Handelsregister, z. B. HRA 12345" (GmbH & Co. KG) · „Register, falls Ihre Form eines führt" (Andere) — `app/anbindung/typen.ts` Z. 103–108

Adresse:

- **Abschnittsüberschrift:** „Ihre Anschrift" (Privatperson) bzw. „Anschrift der Gesellschaft" (Gesellschaft)
- **Info-Text (in beiden Fällen):** „Sie steht im Kopf jeder Abrechnung, die Sie versenden."
- **Felder und Platzhalter, alle vier Pflicht:** „Straße *" / „Musterstraße" · „Hausnummer *" / „z. B. 12" · „PLZ *" / „z. B. 12345" · „Ort *" / „Musterstadt" — Z. 297–326. Der Stern steht seit dem 2026-09-22; der Server verlangt die vier seit jeher (`lib/server/profil.ts`, `maengel()`).
- **Fußzeile:** „Zurück" · „Weiter zu den Mietverträgen" · beim Speichern „Wird gespeichert …" — page.tsx Z. 144, 147

---

## 3. Die Entscheidung über den Upload — keine eigene Seite mehr

`app/einrichtung/upload/page.tsx` trägt seit dem 2026-09-20 keinen Text mehr,
sondern leitet auf `/einrichtung/upload/mietvertraege` weiter (ADR 0140). Die
Frage steht dort, wo auch gehandelt wird; ihre Texte sind unten unter 3.1
aufgeführt.

---

## 3a. Gemeinsame Bausteine aller Upload-Teilschritte

Quelle: `components/upload.tsx`

Teilschritt-Zeile (unter der Überschrift, nur im Upload):

- **Beschriftung für Vorlesehilfen:** „Schritte des Uploads" — Z. 108
- **Die acht Teilschritte:** „Mietverträge" · „Prüfen" · „Objekte" · „Abrechnung" · „Übernehmen" · „Umlage" · „Rechnungen" · „Bestätigen" — Z. 50–65
- **Unsichtbarer Zusatz beim grünen Haken:** „{n} Datei hochgeladen:" / „{n} Dateien hochgeladen:" — Z. 121

Ablagefläche (Drag-and-drop-Kasten):

- **Beschriftung und Hilfetext:** kommen von der jeweiligen Seite (siehe dort)
- **Absage je Datei, wenn sie in diesem Schritt nicht liegen darf:** „Nicht abgelegt. " + Text vom Server — Z. 352
- **Absage, wenn das Hochladen scheitert:** „{Dateiname} konnte nicht gelesen werden." — Z. 229
- **Absage beim Entfernen:** „Die Datei konnte nicht entfernt werden." — Z. 248
- **Dateizeile:** der vom Server gebildete Name, z. B. „Mietvertrag – Grünleswiesen 21 – 1. OG", vor dem Lesen „Dokument 1" (ADR 0113, seit 2026-09-20 statt des Dateinamens)
- **Kreuz-Knopf je Datei (Vorlesetext):** „{Name} entfernen"
- **Zeile während des Hochladens:** „wird hochgeladen …" — Z. 404

Laden und Abschicken:

- **Wenn Unterlagen nicht geladen werden konnten (Hinweis-Kasten, Titel „Unterlagen" auf jeder Seite):** „Die Unterlagen konnten nicht geladen werden." — Z. 462, 482
- **Wenn ein Schritt nicht abgeschickt werden konnte:** „Der Schritt konnte nicht abgeschickt werden." — Z. 527
- **Wenn eine Datei nicht lesbar war und der Server keinen Text schickt:** „Eine Datei konnte nicht gelesen werden." — Z. 541
- **Weiter-Knopf, solange es läuft:** „Wird abgeschickt …" bzw. „Wird gelesen … {fertig} von {gesamt}" — Z. 551–552

Wartebildschirm (ersetzt die Karte, während gelesen wird):

- **Hauptsatz:** „Ihre Verträge werden gelesen" / „Ihre Abrechnungen werden gelesen" / „Ihre Rechnungen werden gelesen" — Z. 593 (das Wort kommt von der Seite)
- **Hauptsatz ohne Dateien:** „Wird abgeschickt" — Z. 593
- **Zähler:** „{fertig} von {gesamt}" — Z. 597
- **Satz darunter:** „Das kann einen Moment dauern. Bitte nicht schließen."

Leseprobleme (rote Meldung unter der Ablagefläche):

- **Nachsatz unter den Server-Meldungen:** „Die übrigen Dateien sind gelesen. „Weiter" versucht nur diese noch einmal." — Z. 619

---

## 3.1 Upload-Teilschritt „Mietverträge"

Quelle: `app/einrichtung/upload/mietvertraege/page.tsx`

- **Überschrift (H1):** „Mietverträge" — Z. 70
- **Fehler-Hinweis, Titel:** „Unterlagen" — Z. 75
- **Info-Knopf neben der Überschrift**, Beschriftung für Vorlesehilfen: „Was ist hier zu tun?" · Text: „Aus Ihren Unterlagen entstehen Objekt, Einheiten und Mietverhältnisse, ohne dass Sie etwas abtippen müssen. Jede gelesene Angabe legen wir Ihnen zur Prüfung vor, bevor sie gespeichert wird."
- **Aufruf in der Ablagefläche** (nur solange keine Datei liegt): „Meine Verträge hochladen"
- **Ablagefläche, Beschriftung:** keine, solange nichts liegt; sobald eine Datei liegt „Mietverträge hierher ziehen oder auswählen"
- **Ablagefläche, Hilfetext:** „Mehrere Dateien auf einmal sind möglich."
- **Der zweite Weg, Textknopf unter der Fläche:** „Nein, ich will lieber selbst eingeben"
- **Wartebildschirm, Wort:** „Verträge" — Z. 84
- **Fußzeile:** „Zurück" (ins Profil) · „Weiter zu den Objekten" (keine Datei) bzw. „Weiter zum Prüfen"

---

## 3.2 Upload-Teilschritt „Prüfen" – Aus den Verträgen gelesen

Quelle: `app/einrichtung/upload/mietvertraege/pruefen/page.tsx`

- **Überschrift (H1):** „Aus den Verträgen gelesen" — Z. 92
- **Stand am Ende der Seite, vor der Fußzeile (seit dem 2026-09-20 unten, nicht mehr oben):**
  - alle lesbaren Verträge übernommen — **Titel:** „Der Vertrag ist übernommen" / „Alle Verträge sind übernommen" · Text: „{Ein Mietverhältnis | n Mietverhältnisse} in {einem Objekt | n Objekten} angelegt. Damit ist dieser Schritt fertig. Weiter geht es mit den Objekten: dort sehen Sie den Bestand, wie er jetzt dasteht." — Z. 143–147
  - sonst — **Titel:** „Ein Vertrag übernommen" / „{n} Verträge übernommen" · Text: „Ein Vertrag wartet noch oben auf der Seite." / „{n} Verträge warten noch oben auf der Seite." — Z. 150–152
- **Ladetext:** „Verträge werden geladen …" — Z. 117
- **Hinweis ohne Datei, Titel:** „Kein Vertrag hochgeladen" — Z. 119
- **Hinweis ohne Datei, Text:** „Im Schritt „Mietverträge" liegt keine Datei. Sie können zurückgehen und eine ablegen, oder ohne Vertrag weiter zu den Objekten." — Z. 120–121
- **Wenn der Vorschlag nicht geladen werden konnte:** „Der Vorschlag konnte nicht geladen werden." — Z. 46
- **Fußzeile:** „Zurück" · „Weiter zu den Objekten" — Z. 138, 141

### Die Karte je Vertrag

Quelle: `components/pruefbildschirm.tsx`

- **Kartentitel:** Dateiname, Fallback „Vertrag" — Z. 687
- **Rechts daneben:** „{n} Seite" / „{n} Seiten" — Z. 714

Einordnung im Kopf der Karte (je nach Lage genau eine):

- **Übernommen (die Karte ist dann zusammengefaltet, seit dem 2026-09-20):** Statusmarke „übernommen" — Z. 809 · **Titel:** „Übernommen" · Text: „Objekt {Straße Nr} (neu), Einheit {Bezeichnung} (neu) und ein Mietverhältnis für {Hauptmieter} ab dem {Datum} sind angelegt. Änderungen nehmen Sie in „Objekte" und „Mieter" vor." — Z. 811–817 · Textknopf: „Mietvertrag und gelesene Angaben ansehen" — Z. 819; aufgeklappt oben rechts „Zusammenfassung" — Z. 163
- **Titel:** „Noch nicht gelesen" · Text: „Gelesen wird, sobald Sie den Schritt „Mietverträge" abgeschickt haben." — Z. 154–155
- **Titel:** „Der Mietvertrag konnte nicht gelesen werden" · Text: kommt vom Server — Z. 179
- **Titel:** „Nicht lesbar" · Text: „Aus dieser Aufnahme war nichts zu lesen. Bitte fotografieren Sie die Seite noch einmal, möglichst gerade von oben und bei besserem Licht. Legen Sie die Datei danach erneut ab." — Z. 168–171
- **Titel:** „Gelesen als Mietanpassung" · Text: „Ein Schreiben, das Miete oder Vorauszahlung ab einem Stichtag ändert. Es gehört zu einem bestehenden Mietverhältnis. Öffnen Sie es nach der Einrichtung unter „Belege" — dort wird es angewendet." — Z. 176–181 (seit #155 hat die Mietanpassung ihren Bildschirm unter Belege)
- **Titel:** „Ist das wirklich ein Mietvertrag?" · Text: „Hochgeladen unter „Mietvertrag", gelesen als {Dokumentart}. Entweder liegt die Datei im falschen Schritt, oder die Einordnung stimmt nicht. Als {Dokumentart} finden Sie sie unter „Belege"." — Z. 190–194
- **Titel:** „Vorschlag nicht abrufbar" · Text: kommt vom Server — Z. 200
- **Titel:** „Mit Vorsicht" · Text: „Die Datei wurde als Mietvertrag gelesen, eine zweite Prüfung widerspricht dem. Die Angaben unten können trotzdem stimmen. Bitte sehen Sie im Mietvertrag nach." — Z. 801–803

**Über der Feldliste, seit ADR 0165 (genau einer):**

- **Alles gelesen:** „Alle {n} Angaben gefunden" · „Bitte einmal überfliegen, dann übernehmen."
- **Teilweise gelesen:** „{gefunden} von {n} Angaben gefunden" · „Nur noch {m} Angaben fehlen. Sie stehen unten mit der Marke „nicht gefunden"."
- **Nichts gelesen:** „Aus diesem Vertrag ließ sich nichts lesen" · „Keine der {n} Angaben war zu finden. Meist fehlen die ersten Seiten: Mieter, Anschrift und Miete stehen vorne, die hinteren Seiten tragen die Hausordnung und die Schlussbestimmungen." · „Laden Sie die ersten Seiten nach — das ist schneller, als {n} Felder von Hand zu füllen."

**Abschnitt „Weitere Angaben (optional)", seit ADR 0165:** IBAN, E-Mail und
Telefon des Mieters. Er erscheint nur, wenn mindestens eines davon gelesen
wurde; eine nicht gelesene freiwillige Angabe wird gar nicht gezeigt.

**Fußzeile der Karte:** „Übernehmen und anlegen" · während „Wird angelegt …".
Nie gesperrt (ADR 0160); was fehlt, steht darüber im Kasten „Es fehlt noch
etwas" — erst nach dem ersten Druck.

Rechte Spalte, Abschnitt 1:

- **Abschnittsüberschrift:** „Aus dem Vertrag gelesen" — Z. 505
- **Die Zeilen (Beschriftungen):** „Vermieter" · „Anschrift" · „Lage der Einheit" · „Zimmer" · „Wohnfläche" · „Nutzung" · „Mietbeginn" · „Mietende" · „Kaltmiete je Monat" · „Kaution" · „Vorauszahlung Betriebskosten" · „Vorauszahlung Heizkosten" · „Hauptmieter" · „Mieter laut Vertrag" · „Personen bei Einzug" · „IBAN des Mieters" · „E-Mail des Mieters" · „Telefon des Mieters" — Z. 123–147. „Etage" ist am 2026-09-20 weggefallen: die Lage der Einheit trägt das Geschoss bereits (Issue #217).
- **Schalter unter der Vorauszahlung Betriebskosten:** „Betriebs- und Heizkosten in einem Betrag" — eingeschaltet heißt die Zeile darüber „Vorauszahlung Betriebs- und Heizkosten", und die Zeile „Vorauszahlung Heizkosten" fällt weg (Issue #215).
- **Unter Zeilen ohne Eingabefeld (Vermieter, Mieter laut Vertrag):** „Diese Angabe wird gelesen, aber noch nicht übernommen." — Z. 89. IBAN, E-Mail und Telefon haben seit dem 2026-09-20 ein Eingabefeld und tragen den Satz nicht mehr (Issue #163).
- **Wenn ein Wert nicht gelesen wurde:** nur die Marke „nicht gefunden" (der Satz ist mit ADR 0165 entfallen) — Z. 525, 772
- **Anschrift, wenn ein vorhandenes Objekt gewählt ist:** „Übernommen wird die Anschrift des gewählten Objekts." — Z. 453
- **Warnung bei „Ein neues Objekt" an einer belegten Anschrift** (seit dem 2026-09-21, ADR 0147). Titel: „An dieser Anschrift steht bereits ein Objekt" · Text: „Es heißt „{Name}". Zwei Gebäude an einer Anschrift gibt es — Vorderhaus und Hinterhaus. Ist dies das zweite, setzen Sie das Häkchen. Sonst wählen Sie oben „Ein vorhandenes Objekt"." · Häkchen: „Das ist ein zweites Gebäude an derselben Anschrift", leer vorbelegt · in der Liste „Was noch fehlt": „An dieser Anschrift steht bereits „{Name}". Bitte unten bestätigen oder das vorhandene Objekt wählen."
- **Wenn die Postleitzahl aus dem Ort ergänzt wurde:** „Die Postleitzahl ist aus dem Ort ergänzt, nicht aus dem Vertrag gelesen. Bitte prüfen Sie sie."
- **Anschrift-Felder (neues Objekt):** „Straße" · „Hausnummer" · „Postleitzahl" · „Ort" (alle Pflicht) — Z. 461–466
- **Hauptmieter-Felder:** „Vorname" · „Nachname" (Pflicht) — Z. 473–474
- **Nutzung, Listeneinträge:** „Wohnen" · „Gewerbe" — Z. 238
- **Abschnittsüberschrift nach der Übernahme (nur lesen):** „Gelesene Angaben" — Z. 758

Rechte Spalte, Abschnitt 2:

- **Abschnittsüberschrift:** „Was der Vertrag nicht nennt" — Z. 547
- **Auswahlgruppe:** „Zu welchem Objekt gehört die Einheit?" — Z. 549
- **Hilfetext dazu, je nach Lage:** „Vorgeschlagen, weil der Vertrag Straße, Hausnummer und Postleitzahl dieses Objekts nennt." / „… Straße und Hausnummer dieses Objekts nennt." / „Keines Ihrer Objekte trägt die Anschrift aus dem Vertrag." / „Sie haben noch kein Objekt angelegt. Es wird neu erstellt." — Z. 552–555
- **Auswahl 1:** „Ein vorhandenes Objekt", Untertitel: Anschrift des vorgeschlagenen Objekts — Z. 561
- **Auswahl 2:** „Ein neues Objekt", Untertitel „Mit der Anschrift von oben" — Z. 563
- **Liste (vorhandenes Objekt):** „Objekt"; Eintrag ohne Bestand „Kein Objekt im Bestand" — Z. 569, 571
- **Bei „Ein neues Objekt", seit ADR 0166:** „Das Objekt entsteht mit der Anschrift von oben. Heizung und Abrechnungsjahr fragen wir im Schritt „Objekte" — einmal je Objekt." Heizungsart, Verbrauchsanteil und Wirtschaftsjahr werden hier nicht mehr gefragt; die Eigentümergemeinschaft bleibt (ADR 0149).
- **Unter dem Kästchen zur Eigentümergemeinschaft, wenn angehakt, seit ADR 0183:** „Die Miteigentumsanteile tragen Sie später am Objekt ein, aus der Teilungserklärung oder der Abrechnung Ihres Verwalters." Das Feld „Miteigentumsanteile insgesamt" steht hier nicht mehr (Issue #349).
- **Am Fuß jeder Karte, solange nicht übernommen, seit ADR 0185:** Textknopf „Diese Datei entfernen"; danach „Die Datei und was aus ihr gelesen wurde, gehen verloren." mit „Wirklich entfernen" · „Doch nicht" — `components/blatt-entfernen.tsx`. Dasselbe auf der Prüfseite der Abrechnungen.
- **In beiden Erfolgsmeldungen nach der Übernahme, seit ADR 0185:** stiller Knopf „Weitere Mietverträge hochladen" (Issue #352).
- **Kontrollkästchen:** „Warmwasser kommt aus derselben Anlage" — Z. 591
- **Auswahlgruppe:** „Und die Einheit?" — Z. 610
- **Auswahl 1:** „Neu anlegen", Untertitel „Mit Lage und Fläche von oben" — Z. 612
- **Auswahl 2:** „Eine vorhandene Einheit", Untertitel (bei neuem Objekt) „In einem neuen Objekt gibt es noch keine." — Z. 614
- **Liste:** „Einheit"; erster Eintrag „Einheit wählen" / „Dieses Objekt hat noch keine Einheit" / „Zuerst ein vorhandenes Objekt wählen" — Z. 620–622

Zusammenfassung und Knopf:

- **Grauer Kasten:** „Angelegt wird ein Mietverhältnis für **{Name}** ab dem {Datum}, Kaltmiete {Betrag} je Monat." — Z. 635–637
- **Was noch fehlt (Liste im Kasten):** „Der Mietbeginn fehlt. Ohne ihn entsteht kein Mietverhältnis — bitte oben eintragen." · „Vor- oder Nachname des Hauptmieters fehlt — bitte oben eintragen." · „Bitte ein Objekt wählen." · „Die Anschrift des neuen Objekts ist unvollständig." · „Die Einheit braucht eine Bezeichnung." · „Bitte eine Einheit wählen." — Z. 360–365
- **Fehler-Hinweis, Titel:** „Es fehlt noch etwas" (mit Mängelliste vom Server) / „Nicht übernommen" — Z. 651
- **Knopf:** „Übernehmen und anlegen" · während: „Wird angelegt …" — Z. 662

### Seitenansicht und Lesemarken (in beiden Prüfschritten)

Quelle: `components/blattpruefer.tsx`

- **Marke je Lesezustand:** „klar gelesen" · „{im Mietvertrag | in der Abrechnung} nachsehen" · „nicht gefunden" · „gelesen" — Z. 72–91
- **Marke bei schwerem Befund:** „prüfen", rot (bis zum 2026-10-15 „bitte kurz prüfen", ADR 0378)
- **Bei unsicherer Lesung:** „Nicht sicher gelesen." — Z. 398
- **Bei nicht gefundenem Wert mit Grund:** „Benötigt für: {Grund}." — Z. 401
- **Verweis auf die Seite:** „Seite {n}" — Z. 413
- **Wenn es keine Fundstelle gibt:** „Zu dieser Angabe gibt es keine Fundstelle." — Z. 416
- **Fehler der Seitenansicht, Titel:** „Die Seite ist nicht zu holen" — Z. 161
- **Seite lädt:** „Die Seite wird geladen …" — Z. 167
- **Ohne Seite, Titel/Text:** „Keine Seite" / „Zu diesem Dokument liegt keine Datei vor." — Z. 161–162
- **Seitenzähler:** „Seite {n} von {m} · {k} Stelle/Stellen" — Z. 178–179
- **Seitenknöpfe (Vorlesetext):** „Vorige Seite" · „Nächste Seite" — Z. 183, 186
- **Seite nicht ladbar:** „Diese Seite war nicht zu holen. Bitte die Seite neu laden." — Z. 203
- **Bild-Alternativtext:** „Seite {n} des Vertrags" / „Seite {n} der Abrechnung" — Z. 209, 222
- **Unbekanntes Format:** „Diese Datei kann der Browser nicht anzeigen." — Z. 227
- **Rahmen auf der Seite (Vorlesetext):** „{Beschriftung}, Seite {n}" — Z. 238
- **Satz unter einer PDF:** entfallen am 2026-09-23 (Issue #351).
- **Wenn die Seite nicht geladen werden konnte:** „Die Seite konnte nicht geladen werden." — Z. 319
- **Abschnitt unten:** „Was Sie kurz prüfen sollten" — Z. 464
- **Ohne Befunde:** „keine Auffälligkeiten" — Z. 466
- **Befundtexte selbst:** kommen vom Server

---

## 3.3 Upload-Teilschritt „Objekte" – Objekte bestätigen

Quelle: `app/einrichtung/upload/objekte/page.tsx`

- **Überschrift (H1):** „Objekte bestätigen" — Z. 219
- **Hinweis, wenn noch kein Objekt da ist, Titel:** „Noch kein Objekt im Bestand" — Z. 230
- **Hinweis, Text:** „Ein Objekt entsteht im Schritt „Prüfen" mit „Übernehmen" aus einem gelesenen Vertrag, oder hier von Hand. Die nächsten Schritte brauchen es." — Z. 231–233
- **Fehler-Titel bei mehreren Objekten:** „{Objekt} wurde nicht gespeichert" — Z. 239
- **Kartentitel, Fallback:** „Objekt {n}" — Z. 246
- **Entfernen (ab dem zweiten Objekt):** „Entfernen" — Z. 264
- **Rückfrage beim Entfernen**, seit dem 2026-09-20 in einer eigenen Zeile unter dem Kartentitel: „Das Objekt steht gespeichert. Entfernen nimmt Einheiten und Mieter mit." (gespeichert) / „Objekt entfernen?" (neu) — Z. 261–262
- **Rückfrage-Knöpfe:** „Entfernen" · „Doch nicht" — Z. 266, 269
- **Wenn Entfernen scheitert:** „Das Objekt konnte nicht entfernt werden." — Z. 148
- **Knopf unter den Karten:** „Weiteres Objekt hinzufügen" — Z. 332
- **Fußzeile:** „Zurück" · „Weiter zur Abrechnung" · während „Wird gespeichert …" — Z. 337, 340

### Das Objekt-Formular (steht hier und in Schritt 4 „Objekt")

Quelle: `components/objektformular.tsx`

Seit ADR 0123 (2026-09-19) gibt es im Formular keine Gesamtfläche mehr und damit auch keine Rückfrage bei Flächenabweichung.

Abschnitt „Adresse" (Z. 418):

- **Feld:** „Straße" (Pflicht), Platzhalter „Musterstraße" — Z. 420
- **Info zur Straße:** „Straße und Hausnummer dienen zugleich als Name des Objekts, im Kopf jeder Abrechnung und in jeder Übersicht." — Z. 423
- **Feld:** „Hausnummer" (Pflicht), Platzhalter „z. B. 12" — Z. 424
- **Feld:** „Postleitzahl" (Pflicht), Platzhalter „z. B. 10115" — Z. 429
- **Feld:** „Ort" (Pflicht), Platzhalter „Berlin" — Z. 432
- **Pflichtfehler:** „Ohne Straße lässt sich das Objekt nicht benennen." · „Ohne Hausnummer lässt sich das Objekt nicht benennen." · „Die Adresse ist ohne Postleitzahl unvollständig." · „Die Adresse ist ohne Ort unvollständig." — Z. 101–104
- **Warnung bei doppelter Anschrift** (seit dem 2026-09-21, ADR 0147). Sie erscheint, sobald Straße, Hausnummer und Postleitzahl ausgefüllt sind und auf ein anderes Objekt passen — nicht beim einzelnen getippten Zeichen. Titel: „An dieser Anschrift steht bereits ein Objekt" · Text: „Es heißt „{Name}". Zwei Objekte an einer Anschrift gibt es — Vorderhaus und Hinterhaus. Ist dies das zweite, setzen Sie das Häkchen. Meinen Sie dasselbe Objekt, gehen Sie zurück und wählen Sie es aus." · Häkchen: „Das ist ein zweites Gebäude an derselben Anschrift", leer vorbelegt. Ohne Häkchen führt der Weiterknopf nicht weiter und springt hierher.

Abschnitt „Gebäude" (Z. 438):

- **Feld:** „Baujahr", Platzhalter „z. B. 1978" — Z. 443
- **Liste:** „Heizungsart" — Z. 448
- **Heizungsarten:** „Zentralheizung, Gas" · „Zentralheizung, Öl" · „Fernwärme" · „Wärmepumpe" · „Pellets" · „Etagenheizung (dezentral)" · „Keine gemeinsame Heizung" — Z. 336–341
- **Kontrollkästchen:** „Warmwasser kommt aus derselben Anlage" — Z. 453
- **Felder:** „Verbrauchsanteil Heizung" · „Verbrauchsanteil Warmwasser" (Einheit %) — Z. 456, 464. Hilfszeile darunter seit ADR 0166: „Wie viel der Heizkosten nach Verbrauch verteilt wird. Üblich sind 70 %." bzw. „… der Warmwasserkosten …"
- **Fehler dazu:** „Nur die Zahl, ohne Prozentzeichen." · „Erlaubt sind 50 bis 70." — Z. 360–361
- **Kontrollkästchen:** „Wohngebäude" (ohne Info-Text) — Z. 471

Abschnitt „Abrechnung" (Z. 475):

- **Info zum Abschnitt:** „Hier legen Sie fest, was für das Abrechnungsjahr zählt und wann es beginnt." — Z. 475
- **Auswahlgruppe:** „Was zählt für das Abrechnungsjahr?" — Z. 476
- **Auswahl 1:** „Wann bezahlt wurde", ohne Untertitel
- **Auswahl 2:** „Wann die Leistung erbracht wurde", ohne Untertitel
- **Seit dem 2026-10-13 (#1044):** keine Vorwahl, Pflicht beim Anlegen („Wählen Sie, was für das Abrechnungsjahr zählt."); die Erklärung beider Prinzipien steht hinter dem Info-Knopf an der Auswahlgruppe. Bis dahin hieß der Untertitel der ersten Auswahl „Abflussprinzip, der häufigste Fall", ohne Beleg.
- **Häkchen, seit ADR 0166:** „Das Abrechnungsjahr weicht vom Kalenderjahr ab". Erst mit dem Haken erscheinen: **Felder** „Beginn am Tag" · „im Monat" (Liste Januar bis Dezember) — Z. 485, 487, 343

Abschnitt „Eigentümergemeinschaft" (Z. 492):

- **Kontrollkästchen:** „Das Objekt liegt in einer Eigentümergemeinschaft" — Z. 493
- **Feld (nur wenn angehakt):** „Miteigentumsanteile insgesamt", Platzhalter „z. B. 1000" — Z. 496
- **Info dazu:** „Das ist die Gesamtzahl der Anteile aus Ihrer Teilungserklärung, meist 1000 oder 10000." — Z. 498

Abschnitt „Einheiten" (Z. 502):

- **Kopfzeile je Einheit, Fallback:** „Einheit {n}" — Z. 514
- **Knopf je Einheit:** „Entfernen" — Z. 519
- **Feld:** „Bezeichnung" (Pflicht), Platzhalter „EG links" — Z. 524–525
- **Info dazu:** „So nennen Sie die Einheit. Die Bezeichnung steht auf der Abrechnung und in jeder Übersicht." — Z. 526
- **Pflichtfehler:** „Ohne Namen lässt sich die Einheit später nicht zuordnen." — Z. 158
- **Feld:** „Wohnfläche" (m²), Platzhalter „z. B. 72,50" — Z. 532
- **Info dazu:** „Nach ihr werden die meisten Kosten verteilt. Sie darf offen bleiben, die Abrechnung fragt später danach." — Z. 533
- **Hinweis, wenn über 300 m²:** „{x} m² ist ungewöhnlich groß für eine Einheit. Bitte prüfen Sie die Angabe." — Z. 286
- **Felder:** „Etage" / „EG, 1. OG, DG" · „Zimmer" / „3" · „Nutzung" (Liste „Wohnen" · „Gewerbe" · „Gemischt") — Z. 542–544, 342
- **Feld (nur bei Eigentümergemeinschaft):** „Miteigentumsanteil", Platzhalter „z. B. 207" — Z. 548
- **Info dazu:** „Das ist der Anteil dieser Einheit aus der Teilungserklärung. Dass er nicht zur Wohnfläche passt, ist normal." — Z. 550
- **Auswahlgruppe:** „Status" — Z. 557
- **Info zum Status:** „Eine nicht vermietete Einheit zählt bei der Verteilung mit, sonst würden die übrigen Mieter ihren Anteil mittragen. Eine Abrechnung bekommt sie nicht, ihr Anteil fällt Ihnen als Vermieter zu." — Z. 558
- **Auswahl 1:** „Vermietet" — Z. 560
- **Auswahl 2:** „Nicht vermietet", ohne Untertitel (Nico, 2026-11-13) — Z. 562
- **Kontrollkästchen:** „In dieser Einheit gibt es einen Kamin oder Ofen" (ohne Info-Text) — Z. 565
- **Knopf unten:** „Einheit hinzufügen" (noch keine) / „Weitere Einheit hinzufügen" — Z. 574

---

## 3.4 Upload-Teilschritt „Abrechnung" – Alte Betriebskostenabrechnung

Quelle: `app/einrichtung/upload/abrechnung/page.tsx`

- **Überschrift (H1):** „Alte Betriebskostenabrechnung"
- **Info-Knopf neben der Überschrift**, Beschriftung für Vorlesehilfen: „Was ist hier zu tun?" · Text: „Aus einer alten Abrechnung liest die Software, welche Kostenart nach welchem Verteilerschlüssel verteilt wurde, und schlägt es für die nächste vor. Bestätigen müssen Sie es selbst. Ohne Abrechnung geht es auch: dann wählen Sie die Verteilerschlüssel später aus."
- **Ladetext:** „Objekte werden geladen …"
- **Hinweis ohne Objekt, Titel/Text:** „Noch kein Objekt angelegt" / „Ohne Objekt lässt sich keine Abrechnung zuordnen. Gehen Sie einen Schritt zurück und legen Sie es an."
- **Eine Ablagefläche für alle Objekte** (ADR 0204): „Abrechnungen hierher ziehen oder auswählen" · Hilfetext ab dem zweiten Objekt: „Mehrere Dateien auf einmal sind möglich. Welche zu welchem Objekt gehört, wird aus der Anschrift auf der Abrechnung erkannt."
- **Zuordnungsliste unter der Fläche**, ab dem zweiten Objekt, je Datei: Anschrift des erkannten Objekts, sonst „Objekt wird im nächsten Schritt gewählt"
- **Fußzeile:** „Zurück" · „Später weitermachen" · „Weiter"

---

## 3.5 Upload-Teilschritt „Übernehmen" – Aus den Abrechnungen gelesen

Quelle: `app/einrichtung/upload/abrechnung/pruefen/page.tsx`

- **Überschrift (H1):** „Aus den Abrechnungen gelesen" — Z. 88
- **Erfolgs-Hinweis, Titel:** „Eine Abrechnung übernommen" / „{n} Abrechnungen übernommen" — Z. 100
- **Erfolgs-Hinweis, Zeile:** „{n} Kostenart gespeichert." / „{n} Kostenarten gespeichert." — Z. 103
- **Ladetext:** „Abrechnungen werden geladen …" — Z. 110
- **Hinweis ohne Datei, Titel/Text:** „Keine Abrechnung hochgeladen" / „Im Schritt „Abrechnung" liegt keine Datei. Sie können zurückgehen und eine ablegen, oder ohne Abrechnung weiter zu den Rechnungen." — Z. 112–114
- **Gruppenüberschrift für Abrechnungen ohne Objekt:** „Ohne Objekt" — Z. 82
- **Wenn der Vorschlag nicht geladen werden konnte:** „Der Vorschlag konnte nicht geladen werden." — Z. 42
- **Fußzeile:** „Zurück" · „Weiter zur Umlagepraxis" — Z. 136, 139

### Die Karte je Abrechnungsblatt

Quelle: `components/abrechnungspruefung.tsx`

- **Kartentitel:** Dateiname, Fallback „Abrechnung" — Z. 200
- **Rechts daneben:** „{n} Seite" / „{n} Seiten" — Z. 331

Einordnung im Kopf:

- **Titel:** „Übernommen" · Text: „Diese Abrechnung ist übernommen. Im nächsten Schritt wird daraus die Umlagepraxis Ihres Objekts." — Z. 129–131
- **Titel:** „Noch nicht gelesen" · Text: „Gelesen wird, sobald Sie den Schritt „Abrechnung" abgeschickt haben." — Z. 137–138
- **Titel:** „Die Abrechnung konnte nicht gelesen werden" · Text vom Server — Z. 144
- **Titel:** „Nicht lesbar" · Text: „Aus dieser Aufnahme war nichts zu lesen. Bitte fotografieren Sie die Seite noch einmal, möglichst gerade von oben und bei besserem Licht. Legen Sie die Datei danach erneut ab." — Z. 151–154
- **Titel:** „Ist das wirklich Ihre Abrechnung?" · Text: „Hochgeladen unter „Betriebskostenabrechnung", gelesen als {Dokumentart}. Gemeint ist hier die Abrechnung, die Sie selbst an einen Mieter geschickt haben. Eine {Dokumentart} finden Sie unter „Belege"." — Z. 163–167
- **Seit Issue #358 auch bei „Sonstiges" und „Informationsblatt":** Titel „Ist das wirklich Ihre Abrechnung?" · Text: „Hochgeladen unter „Betriebskostenabrechnung", {gelesen als Informationsblatt, etwa ein Anschreiben. / aber nicht als Abrechnung erkannt.} Gemeint ist hier die Abrechnung, die Sie selbst an einen Mieter geschickt haben, nicht ein Schreiben dazu. Gehört dieses Dokument nicht hierher, entfernen Sie es unten."
- **Titel:** „Vorschlag nicht abrufbar" · Text vom Server — Z. 173
- **Titel:** „Mit Vorsicht" · Text: „Die Datei wurde als eigene Abrechnung gelesen, eine zweite Prüfung widerspricht dem. Die Angaben unten können trotzdem stimmen. Bitte sehen Sie in der Abrechnung nach." — Z. 341–344
- **Titel:** „Der Absender ist nicht Ihr Profilname" · Text: „In der Abrechnung steht „{Absender}". Eine Hausverwaltung, die für Sie schreibt, ist in Ordnung. Eine Abrechnung des Messdienstes gehört dagegen zu den Rechnungen. Entscheiden Sie beim Übernehmen." — Z. 348–351

Rechte Spalte:

- **Abschnitt:** „Gelesene Angaben" — Z. 374
- **Zeilen:** „Absender" · „Anschrift" · „Einheit laut Abrechnung" · „Abrechnungszeitraum" · „Erstellt am" · „Gesamtfläche des Objekts" · „Fläche der Einheit" · „Personen im Objekt" · „Einheiten im Objekt" · „Vorauszahlungen der Einheit" · „Nachzahlung oder Guthaben" — Z. 83–106
- **Wenn ein Wert fehlt:** nur die Marke „nicht gefunden"; der Satz daneben ist mit ADR 0165 entfallen
- **Abschnitt:** „Kostenarten" — Z. 379
- **Info zum Abschnitt:** „In jeder Zeile steht links, was in der Abrechnung genannt wird, und rechts, wie es gedeutet wurde: Katalogeintrag und Verteilerschlüssel. Beides können Sie hier berichtigen. Was davon für Ihr Objekt gilt, bestätigen Sie im nächsten Schritt." — Z. 380
- **Je Kostenart, Kleingedrucktes:** „Laut Abrechnung: {Schlüsseltext}" · „Anteil der Einheit {Betrag}" · „({Bezugsgröße} von {Gesamt})" — Z. 409–411
- **Marken je Kostenart:** „prüfen" (rot, ADR 0378) · „Kostenart mehrdeutig" · „Schlüssel wählen" · sonst die Lesemarke — Z. 392–394
- **Bei unsicherer Lesung:** „Nicht sicher gelesen." — Z. 416
- **Seitenverweis:** „Seite {n}" — Z. 427
- **Liste:** „Kostenart im Katalog" — Z. 434
- **Info bei Mehrdeutigkeit:** „Der Text passt auf mehrere Einträge: {Liste}. Wählen Sie den richtigen aus." — Z. 438
- **Liste:** „Verteilerschlüssel" (Info kommt vom Server) — Z. 441
- **Listen-Leereintrag:** „Objekt wählen" — Z. 114, 120
- **Schlüssel-Einträge:** „Wohnfläche" · „Personen" · „Einheiten" · „Verbrauch" · „Miteigentumsanteile" · „externe Abrechnung" · „Direktzuordnung" · „Nicht umlagefähig, trägt der Vermieter" — `app/anbindung/typen.ts` Z. 782–788, abrechnungspruefung.tsx Z. 122
- **Nach der Übernahme, Kleingedrucktes:** „ohne Katalogeintrag" · „ohne Schlüssel" — Z. 450, 452

Übernehmen:

- **Abschnitt:** „Übernehmen" — Z. 472
- **Info zum Abschnitt:** „Die Abrechnung wird mit den Kostenarten und Schlüsseln von oben zu Ihrem Objekt gespeichert. Als Kosten gebucht werden die Beträge dabei nicht, dieselben Summen liegen ja schon als Rechnung vor. Im nächsten Schritt entsteht aus allen übernommenen Abrechnungen die Umlagepraxis des Objekts." — Z. 471
- **Fehler-Hinweis, Titel:** „Es fehlt noch etwas" / „Nicht übernommen" — Z. 477
- **Liste:** „Objekt" (Pflicht); ohne Bestand „Kein Objekt im Bestand" — Z. 488, 491
- **Liste:** „Einheit"; erster Eintrag „Noch nicht zuordnen" / „Dieses Objekt hat noch keine Einheit" — Z. 498, 500
- **Info zur Einheit:** „In der Abrechnung steht: „{Text}". Welche Einheit das ist, weiß nur, wer das Objekt kennt, deshalb ist nichts vorausgewählt. Ohne Zuordnung lässt sich die Abrechnung trotzdem übernehmen." bzw. „Die Abrechnung nennt keine Einheit. Sie lässt sich auch ohne Zuordnung übernehmen." — Z. 506–507
- **Felder:** „Abrechnungszeitraum von" · „bis" (beide Pflicht) — Z. 514, 516
- **Was noch fehlt, im Kasten „Es fehlt noch etwas" — erst nach dem ersten Druck auf den Knopf, seit dem 2026-09-22:** „Bitte das Objekt wählen, zu dem diese Abrechnung gehört." · „Der Abrechnungszeitraum fehlt." · „Das Ende des Abrechnungszeitraums liegt vor seinem Anfang." — Z. 271–273
- **Knopf:** „Abrechnung übernehmen" · während „Wird übernommen …" — Z. 526. Nie gesperrt (ADR 0160); wer drückt, sieht den Kasten oben und landet im ersten offenen Feld.

---

## 3.6 Upload-Teilschritt „Umlage" – Umlagepraxis bestätigen

Quelle: `app/einrichtung/upload/abrechnung/umlage/page.tsx`

- **Überschrift (H1):** „Umlagepraxis bestätigen" — Z. 81
- **Fehler-Hinweis, Titel:** „Umlagepraxis nicht geladen" — Z. 91
- **Fehlertext ohne Servertext:** „Die Umlagepraxis konnte nicht geladen werden." — Z. 64
- **Ladetext:** „Objekte werden geladen …" — Z. 97
- **Hinweis ohne Objekt, Titel/Text:** „Noch kein Objekt angelegt" / „Ohne Objekt gibt es keine Praxis zu bestätigen." — Z. 99–100
- **Ladetext je Objekt:** „{Objekt}: Praxis wird geladen …" — Z. 108
- **Hinweis je Objekt ohne übernommene Abrechnung (Titel = Anschrift):** „Für dieses Objekt ist noch keine Abrechnung übernommen. Die Praxis entsteht erst aus übernommenen Abrechnungen — im Schritt „Übernehmen", oder später, wenn eine Abrechnung vorliegt." — Z. 115–117
- **Fußzeile:** „Zurück" · „Weiter zu den Rechnungen" — Z. 135, 138

### Die Karte je Objekt

Quelle: `components/umlagepraxis.tsx`

- **Kartentitel:** Anschrift; rechts „Abrechnungsjahr {Jahr} · {n} Abrechnung/Abrechnungen" — Z. 186–188
- **Erfolgs-Hinweis, Titel:** „Praxis für {Jahr} bestätigt" — Z. 193
- **Erfolgs-Hinweis, Text:** „{n} Kostenart/Kostenarten gespeichert. Beim nächsten Abrechnungslauf wird damit verglichen. Bestätigen Sie später erneut, wird der Eintrag berichtigt und nicht doppelt angelegt." — Z. 194–195
- **Fehler-Hinweis, Titel:** „Es fehlt noch etwas" / „Nicht bestätigt" — Z. 200
- **Hinweis, Titel:** „Die Rechenproben gehen nicht auf" (Texte siehe unten) — Z. 210
- **Hinweis, Titel:** „Zur Kenntnis" — Z. 217
- **Abschnitt:** „Verteilerschlüssel je Kostenart" — Z. 225
- **Info zum Abschnitt:** „Für jede Kostenart der Schlüssel, nach dem Ihr Objekt abrechnet. Vorbelegt ist, was in Ihren übernommenen Abrechnungen stand, die Herkunft sehen Sie daneben. Ein Haken erscheint nur dort, wo die Abrechnungen etwas Auffälliges zeigen. Was Sie bestätigen, gilt ab diesem Jahr und wird künftig bei jeder Rechnung vorgeschlagen. Jede Änderung braucht eine Begründung." — Z. 226
- **Sammel-Textknopf:** „Für {n} unauffällige Zeile/Zeilen „unverändert übernommen" eintragen" — Z. 232
- **Marken je Zeile:** „bitte prüfen" · „nichts vorbelegt" — Z. 253–254
- **Liste (nur ohne Katalogtreffer):** „Kostenart im Katalog" (Pflicht) — Z. 269
- **Info dazu:** „Der Text aus der Abrechnung ließ sich keinem Katalogeintrag zuordnen. Welche Kostenart gemeint ist, wissen nur Sie." — Z. 274
- **Liste:** „Verteilerschlüssel" (Pflicht) — Z. 280
- **Hilfetext unter der Liste (Herkunft):** „aus Ihrer Abrechnung {Jahr}" · „aus dem Vorjahr" · „aus dem Katalog übernommen" · „von Ihnen gewählt" — Z. 67–72, 287
- **Herkunftszeile:** „Vorbelegt aus {n} Abrechnung/Abrechnungen des Jahres {Jahr}. Abrechnungen ansehen" (Link) — Z. 298–299
- **Katalogzeile:** „Im Katalog ist dafür „{Schlüssel}" üblich. Katalogwert übernehmen" (Textknopf) — Z. 307–309
- **Feld:** „Begründung" (Pflicht) — Z. 316
- **Platzhalter dazu, je nach Lage:** „Warum hat sich der Schlüssel geändert?" / „Warum dieser Schlüssel?" / „unverändert übernommen" — Z. 318
- **Kontrollkästchen (nur bei Auffälligkeit):** „Geprüft — der Schlüssel stimmt so" — Z. 327
- **Kontrollkästchen (nur ohne Katalogtreffer):** „Diese Kostenart nicht übernehmen" — Z. 334
- **Weggelassene Zeile:** „Nicht übernommen. Doch übernehmen" (Textknopf) — Z. 343–344
- **Was noch fehlt:** „Es ist keine einzige Kostenart zum Bestätigen übrig." · „{Kostenart}: bitte den Katalogeintrag wählen." · „{Kostenart}: bitte den Schlüssel wählen." · „{Kostenart}: bitte prüfen und abhaken." · „{Kostenart}: eine Begründung fehlt." — Z. 131–138
- **Bei mehr als sechs Punkten:** „… und {n} weitere." — Z. 361
- **Knopf:** „Praxis für {Jahr} bestätigen" · während „Wird bestätigt …" — Z. 366
- **Knopf nach dem Bestätigen:** „Erneut ändern" — Z. 372

### Auffälligkeiten je Kostenart (kleine Sätze unter der Zeile)

Quelle: `app/texte/auffaelligkeiten.ts`

- „Diese Kostenart gilt nach dem Katalog als nicht umlagefähig, wurde aber verteilt." — Z. 30
- „Der Schlüssel hat gegenüber dem Vorjahr gewechselt." — Z. 31
- „Der Verbrauchsanteil liegt außerhalb der Spanne von 50 bis 70 Prozent." — Z. 32
- „Diese Kostenart wurde umgelegt, ohne dass der Vertrag es vereinbart." — Z. 33
- „Die Abrechnung ist nach Ablauf der Frist erstellt worden." — Z. 34
- „Eine Prüfregel schlägt an: {Regel}." — Z. 43
- „Bisher galt „{Schlüssel}", seit {Jahr}. Warum hat sich der Schlüssel geändert?" — Z. 45
- „Die Abrechnungen sind sich nicht einig: eine Abrechnung weicht / {n} Abrechnungen weichen von {Wert} ab ({Dateinamen}). Vorbelegt ist die Mehrheit." — Z. 47
- „Die Abrechnungen nennen verschiedene Schlüssel ohne Mehrheit ({Liste}). Nichts ist vorbelegt. Wählen Sie selbst." — Z. 49
- „Weder die Kostenart noch der Schlüssel ließen sich zuordnen. Nichts ist vorbelegt. Wählen Sie selbst." — Z. 52
- „Die Kostenart ließ sich keinem Katalogeintrag zuordnen. Wählen Sie selbst." — Z. 54
- „Der Schlüssel ließ sich nicht deuten. Nichts ist vorbelegt. Wählen Sie selbst." — Z. 55
- „Diese Kostenart trat bisher nicht auf. Sehen Sie einmal hin, danach gilt sie wie die übrigen." — Z. 57
- „Die Abrechnung verteilt geteilt: {x} % Grundanteil, der Rest nach Verbrauch. Für einen geteilten Schlüssel gibt es hier noch keine Darstellung. Vorbelegt ist die Verteilung des Restes." — Z. 59
- „Der Schlüssel wäre „externe Abrechnung" ({Erläuterung}), aber nur {a} von {b} Abrechnungen nennen einen Betrag je Einheit. Ohne alle Beträge lässt sich nichts übernehmen. Wählen Sie einen anderen Schlüssel, dann wird automatisch verteilt." — Z. 61

### Rechenproben (im Hinweis „Die Rechenproben gehen nicht auf" bzw. „Zur Kenntnis")

Quelle: `app/texte/proben.ts`

- „Das Objekt hat {n} Einheiten, übernommen sind {m} Abrechnung/Abrechnungen. Je Einheit gehört eine dazu. Vollständig wird die Praxis erst mit allen." — Z. 31
- „{Kostenart}: die Anteile der Einheiten ergeben zusammen {Betrag}, die Abrechnung nennt aber nur {Betrag} Gesamtkosten. Verteilt werden kann nur, was da ist. Bitte sehen Sie in der Abrechnung nach." — Z. 33
- „{Kostenart}: die Anteile der Einheiten bleiben {Betrag} unter den {Betrag} Gesamtkosten. Das ist kein Fehler. Der Rest ist Ihr eigener Anteil, etwa für Leerstand oder einen Wechsel im Jahr." (steht unter „Zur Kenntnis") — Z. 35
- „{Kostenart}: die Abrechnungen nennen verschiedene Gesamtkosten ({Liste}). Dieselbe Kostenart sollte in jeder Abrechnung dieselbe Summe tragen." — Z. 37
- „Die Wohnflächen der Abrechnungen ergeben zusammen {x}, die genannte Gesamtfläche ist {y}. Bitte prüfen, welche Zahl stimmt." — Z. 39
- „{Dateiname}: aus Anteil und Vorauszahlung ergibt sich {Betrag}, die Abrechnung nennt {Betrag}." — Z. 41
- „Die Abrechnungen nennen verschiedene Abrechnungszeiträume ({Liste}). Zu einer Praxis gehören Abrechnungen desselben Zeitraums." — Z. 43
- „{Kostenart}: die Abrechnungen verteilen nach verschiedenen Schlüsseln ({Liste}). Welcher gilt, entscheiden Sie unten." — Z. 45
- „{Dateiname}: die Kostenart „{Code}" steht zweimal in der Abrechnung ({Liste})." — Z. 47
- „{Kostenart} steht in den anderen Abrechnungen, aber nicht in {Dateiname}." — Z. 49

---

### Umgeordnete Dateien (Kasten an jeder Ablage, ADR 0137)

Quelle: `components/upload.tsx`, Baustein `Umgelegt`. Er steht an beiden
Prüfseiten, an „Rechnungen" und an „Objekte" und erscheint nur, wenn aus diesem
Schritt etwas hinausgewandert ist.

- **Titel:** „Eine Datei liegt jetzt woanders" / „{n} Dateien liegen jetzt woanders" — Z. 143
- **Je Datei:** „{Dateiname} — gelesen als {Dokumentart}, abgelegt war sie hier. Sie liegt jetzt im Schritt „{Schritt}“." — Z. 149–152
- **Verweis je Ziel:** „Zum Schritt „{Schritt}“" — Z. 158
- **Dateiname fehlt:** „Datei ohne Namen" — Z. 149

---

## 3.7 Upload-Teilschritt „Rechnungen" (entfallen)

Seit ADR 0198 kein Schritt der Einrichtung mehr. Rechnungen werden nach der
Einrichtung unter „Belege“ erfasst. Die Weiterleitung unter dem alten Pfad ist
mit Issue #381 entfallen.

---

## 3.8 Upload-Teilschritt „Bestätigen" – Gelesene Angaben bestätigen

Quelle: `app/einrichtung/upload/bestaetigen/page.tsx`

- **Überschrift (H1):** „Gelesene Angaben bestätigen" — Z. 111
- **Karte 1, Überschrift:** „Hochgeladen" — Z. 128
- **Info dazu:** „Was Sie in den Schritten davor abgelegt haben, sortiert nach Art der Unterlage. Was aus den Verträgen gelesen wurde, steht im Schritt „Prüfen"." — Z. 131–132
- **Gruppe 1:** „Mietverträge" · leer: „Es wurde keine Datei hochgeladen. Objekte, Einheiten und Mietverhältnisse tragen Sie in den nächsten Schritten selbst ein." — Z. 32–33
- **Gruppe 2:** „Letzte Betriebskostenabrechnung" · leer: „Es wurde keine Datei hochgeladen. Die üblichen Kostenarten wählen Sie später selbst aus." — Z. 37–38
- **Gruppe 3:** „Rechnungen des laufenden Jahres" · leer: „Es wurde keine Datei hochgeladen. Rechnungen können Sie auch später erfassen." — Z. 42–43
- **Zähler rechts:** „keine Datei" / „{n} Datei" / „{n} Dateien" — Z. 148–149
- **Karte 2, Überschrift:** „Im Bestand" — Z. 177
- **Info-Knopf (Vorlesetext):** „Was passiert mit dem Bestand?" — Z. 182
- **Info-Text:** „Nichts davon ist endgültig. Im nächsten Schritt gehen Sie jede Angabe einzeln durch und ergänzen, was fehlt." — Z. 188
- **Zeilen:** „Objekte" · „Einheiten" · „Mietverhältnisse" — Z. 193–202
- **Fußzeile:** „Zurück" · „Angaben bestätigen" · während „Wird bestätigt …" — Z. 209, 212

---

## 4. Schritt „Objekt" – Objekt anlegen

Quelle: `app/einrichtung/objekt/page.tsx` (Formular: siehe 3.3 „Das Objekt-Formular")

- **Überschrift (H1):** „Objekt anlegen" — Z. 321 (diese Seite hat **keine** Einleitung)
- **Kartenkopf, Fallback:** „Objekt {n}" — Z. 334
- **Legende in jeder Karte:** „* Pflichtfeld" — Z. 368
- **Entfernen (ab dem zweiten Objekt):** „Entfernen" — Z. 359
- **Rückfrage**, seit dem 2026-09-20 in einer eigenen Zeile unter der Kopfzeile des Objekts: „Das Objekt steht gespeichert. Entfernen nimmt Einheiten und Mieter mit." / „Objekt entfernen?" — Z. 344–345
- **Rückfrage-Knöpfe:** „Entfernen" · „Doch nicht" — Z. 349, 352
- **Wenn Entfernen scheitert:** „Das Objekt konnte nicht entfernt werden." — Z. 182
- **Wenn der Bestand nicht geladen werden konnte:** „Der Bestand liess sich nicht laden." — Z. 106 (Hinweis: „liess" statt „ließ")
- **Knopf unter den Karten:** „Weiteres Objekt hinzufügen" — Z. 414
- **Fehler-Titel bei mehreren Objekten:** „{Objekt} wurde nicht gespeichert" — Z. 419
- **Fußzeile:** „Zurück" · „Weiter zu Mietverhältnissen" · während „Wird gespeichert …" — Z. 426, 429

---

## 5. Schritt „Mieter" – Mietverhältnisse

Quelle: `app/einrichtung/mietverhaeltnisse/page.tsx`

- **Überschrift (H1):** „Mietverhältnisse" — Z. 13
- **Weiter-Knopf:** „Weiter zum Abschluss" — Z. 19

### Das Mietverhältnis-Formular

Quelle: `components/mietverhaeltnisse-erfassung.tsx`

- **Ladetext:** „Einheiten werden geladen …" — Z. 359
- **Wenn Objekte nicht geladen werden konnten:** „Die Objekte konnten nicht geladen werden." — Z. 235
- **Kartentitel je Objekt, Fallback:** „Objekt {n}" — Z. 364
- **Objekt ohne Einheit:** „Dieses Objekt hat noch keine Einheit." — Z. 366
- **Abschnitt je Einheit, Titel Fallback:** „Einheit {n}" — Z. 370
- **Info bei nicht vermieteter Einheit:** „Diese Einheit ist nicht vermietet. Ein Mietverhältnis ist dafür nicht nötig." — Z. 376
- **Kopf je Mietverhältnis, Fallback:** „Mietverhältnis {n}" · Knopf „Entfernen" — Z. 389, 396

**Eingeklappt, seit ADR 0167.** Ist nichts offen und fällt nichts auf, steht statt des Formulars eine Zeile: „{Beginn} bis {Ende}" bzw. „{Beginn} — läuft" · „Kaltmiete {Betrag} EUR" · „{n} Personen im Vertrag", darunter der Knopf „Angaben ändern". Wer ihn drückt, sieht das Formular und behält es offen.

**Zu prüfen, als Zeilen unter der Karte** (seit ADR 0167, bis zur Stufenordnung nach ADR 0307 ein Kasten „Bitte kurz prüfen"; nur bei offener Karte, hält niemanden auf):

- „Die Kaution ist höher als drei Kaltmieten ({Betrag} EUR × 3 = {Betrag} EUR). Bei Wohnraum sind höchstens drei Kaltmieten zulässig. Bitte prüfen Sie beide Beträge." — nur bei Nutzungsart „Wohnen", gemessen an der Grundmiete ohne sonstige Miete (ADR 0126). **Die Rechtsaussage ist nicht anwaltlich geprüft** (§ 551 Abs. 1 BGB).
- „{Die Miete / Die Vorauszahlung / Die Personenzahl} gilt erst ab dem {Datum}, das Mietverhältnis läuft aber seit dem {Datum}. Für die Zeit davor bleibt der Betrag unbekannt — tragen Sie den Stichtag auf den Vertragsbeginn zurück, wenn er von Anfang an galt." — je Reihe einzeln
- **Gruppenüberschrift:** „Mieter" · Info: „Unter diesem Namen geht die Abrechnung hinaus. Wer mit unterschrieben hat, kommt darunter als weitere Person dazu." (seit dem 2026-09-24)
- **Feld:** „Vorname" (Pflicht), Platzhalter „Erika", Fehler „Der Vorname fehlt."
- **Feld:** „Nachname" (Pflicht), Platzhalter „Mustermann", Fehler „Der Nachname fehlt."
  Beide hießen bis zum 2026-09-24 „Vorname/Nachname des Hauptmieters" und brachen im Zweispalter um; wessen Namen gemeint sind, sagt jetzt die Überschrift darüber.
- **Knopf:** „Weitere Person im Vertrag" (seit dem 2026-09-21, Issue #95). Er legt eine Zeile mit „Vorname von Person {n}", „Nachname von Person {n}" und der Liste „Rolle" an; dazu erscheint oben die Liste „Rolle von {Vorname}". Vorbelegt ist „Mitmieter".
- **Rollen in der Liste:** „Hauptmieter" · „Mitmieter"
- **Info zur Rolle:** „Wer den Vertrag mit unterschrieben hat, gehört hierher — bei einem Ehepaar sind das oft zwei Hauptmieter. Mindestens eine Person muss Hauptmieter sein. Der erste Hauptmieter steht in den Übersichten und auf der Abrechnung zuerst; an der Verteilung der Kosten ändert die Rolle nichts."
- **Fehler dazu:** „Mindestens eine Person muss Hauptmieter sein." · an den Namen „Der Vorname fehlt." und „Der Nachname fehlt."
- **Entfernen-Knopf je weiterer Person:** „Entfernen" · Vorlesetext „Person {n} entfernen"
- **Feld:** „Beginn" (Pflicht, Datum) — Z. 428
- **Info zum Beginn:** „Der erste Tag des Mietverhältnisses, so wie er im Vertrag steht. Er entscheidet, ab wann dieser Mieter an den Kosten beteiligt wird. Nicht zu verwechseln mit „Gilt ab" weiter unten. Dort geht es um die Stichtage einzelner Beträge innerhalb des Mietverhältnisses." — Z. 431
- **Fehler zum Beginn:** „Der erste Tag aus dem Vertrag fehlt." — Z. 434
- **Feld:** „Ende" (Datum) · Info: „Lassen Sie das Feld leer, solange das Mietverhältnis läuft." — Z. 438–439
- **Marke unter einem übernommenen Feld** (seit ADR 0202): „klar gelesen" (grün) oder „Prüfen" (taupe); der Rahmen trägt denselben Ton. Selbst eingetragene Angaben tragen keine.
- **Feld:** „Kaution" (EUR, Platzhalter „0,00") · Info: „Die Sicherheit, die der Mieter hinterlegt hat, so wie sie im Vertrag steht. Freiwillig; sie geht in keine Abrechnung ein." — Z. 453, 456, 458 (seit ADR 0132; steht auch beim Objekt unter „Mietverhältnisse")

Gruppe „Miete je Monat":

- **Gruppenüberschrift:** „Miete je Monat" (bis zum 2026-09-24 „Miete laut Vertrag")
- **Info dazu:** „Die Kaltmiete ohne Betriebskosten. Erhöht sie sich später, kommt eine weitere Stufe mit ihrem Stichtag dazu. Der alte Betrag bleibt für die Zeit davor stehen." — Z. 474
- **Feld:** „Gilt ab" (Datum) — Z. 480
- **Info zu „Gilt ab" (Beträge):** „Ab welchem Tag dieser Betrag gilt. Bleibt das Feld leer, gilt er ab Vertragsbeginn. Eine Erhöhung tragen Sie als weitere Stufe mit ihrem Stichtag ein. Der alte Betrag bleibt dann für die Zeit davor stehen, und die Abrechnung rechnet beide Zeiträume anteilig. Überschreiben Sie den alten Betrag nicht, sonst gilt der neue rückwirkend für die ganze Laufzeit." — Z. 143–148
- **Feld:** „Kaltmiete" (EUR), Platzhalter „z. B. 740,00"
- **Feld:** „Sonstige Miete" (EUR, Platzhalter „0,00", seit dem 2026-09-21, Issue #181) · Info: „Was der Mieter monatlich neben der Kaltmiete zahlt — für eine Garage, einen Stellplatz, einen zusätzlich angemieteten Keller oder einen Möblierungszuschlag. Lassen Sie das Feld leer, wenn es nichts davon gibt. Rechnen Sie den Betrag nicht in die Kaltmiete ein: an ihr hängen die Kappungsgrenze bei einer Mieterhöhung und die Obergrenze der Kaution." · Fehler: „Ohne Kaltmiete lässt sich dieser Betrag nicht speichern."
- **Feld:** „Wofür die sonstige Miete" (Freitext, höchstens 120 Zeichen, Platzhalter „Garage"). Es erscheint erst, wenn in einer Stufe ein Betrag steht.
- **Kleingedrucktes unter gespeicherten Stufen:** „Erfasst am {Datum}" — Z. 190
- **Entfernen-Knopf je Stufe:** „Entfernen" · Vorlesetext „Diese Mietstufe entfernen" — Z. 503–505
- **Hinzufügen-Knopf:** „Erhöhung ab einem Stichtag" — Z. 515

Gruppe „Vorauszahlung je Monat":

- **Gruppenüberschrift:** „Vorauszahlung je Monat" (bis zum 2026-09-24 „Vorauszahlung laut Vertrag")
- **Info dazu:** „Was der Mieter monatlich im Voraus zahlt. Am Jahresende wird es mit den tatsächlichen Kosten verrechnet." — Z. 522
- **Felder:** „Gilt ab" (Info wie oben) · „Betriebskosten" / „z. B. 230,00" (Pflicht in der Einrichtung, ADR 0200) · „Heizkosten" / „0,00"
  Das „je Monat" steht seit dem 2026-09-24 in der Überschrift statt an jedem Feld: zweizeilige Beschriftungen schoben ihr Feld eine Zeile tiefer als die Nachbarn.
- **Entfernen-Knopf:** „Entfernen" · Vorlesetext „Diese Anpassung entfernen" — Z. 563–565
- **Hinzufügen-Knopf:** „Anpassung ab einem Stichtag" — Z. 575

Gruppe „Personen":

- **Gruppenüberschrift:** „Personen" — Z. 581
- **Info dazu:** „Hier tragen Sie ein, wie viele Menschen in der Einheit leben. Manche Kostenarten werden danach verteilt, etwa Müll und Wasser." — Z. 582
- **Feld:** „Gilt ab" (Datum) — Z. 588
- **Info zu „Gilt ab" (Personen):** „Ab welchem Tag diese Personenzahl gilt. Bleibt das Feld leer, gilt sie ab Vertragsbeginn. Zieht jemand ein oder aus, tragen Sie eine weitere Stufe mit dem Stichtag ein, statt die Zahl zu überschreiben. Sonst gilt die neue Zahl rückwirkend für das ganze Jahr." — Z. 150–153
- **Feld:** „Anzahl Personen", Platzhalter „z. B. 2" — Z. 598–600
- **Entfernen-Knopf:** „Entfernen" · Vorlesetext „Diese Änderung entfernen" — Z. 610–612
- **Hinzufügen-Knopf:** „Änderung ab einem Stichtag" — Z. 621

Sonstiges:

- **Fehler bei doppeltem Stichtag:** „Zu diesem Stichtag steht schon eine Stufe." — Z. 290
- **Knopf unter jeder Einheit:** „Mietverhältnis hinzufügen" (noch keins) / „Weiteres Mietverhältnis (Wechsel)" — Z. 641
- **Fußzeile:** „Zurück" · „Weiter zum Abschluss" (Text kommt von der Seite) · während „Wird gespeichert …" — Z. 654, 657

---

## 6. Schritt „Abschluss" – Einrichtung abschließen

Quelle: `app/einrichtung/abschluss/page.tsx`

- **Überschrift (H1):** „Einrichtung abschließen" — Z. 213
- **Erste Zeile in der Karte (mit grünem Haken):** „Einrichtung vollständig" — Z. 217
- **Ladetext:** „Übersicht wird geladen …" — Z. 265
- **Wenn die Übersicht nicht geladen werden konnte:** „Die Übersicht konnte nicht geladen werden." — Z. 180

Abschnitt „Zugang" (Z. 223):

- **Zeile:** „E-Mail-Adresse" — Z. 225

Abschnitt „Objekte, Einheiten, Mietverhältnisse" (Z. 231):

- **Zähler rechts:** „{n} Objekt/Objekte · {n} Einheit/Einheiten · {n}" — Z. 233
- **Hauszeile (aufklappbar), rechts:** „{n} Einheit/Einheiten · {Wohnfläche} m²" (Summe der Einheiten, seit ADR 0123) — Z. 137
- **Zeilen im aufgeklappten Objekt:** „Straße und Hausnummer" · „PLZ und Ort" · „Wohnfläche" · „Heizung" · „Baujahr" · „Abrechnungsjahr beginnt am" · „Abrechnungsprinzip" · „Eigentümergemeinschaft" · „Mietverhältnisse" — Z. 143–151
- **Werte dazu:** Heizung: „Zentralheizung, Gas" · „Zentralheizung, Öl" · „Fernwärme" · „Wärmepumpe" · „Pellets" · „Etagenheizung" · „keine gemeinsame Heizung" — Z. 28–31; Abrechnungsjahr: „01.01. (Kalenderjahr)" — Z. 148; Prinzip: „Abflussprinzip: es zählt, wann bezahlt wurde" / „Leistungsprinzip: es zählt, wann die Leistung erbracht wurde" — Z. 27; Eigentümergemeinschaft: „ja, {n} Anteile insgesamt" — Z. 150
- **Wohnungszeile (aufklappbar), Fallback:** „Einheit {n}"; rechts „{Fläche} · {n} Mietverhältnis/Mietverhältnisse" — Z. 79, 93
- **Zeilen in der aufgeklappten Einheit:** „Wohnfläche" · „Etage" · „Zimmer" · „Nutzung" (Wohnen / Gewerbe / gemischt) · „Miteigentumsanteil" · „Status" (vermietet / nicht vermietet) · „Feuerstätte" („Kamin oder Ofen vorhanden") — Z. 98–104, 32
- **Zeilen je Mietverhältnis:** „Mietverhältnis {n}" (Wert: Name des Hauptmieters) · „Zeitraum" („{von} – {bis}" oder „laufend") · „Vorauszahlung je Monat" (mit „({n} Stufen)") · „Personen" — Z. 63–73
- **Leerer Wert überall:** „—"

Abschnitt „Abrechnung und Regeln" (Z. 252):

- **Zeilen:** „Abrechnungsprinzip" · „Heizkostenverteilung" („{x} % Verbrauch / {y} % Grundkosten") · „Warmwasser" („aus derselben Anlage" / „getrennt") — Z. 254–259

Bestätigung und Hinweise:

- **Kontrollkästchen:** „Die Daten stimmen." — Z. 270
- **Hinweis, Titel/Text:** „{n} Objekt/Objekte ohne Einheit" / „Für die Abrechnung braucht jedes Objekt mindestens eine Einheit, auch dann, wenn es nur aus einer besteht. Sie können sie später ergänzen." — Z. 274–275
- **Hinweis, Titel/Text:** „{n} vermietete Einheit/Einheiten ohne Mietverhältnis" / „Ohne Mietverhältnis bekommt diese Einheit keine Abrechnung. Sie können es jederzeit später ergänzen." — Z. 279–280
- **Fußzeile:** „Zurück" · „Daten bestätigen" · während „Wird abgeschlossen …" — Z. 292, 294

---

## 7. Letzte Seite – Fertig (entfallen)

Seit dem 2026-10-21 gibt es die Seite `app/einrichtung/fertig/` nicht mehr
(#1283). Die Einrichtung endet seit ADR 0169 mit dem Abschluss; was danach
kommt, steht unter „Angekommen“ (`components/willkommen.tsx`).

---

## 8. Anmeldung (Einstieg für Bestandsnutzer)

Quelle: `app/anmeldung/page.tsx`

- **Überschrift (H1):** „Anmelden" — Z. 34
- **Legende:** „* Pflichtfeld" — Z. 37
- **Felder:** „E-Mail-Adresse" (Platzhalter „name@beispiel.de") · „Passwort" — Z. 39–48
- **Knopf:** „Anmelden" · während „Wird angemeldet …" — Z. 62
- **Satz darunter:** „Noch kein Konto? Konto erstellen" (Link) — Z. 66–68
- **Fehler ohne Servertext:** „Unerwarteter Fehler." — Z. 26

---

## Nicht enthalten / offene Punkte

- **Texte vom Server** sind nicht abgeschrieben: Fehlermeldungen (`ApiFehler.message`), Mängellisten („Es fehlt noch etwas"), Lesefehler, Befunde der Gegenrechnung, der Info-Text zum Verteilerschlüssel je Kostenart, die „Benötigt für"-Gründe. Sie liegen im Backend.
- **Datenlisten** sind nicht abgeschrieben: der Kostenarten-Katalog (`app/anbindung/typen.ts` ab Z. 225), die Dokumentarten (Z. 327 ff.) und die Erläuterungen je Verteilerschlüssel (`UMLAGESCHLUESSEL_ERLAEUTERUNG`).
- **Allgemeine Client-Fehlertexte** in `app/anbindung/http.ts`, z. B. „Der Server ist gerade nicht erreichbar." (`NETZ_SATZ` in `app/texte/serverfehler.ts`), gelten überall, nicht nur im Onboarding.
- **AGB und Datenschutzerklärung** (aus Schritt 1 verlinkt) sind eigene Seiten und nicht enthalten.
- **Der „Rundgang"** (`components/tour/schritte.ts`) ist eine geführte Tour *nach* der Einrichtung durch die Anwendung, mit eigenen Texten. Ob er zum Onboarding zählt, ist offen.
- **Zwei Kontrollkästchen ohne Info-Text:** „Wohngebäude" (objektformular.tsx Z. 471, laut Migration 0001 für die CO2-Kostenaufteilung vorgesehen, im Rechenkern noch nicht benutzt) und „In dieser Einheit gibt es einen Kamin oder Ofen" (Z. 565, laut Migration 0008 Grundlage für die Direktzuordnung von Schornsteinfegerleistungen).
- **Auffälligkeit im Code:** In `components/fortschritt.tsx` Z. 46–50 sagt ein Kommentar, ein „Aufklapper auf der Kontoseite" beantworte die Sorge „Konto = Bankkonto?". Dieser Aufklapper wurde am 2026-09-18 entfernt (`app/einrichtung/konto/page.tsx` Z. 142–149). Betrifft nur den Kommentar, nicht den sichtbaren Text.
