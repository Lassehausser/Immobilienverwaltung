# Meldungskatalog

Die Vorschläge zu ADR 0334: für jede Ursache, die heute in mehreren Fassungen
vorkommt, ein Satz, eine Stufe nach ADR 0307 und, wo nötig, ein Knopf.

- **Stand des Codes:** `main` 0e312f90 vom 2026-10-10. Zeilenangaben beziehen
  sich auf diesen Stand und verschieben sich.
- **Abgenommen:** Teil B von Lasse im Einzelnen (2026-10-10). Teil C hat Lasse
  bis Ursache 86 gelesen und insgesamt freigegeben; was im Betrieb nicht
  trägt, wird nachgezogen.
- **Regeln:** ADR 0334, Abschnitte 4 bis 6, und ADR 0307.
- **Nicht hier:** der endgültige Wortlaut der Katalogdatei. Er gehört der
  Oberfläche; diese Datei ist ihr Ausgangspunkt.
- **Platzhalter** stehen als ‹Objekt›, ‹Betrag›, ‹Datum›. „Fundstellen“ nennt
  die Stellen, an denen die Ursache heute steht.

## A. Muster je Fehlerart

| Fehlerart | Aufbau | Quelle |
|---|---|---|
| Systemfehler: Laden | Ein fester Satz: was nicht geladen wurde, ohne Technik und ohne zu raten, warum. Dazu der Knopf „Noch einmal versuchen“, aber nur, wenn ein neuer Versuch helfen kann. | Atlassian, German UPA, Material, ADR 0307 |
| Systemfehler: Speichern, Entfernen, Hochladen | Derselbe feste Satz mit dem Verb der Handlung. Die Eingabe bleibt stehen, damit nichts verloren geht. | NN/g, GOV.UK, German UPA |
| Systemfehler: gestört, nicht mehr da, abgemeldet | Je Fall ein fester Satz. Für Unerwartetes reicht ein allgemeiner Satz; bekannte Fälle wie „inzwischen entfernt“ bekommen einen eigenen. | Atlassian, Camunda-Praxis |
| Läuft noch | Kein Satz, sondern eine Anzeige an der Stelle; ein Satz erst, wenn es länger dauert. | Material, Carbon |
| Format oder Bereich | Die Regel beschreiben, mit der konkreten Grenze und einem Beispiel. Die Eingabe nicht „ungültig“ oder „falsch“ nennen. Beim Datum je Fall ein festes Muster; trifft mehr zu, nur der wichtigste Fall. | GOV.UK (Text- und Datumsfelder), HSE, German UPA |
| Pflichtangabe fehlt | Eine Aufforderung mit dem Namen des Feldes, so wie es beschriftet ist. Am Feld und in der Übersicht oben steht derselbe Satz. | GOV.UK, HSE |
| Konflikt mit Vorhandenem | Das Vorhandene konkret nennen (Datum, Name) und die beiden möglichen Wege als Knöpfe anbieten. | German UPA |
| Geht im jetzigen Zustand nicht | Was nicht geht, warum, und der eine Schritt davor als Knopf („Bestätigung zurücknehmen“). | Microsoft Business Central, GOV.UK, HSE |
| Frage vor dem Entfernen | Nur bei Handlungen, die sich nicht rückgängig machen lassen; sonst lieber „Zurückholen“ danach. Titel nennt die Handlung mit Gegenstand, der Knopf trägt dasselbe Verb, Abbrechen ist die sichere Wahl. | Apple, German UPA, Microsoft |
| Erledigt | Kurz, nennt das Ergebnis, ein festes Kopfwort. Verschwindet beim nächsten Schritt oder nach etwa vier bis fünf Sekunden. | GOV.UK, Carbon, Kanton Zürich |
| Leer oder keine Treffer | Kein Fehlerstil. Sagen, was noch nicht da ist, und den ersten Schritt anbieten. | NN/g, German UPA |

## B. Die zehn häufigsten Fehler (von Lasse abgenommen)

### U1 · Eine Änderung ließ sich nicht speichern

Heute 43 Meldungen auf 22 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Technik gescheitert | Systemfehler | Systemfehler neben dem Knopf | ‹Gegenstand› wurde nicht gespeichert. | – |
| Angaben fehlen | hält an | rot am Feld; oben ‹Anzahl› Angaben fehlen | Satz am Feld je Angabe; oben: „‹Anzahl› Angaben fehlen“ | – |

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:199`, `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:277`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:252`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:308`, `app/(anwendung)/abrechnungen/[id]/page.tsx:96`, `app/(anwendung)/dokumente/page.tsx:292`, `app/(anwendung)/objekte/[id]/page.tsx:252`, `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:92`, `app/einrichtung/upload/objekte/page.tsx:285`, `components/abgleich-absender.tsx:232`, `components/abgleich-vermieter.tsx:153`, `components/aenderungskarte.tsx:356`, `components/artwahl.tsx:128`, `components/artwahl.tsx:57`, `components/blatteckdaten.tsx:314`, `components/blatteckdaten.tsx:388`, `components/dokument-dateien.tsx:158`, `components/dokumente-verbinden.tsx:93`, `components/dokumentname.tsx:64`, `components/finanzierungsformular.tsx:260`, `components/hinderniswege.tsx:137`, `components/hinderniswege.tsx:253`, `components/hinderniswege.tsx:293`, `components/hinderniswege.tsx:340`, `components/hinderniswege.tsx:458`, `components/hinderniswege.tsx:533`, `components/hinderniswege.tsx:734`, `components/lueckenkarten.tsx:377`, `components/lueckenkarten.tsx:426`, `components/miete-anpassen.tsx:110`, `components/mieter-ausgezogen.tsx:82`, `components/paketpruefung.tsx:106`, `components/pruefbildschirm.tsx:1074`, `components/pruefbildschirm.tsx:2427`, `components/pruefbildschirm.tsx:2688`, `components/rechnungsmaske.tsx:804`, `components/rueckfragen.tsx:339`, `components/sauber-gelesen.tsx:89`, `components/upload.tsx:883`, `components/verbrauchsanteil-vorschlag.tsx:81`, `components/zahlungskonto.tsx:65`, `lib/server/mietanpassung.ts:1949`, `lib/server/wiederherstellen.ts:76`

### U2 · Eine Seite oder Liste ließ sich nicht laden

Heute 41 Meldungen auf 30 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | Systemfehler | Systemfehler auf leerer Seite | ‹Gegenstand› ließ sich nicht laden. | Wiederholen |

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:168`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:472`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:587`, `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:228`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:260`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:147`, `app/(anwendung)/abrechnungen/[id]/page.tsx:91`, `app/(anwendung)/abrechnungen/page.tsx:157`, `app/(anwendung)/belege/pruefen/page.tsx:93`, `app/(anwendung)/dokumente/[id]/page.tsx:168`, `app/(anwendung)/dokumente/page.tsx:233`, `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:55`, `app/(anwendung)/einstellungen/page.tsx:96`, `app/(anwendung)/einstellungen/zahlungskonto/page.tsx:24`, `app/(anwendung)/einstellungen/zuordnung/page.tsx:24`, `app/(anwendung)/finanzen/page.tsx:58`, `app/(anwendung)/objekte/[id]/page.tsx:194`, `app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx:58`, `app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx:75`, `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:57`, `app/(anwendung)/objekte/page.tsx:69`, `app/(anwendung)/start/page.tsx:444`, `app/einrichtung/abschluss/page.tsx:391`, `app/einrichtung/objekt/page.tsx:146`, `app/einrichtung/objekt/page.tsx:386`, `app/einrichtung/upload/abrechnung/umlage/page.tsx:138`, `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:122`, `app/einrichtung/upload/objekte/page.tsx:266`, `app/page.tsx:84`, `components/abgleich-vermieter.tsx:122`, `components/anmeldeweg.tsx:123`, `components/anpassungspruefung.tsx:217`, `components/dokumente-verbinden.tsx:81`, `components/feldabgleich.tsx:180`, `components/mietverhaeltnisse-erfassung.tsx:1132`, `components/mietverhaeltnisse-erfassung.tsx:745`, `components/pruefbildschirm.tsx:318`, `components/rechnungsmaske.tsx:542`, `components/tagesgruss.tsx:201`, `components/upload.tsx:800`, `lib/rueckfragen.ts:589`

### U4 · Zum Schreiben passt kein Mietverhältnis

Heute 23 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Es gibt passende Mietverhältnisse | Frage | Frage mit Antworten | Zu welchem Mietverhältnis gehört dieses Schreiben? | ‹Mietverhältnis› |
| Es gibt noch keines | hält an | roter Hinweis | Für ‹Objekt› ist noch kein Mietverhältnis angelegt. | Mietverhältnis anlegen |

Fundstellen: `app/texte/schreibenmerkmal.ts:16`, `components/anpassungspruefung.tsx:325`, `components/anpassungspruefung.tsx:364`, `lib/mietanpassung.ts:622`, `lib/mietanpassung.ts:752`, `lib/mietanpassung.ts:844`, `lib/mietanpassung.ts:851`, `lib/mietanpassung.ts:871`, `lib/mietanpassung.ts:887`, `lib/server/archiv.ts:133`, `lib/server/archiv.ts:499`, `lib/server/archiv.ts:588`, `lib/server/archiv.ts:594`, `lib/server/archiv.ts:602`, `lib/server/archiv.ts:648`, `lib/server/archiv.ts:665`, `lib/server/archiv.ts:669`, `lib/server/mietanpassung.ts:1088`, `lib/server/mietanpassung.ts:1089`, `lib/server/mietanpassung.ts:1484`, `lib/server/mietanpassung.ts:616`, `lib/server/mietanpassung.ts:621`, `lib/vorauszahlungsaenderung.ts:137`

### U6 · Die Anschrift passt nur ungefähr zu einem Objekt

Heute 21 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Anschrift passt ungefähr | Frage | Frage mit Antworten; darunter Auf dem Dokument \| Am Objekt | Gehört das Dokument zu ‹Objekt›? | Ja · Anderes Objekt |

Fundstellen: `components/pruefbildschirm.tsx:2190`, `components/pruefbildschirm.tsx:2197`, `components/pruefbildschirm.tsx:2239`, `lib/anschrift.ts:1187`, `lib/anschrift.ts:539`, `lib/anschrift.ts:547`, `lib/anschrift.ts:548`, `lib/anschrift.ts:550`, `lib/anschrift.ts:559`, `lib/anschrift.ts:577`, `lib/anschrift.ts:583`, `lib/anschrift.ts:587`, `lib/anschrift.ts:592`, `lib/anschrift.ts:598`, `lib/server/archiv.ts:506`, `lib/server/mietanpassung.ts:628`, `lib/server/mietanpassung.ts:634`

### U12 · Die Anschrift passt zu mehreren Objekten

Heute 15 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Anschrift passt zu mehreren | Frage | Frage mit Antworten | Zu welchem Objekt gehört das Dokument? | ‹Objekt› · Neues Objekt |

Fundstellen: `app/(anwendung)/dokumente/page.tsx:259`, `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:28`, `components/objekt-fall.tsx:78`, `components/pruefbildschirm.tsx:2163`, `components/pruefbildschirm.tsx:2164`, `components/pruefbildschirm.tsx:2231`, `components/rechnungsmaske.tsx:1006`, `lib/anschrift.ts:1002`, `lib/anschrift.ts:1097`, `lib/rueckfragen.ts:603`, `lib/rueckfragen.ts:696`, `lib/rueckfragen.ts:700`, `lib/server/archiv.ts:501`, `lib/server/mietanpassung.ts:623`, `lib/server/mietanpassung.ts:637`

### U8 · Die Anschrift passt zu keinem Objekt oder fehlt

Heute 19 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Anschrift passt zu keinem | hält an | roter Hinweis | ‹Anschrift› passt zu keinem Ihrer Objekte. | ‹Objekt› · Neues Objekt |
| Keine Anschrift gelesen | hält an | roter Hinweis | Auf dem Dokument ist keine Anschrift zu lesen. | ‹Objekt› |

Fundstellen: `app/(anwendung)/belege/pruefen/page.tsx:298`, `app/(anwendung)/objekte/[id]/page.tsx:442`, `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:27`, `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:32`, `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:66`, `components/abrechnungspruefung.tsx:1935`, `components/objekt-fall.tsx:89`, `components/rechnungsmaske.tsx:940`, `components/rechnungsmaske.tsx:947`, `lib/anschrift.ts:1054`, `lib/anschrift.ts:1106`, `lib/anschrift.ts:1131`, `lib/rueckfragen.ts:596`, `lib/rueckfragen.ts:668`, `lib/rueckfragen.ts:683`, `lib/rueckfragen.ts:717`, `lib/server/archiv.ts:387`, `lib/server/mietanpassung.ts:639`

### U9 · Die Beträge ergeben nicht die Summe

Heute 17 Meldungen auf 5 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zu prüfen | Prüfmarke an der Summe | Die Positionen ergeben ‹Summe›, auf dem Dokument steht ‹Gesamt›. Es fehlen ‹Differenz›. | – |

Fundstellen: `app/texte/proben.ts:37`, `app/texte/proben.ts:39`, `app/texte/proben.ts:45`, `components/blatteckdaten.tsx:316`, `components/paketpruefung.tsx:62`, `components/rechnungsmaske.tsx:1318`, `components/rechnungsmaske.tsx:1882`, `lib/abrechnung/abrechnung.ts:562`, `lib/abrechnung/abrechnung.ts:580`, `lib/abrechnung/abrechnung.ts:627`, `lib/abrechnung/abrechnung.ts:649`, `lib/beleg/pruefung.ts:1595`, `lib/beleg/pruefung.ts:3778`, `lib/rueckfragen.ts:989`, `lib/rueckfragen.ts:990`, `lib/server/bestaetigen.ts:224`, `lib/server/bestaetigen.ts:241`

### U10 · Ein Dokument ließ sich nicht lesen

Heute 16 Meldungen auf 5 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Bei der Software, während neu versucht wird | zur Kenntnis | neutraler Satz | ‹Dokument› wird gleich noch einmal gelesen. | – |
| Bei der Software, danach | hält an | roter Hinweis | ‹Dokument› ließ sich nicht lesen. | Neu lesen |
| Beim Dokument | hält an | roter Hinweis | Auf ‹Dokument› ist nichts zu lesen. Laden Sie eine schärfere Aufnahme hoch. | Neu hochladen |

Fundstellen: `components/abrechnungspruefung.tsx:398`, `components/leseleiste.tsx:227`, `components/lesevorgang.tsx:195`, `components/lesevorgang.tsx:278`, `components/noch-einmal-lesen.tsx:26`, `components/objekt-aus-unterlagen.tsx:189`, `components/pruefbildschirm.tsx:260`, `components/upload.tsx:1009`, `components/warteseite.tsx:164`, `lib/server/belege.ts:1409`, `lib/server/belege.ts:1482`, `lib/server/belege.ts:937`, `lib/server/lesen.ts:249`, `lib/server/lesen.ts:253`, `lib/server/lesen.ts:371`, `lib/server/zusammenfuegen.ts:806`

### U11 · Eine Eingabe ist kein gültiger Betrag

Heute 16 Meldungen auf 9 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Tragen Sie einen Betrag in Euro ein, etwa 1.240,00. | – |

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:174`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:233`, `components/abrechnungspruefung.tsx:1172`, `components/abrechnungspruefung.tsx:1550`, `components/blatteckdaten.tsx:249`, `components/finanzierungsformular.tsx:107`, `components/hinderniswege.tsx:619`, `components/miete-anpassen.tsx:90`, `components/pruefbildschirm.tsx:1277`, `components/rechnungsmaske.tsx:756`, `components/vorauszahlungsaenderung.tsx:72`, `components/zustimmung.tsx:52`, `lib/rueckfragen.ts:224`, `lib/server/eigene-abrechnung.ts:1251`, `lib/server/mietanpassung.ts:1298`, `lib/server/vorwegabzug.ts:84`

### U13 · Vorauszahlung oder Personenzahl fehlt

Heute 15 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| In der Abrechnung | hält an | roter Hinweis | Bei ‹Mieter› (‹Einheit›) fehlt die Vorauszahlung. | Eintragen |
| Sonst | zu prüfen | Prüfmarke am Mietverhältnis | Vorauszahlung fehlt | – |

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:150`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:209`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:257`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:272`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:436`, `app/(anwendung)/start/page.tsx:256`, `app/texte/serverhindernisse.ts:31`, `components/hinderniswege.tsx:469`, `components/mietverhaeltnisse-erfassung.tsx:1556`, `components/mietverhaeltnisse-erfassung.tsx:1563`, `components/mietverhaeltnisse-erfassung.tsx:664`, `components/personen-aus-vertraegen.tsx:41`, `components/start-uebersicht.tsx:236`, `lib/abrechnung/abrechnung.ts:331`, `lib/abrechnung/abrechnung.ts:332`

### U14 · Ein Datum hat die falsche Form

Heute 15 Meldungen auf 8 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Datum gibt es nicht | hält an | rot am Feld | Dieses Datum gibt es nicht. | – |

Fundstellen: `app/api/mietanpassungen/[id]/zustimmung/route.ts:44`, `lib/betragsherkunft.ts:480`, `lib/rueckfragen.ts:222`, `lib/rueckfragen.ts:223`, `lib/server/eigene-abrechnung.ts:1222`, `lib/server/finanzen.ts:333`, `lib/server/finanzen.ts:343`, `lib/server/finanzen.ts:348`, `lib/server/finanzen.ts:350`, `lib/server/stammdaten.ts:545`, `lib/server/supabase.ts:98`, `lib/server/uebernahme.ts:1235`, `lib/server/verbrauchsmengen.ts:78`, `lib/server/vertragsanpassungen.ts:326`

### U24 · Ein Ende liegt vor dem Beginn

Heute 11 Meldungen auf 9 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Das ‹Mietende / Ende des Abrechnungszeitraums / …› liegt vor dem ‹Mietbeginn / Beginn› (‹Datum›). | – |

Fundstellen: `components/abrechnungspruefung.tsx:1288`, `components/aenderungskarte.tsx:186`, `components/blatteckdaten.tsx:230`, `components/blatteckdaten.tsx:240`, `components/mietverhaeltnisse-erfassung.tsx:1752`, `lib/abrechnung/zeit.ts:75`, `lib/server/bestaetigen.ts:157`, `lib/server/eigene-abrechnung.ts:2584`, `lib/server/stammdaten.ts:547`, `lib/server/supabase.ts:93`, `lib/server/verbrauchsmengen.ts:82`

## C. Die übrigen Ursachen

### Technik: Laden, Speichern, Server

#### U3 · Es wird noch geladen oder gerechnet

Heute 27 Meldungen auf 20 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Etwas wird geladen (Seite, Liste, Dokument) | zur Kenntnis | neutraler Satz | ‹Gegenstand› wird geladen …  (Mehrzahl: ‹Gegenstände› werden geladen …) | – |
| Es wird gerechnet, geprüft, gespeichert oder zurückgeholt | zur Kenntnis | neutraler Satz | ‹Gegenstand› wird ‹berechnet / geprüft / gespeichert / zurückgeholt› … | – |

Was sich ändert: Eine Schablone mit Gegenstand und festem Verb; nacktes „Wird geladen …“, „Es wird gerechnet“, „Prüfung läuft“ entfallen, und Gegenstände heißen so, wie der Vermieter sie nennt (Bankkonten statt Konten, Verteilerschlüssel statt Praxis, die Abrechnung statt Abschluss/Übersicht).

Vermeiden: Kurze Wartezeiten (unter etwa einer Sekunde) ganz ohne Satz zeigen; nur länger dauerndes Laden bekommt den Satz. Die doppelte Fassung für Finanzen (m1176/m1181) entfällt.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:173`, `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:477`, `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:233`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:265`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:152`, `app/(anwendung)/abrechnungen/[id]/page.tsx:102`, `app/(anwendung)/belege/pruefen/page.tsx:229`, `app/(anwendung)/dokumente/[id]/page.tsx:263`, `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:88`, `app/(anwendung)/einstellungen/zuordnung/page.tsx:53`, `app/(anwendung)/finanzen/page.tsx:126`, `app/(anwendung)/objekte/[id]/page.tsx:907`, `app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx:111`, `app/einrichtung/abschluss/page.tsx:510`, `app/einrichtung/upload/abrechnung/page.tsx:99`, `app/einrichtung/upload/abrechnung/pruefen/page.tsx:245`, `app/einrichtung/upload/abrechnung/pruefen/page.tsx:38`, `app/einrichtung/upload/abrechnung/umlage/page.tsx:170`, `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:315`, `components/aenderungskarte.tsx:328`, `components/ausgaben-karte.tsx:77`, `components/blattpruefer.tsx:784`, `components/dokument-dateien.tsx:250`, `components/dokumente-verbinden.tsx:164`, `components/entfernt-hinweise.tsx:100`, `components/mietverhaeltnisse-erfassung.tsx:1422`, `components/rechnungsmaske.tsx:1644`

#### U18 · Etwas gibt es nicht mehr (gelöscht oder nie vorhanden)

Heute 12 Meldungen auf 10 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Die Seite soll ein Dokument, eine Abrechnung oder ein Objekt zeigen, das es nicht mehr gibt (auch Adresse von Hand getippt) | Systemfehler | Systemfehler auf leerer Seite | ‹Dieses Dokument / Dieses Objekt / Diese Abrechnung› gibt es nicht mehr. | Zur Liste |
| Beim Speichern fehlt ein Objekt, eine Einheit oder ein Mietverhältnis (zum Beispiel in einem zweiten Fenster entfernt) | Systemfehler | Systemfehler neben dem Knopf | ‹Das Objekt / Die Einheit / Das Mietverhältnis› gibt es nicht mehr. Ihre Änderung wurde nicht gespeichert. | Neu laden |

Was sich ändert: Überall „Beleg“ und „Kennung“ weg, die irreführende Überschrift „Umlagepraxis nicht geladen“ entfällt, der Weg steht als Knopf statt „Laden Sie die Seite neu“ im Satz, und die Erklärung zu „ohne dass Sie es entfernt haben“ entfällt.

Vermeiden: Nach dem Entfernen eines Dokuments, einer Abrechnung oder eines Objekts keine offene Seite und keinen Link mehr darauf anbieten; die offene Ansicht beim Öffnen und Speichern still aktualisieren. Der Satz bleibt nur für Adressen von Hand und für ein zweites Fenster.

Fundstellen: `app/(anwendung)/dokumente/[id]/page.tsx:153`, `app/(anwendung)/finanzen/[id]/page.tsx:120`, `app/(anwendung)/objekte/[id]/page.tsx:175`, `app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx:51`, `app/anbindung/http.ts:1212`, `app/anbindung/http.ts:1428`, `components/aenderungskarte.tsx:201`, `components/lueckenkarten.tsx:163`, `components/mietverhaeltnisse-erfassung.tsx:1241`, `components/mietverhaeltnisse-erfassung.tsx:1337`, `components/mietverhaeltnisse-erfassung.tsx:142`, `components/rechnungsmaske.tsx:500`

#### U25 · Der Server ist gestört oder nicht erreichbar

Heute 10 Meldungen auf 7 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Speichern scheitert (Server nicht erreichbar, Anfrage nicht verarbeitet, Ablage verweigert) | Systemfehler | Systemfehler neben dem Knopf | ‹Gegenstand› wurde nicht gespeichert.  (zum Beispiel „Ihr Account wurde nicht gespeichert.“, „Das Dokument wurde nicht gespeichert.“) | – |
| Laden scheitert (Server nicht erreichbar, Datei aus der Ablage nicht zu holen) | Systemfehler | Systemfehler auf leerer Seite | ‹Gegenstand› ließ sich nicht laden.  (kennt die Stelle den Gegenstand nicht: „Ihre Angaben ließen sich nicht laden.“) | Wiederholen |

Was sich ändert: Sechs Wendungen für „etwas ging schief“ werden zu den zwei festen Sätzen; „Server“, „Anfrage“, „Stück“, Statuszahlen, englische Ablagetexte und durchgereichte Serversätze entfallen, und der Weg steht als Knopf „Wiederholen“ statt „später noch einmal versuchen“.

Vermeiden: Technische Texte der Ablage (m38, m165, m693, m985) und rohe Serversätze nie anzeigen, nur in das Protokoll schreiben; der Hochlade-Fall (m38) hat seinen Satz in Ursache 35.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx:141`, `app/anbindung/http.ts:459`, `app/anbindung/http.ts:520`, `app/einrichtung/konto/page.tsx:114`, `app/texte/serverfehler.ts:19`, `components/abrechnung-an-mieter.tsx:153`, `lib/server/ausgang.ts:247`, `lib/server/belege.ts:2654`, `lib/server/belege.ts:337`, `lib/server/belege.ts:900`

#### U31 · Das Entfernen einer Datei, eines Dokuments oder einer Rechnung ging schief

Heute 10 Meldungen auf 8 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Entfernen scheitert (Dokument, Objekt, Mietverhältnis, Abzug) | Systemfehler | Systemfehler neben dem Knopf | ‹Gegenstand› wurde nicht entfernt.  (zum Beispiel „Das Dokument wurde nicht entfernt.“, „Der Abzug wurde nicht entfernt.“) | – |
| Zuordnen scheitert (die zweite Hälfte von m780) | Systemfehler | Systemfehler neben dem Knopf | Die Zuordnung wurde nicht gespeichert. | – |

Was sich ändert: Eine Schablone für alle Gegenstände; „Datei“, „Kopie“, „Rechnung“ werden zu „Dokument“, der angehängte Serversatz entfällt, und m780/m882 melden nicht mehr zwei Dinge in einer Meldung.

**Offene Frage:** Lehnt der Server das Entfernen oder Zurückholen aus einem fachlichen Grund ab (zum Beispiel Dokument steckt schon in einer Abrechnung)? Dann bräuchte jeder solche Grund seinen eigenen Satz; der Satz „wurde nicht entfernt“ gilt nur für Technikfehler.

Fundstellen: `app/einrichtung/upload/objekte/page.tsx:163`, `components/blatt-entfernen.tsx:51`, `components/dieselbe-datei.tsx:86`, `components/dokument-dateien.tsx:185`, `components/dokument-dateien.tsx:82`, `components/dokument-entfernen.tsx:105`, `components/doppelverdacht-hinweis.tsx:59`, `components/hinderniswege.tsx:396`, `components/objekt-fall.tsx:105`, `components/upload.tsx:463`

#### U53 · Die Anmeldung ist abgelaufen

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Anmeldung ist abgelaufen | hält an | roter Hinweis | Ihre Anmeldung ist abgelaufen. | Anmelden |
| Die Anmeldung ließ sich nicht prüfen (Server) | Systemfehler | Systemfehler neben dem Knopf | Die Anmeldung ließ sich nicht prüfen. | – |

Was sich ändert: Die Beruhigungssätze („Ihre Eingaben stehen noch da“, „geht an derselben Stelle weiter“) und die Folgenerklärung zum Speichern entfallen; „erneut anmelden“ steht als Knopf, die vier Fassungen für „Anmeldung nicht erreichbar/nicht zu prüfen/nicht geklappt“ werden einer.

Vermeiden: Die Anmeldung im Hintergrund erneuern, solange die Einrichtung offen ist, damit sie dort gar nicht abläuft.

Fundstellen: `components/anmeldeweg.tsx:79`, `components/sitzungsdialog.tsx:66`, `components/sitzungsdialog.tsx:98`, `lib/server/anmeldung.ts:90`, `lib/server/supabase.ts:151`

#### U57 · Die Vorschau (Seite oder Datei) eines Dokuments ließ sich nicht laden

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Vorschau eines Dokuments (Seite oder Datei) ließ sich nicht laden | Systemfehler | Systemfehler auf leerer Seite | Die Vorschau von ‹Dokument› ließ sich nicht laden. | Wiederholen |

Was sich ändert: Fünf Fassungen („nicht zu holen“, „ließ sich nicht laden“, „konnte nicht geladen werden“) werden einer, „Seite“ und „Datei“ werden zu „Vorschau von ‹Dokument›“, der Serversatz und die falsche Überschrift „Bereits freigegeben —“ (m983) entfallen, und „Datei öffnen“ als zweiter Knopf entfällt.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:689`, `app/anbindung/http.ts:560`, `components/blattpruefer.tsx:778`, `components/blattpruefer.tsx:912`, `components/blattpruefer.tsx:932`

#### U66 · Die Rückfrage hat sich erledigt oder die Antwort passt nicht

Heute 4 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Die Frage ist schon beantwortet oder braucht keine Antwort mehr (veraltete Ansicht) | zur Kenntnis | neutraler Satz | Die Frage zu ‹Dokument› hat sich erledigt. | – |
| Die Antwort passt nicht zur Frage (nur bei einem Programmfehler) | Systemfehler | Systemfehler neben dem Knopf | Ihre Antwort wurde nicht gespeichert. | – |

Was sich ändert: Vier Fassungen werden zwei: Fachwörter („Zu ‚stimmt‘ gehört keine Angabe“, „Anpassung braucht keine Zustimmung“) entfallen, und „Laden Sie die Ansicht neu“ steht nicht mehr im Satz.

Vermeiden: Die Ansicht beim Klick auf eine erledigte Frage selbst aktualisieren; Antwortknöpfe nur passend zur Frage anbieten (m163 kommt dann nie).

Fundstellen: `lib/rueckfragen.ts:209`, `lib/server/mietanpassung.ts:1921`, `lib/server/mietanpassung.ts:1922`, `lib/server/rueckfragen.ts:116`

#### U83 · Der Stand hat sich inzwischen geändert

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokument oder Abrechnung hat sich geändert, seit sie geöffnet wurden | hält an | roter Hinweis | ‹Dieses Dokument / Die Abrechnung› hat sich inzwischen geändert. | Neu laden |
| Die Zahlen haben sich geändert, seit das Dokument erzeugt wurde | hält an | roter Hinweis | Die Zahlen der Abrechnung haben sich seit dem Erzeugen des Dokuments geändert. | – |

Was sich ändert: „Gespeichert wurde nichts“ und die Handlungsanweisungen („Laden Sie die Ansicht neu“, „Sehen Sie sich die neuen Zahlen an und entscheiden Sie …“) entfallen; der Weg steht als Knopf „Neu laden“, beim erzeugten Dokument genügt der Erzeugen-Knopf der Seite.

Vermeiden: Das Dokument bei geänderten Zahlen von selbst neu erzeugen und die Ansicht von selbst aktualisieren, statt zu melden.

Fundstellen: `lib/server/archiv.ts:949`, `lib/server/ausgang.ts:469`, `lib/server/schnappschuss.ts:122`

#### U84 · Ein entferntes Dokument ließ sich nicht zurückholen

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zurückholen scheitert (Technik) | Systemfehler | Systemfehler neben dem Knopf | Das Dokument wurde nicht zurückgeholt. | – |
| Das Dokument lässt sich nicht mehr zurückholen | hält an | roter Hinweis | Das Dokument lässt sich nicht mehr zurückholen. | Neu hochladen |

Was sich ändert: Die Überschrift „Nicht zurückgeholt“, der Serversatz und die Stufe S/1 für denselben Vorgang entfallen; der Weg „Laden Sie es neu hoch“ steht als Knopf.

Fundstellen: `components/archivliste.tsx:64`, `components/entfernt-hinweise.tsx:76`, `lib/server/wiederherstellen.ts:81`

### Hochladen und Lesen

#### U15 · Die Datei liegt im falschen Schritt

Heute 14 Meldungen auf 5 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Gelesene Art weicht von der Art des Schritts ab, oder es wurde nichts Passendes erkannt (Mietvertrag, eigene Abrechnung, auch Messdienstabrechnung statt eigener Abrechnung); darunter Tabelle „Hochgeladen als \| Gelesen als“; wurde nichts erkannt, ist die zweite Antwort „Entfernen“ | Frage | Frage mit Antworten | Was ist ‹Dokument›? | ‹Art laut Schritt› · ‹gelesene Art› |
| Eine zweite Prüfung zweifelt an der Art, die Angaben sind aber gelesen | zu prüfen | Prüfmarke | ‹Dokument› sieht nicht nach ‹einem Mietvertrag / Ihrer Abrechnung / einer Messdienstabrechnung› aus. | – |
| Dokument wurde nach der Bestätigung in einen anderen Schritt gelegt | zur Kenntnis | neutraler Satz | ‹Dokument› liegt jetzt unter ‹Schritt›.  (Mehrzahl: „‹Anzahl› Dokumente liegen jetzt unter ‹Schritt›.“) | Zu ‹Schritt› |
| Eine XML-Datei liegt im Schritt Mietverträge | hält an | roter Hinweis | ‹Dateiname› ist eine elektronische Rechnung und kein Mietvertrag. | Zu Rechnungen |
| Aus einem ungelesenen oder falsch eingeordneten Dokument soll ein Mietverhältnis entstehen (nur bei einem Programmfehler) | Systemfehler | Systemfehler neben dem Knopf | Das Mietverhältnis wurde nicht gespeichert. | – |

Was sich ändert: Zwölf Fassungen werden fünf: die Abweichung ist überall dieselbe Frage mit der Art als Antwort statt „Ist das wirklich …?“, „Mit Vorsicht“ und „Bitte prüfen Sie“, Beleg/Datei/Blatt/Schreiben werden zu „Dokument“, und die Aufforderungen „entfernen Sie es oben“ und „Legen Sie sie zu den Rechnungen“ entfallen.

Vermeiden: Im Schritt Mietverträge keine XML-Dateien annehmen und stattdessen von selbst zu den Rechnungen legen; „Übernehmen“ erst anbieten, wenn das Dokument gelesen und als Mietvertrag bestätigt ist (m121, m658 kommen dann nie).

Fundstellen: `app/(anwendung)/dokumente/[id]/page.tsx:349`, `components/abrechnungspruefung.tsx:1715`, `components/abrechnungspruefung.tsx:425`, `components/abrechnungspruefung.tsx:441`, `components/paketpruefung.tsx:115`, `components/pruefbildschirm.tsx:2914`, `components/pruefbildschirm.tsx:296`, `components/pruefbildschirm.tsx:309`, `components/upload.tsx:166`, `lib/beleg/pruefung.ts:3591`, `lib/beleg/pruefung.ts:3605`, `lib/server/belege.ts:278`, `lib/server/bestaetigen.ts:425`, `lib/server/uebernahme.ts:1042`

#### U19 · Es wird noch gelesen

Heute 12 Meldungen auf 7 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokumente werden gelesen (in Listen als Kurzmarke „wird gelesen“) | zur Kenntnis | neutraler Satz | Dokumente werden gelesen: ‹n› von ‹Anzahl›.  (ein Dokument: „‹Dokument› wird gelesen …“; Restzeit als eigene Zeile „noch etwa ‹Minuten› Minuten“) | – |
| Ein Dokument wird neu gelesen | zur Kenntnis | neutraler Satz | ‹Dokument› wird neu gelesen … | – |
| Der Schritt ist noch nicht abgeschickt (in Listen als Kurzmarke „noch nicht gelesen“) | zur Kenntnis | neutraler Satz | ‹Dokument› wird gelesen, sobald Sie ‹Schritt› abgeschickt haben. | – |
| Gelesen, die Angaben werden eingetragen | zur Kenntnis | neutraler Satz | Die Angaben werden übernommen … | – |

Was sich ändert: Zwölf Fassungen mit „Unterlagen“, „Datei liegt und wird gelesen“, „Schreiben“ und nacktem „Noch nicht gelesen.“ werden vier mit festem Gegenstand „Dokument“, und der Grund fürs Nichtlesen steht immer dabei.

Fundstellen: `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:30`, `components/abrechnungspruefung.tsx:389`, `components/anpassungspruefung.tsx:242`, `components/dokument-dateien.tsx:205`, `components/dokumente-verbinden.tsx:127`, `components/leseleiste.tsx:223`, `components/objekt-aus-unterlagen.tsx:166`, `components/offene-rechnungen.tsx:26`, `components/pruefbildschirm.tsx:253`, `components/warteseite.tsx:137`, `lib/server/belege.ts:859`, `lib/server/lesen.ts:255`

#### U26 · Alles Wichtige ist klar gelesen

Heute 10 Meldungen auf 5 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Alle Angaben eines Dokuments sind klar gelesen, es steht noch zur Übernahme an | erledigt | grüne Meldung | Alle Angaben sind klar gelesen. | – |
| Klar gelesen und schon übernommen (ohne Prüfbildschirm) | erledigt | grüne Meldung | ‹Dokument› ist klar gelesen und übernommen. | – |
| Kurzmarke an der Zeile | erledigt | Anzeige ohne Satz | klar gelesen | – |

Was sich ändert: Stufe überall 4 (grün) statt 3 oder 4; „Bitte einmal überfliegen“, „Sie können direkt übernehmen“, „Ändern können Sie die Angaben am Abschluss“ und die Zählerangabe „‹n› von ‹N› Angaben gefunden“ entfallen.

**Offene Frage:** Der Satz in m554 „Mit der Bestätigung unten gelten sie als von Ihnen geprüft“ entfällt im Vorschlag, weil es ein Häkchen „Geprüft“ nicht gibt (Regel 9). Muss dieser Hinweis auf dem Bildschirm „Umlagepraxis bestätigen“ stehen bleiben?

Fundstellen: `app/(anwendung)/belege/pruefen/page.tsx:349`, `components/abrechnungspruefung.tsx:1766`, `components/abrechnungspruefung.tsx:355`, `components/blatteckdaten.tsx:79`, `components/pruefbildschirm.tsx:1971`, `components/pruefbildschirm.tsx:1973`, `components/pruefbildschirm.tsx:2779`, `components/pruefbildschirm.tsx:2790`, `components/rechnungsmaske.tsx:1546`, `components/sauber-gelesen.tsx:110`

#### U27 · Eine Angabe ist nicht sicher gelesen

Heute 10 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Ein Wert wurde gelesen, aber nicht sicher (Mietvertrag, Abrechnung, Rechnung) | zu prüfen | Prüfmarke | ‹Angabe› ‹Wert›: nicht sicher gelesen.  (zum Beispiel „Mietbeginn 01.03.2024: nicht sicher gelesen.“, „Gesamtkosten 12.480,00 €: nicht sicher gelesen.“) | – |
| Kurzmarke an der Angabe (Liste, Zeile) | zu prüfen | Prüfmarke | prüfen | – |
| Sammelhinweis oben auf dem Abschluss | zu prüfen | Prüfmarke | ‹Anzahl› Angaben zu prüfen | – |

Was sich ändert: Stufe überall 2 (Prüfmarke) statt teils rot; die Fragesätze („Wann begann das Mietverhältnis?“, „Stimmt das?“), „Wir haben … gelesen“, „bitte prüfen“, „unsicher gelesen“ und „gelesen, zu prüfen“ werden eine Schablone und ein Kurzwort, und die Begründung „Benötigt für: ‹Zweck›“ entfällt.

Fundstellen: `app/einrichtung/abschluss/ansehen.ts:60`, `app/einrichtung/abschluss/page.tsx:533`, `components/blattpruefer.tsx:104`, `components/blattpruefer.tsx:105`, `components/offene-rechnungen.tsx:27`, `components/pruefbildschirm.tsx:2060`, `lib/rueckfragen.ts:125`, `lib/rueckfragen.ts:135`, `lib/rueckfragen.ts:181`

#### U35 · Ein Upload ist technisch gescheitert

Heute 8 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Hochladen ist gescheitert (Verbindung abgerissen, Ablage nicht erreichbar, Ablage verweigert) | Systemfehler | Systemfehler neben dem Knopf | ‹Dateiname› wurde nicht hochgeladen. | Neu hochladen |

Was sich ändert: Acht Fassungen werden einer: „nicht abgelegt“, „Platz nicht angelegt“, „Stück abgewiesen“, Statuszahlen, Fehlerkürzel und KB-Angaben entfallen, und der Weg steht als Knopf.

Vermeiden: Das Hochladen bei abgerissener Verbindung selbst wiederholen und erst nach mehreren Versuchen melden.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:595`, `app/anbindung/http.ts:623`, `components/upload.tsx:422`, `components/upload.tsx:590`, `lib/server/supabase.ts:445`, `lib/server/supabase.ts:449`, `lib/server/supabase.ts:473`, `lib/server/supabase.ts:482`

#### U47 · Zwei Dokumente passen nicht zusammen

Heute 6 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zwei Dokumente lassen sich nicht verbinden (verschiedene Objekte, verschiedene Schritte, schon übernommen) | hält an | roter Hinweis | Die beiden Dokumente lassen sich nicht verbinden: ‹sie gehören zu verschiedenen Objekten / sie liegen in verschiedenen Schritten / ‹Dokument› ist schon übernommen›. | – |
| Am zweiten Dokument stehen schon Angaben von Ihnen (vor dem Verbinden gefragt statt danach gemeldet) | Frage | Frage mit Antworten | Zu ‹Dokument› haben Sie schon Angaben eingetragen (‹Entwurf, Notiz, Art›). Trotzdem verbinden? | Verbinden · Abbrechen |
| Eine Seite passt nicht zur Seite davor | zu prüfen | Prüfmarke | Seite ‹N› nennt ‹eine andere Einheit / ein anderes Objekt / eine andere Rechnungsnummer / ein anderes Jahr› als die Seite davor.  /  Seite ‹N› ist ‹Art›, die Seite davor ‹Art›.  /  Seite ‹N› trägt dieselbe Seitenzahl wie Seite ‹M›. | – |
| Verbinden an einer angehängten Seite (nur bei einem Programmfehler) | Systemfehler | Systemfehler neben dem Knopf | Die Dokumente wurden nicht verbunden. | – |

Was sich ändert: Sechs Fassungen werden vier: die Gründe stehen in einem Satz mit festem Gegenstand, „Belegnummer“ wird „Rechnungsnummer“, und das nachträgliche „gingen sie verloren“ wird eine Frage vorher.

Vermeiden: Verbinden nur für Dokumente desselben Objekts und Schritts anbieten, nicht für übernommene und nur an der ersten Seite; dann kommen m869, m870, m871 und m872 nie.

Fundstellen: `lib/beleg/zusammenfuegen.ts:1307`, `lib/server/zusammenfuegen.ts:899`, `lib/server/zusammenfuegen.ts:903`, `lib/server/zusammenfuegen.ts:907`, `lib/server/zusammenfuegen.ts:912`, `lib/server/zusammenfuegen.ts:917`

#### U58 · Das Foto/der Scan ist nicht lesbar, bitte neu aufnehmen

Heute 5 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Lesen ist gescheitert (Technik) | hält an | roter Hinweis | ‹Dokument› ließ sich nicht lesen. | Neu lesen |
| Auf dem Dokument ist nichts zu lesen (auch als Kurzmarke „nichts zu lesen“ in Listen) | hält an | roter Hinweis | Auf ‹Dokument› ist nichts zu lesen. | Neu hochladen |

Was sich ändert: Stufe überall 1; „Aufnahme“, „Blatt“, „Paket“, die Anleitung zum Fotografieren und „Legen Sie die Datei danach erneut ab“ entfallen (der Knopf trägt den Weg), und der abgenommene Zusatz „schärfere Aufnahme“ entfällt, weil „Aufnahme“ nach Lasses Wortliste nicht mehr gilt.

Vermeiden: Beim Hochladen schon die Schärfe prüfen und ein unlesbares Foto gleich ablehnen, statt erst nach dem Lesen zu melden.

Fundstellen: `app/(anwendung)/dokumente/page.tsx:136`, `components/pruefbildschirm.tsx:1929`, `components/pruefbildschirm.tsx:267`, `lib/beleg/pruefung.ts:1482`, `lib/beleg/pruefung.ts:3580`

#### U67 · Darf ich das Fenster schließen, während gelesen wird?

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Während des Lesens (Leseleiste, unten auf jeder Seite) | zur Kenntnis | neutraler Satz | Sie können weitermachen. | – |
| Beim Beenden der Sitzung („Bis später“, Wartebildschirm) | zur Kenntnis | neutraler Satz | Sie können die Seite schließen, das Lesen läuft weiter. | – |

Was sich ändert: Der Widerspruch ist aufgelöst: nur noch „das Lesen läuft weiter“, und „Lassen Sie dieses Fenster offen … geschlossen bricht das Lesen ab“ entfällt.

**Offene Frage:** Nach ADR 0311 liest der Server nach dem Abschicken selbst weiter, auch bei geschlossenem Fenster; damit stimmt m588 („geschlossen bricht das Lesen ab“) nicht mehr. Gilt das auch für Dokumente, deren Schritt noch nicht abgeschickt ist?

Fundstellen: `app/einrichtung/spaeter/page.tsx:63`, `components/leseleiste.tsx:237`, `components/leseleiste.tsx:273`, `components/warteseite.tsx:134`

#### U68 · Ein gelesener Wert ist kein Datum, keine Zahl, kein Betrag

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Ein gelesener Wert ließ sich nicht als Datum, Betrag oder Zahl lesen | zu prüfen | Prüfmarke | ‹Angabe›: ‹Wert› ließ sich nicht als ‹Datum / Betrag / Zahl› lesen.  (zum Beispiel „Mietbeginn: 31.02.2024 ließ sich nicht als Datum lesen.“) | – |

Was sich ändert: Vier Fassungen werden eine; „ist kein Datum“, „steht da, ist aber nicht zu lesen“ und die Umschreibung „Wohnflaeche“ entfallen.

Vermeiden: Datumsfelder mit Datumsauswahl, Betragsfelder, die „€“ und Leerzeichen hinnehmen, und Flächenfelder, die „m²“ hinnehmen; den gelesenen Wert vor der Anzeige so bereinigen, dass die Meldung kaum noch auftritt.

Fundstellen: `lib/beleg/pruefung.ts:2572`, `lib/beleg/pruefung.ts:2672`, `lib/beleg/pruefung.ts:2675`, `lib/beleg/pruefung.ts:2715`

#### U69 · Der Mietbetrag ist nicht eindeutig zu lesen

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Die Beträge ergeben nicht die Gesamtmiete | zu prüfen | Prüfmarke | Die Beträge ergeben ‹Summe›, als Gesamtmiete steht ‹Betrag› da. Es fehlen ‹Differenz›. | – |
| Die Kaltmiete wurde nicht gelesen, die Gesamtmiete schon | zu prüfen | Prüfmarke | Die Kaltmiete wurde nicht gelesen, als Gesamtmiete steht ‹Betrag› da. | – |
| Ein Betrag steht nicht als eigene Zeile auf dem Dokument | zu prüfen | Prüfmarke | ‹Betrag› für ‹Position› steht nicht als eigene Zeile auf dem Dokument. | – |

Was sich ändert: Der erste Fall folgt dem abgenommenen Satz „Die Positionen ergeben …“; Rechenbeispiele, „Bitte auf dem Dokument nachsehen“, „nicht vorbelegt“ und „Bitte selbst eintragen“ entfallen.

Fundstellen: `lib/beleg/pruefung.ts:2498`, `lib/beleg/pruefung.ts:2526`, `lib/beleg/vertragsangaben.ts:544`, `lib/beleg/vertragsangaben.ts:621`

#### U70 · Mehrere Schreiben in einer Datei

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Ab einer Seite beginnt vermutlich ein zweites Dokument (Vertragsprüfung, Dokumentprüfung, Startseite) | zu prüfen | Prüfmarke | Ab Seite ‹N› beginnt vermutlich ein zweites Dokument vom ‹Datum›. Angaben daraus können mitgelesen sein. | – |
| Ob ein zweites Dokument beginnt, ließ sich nicht erkennen | zu prüfen | Prüfmarke | Ob in ‹Dokument› ein zweites Dokument beginnt, ließ sich nicht erkennen. | – |

Was sich ändert: Stufe überall 2 statt teils 3; „Schreiben“ und „Datei“ werden „Dokument“, und „Bitte prüfen, ob sie zum Vertrag gehören“ entfällt.

Fundstellen: `lib/beleg/schreiben.ts:139`, `lib/beleg/schreiben.ts:142`, `lib/server/archiv.ts:462`, `lib/server/archiv.ts:463`

#### U85 · Angabe nicht erkannt oder nicht genannt

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Eine Angabe wurde auf dem Dokument nicht gefunden | zur Kenntnis | neutraler Satz | nicht gefunden | – |

Was sich ändert: Aus „nicht gefunden“, „nicht erkannt“ und „nicht genannt“ wird überall „nicht gefunden“.

Fundstellen: `components/anpassungspruefung.tsx:271`, `components/anpassungspruefung.tsx:275`, `components/blattpruefer.tsx:105`

#### U86 · Das Format der hochgeladenen Datei wird nicht angenommen

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Format wird nicht angenommen | hält an | roter Hinweis | ‹Dateiname› hat ein Format, das nicht angenommen wird. Sie können PDF, XML oder ein Foto (JPEG, PNG, WEBP, HEIC, HEIF, TIFF) hochladen. | – |
| XML-Datei, die keine Rechnung ist | hält an | roter Hinweis | ‹Dateiname› ist eine XML-Datei, aber keine Rechnung. Laden Sie die Rechnung als PDF oder Foto hoch. | – |

Was sich ändert: Ein Satz statt dreier Wortlaute; Formate einheitlich aufgezählt; „Belegtyp“, „Dateityp, den die Ablage annimmt“, „CrossIndustryInvoice/XRechnung/ZUGFeRD“ und der erkannte Typ entfallen.

Vermeiden: Die Dateiauswahl zeigt nur die erlaubten Formate; der Satz bleibt nur für Dateien, die per Ziehen abgelegt werden.

Fundstellen: `lib/beleg/sortierung.ts:214`, `lib/beleg/sortierung.ts:227`, `lib/server/belege.ts:261`

#### U87 · Die zuletzt gefundene Angabe wird gezeigt

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zur Kenntnis | Anzeige ohne Satz | ‹Angabe›: ‹Wert› | – |

Was sich ändert: Eine Anzeige für Leseleiste und Warteseite; der Vorspann „Zuletzt gefunden:“ entfällt; Beträge als „240,00 €“ statt „240,00 EUR“; Namen der Angaben nur aus der festen Wortliste (Kaltmiete, Einheiten, Mietbeginn).

Fundstellen: `app/texte/fundstuecke.ts:84`, `components/leseleiste.tsx:248`, `components/warteseite.tsx:170`

#### U88 · Gelesen als ‹Art›

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Gelesen, noch nicht bestätigt | zur Kenntnis | neutraler Satz | Gelesen als ‹Dokumentart›. | – |
| Noch nicht eingeordnet | zur Kenntnis | neutraler Satz | Die Dokumentart ist noch nicht bestimmt. | – |
| Von Ihnen bestätigt, gleiche Art | zur Kenntnis | neutraler Satz | Von Ihnen als ‹Dokumentart› bestätigt am ‹Datum›. | – |
| Von Ihnen bestätigt, Gelesenes weicht ab | zur Kenntnis | neutraler Satz | Von Ihnen als ‹Dokumentart› bestätigt, gelesen als ‹Dokumentart›. | – |

Was sich ändert: Vier feste Zustände statt dreier Satzbauten; auf dem Bildschirm „Objekt anlegen“ steht vorn ‹Dateiname›: dazu, „Datei ohne Namen“ entfällt; „Zurücknehmen“ bleibt als gewöhnlicher Bedienknopf der Zeile und ist hier nicht Teil der Meldung.

Fundstellen: `components/artwahl.tsx:136`, `components/artwahl.tsx:68`, `components/objekt-aus-unterlagen.tsx:226`

#### U89 · Aus dem Schreiben ist kein neuer Betrag in Euro gelesen

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Schreiben zur Mietanpassung auf der Prüfseite | hält an | rot am Feld | Auf dem Schreiben zur Mietanpassung ist kein neuer Betrag in Euro gelesen. | – |
| Rechnung auf der Prüfseite | hält an | rot am Feld | Auf der Rechnung ist kein Betrag in Euro gelesen. | – |
| Startseite, offene Aufgabe | zu prüfen | Prüfmarke | Beim Schreiben zur Mietanpassung für ‹Mieter› (‹Einheit›) fehlt der neue Betrag. | Eintragen |

Was sich ändert: Das „Bitte“ und „Mieterhöhung“ entfallen; Start- und Prüfseite nennen das Dokument beim Namen; auf der Startseite Stufe Prüfmarke statt neutral und Mieter/Einheit im Satz, dazu der Knopf „Eintragen“, weil der Betrag auf einem anderen Bildschirm einzutragen ist.

Fundstellen: `components/anpassungspruefung.tsx:423`, `components/vertragsanpassungen.tsx:180`, `lib/server/archiv.ts:574`

#### U127 · Die hochgeladene Datei ist leer

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | roter Hinweis | ‹Dateiname› ist leer. | – |

Was sich ändert: Beide Renderer zeigen denselben Satz mit Dateiname; „Die Datei ist leer.“ ohne Namen entfällt.

Fundstellen: `lib/beleg/sortierung.ts:205`, `lib/server/belege.ts:251`

#### U128 · Die Datei ist zu groß

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zu viele MB | hält an | roter Hinweis | ‹Dateiname› ist ‹Größe› MB groß, angenommen werden Dateien bis 25 MB. | – |
| Zu viele Megapixel | hält an | roter Hinweis | ‹Dateiname› hat ‹Zahl› Megapixel, angenommen werden bis zu 100. Fotografieren oder scannen Sie mit geringerer Auflösung. | – |

Was sich ändert: MB statt MiB; beide Sätze nennen die Datei und die Grenze; „Ablage“ und „Bitte“ entfallen; der erste Fall bekommt den Dateinamen.

Vermeiden: Zu große Fotos werden vor dem Hochladen im Browser verkleinert; dann entfällt der Megapixel-Satz.

Fundstellen: `lib/server/belege.ts:134`, `lib/server/belege.ts:293`

#### U129 · Vom Vertrag fehlen die ersten Seiten

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Aus dem Mietvertrag ließ sich nichts lesen | zu prüfen | Prüfmarke | Aus dem Mietvertrag ließ sich keine der ‹Anzahl› Angaben lesen. Meist fehlen die ersten Seiten, auf denen Mieter, Anschrift und Miete stehen. | Neu hochladen |
| Nur hintere Seiten erkannt | zu prüfen | Prüfmarke | Vom Mietvertrag fehlen die ersten Seiten, das Dokument beginnt bei ‹§ Nr oder Überschrift›. | Neu hochladen |

Was sich ändert: Zwei Fälle mit je einem kurzen Satz statt Kasten mit mehreren Sätzen; „Vertragsanfang“, „Wir sehen“ und der Vergleich mit dem Ausfüllen von Hand entfallen; neuer Knopf „Neu hochladen“, weil das Nachladen auf einem anderen Bildschirm liegt (heute nur Text).

Fundstellen: `app/texte/seiteninhalt.ts:26`, `components/pruefbildschirm.tsx:1944`

#### U130 · Die Art kann erst bestätigt werden, wenn das Dokument gelesen ist

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Die Art lässt sich erst bestätigen, wenn das Dokument gelesen ist. | – |

Was sich ändert: Ein Satz, der Art und Dokument nennt; beide heutigen Fassungen entfallen.

Vermeiden: Der Artwähler bleibt gesperrt, bis das Dokument gelesen ist; der Satz erscheint dann nur noch bei einem Programmfehler.

Fundstellen: `lib/server/belege.ts:1344`, `lib/server/bestaetigte-art.ts:109`

#### U131 · Wonach gesucht wird

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zur Kenntnis | Anzeige ohne Satz | Gesucht wird: ‹Angabe› | – |

Was sich ändert: Die lange Beispielliste entfällt; die Namen der Angaben kommen aus der festen Wortliste.

Fundstellen: `app/texte/gesucht.ts:36`, `components/gesucht-wird.tsx:36`

#### U132 · Es wurden Beträge falsch gelesen: Monatsbetrag statt Jahr

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Monatsbetrag statt Betrag des Zeitraums, nicht übernommen | zu prüfen | Prüfmarke | ‹Betrag› ist der Monatsbetrag der neuen Vorauszahlung, nicht die Summe für den Abrechnungszeitraum, und wurde nicht übernommen. | – |
| Neue Vorauszahlung weicht stark von der bisherigen ab | zu prüfen | Prüfmarke | Ist ‹Betrag› die neue Vorauszahlung für einen Monat? [Tabelle: Auf dem Dokument ‹Betrag› \| Eingetragen ‹Betrag›] | – |

Was sich ändert: Zwei Lagen getrennt benannt; „Blatt“, „uebernommen“ und „Bitte prüfen Sie“ entfallen; die Abweichung steht als Frage mit kleiner Tabelle statt als Satz.

Fundstellen: `lib/beleg/pruefung.ts:3754`, `lib/vorauszahlungsaenderung.ts:178`

#### U133 · Mehrere Dateien auf einmal hochladen

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietverträge hochladen | zur Kenntnis | neutraler Satz | Sie können mehrere Dateien auf einmal hochladen, auch Schreiben zur Mietanpassung. | – |
| Alte Abrechnungen hochladen | zur Kenntnis | neutraler Satz | Sie können mehrere Dateien auf einmal hochladen. Zu welchem Objekt eine Abrechnung gehört, wird aus ihrer Anschrift gelesen. | – |
| Hinweis zur Weitergabe an Mistral AI | zur Kenntnis | neutraler Satz | Zum Lesen werden die Dokumente an den Dienst Mistral AI weitergegeben. | – |

Was sich ändert: Zwei Hinweise für zwei Bildschirme statt einer vermischten Zeile; „Mieterhöhungen“ wird „Schreiben zur Mietanpassung“, „Unterlagen“ wird „Dokumente“; die Weitergabe an Mistral AI ist ein eigener Satz.

**Offene Frage:** Der Hinweis zur Weitergabe an Mistral AI steht heute nur auf der Mietvertrags-Seite. Soll er auf jedem Bildschirm mit Hochladen stehen, einmal zentral (z. B. bei der Anmeldung) oder bleibt es dabei?

Fundstellen: `app/einrichtung/upload/abrechnung/page.tsx:115`, `app/einrichtung/upload/mietvertraege/page.tsx:116`

#### U134 · Das Dokument ist nicht vollständig/klar gelesen

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietvertrag | zu prüfen | Prüfmarke | Im Mietvertrag sind ‹Anzahl› Angaben nicht sicher gelesen. | – |
| Abrechnung | zu prüfen | Prüfmarke | In der Abrechnung sind ‹Anzahl› Angaben nicht sicher gelesen. | – |

Was sich ändert: Beide Dokumente zählen die unsicheren Angaben; bei der Abrechnung Stufe Prüfmarke statt rot, der Verweis „auf der Karte“ und „Bitte“ entfallen.

Vermeiden: Nach „Klar gelesen ist fertig“ trägt jede unklare Angabe selbst die Prüfmarke; der Zählsatz kann entfallen. Ist alles klar, kommt die Erfolgsmeldung.

Fundstellen: `lib/rueckfragen.ts:856`, `lib/server/eigene-abrechnung.ts:810`

#### U135 · Seiten des Dokuments fehlen

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Seitenzahl auf dem Dokument passt nicht zur gelesenen Seitenzahl | zu prüfen | Prüfmarke | Laut Seitenangabe hat das Dokument ‹Anzahl› Seiten, gelesen sind ‹Anzahl›. | Neu hochladen |
| Einzelne Seiten fehlen laut Seitenzahlen | zu prüfen | Prüfmarke | Laut den Seitenzahlen fehlt Seite ‹N›. / Laut den Seitenzahlen fehlen die Seiten ‹N, N und N›. | Neu hochladen |

Was sich ändert: m189 war ein Kasten, der mehrere Gründe sammelte (Zweifel an der Art, Gründe der Prüfseite, fehlende Seiten); jeder Grund bekommt künftig seine eigene Prüfmarke, die Gründe der anderen Ursachen stehen dort. Neuer Knopf „Neu hochladen“.

Fundstellen: `components/pruefbildschirm.tsx:1911`, `lib/beleg/zusammenfuegen.ts:518`

#### U136 · Der Name eines Dokuments ist ungültig

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Name zu lang | hält an | rot am Feld | Der Name des Dokuments darf höchstens 120 Zeichen lang sein. | – |
| Name nicht als Text angekommen (Server) | Systemfehler | Systemfehler neben dem Knopf | Der Name des Dokuments wurde nicht gespeichert. | – |

Was sich ändert: „Steuerzeichen“, „unsichtbares Zeichen“ und „muss Text sein“ entfallen; nur die Länge ist ein eigener Satz, alles andere der Systemfehler-Satz.

Vermeiden: Das Namensfeld lässt höchstens 120 Zeichen zu und entfernt unsichtbare Zeichen beim Einfügen.

Fundstellen: `lib/beleg/benennung.ts:383`, `lib/beleg/benennung.ts:387`

### Doppelt Hochgeladenes

#### U34 · Dieselbe Zeile oder Bezeichnung steht zweimal in einer Liste

Heute 9 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Bezeichnung einer Zeile steht schon (auch nachgetragene Zeile) | hält an | rot am Feld | ‹Bezeichnung› steht in dieser Abrechnung schon in Zeile ‹Nr›. | – |
| Dieselbe Kostenart in zwei Zeilen der Abrechnung | zu prüfen | Prüfmarke | ‹Kostenart› steht schon in Zeile ‹Nr› (‹Text›, ‹Betrag›). | – |
| Dieselbe Kostenart in zwei Positionen der Rechnung | zu prüfen | Prüfmarke | ‹Kostenart› steht schon in Position ‹Nr› (‹Betrag›). | – |
| Umlagepraxis: Kostenart zweimal in einer alten Abrechnung | zu prüfen | Prüfmarke | In ‹Dateiname› kommt ‹Kostenart› zweimal vor: ‹Text› und ‹Text›. | – |
| Server lehnt doppelte Zeile oder Kostenart ab | Systemfehler | Systemfehler neben dem Knopf | Die Abrechnung wurde nicht gespeichert. | – |

Was sich ändert: Rot nur für die gleiche Bezeichnung, die gleiche Kostenart in zwei Zeilen ist überall Prüfmarke (Rechnung bisher neutral); Code, Zeilennummer vorn, „bitte unterscheiden Sie“ und „EUR“ entfallen; die vier Server-Sätze werden zum Systemfehler-Satz. Bewusst ausgenommen: m352 und m353, denn sie bündeln auch andere Ursachen (Schlüssel wählen, Betrag als Zahl, Bezeichnung fehlt, Datum); nur deren „steht zweimal“-Teil wird durch Fall 1 ersetzt.

Vermeiden: Die Auswahl der Kostenart bietet eine schon in derselben Zeile gewählte Kostenart nicht noch einmal an; dann entfallen m375 und m400.

Fundstellen: `app/texte/proben.ts:51`, `components/abrechnungspruefung.tsx:1303`, `components/abrechnungspruefung.tsx:1536`, `components/abrechnungspruefung.tsx:832`, `components/rechnungsmaske.tsx:1148`, `lib/server/eigene-abrechnung.ts:1305`, `lib/server/eigene-abrechnung.ts:1357`, `lib/server/eigene-abrechnung.ts:690`, `lib/server/eigene-abrechnung.ts:712`

#### U59 · Dieselbe Datei liegt schon im Konto

Heute 5 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Beim Hochladen | zu prüfen | Prüfmarke | ‹Dateiname› ist schon hochgeladen. | Original öffnen |
| Prüfseite, nirgends übernommen | Frage | Frage mit Antworten | Dieses Dokument ist schon hochgeladen, als ‹Name› am ‹Datum›. Trotzdem übernehmen? | Übernehmen · Kopie entfernen |
| Prüfseite, schon bei einem Objekt übernommen | Frage | Frage mit Antworten | Dieses Dokument ist schon hochgeladen und bei ‹Objekt› übernommen. Trotzdem hier übernehmen? | Übernehmen · Kopie entfernen |
| Server lehnt ab (liegt schon als anderes Dokument) | Systemfehler | Systemfehler neben dem Knopf | Das Dokument wurde nicht gespeichert. | – |

Was sich ändert: Auf der Prüfseite ist es überall eine Frage mit den Antworten als Knöpfen (statt Stufe 1 und 2 für dieselbe Sache); „Erstes Exemplar“ wird „Original“; die Aufforderung „Entfernen Sie die Kopie, oder ändern Sie Ihre Antwort“ entfällt.

Seit dem 2026-10-14 überholt, was den Verweis angeht: ADR 0367, Punkt 3, verwirft „Original“. Am später hochgeladenen Exemplar heißt der Verweis „Erstes Exemplar“. Am ersten Exemplar trägt der Hinweis seit ADR 0365 den Satz „Diese Datei liegt noch einmal vor …“ (seit dem 2026-10-15 ohne „Konto“, #1037); dort heißt der Verweis „Nächstes Exemplar prüfen“ (Nico am 2026-10-14, ADR 0367, Offene Punkte). Der Titel heißt „Duplikat“, von Nico abgenommen, ADR 0367, Folgen (2026-10-14). In der Liste der Dokumente trägt dieselbe Datei aus einem anderen Objekt die Marke „Ist das ein Duplikat?“, dieselbe Datei im selben Objekt „Duplikat“; kommt zur Datei aus einem anderen Objekt ein Verdacht im eigenen, gilt „vermutlich Duplikat“ (Nico am 2026-10-14).

Seit dem 2026-10-14 dazu die Duplikat-Seite (ADR 0367, `components/duplikat.ts`, `components/duplikat-seite.tsx`). Die Marke in der Liste und beide Hinweise (dieselbe Datei, Doppelverdacht) führen mit dem Verweis „Nebeneinander ansehen“ dorthin; von Nico abgenommen, 2026-10-14. Auf der Seite:

- Titel aus dem Wort der Marke: „Duplikat“, „Vermutlich Duplikat“, „Ist das ein Duplikat?“.
- Der Satz unter dem Kopf hat zwei Teile: den Grund und was auf der Seite geht.
  - Grund bei derselben Datei: „Dieselbe Datei wurde mehr als einmal hochgeladen.“ Beim Verdacht: „Diese Dokumente zu einem Objekt sehen aus wie dieselbe Rechnung.“
  - Haben alle nicht geprüften Exemplare eine Prüfung: „„Behalten“ öffnet das Exemplar zum Prüfen; bestätigt wird dort.“
  - Nur einige: „„Behalten“ öffnet ein Exemplar zum Prüfen; die Exemplare ohne Prüfung lassen sich nur entfernen.“
  - Keines: „Ein nicht geprüftes Exemplar lässt sich hier nur entfernen.“ Nico am 2026-10-14: „Zu prüfen ist hier nichts“ gestrichen, weil eine Karte trotzdem „zu prüfen“ tragen kann (etwa eine Rechnung über 0,00 EUR).
- Bei der Datei aus einem anderen Objekt der Satz des Hinweises (`dieselbeDateiSatz`) und kein Entfernen auf der Seite; von Nico abgenommen, 2026-10-14.
  - Hat das offene Exemplar dort keine Prüfung, statt des Hinweissatzes: „Dieselbe Datei liegt auch bei ‹Objekt›.“ (‹Objekt› wie im Hinweis, ohne Namen „einem anderen Objekt“). Nur auf der Duplikat-Seite, der Hinweis auf der Dokumentseite bleibt; von Nico abgenommen, 2026-10-14, „Zu prüfen ist hier nichts“ gestrichen (das Exemplar im anderen Objekt kann noch zu prüfen sein und behält „Behalten“).
- „Behalten“ (Verweis in die Prüfung) nur an einem Exemplar mit Prüfung: Rechnung, offener Mietvertrag, offene eigene Abrechnung, offene Art (Nico am 2026-10-14). Sonst nur „Diese Kopie entfernen“ oder „Diese Rechnung entfernen“.
- „Erstes Exemplar“ nur am zuerst hochgeladenen Exemplar derselben Datei, am späteren nichts; von Nico abgenommen, 2026-10-14.
- Ohne Hinweis mehr: „Zu diesem Dokument ist kein Duplikat mehr bekannt.“ mit „Zum Dokument“.

Vermeiden: „Nicht übernehmen“ und „Kopie entfernen“ sind dieselbe Antwort; dadurch gibt es den Zwischenzustand aus m102 nicht mehr.

Fundstellen: `components/dieselbe-datei.tsx:54`, `components/upload.tsx:658`, `lib/rueckfragen.ts:386`, `lib/rueckfragen.ts:392`, `lib/rueckfragen.ts:857`

#### U71 · Diese Rechnung ist vermutlich doppelt erfasst

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Rechnungsnummer gibt es zum Objekt schon | zu prüfen | Prüfmarke | Für ‹Objekt› liegt schon eine Rechnung mit der Nummer ‹Nummer› vor (‹Lieferant›, ‹Datum›, ‹Betrag›). Ist es dieselbe? | Rechnung öffnen |
| Schritt „Stimmen die Kosten?“: gleiche Positionen mehrfach | Frage | Frage mit Antworten | ‹Anzahl›-mal ‹Betrag› für ‹Kostenart›, die Zeiträume überschneiden sich. Ist es dieselbe Rechnung, zweimal erfasst? | Nicht umlegen |
| Server meldet, dass es den Eintrag schon gibt | hält an | roter Hinweis | ‹Gegenstand› gibt es schon. | – |

Was sich ändert: Rechnungsnummer von neutral auf Prüfmarke; die Erklärung zur falsch getrennten mehrseitigen Rechnung entfällt; die Karte wird eine Frage mit dem Knopf „Nicht umlegen“ je Position; „Diesen Eintrag“ wird mit ‹Gegenstand› benannt, „Bitte prüfen Sie“ entfällt.

Vermeiden: Der allgemeine Satz „gibt es schon“ braucht den Gegenstand vom Server; fehlt er, bleibt nur der Systemfehler-Satz.

Seit dem 2026-10-14 umgesetzt, was den Doppelverdacht an der Rechnung angeht (ADR 0365: der Hinweis steht an jedem unbestätigten Exemplar, die Oberfläche kennt die Reihenfolge nicht). Der Satz nennt das andere Dokument ohne „bereits“ und „schon“, die Erklärung zur falsch getrennten Rechnung und „Bitte sehen Sie nach“ entfallen:

- Titel „Gleiche Rechnungsnummer“: Zu diesem Objekt liegt ein weiteres Dokument mit der Nummer „‹Nummer›“ vor: ‹Lieferant›, ‹Datum›, ‹Betrag›. Ist es dieselbe Rechnung?
- Dasselbe, wenn der Betrag des anderen Dokuments vom eigenen abweicht (Nico am 2026-10-14): statt der Frage „Der Betrag weicht ab; vielleicht ist es eine Seite derselben Rechnung.“ Nicos Wortlaut sagte „ein Blatt“; „Blatt“ ist nach ADR 0145 im Nutzertext verboten, daher „eine Seite“, bis Nico es bestätigt. Ob der Betrag abweicht, sagt der Server nicht; die Oberfläche vergleicht die beiden Cent-Werte des Servers auf Gleichheit, ohne eigenen Betrag bleibt die Frage. Bei mehreren Treffern unverändert.
- Titel „Gleicher Lieferant, gleiches Datum, gleicher Betrag“: Zu diesem Objekt liegt ein weiteres Dokument mit demselben Lieferanten, demselben Datum und demselben Betrag vor: ‹Lieferant›, ‹Datum›, ‹Betrag›. Ist es dieselbe Rechnung?
- Mehrere, Titel „‹Anzahl› ähnliche Dokumente zu diesem Objekt“: Zu diesem Objekt liegen weitere Dokumente vor, die wie diese Rechnung aussehen. Ist eines davon dieselbe Rechnung?
- Sammelprüfung, geschlossene Karte: Vermutlich Duplikat eines anderen Dokuments zu diesem Objekt. Beim Prüfen sehen Sie, welches.
- Nach dem Bestätigen, Knopf im Kasten: „Den anderen ansehen“ (vorher „Den anderen Beleg ansehen“).

Die Stufe bleibt heute „zur Kenntnis“ (neutral), nicht Prüfmarke; das ist nicht umgestellt. Fundstellen: `app/texte/doppelverdacht.ts`, `components/doppelverdacht-hinweis.tsx`, `components/rechnungsmaske.tsx` (nach dem Bestätigen), `app/(anwendung)/belege/pruefen/page.tsx` (nach dem Ein-Klick und an der geschlossenen Karte).

**Offene Frage:** Soll die Doppelposten-Karte zwei Antworten tragen („Nicht umlegen“ je Position und „Alle behalten“) statt nur des einen Knopfes?

Fundstellen: `app/texte/doppelbefund.ts:45`, `app/texte/doppelverdacht.ts:36`, `components/doppelbefunde.tsx:42`, `lib/server/supabase.ts:95`

#### U72 · Mehrere alte Abrechnungen widersprechen sich

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mehrheit weicht ab | zu prüfen | Prüfmarke | ‹Anzahl› von ‹Anzahl› Abrechnungen weichen ab (‹Dateinamen›). | – |
| Verschiedene Gesamtkosten | zu prüfen | Prüfmarke | ‹Kostenart›: Die Abrechnungen nennen verschiedene Gesamtkosten (‹Betrag› und ‹Betrag›). | – |
| Verschiedene Verteilerschlüssel | zu prüfen | Prüfmarke | ‹Kostenart›: Die Abrechnungen verteilen nach verschiedenen Verteilerschlüsseln (‹Verteilerschlüssel› und ‹Verteilerschlüssel›). | – |
| Kostenart fehlt in einer Abrechnung | zu prüfen | Prüfmarke | ‹Kostenart› steht in den anderen Abrechnungen, aber nicht in ‹Dateiname›. | – |

Was sich ändert: Vier kurze Sätze mit „Verteilerschlüssel“ statt „Schlüssel“; die Sätze „Vorbelegt ist die Mehrheit“, „sollte in jeder Abrechnung dieselbe Summe tragen“ und „Welcher gilt, entscheiden Sie unten“ entfallen.

Fundstellen: `app/texte/auffaelligkeiten.ts:52`, `app/texte/proben.ts:41`, `app/texte/proben.ts:49`, `app/texte/proben.ts:55`

#### U90 · Für dieselbe Kostenart und Einheit steht schon ein Abzug

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Vorwegabzug für Kostenart und Einheit schon vorhanden | hält an | rot am Feld | Für ‹Kostenart› und ‹Einheit› steht schon ein Vorwegabzug in Zeile ‹Nr›. | – |
| Server lehnt ab | Systemfehler | Systemfehler neben dem Knopf | Die Vorwegabzüge wurden nicht gespeichert. | – |

Was sich ändert: Ein Satz am Feld mit Kostenart, Einheit und Zeile; „Nicht gespeichert:“, der Code und die Begründung „Je Kostenart und Einheit gilt ein Vorwegabzug“ entfallen; die Server-Sätze werden zum Systemfehler-Satz.

Vermeiden: Die Auswahl bietet eine Kostenart und Einheit, für die schon ein Vorwegabzug steht, nicht noch einmal an.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:225`, `lib/server/vorwegabzug.ts:151`, `lib/server/vorwegabzug.ts:71`

#### U91 · Die Einheit ist schon bekannt

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einheit vorhanden, derzeit nicht vermietet | zur Kenntnis | neutraler Satz | ‹Einheit› ist schon angelegt und derzeit nicht vermietet. | – |
| Einheit vorhanden, laut Mietverhältnis bewohnt | zu prüfen | Prüfmarke | In ‹Einheit› wohnt / wohnen laut Mietverhältnis derzeit ‹Namen›. | – |

Was sich ändert: Der Umschlag „Die Einheit ist wiedererkannt: ‹Satz vom Server›“ entfällt, der Server-Satz steht selbst da; „laut Ihren Angaben“ und „bereits bestätigten Mietverträgen“ werden zu „laut Mietverhältnis“ (Eintrag in der Software).

Fundstellen: `components/pruefbildschirm.tsx:2365`, `lib/server/wiedererkennung.ts:504`, `lib/server/wiedererkennung.ts:507`

#### U137 · Eine Einheit steht doppelt

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einheit steht doppelt (Rechnung prüfen und Wassermengen) | hält an | rot am Feld | ‹Einheit› steht zweimal ohne Nutzungszeitraum. | – |
| Nutzungszeiträume überschneiden sich | hält an | rot am Feld | Die Nutzungszeiträume von ‹Einheit› überschneiden sich. | – |
| Beginn oder Ende fehlt | hält an | rot am Feld | Der Nutzungszeitraum von ‹Einheit› braucht Beginn und Ende. | – |
| Ende vor Beginn | hält an | rot am Feld | Das Ende des Nutzungszeitraums von ‹Einheit› liegt vor dem Beginn (‹Datum›). | – |

Was sich ändert: m639 war ein Sammelsatz für fünf Lagen und wird in vier Fälle getrennt; „Position ‹Nr›:“ steht nicht mehr vorn, weil der Satz am Feld steht; „Mehrmals geht nur je Nutzungszeitraum“ entfällt; die Datumsform JJJJ-MM-TT entfällt.

Vermeiden: Beginn und Ende des Nutzungszeitraums kommen aus einer Datumsauswahl; dann gibt es die Lage „kein Datum“ nicht.

Fundstellen: `lib/server/bestaetigen.ts:99`, `lib/server/verbrauchsmengen.ts:92`

#### U138 · Dieselbe Kostenart wird mit verschiedenen Schlüsseln verteilt

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | ‹Kostenart› steht zweimal, einmal ‹Verteilung›, einmal ‹Verteilung›. | – |

Was sich ändert: Ein Satz mit beiden Verteilungen; der Grundsatz „Eine Kostenart wird nach einem Schlüssel verteilt“ und die Handlungsanweisung entfallen; die Verteilung (Verteilerschlüssel oder Grundanteil) steht im Satz.

Fundstellen: `components/umlagepraxis.tsx:212`, `lib/praxismaengel.ts:148`

#### U139 · Eine nachgetragene Zeile trägt einen Namen, den es schon gibt

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Name einer nachgetragenen Zeile gibt es schon | hält an | rot am Feld | ‹Bezeichnung› steht in dieser Abrechnung schon in Zeile ‹Nr›. | – |
| Server lehnt ab | Systemfehler | Systemfehler neben dem Knopf | Die Abrechnung wurde nicht gespeichert. | – |

Was sich ändert: Gleicher Satz wie in Ursache 34, Fall 1 (die beiden lassen sich zusammenlegen); „Nicht berichtigt:“ und „Nachgetragene Zeile“ entfallen.

Fundstellen: `components/blatteckdaten.tsx:279`, `lib/server/eigene-abrechnung.ts:1303`

### Das richtige Objekt finden

#### U43 · Bei einer Zuordnung zum Objekt fehlt die Angabe, zu welchem Objekt das Dokument oder die Abrechnung gehört

Heute 7 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Prüfseiten von Mietvertrag, Abrechnung, Rechnung: Objekt nicht gewählt | hält an | rot am Feld | Zu welchem Objekt gehört ‹das Dokument›? | – |
| Schreiben ohne Objekt soll archiviert werden | Frage | Frage mit Antworten | Gehört das Dokument zu ‹Objekt›? / Zu welchem Objekt gehört das Dokument? / ‹Anschrift› passt zu keinem Ihrer Objekte. | ‹Objekt› · Neues Objekt |
| Anschrift berichtigen, aber kein Objekt erkannt (Server) | Systemfehler | Systemfehler neben dem Knopf | Das Objekt wurde nicht gespeichert. | – |
| Neue Vorauszahlung, Abrechnung ohne Objekt | zur Kenntnis | neutraler Satz | Die neue Vorauszahlung lässt sich eintragen, sobald die Abrechnung einem Objekt zugeordnet ist. | – |

Was sich ändert: Sieben Fassungen werden vier Fälle; „Bitte“, „Es fehlt noch etwas“, „kein Objekt erkannt“ und „steht noch kein Objekt fest“ entfallen; der Archiv-Weg nutzt die abgenommene Frage mit den Objekten als Antworten.

Vermeiden: Der Knopf zum Berichtigen der Anschrift wird nur gezeigt, wenn ein Objekt erkannt ist (m607 fällt dann weg).

**Offene Frage:** Auf den Prüfseiten gibt es schon eine Objektauswahl. Soll dort der Satz rot am Feld ohne Knöpfe stehen (so vorgeschlagen), oder auch dort die Frage mit den Objekten als Knöpfen wie beim Archivieren?

Fundstellen: `components/abrechnungspruefung.tsx:1281`, `components/pruefbildschirm.tsx:1239`, `components/vorauszahlungsaenderung.tsx:109`, `lib/anschrift.ts:1129`, `lib/server/eigene-abrechnung.ts:645`, `lib/server/mietanpassung.ts:1630`, `lib/server/vorauszahlungsaenderung.ts:94`

#### U73 · An dieser Anschrift steht schon ein Objekt; ein zweites Gebäude (Vorder-/Hinterhaus) muss bestätigt werden

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Anschrift hat schon ein Objekt (Anlegen und Mietvertragsprüfung) | Frage | Frage mit Antworten | An dieser Anschrift gibt es schon das Objekt ‹Objekt›. Ist dies ein zweites Objekt, etwa das Hinterhaus? | Zweites Objekt · Dasselbe Objekt |
| Einrichtung: zweites Objekt lässt sich hier nicht anlegen | hält an | roter Hinweis | Ein zweites Objekt an derselben Anschrift legen Sie beim Prüfen des Mietvertrags an. | Mietvertrag prüfen |

Was sich ändert: Vier Fassungen mit „Gebäude“, Häkchen und „gehen Sie zurück“ werden eine Frage mit zwei Antworten; Vorderhaus/Hinterhaus bleibt nur als Beispiel; „Gebäude“ entfällt; m229 bekommt den Knopf zum Mietvertrag.

Vermeiden: Im Einrichtungsweg kann dieselbe Frage direkt gestellt werden; dann entfällt der zweite Fall.

**Offene Frage:** Heute ist die Antwort „zweites Objekt“ ein Häkchen. Dürfen daraus zwei Knöpfe (Zweites Objekt / Dasselbe Objekt) werden?

Fundstellen: `components/objektformular.tsx:841`, `components/pruefbildschirm.tsx:2207`, `lib/rueckfragen.ts:622`, `lib/server/stammdaten.ts:1168`

#### U74 · Beim Anlegen des Objekts fehlt Straße, Hausnummer, Postleitzahl oder Ort

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Straße, Hausnummer, Postleitzahl oder Ort fehlt nach dem Speichern | hält an | rot am Feld | Tragen Sie ‹die Straße / die Hausnummer / die Postleitzahl / den Ort› ein. | – |

Was sich ändert: Ein Muster für alle vier Angaben statt zwei; „lässt sich nicht benennen“ und „unvollständig“ entfallen; rot erst nach dem Speichern, bei mehreren zusätzlich „‹Anzahl› Angaben fehlen“ oben, falls die Seite lang ist.

Vermeiden: Der Ort wird aus der Postleitzahl vorgeschlagen; dann fehlt er seltener.

Fundstellen: `components/objektformular.tsx:199`, `components/objektformular.tsx:200`, `components/objektformular.tsx:201`, `components/objektformular.tsx:202`

#### U140 · Die Postleitzahl fehlt im Dokument

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Postleitzahl aus dem Ort ergänzt | zu prüfen | Prüfmarke | Die Postleitzahl ‹PLZ› ist aus dem Ort ergänzt und steht nicht im Mietvertrag. | – |
| Postleitzahl fehlt im Mietvertrag | zu prüfen | Prüfmarke | Im Mietvertrag steht bei der Anschrift von ‹Objekt› keine Postleitzahl.[ ‹PLZ› steht dort bei Vermieter oder Mieter.] | – |

Was sich ändert: „Bitte prüfen Sie sie“ und „Bitte selbst eintragen“ entfallen; die Prüfmarke nennt nur den Befund, das leere Feld zeigt den Weg; rot kommt erst beim Übernehmen (siehe 141).

Fundstellen: `components/pruefbildschirm.tsx:1515`, `lib/beleg/vertragsangaben.ts:66`

#### U141 · Die Anschrift eines Objekts ist unvollständig

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Beim Übernehmen fehlt Postleitzahl oder Ort | hält an | rot am Feld | Bei der Anschrift von ‹Objekt› fehlt ‹die Postleitzahl / der Ort›. [Oben: ‹Anzahl› Angaben fehlen] | – |
| Im Abschluss fehlt Postleitzahl oder Ort noch | zu prüfen | Prüfmarke | Bei ‹Objekt› fehlen Postleitzahl und Ort. | – |

Was sich ändert: Vorspann „Es fehlt noch etwas:“ und „neues Objekt“ entfallen; beide Stellen nennen das Objekt und was fehlt.

**Offene Frage:** Darf ein Objekt ohne Postleitzahl und Ort übernommen werden? Heute hält es bei den gelesenen Verträgen an (Stufe 1), im Abschluss geht es nur mit Prüfmarke weiter (Stufe 2).

Fundstellen: `app/einrichtung/abschluss/page.tsx:288`, `components/pruefbildschirm.tsx:1205`

#### U142 · Die Anschrift am Objekt konnte nicht berichtigt werden

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | Systemfehler | Systemfehler neben dem Knopf | Die Anschrift von ‹Objekt› wurde nicht gespeichert. | – |

Was sich ändert: „berichtigt“ wird „gespeichert“; Objekt wird genannt; der Satz vom Server entfällt, beide Bildschirme sagen dasselbe.

Fundstellen: `components/abrechnungspruefung.tsx:923`, `components/anschrift-berichtigen.tsx:64`

### Mieter, Mietverhältnis, Miete

#### U28 · Die Mieterhöhung gilt schon oder ändert nichts

Heute 10 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Aus dem Schreiben ist schon eine Mietanpassung entstanden | zur Kenntnis | neutraler Satz | Aus ‹Schreiben› ist schon eine Mietanpassung entstanden. | – |
| Schreiben als erledigt vermerkt, ohne Mietanpassung | zur Kenntnis | neutraler Satz | ‹Schreiben› ist schon als erledigt vermerkt, ohne dass eine Mietanpassung daraus entstanden ist. | – |
| Schreiben bestätigt die geltende Miete (Einrichtung und Dokumente) | zur Kenntnis | neutraler Satz | ‹Schreiben› bestätigt die geltende Miete von ‹Betrag› und ändert nichts. | – |
| Neue Mietanpassung am Objekt für einen Tag, an dem schon eine gilt | hält an | rot am Feld | Ab dem ‹Datum› gilt schon eine Mietanpassung. | – |

Was sich ändert: Stufe überall 3 (zur Kenntnis) statt 1: es ist nichts zu tun; „Mietstufe“, „geprüft vermerkt“, „ohne Stufe erledigt“ entfallen; vier Formen von „bestätigt die geltende Miete“ werden eine. Der letzte Fall ist derselbe wie in 100 (m1242 und m1286 sagen das Gleiche).

Vermeiden: Fall 2 entsteht nur, wenn ein Fehler nicht ganz zurückgenommen wurde; das Zurücknehmen sollte den Vermerk vollständig entfernen, dann entfällt der Satz.

**Offene Frage:** m683 verwies auf „ohne Stufe als erledigt vermerken“. Diesen Knopf gibt es laut ADR 0226 Festlegung 16 absichtlich nicht (Schreiben ohne Wirkung gehen von selbst ins Archiv, #495). Soll nach dem Bestätigen stehen, dass das Schreiben abgelegt ist? Dann kann der Satz dort enden.

Fundstellen: `components/anpassungspruefung.tsx:299`, `components/vertragsanpassungen.tsx:136`, `components/vertragsanpassungen.tsx:174`, `lib/server/mietanpassung.ts:1460`, `lib/server/mietanpassung.ts:1463`, `lib/server/mietanpassung.ts:1544`, `lib/server/mietanpassung.ts:1750`, `lib/server/vertragsanpassungen.ts:222`, `lib/server/vertragsanpassungen.ts:403`, `lib/server/vertragsanpassungen.ts:406`

#### U29 · Ein Vertrag wird als früherer Vertrag abgelegt

Heute 10 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Auszug liegt vor dem Abrechnungszeitraum | zur Kenntnis | neutraler Satz | Der Auszug am ‹Datum› liegt vor dem ersten Abrechnungszeitraum (ab ‹Datum›). Der Mietvertrag wird als früherer Vertrag abgelegt. | – |
| Nach Angabe des Vermieters ist bis zum Auszug nichts offen | zur Kenntnis | neutraler Satz | Für die Zeit bis zum Auszug am ‹Datum› ist nichts mehr offen. Der Mietvertrag wird als früherer Vertrag abgelegt. | – |
| Mietvertrag liegt vor einem vorhandenen Mietverhältnis | zur Kenntnis | neutraler Satz | Der Mietvertrag liegt vor dem Mietverhältnis von ‹Mieter› ab dem ‹Datum›. Er wird als früherer Vertrag abgelegt. | Neue Einheit |
| Allgemein: Mietvertrag wird abgelegt (Einrichtung) | zur Kenntnis | neutraler Satz | Der Mietvertrag von ‹Mieter› ab dem ‹Datum› wird als früherer Vertrag von ‹Einheit› abgelegt. | – |
| Dokumentenliste: von der Software abgelegt | zur Kenntnis | neutraler Satz | Als früherer Vertrag abgelegt, noch nicht von Ihnen geprüft: ‹Grund›. | – |
| Dokumentenliste: vom Vermieter abgelegt | zur Kenntnis | neutraler Satz | Von Ihnen als früherer Vertrag abgelegt. / Von Ihnen archiviert. | – |
| Dokument öffnen | zur Kenntnis | neutraler Satz | Dieses Dokument ist als früherer Vertrag abgelegt; daraus wird nichts übernommen. | – |
| Hinweis zum Auszug beim erneuten Übernehmen | erledigt | Anzeige ohne Satz | _kein Satz, die Meldung fällt weg_ | – |

Was sich ändert: Eine Aussage statt fünf: „wird abgelegt“, immer „früherer Vertrag“, nie „Angelegt wird nichts“, „Abgelegt zum Nachsehen“ oder „nicht übernommen“; Stufe überall 3; Datumsfolge nennt die Frist beim Namen.

Vermeiden: Fall 8 (m827): Den Auszug am Dokument speichern, dann entfällt der Hinweis, dass man ihn bei der Übernahme wieder angeben muss.

Fundstellen: `app/(anwendung)/dokumente/[id]/page.tsx:366`, `components/archivliste.tsx:90`, `components/pruefbildschirm.tsx:2398`, `components/pruefbildschirm.tsx:2749`, `lib/beleg/wiedererkennung.ts:1008`, `lib/beleg/wiedererkennung.ts:1132`, `lib/server/archiv.ts:144`, `lib/server/archiv.ts:149`, `lib/server/uebernahme.ts:1076`, `lib/server/uebernahme.ts:647`

#### U30 · Die Einheit ist nicht sicher erkannt

Heute 10 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Im Objekt ist noch keine Einheit angelegt | zu prüfen | Prüfmarke | Für ‹Objekt› ist noch keine Einheit angelegt. | Einheit anlegen |
| Einheit nicht sicher: mehrere passen oder der Mietvertrag nennt keine | Frage | Frage mit Antworten | [Im Mietvertrag steht „‹Lage›“.\|‹Dokument› nennt keine Einheit.] Zu welcher Einheit gehört es? | ‹Einheit› · Neue Einheit |
| Lage im Mietvertrag widerspricht jeder Einheit | Frage | Frage mit Antworten | Im Mietvertrag steht „‹Lage›“, keine Einheit in ‹Objekt› hat diese Lage. Soll eine neue Einheit angelegt werden? | Neue Einheit · ‹Einheit› |
| Eine Einheit ist vermutet | Frage | Frage mit Antworten | Ist ‹Einheit› die Einheit dieses ‹Dokument›? [Tabelle: Lage \| Auf dem Dokument \| Eingetragen] | Ja · Nein |
| Rechnungsposition: Lage und Mietername weisen auf verschiedene Einheiten | Frage | Frage mit Antworten | Zu welcher Einheit gehört die Position ‹Position›? [Tabelle: Lage und Name \| Auf dem Dokument \| Eingetragen] | ‹Einheit› · ‹Einheit› |
| Rechnungsposition: zwei Positionen passen zur selben Einheit | Frage | Frage mit Antworten | Welche Position gehört zu ‹Einheit›: ‹Position› oder ‹Position›? | ‹Position› · ‹Position› |

Was sich ändert: Aus fünf Formeln wird eine Frage mit den Einheiten als Antworten; „Vorbelegt ist deshalb keine“, „vermutet“, „nicht sicher erkannt“, „Blatt“ und „Zeile“ entfallen; Abweichungen stehen in der Tabelle statt im Satz.

Fundstellen: `components/abrechnungspruefung.tsx:1910`, `components/pruefbildschirm.tsx:2317`, `lib/beleg/wiedererkennung.ts:678`, `lib/belegvorbelegung.ts:242`, `lib/belegvorbelegung.ts:245`, `lib/belegvorbelegung.ts:248`, `lib/belegvorbelegung.ts:270`, `lib/eigene-abrechnung-zusammenfassung.ts:198`, `lib/rueckfragen.ts:865`, `lib/server/vorauszahlungsaenderung.ts:110`

#### U36 · Die Einheit steht leer

Heute 8 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einheit ohne Mieter im Schritt Mietverhältnisse | Frage | Frage mit Antworten | Hat ‹Einheit› keinen Mieter? | Steht leer · Selbst genutzt |
| Startseite: eine Einheit nicht vermietet | zur Kenntnis | neutraler Satz | ‹Einheit› in ‹Objekt› ist [seit dem Auszug am ‹Datum›] nicht vermietet. | Mietverhältnis anlegen |
| Startseite: mehrere Einheiten nicht vermietet | zur Kenntnis | neutraler Satz | ‹Anzahl› Einheiten sind nicht vermietet: ‹Einheit›, ‹Einheit› und ‹Anzahl› weitere. | Ansehen |
| Zeile einer Einheit ohne Mieter (Abschluss, Objekt) | zur Kenntnis | neutraler Satz | nicht vermietet | – |
| Alles vermietet (Startseite) | zur Kenntnis | neutraler Satz | ‹Einheit› ist vermietet. / Alle ‹Anzahl› Einheiten sind vermietet. / ‹Anzahl› von ‹Anzahl› Einheiten sind vermietet. | – |

Was sich ändert: Ein Wort für den Zustand: „nicht vermietet“ statt leer, frei, kein laufendes Mietverhältnis, ohne Mietverhältnis, noch keins; die Frage an den Vermieter bekommt Antworten statt eines Kastens.

Fundstellen: `app/(anwendung)/objekte/[id]/page.tsx:417`, `app/einrichtung/abschluss/page.tsx:196`, `components/lueckenkarten.tsx:536`, `components/mietverhaeltnisse-erfassung.tsx:2281`, `components/objekt-ansicht.tsx:202`, `components/start-uebersicht.tsx:285`, `components/start-uebersicht.tsx:333`, `components/tagesgruss.tsx:229`

#### U44 · Für diese Einheit gibt es schon ein Mietverhältnis; der Vertrag überschneidet sich oder ist ein weiterer/früherer

Heute 7 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einheit hat schon ein Mietverhältnis, derselbe Mietvertrag? | Frage | Frage mit Antworten | Für ‹Einheit› gibt es schon ein Mietverhältnis ab dem ‹Datum› (‹Mieter›). Ist dieser Mietvertrag schon übernommen? | Ja · Nein |
| Weiterer, früherer oder späterer Vertrag derselben Einheit | Frage | Frage mit Antworten | ‹Mieter› hat in ‹Einheit› schon ein Mietverhältnis ab dem ‹Datum›[ bis zum ‹Datum›]. Ist dieser Mietvertrag ein ‹weiterer / früherer / späterer› Vertrag dieser Einheit? | Ja · Nein |
| Zusammenlegung | Frage | Frage mit Antworten | Das Mietverhältnis von ‹Mieter› in ‹Einheit› endet dann am ‹Datum›. Ist es dieselbe Einheit? | Ja, zusammenlegen · Neue Einheit |
| Mietvertrag überschneidet sich mit einem Mietverhältnis | hält an | roter Hinweis | Der Mietvertrag überschneidet sich mit dem Mietverhältnis von ‹Mieter› ab dem ‹Datum›[ bis zum ‹Datum›]. | Neue Einheit |
| Mietvertrag liegt vor dem vorhandenen Mietverhältnis | zur Kenntnis | neutraler Satz | Der Mietvertrag liegt vor dem Mietverhältnis von ‹Mieter› ab dem ‹Datum›. Er wird als früherer Vertrag abgelegt. | Neue Einheit |
| Auszug liegt nach dem Einzug des Nachfolgers | hält an | rot am Feld | Der Auszug am ‹Datum› liegt nach dem Einzug von ‹Mieter› am ‹Datum›. | – |
| Zwei Mietverhältnisse derselben Einheit überschneiden sich (Schritt Mietverhältnisse) | hält an | rot am Feld | Das Mietverhältnis von ‹Mieter› (‹Datum› bis ‹Datum›) überschneidet sich mit dem von ‹Mieter› (‹Datum› bis ‹Datum›). | – |

Was sich ändert: Sieben Lagen, je ein Satz mit Namen und Daten; „Satz vom Server“ und „Bitte bestätigen Sie“ entfallen; der Knopf „Trennen: als neue Einheit anlegen“ heißt „Neue Einheit“; Fall 5 ist derselbe Satz wie in 29.

Fundstellen: `components/pruefbildschirm.tsx:2362`, `components/pruefbildschirm.tsx:2363`, `lib/beleg/wiedererkennung.ts:1110`, `lib/beleg/wiedererkennung.ts:892`, `lib/rueckfragen.ts:862`, `lib/server/stammdaten.ts:909`, `lib/server/uebernahme.ts:811`

#### U45 · Es ist nicht bekannt, seit wann der heutige Betrag gilt; der Vermieter soll einen Tag eintragen oder „weiß ich nicht“ sagen

Heute 7 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Weder Tag noch „Weiß ich nicht“ | hält an | rot am Feld | Tragen Sie ein, seit wann ‹die Kaltmiete› von ‹Betrag› gilt, oder wählen Sie „Weiß ich nicht“. | – |
| Tag liegt außerhalb der möglichen Spanne | hält an | rot am Feld | ‹Die Kaltmiete› gilt frühestens ab dem ‹Datum› und spätestens ab dem ‹Datum›. | – |
| Hilfe unter dem Feld | zur Kenntnis | neutraler Satz | Zwischen dem ‹Datum› und dem ‹Datum›.[ Bis dahin gilt ‹Betrag›.] | – |
| „Weiß ich nicht“ gewählt | zur Kenntnis | neutraler Satz | Vorerst gilt ‹Betrag› ab dem ‹Datum›. | – |
| Abrechnung: Seit wann gilt die Vorauszahlung? | Frage | Frage mit Antworten | Seit wann gilt bei ‹Mieter› im Zeitraum ‹von› bis ‹bis› die Vorauszahlung von ‹Betrag›[ und ‹Betrag› Heizkosten]? | Durchgehend · Ab Datum · Früherer Betrag |

Was sich ändert: Eine Spanne, ein Wort „gilt“ statt Geändert ab / Stichtag / Tag / seit wann; „Bitte“, „Änderung seit Vertragsbeginn“ und die Erklärung der Abrechnungslogik entfallen; die Abrechnung fragt nur noch (Hindernissatz und Frage in einem).

Vermeiden: Fall 1 und 2: Das Feld als Datumsauswahl, die nur Tage in der Spanne zulässt, und „Weiß ich nicht“ vorbelegt; dann entstehen beide Meldungen nicht.

Fundstellen: `app/texte/serverhindernisse.ts:96`, `components/betragsaenderung.tsx:130`, `components/betragsaenderung.tsx:131`, `components/betragsaenderung.tsx:140`, `components/hinderniswege.tsx:702`, `components/hinderniswege.tsx:715`, `lib/betragsherkunft.ts:249`

#### U49 · Im Abrechnungszeitraum besteht kein Mietverhältnis

Heute 6 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Im ganzen Abrechnungszeitraum kein Mietverhältnis (Grundlage) | hält an | roter Hinweis | Für ‹Objekt› ist im Abrechnungszeitraum ‹von› bis ‹bis› kein Mietverhältnis angelegt. | Mietverhältnis anlegen |
| Einzelne Einheiten ohne Mietverhältnis (Grundlage, Kosten, Abschluss) | zur Kenntnis | neutraler Satz | Im Abrechnungszeitraum ohne Mietverhältnis: ‹Einheiten›. | – |
| Startseite | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch kein Mietverhältnis angelegt. | Mietverhältnis anlegen |

Was sich ändert: Die Folgesätze („keine Einnahmen“, „keine Vorauszahlung“, „niemanden, dem abgerechnet wird“) entfallen; wo gar keines besteht, hält es an (Stufe 1), wo nur einzelne Einheiten fehlen, steht die Liste; Startseite folgt dem abgenommenen Satz.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:241`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:567`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:629`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:361`, `app/(anwendung)/start/page.tsx:235`, `app/texte/serverhindernisse.ts:30`

#### U50 · Der Vermieter im Dokument ist ein anderer als im Profil

Heute 6 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Vertrag: Vermieter weicht ab (Zeile) | zu prüfen | Prüfmarke | Der Vermieter im Mietvertrag weicht von Ihren Profildaten ab. | Klären |
| Vertrag: Wer ist der Vermieter? | Frage | Frage mit Antworten | Wer ist ‹Name im Vertrag›, der im Mietvertrag als Vermieter steht? [Tabelle: Auf dem Dokument \| Eingetragen] | Ich · Früherer Eigentümer |
| Vertrag: früherer Eigentümer, Mieter noch da? | Frage | Frage mit Antworten | Wohnt der Mieter noch dort? | Ja · Ausgezogen |
| Abrechnung: Absender weicht ab (Zeile) | zu prüfen | Prüfmarke | Der Absender der Abrechnung weicht von Ihren Profildaten ab. | Klären |
| Abrechnung: Wer hat sie geschickt? | Frage | Frage mit Antworten | Wer hat die Abrechnung geschickt? [Tabelle: Auf dem Dokument \| Eingetragen] | Ich · Meine Gesellschaft · Für mich · Messdienst |

Was sich ändert: „Uns ist etwas aufgefallen“ und „Profil“ entfallen (jetzt Profildaten); Vermieter heißt im Mietvertrag Vermieter, in der Abrechnung Absender; die Abweichung steht in der Tabelle, der Satz ist die Frage.

**Offene Frage:** Das Fenster bietet heute drei bzw. vier Antworten, deren Wortlaut länger als zwei Wörter ist (z. B. „Früherer Eigentümer, Mieter wohnt noch“). Ist die zweistufige Frage (erst „Wer ist das?“, dann „Wohnt der Mieter noch dort?“) in Ordnung? Und was folgt, wenn der Mieter noch dort wohnt und der Vermieter im Mietvertrag abweicht?

Fundstellen: `components/abgleich-absender.tsx:164`, `components/abgleich-vermieter.tsx:182`, `components/abrechnungspruefung.tsx:1189`, `components/pruefbildschirm.tsx:1865`, `lib/server/eigene-abrechnung.ts:474`, `lib/server/vertragsvorschlag.ts:1108`

#### U51 · Bei der Kaltmiete fehlt der Betrag oder die Mietstufe

Heute 6 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zeile ohne Kaltmiete (Finanzen, Objekt) | zu prüfen | Prüfmarke | Kaltmiete fehlt | – |
| Finanzen: Summe der Kaltmieten unvollständig | zu prüfen | Prüfmarke | Bei ‹Einheit› (‹Mieter›) fehlt die Kaltmiete, die Rendite lässt sich nicht berechnen. / Bei ‹Anzahl› Einheiten fehlt die Kaltmiete, die Rendite lässt sich nicht berechnen. | Eintragen |
| Abrechnung Abschluss | zu prüfen | Prüfmarke | Bei ‹Anzahl› Mietverhältnissen fehlt die Kaltmiete. | Eintragen |
| Dokument zeigt eine bisherige Kaltmiete, gespeichert ist keine | zu prüfen | Prüfmarke | Zum ‹Datum› ist bei ‹Mieter› keine Kaltmiete eingetragen. [Tabelle: Auf dem Dokument ‹Betrag› \| Eingetragen fehlt] | Eintragen |

Was sich ändert: Ein Wort: Kaltmiete (nie Miete oder Mietstufe); „Erhöhung ab einem Stichtag nachtragen“ und „Wird keine Miete verlangt, ist nichts zu tun“ entfallen; überall der Knopf „Eintragen“ dorthin, wo die Kaltmiete steht.

**Offene Frage:** Wie meldet der Vermieter eine Einheit, für die keine Miete verlangt wird (mietfrei)? m987 sagte „dann ist hier nichts zu tun“; ohne diesen Satz bleibt die Meldung dort für immer stehen. Soll „0,00 €“ als gültige Kaltmiete zählen?

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:311`, `app/(anwendung)/finanzen/page.tsx:194`, `app/texte/kaltmiete-fehlt.ts:20`, `components/anpassungspruefung.tsx:86`, `components/finanzen-ansicht.tsx:88`, `components/objekt-ansicht.tsx:215`

#### U60 · Bei einem Mietvertrag oder Schreiben steht kein Datum, ab wann der neue Betrag gilt

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Tag fehlt, ab dem ein neuer Betrag gilt | hält an | rot am Feld | Tragen Sie ein, ab wann ‹die neue Kaltmiete› gilt. | – |
| Einrichtung: mit „Weiß ich nicht“ | hält an | rot am Feld | Tragen Sie ein, ab wann ‹die neue Kaltmiete› gilt, oder wählen Sie „Weiß ich nicht“. | – |
| Server meldet falsche Form des Datums | Systemfehler | Systemfehler neben dem Knopf | Die Mietanpassung wurde nicht gespeichert. | – |

Was sich ändert: Eine Form für alle vier Bildschirme; „Bitte“, „gilt_ab“ und „JJJJ-MM-TT“ entfallen; ‹die neue Kaltmiete› wird zu ‹die neue Vorauszahlung› / ‹die neuen Beträge›, je nach Stelle.

Vermeiden: Datumsauswahl statt Texteingabe, dann kann die Form nie falsch sein (Fall 3 entfällt); Rot erst nach dem Übernehmen, nicht beim Öffnen.

Fundstellen: `components/betragsaenderung.tsx:84`, `components/miete-anpassen.tsx:89`, `components/vertragsanpassungen.tsx:60`, `components/vorauszahlungsaenderung.tsx:66`, `lib/server/mietanpassung.ts:2113`

#### U61 · Bei einem Mieter fehlt der Vor- oder Nachname

Heute 5 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Hauptmieter ohne Vor- oder Nachname | hält an | rot am Feld | Der Vor- oder Nachname des Hauptmieters fehlt. | – |
| Weitere Person ohne Vor- oder Nachname | hält an | rot am Feld | Bei der weiteren Person ‹Nummer› fehlt der Vor- oder Nachname. | – |

Was sich ändert: Stufe überall 1 mit rot am Feld; „Pflicht“, „Stelle“, „bitte oben eintragen“ und „oder die Person entfernen“ entfallen; Person und Hauptmieter immer gleich benannt.

Vermeiden: Im Schritt Mietverhältnisse soll das Feld selbst rot werden; der Serversatz (m331, m334) kommt dann nicht mehr vor.

Fundstellen: `components/pruefbildschirm.tsx:1204`, `components/vertragsmieter.tsx:53`, `lib/rueckfragen.ts:864`, `lib/server/stammdaten.ts:562`, `lib/server/stammdaten.ts:572`

#### U62 · Die Anschrift gehört zu keinem Objekt, aber der Empfänger heißt wie (oder ähnlich wie) ein Mieter

Heute 5 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Empfänger heißt wie (oder ähnlich wie) ein Mieter | Frage | Frage mit Antworten | ‹Anschrift› passt zu keinem Ihrer Objekte, der Empfänger ‹Name› [heißt wie\|heißt ähnlich wie] ein Mieter in ‹Objekt›. Gehört das Dokument dorthin? | Ja · Neues Objekt |
| Anschrift ähnelt einem noch nicht übernommenen Mietvertrag | zur Kenntnis | neutraler Satz | ‹Anschrift› passt zu keinem Ihrer Objekte, ähnelt aber dem Mietvertrag von ‹Mieter›, der noch nicht übernommen ist. | Zum Mietvertrag |
| Anschrift und Empfänger weisen auf verschiedene Objekte | Frage | Frage mit Antworten | Die Anschrift gehört zu ‹Objekt›, der Empfänger ‹Name› ist aber Mieter in ‹Objekt›. Zu welchem Objekt gehört das Dokument? | ‹Objekt› · ‹Objekt› |

Was sich ändert: Immer „passt zu keinem“ statt „gehört zu keinem“; die Meldung ist eine Frage mit Antworten statt eines Satzes ohne Weg; „heißt ähnlich wie“ und „ähnelt einem Vertrag“ sind je eine Schablone.

Fundstellen: `lib/server/archiv.ts:392`, `lib/server/archiv.ts:396`, `lib/server/archiv.ts:402`, `lib/server/archiv.ts:503`, `lib/server/archiv.ts:505`

#### U63 · Eine Mieterhöhung ist eingetragen; die Zustimmung des Mieters ist noch offen

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zustimmung des Mieters zur Mietanpassung | Frage | Frage mit Antworten | Hat ‹Mieter› der Mietanpassung von ‹Betrag› auf ‹Betrag› ab dem ‹Datum› zugestimmt? | Ja · Nein |
| Dokument vor dem Übernehmen | zur Kenntnis | neutraler Satz | Diese Mietanpassung braucht die Zustimmung von ‹Mieter›. | – |
| Dokument nach dem Übernehmen | erledigt | grüne Meldung | Die Mietanpassung für ‹Mieter› gilt ab dem ‹Datum›. Die Zustimmung ist noch offen. | Zum Objekt |
| Objekt nach dem Eintragen | erledigt | grüne Meldung | Die Mietanpassung für ‹Mieter› gilt ab dem ‹Datum›.[ Die Zustimmung ist noch offen.] | – |
| Startseite | zu prüfen | Prüfmarke | Bei ‹Anzahl› Mietanpassungen ist die Zustimmung offen: ‹Mieter›, ‹Mieter› und ‹Anzahl› weitere. | Ansehen |

Was sich ändert: Immer „Mietanpassung“ statt Mietstufe, Erhöhung, Anpassung, Anlass; die Begründung („gilt trotzdem sofort; die Frage erscheint beim Objekt“) entfällt; der Weg zur Frage ist ein Knopf.

Fundstellen: `components/anpassungspruefung.tsx:227`, `components/anpassungspruefung.tsx:309`, `components/miete-anpassen.tsx:40`, `components/start-uebersicht.tsx:327`, `components/zustimmung.tsx:67`

#### U75 · Die neue Vorauszahlung aus der Abrechnung ist am Mietverhältnis schon eingetragen

Heute 4 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | erledigt | grüne Meldung | Die Vorauszahlung von ‹Betrag› ist bei ‹Mieter› ab dem ‹Datum› eingetragen. | – |

Was sich ändert: Aus Fehler (rot) wird Erfolg (grün): ob die neue Vorauszahlung eben oder schon früher eingetragen wurde, der Vermieter sieht dieselbe Meldung; „gilt schon“, „steht“ entfallen.

Vermeiden: Der Server sollte „schon eingetragen“ nicht als Fehler (409) melden, sondern als Erfolg zurückgeben; dann gibt es nur noch eine Meldung.

Fundstellen: `components/vorauszahlungsaenderung.tsx:49`, `lib/server/vorauszahlungsaenderung.ts:306`, `lib/server/vorauszahlungsaenderung.ts:311`, `lib/vorauszahlungsaenderung.ts:127`

#### U92 · Bei einem Mietverhältnis fehlt der Mietbeginn

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Der Mietbeginn fehlt. | – |

Was sich ändert: „Der erste Tag aus dem Vertrag“, „Beginn“ und „kein Datum“ werden zu „Mietbeginn“; die Begründung („Ohne ihn entsteht kein Mietverhältnis“) entfällt.

Vermeiden: Datumsauswahl, dann entfällt die Serverfassung „fehlt oder ist kein Datum“.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:1742`, `components/pruefbildschirm.tsx:1203`, `lib/server/stammdaten.ts:544`

#### U93 · Der Mieter ist ausgezogen: Rückfrage, ob für die Zeit bis zum Auszug noch etwas offen ist

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mieter ausgezogen: ist für die Zeit bis zum Auszug noch etwas offen? | Frage | Frage mit Antworten | Können für die Zeit bis zum Auszug am ‹Datum› noch Rechnungen kommen oder Zahlungen des Mieters offen sein? | Nein, ablegen · Ja, übernehmen |
| Hinweis am Feld „Auszug“ | zur Kenntnis | Anzeige ohne Satz | _kein Satz, die Meldung fällt weg_ | – |

Was sich ändert: Eine Frage statt Fenster, Serverfrage und Feldhinweis; die Erklärung der Logik („Liegt der Auszug so lange zurück …“) und „Sonst fragen wir nach“ entfallen.

Vermeiden: Der Hinweis am Feld (m262) entfällt; die Frage erscheint von selbst, sobald ein Auszugsdatum steht.

Fundstellen: `components/mieter-ausgezogen.tsx:110`, `components/mieter-ausgezogen.tsx:127`, `lib/beleg/wiedererkennung.ts:969`

#### U94 · Nach dem Auszug ist noch etwas offen; der Vertrag wird übernommen und nicht abgelegt

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zur Kenntnis | neutraler Satz | Der Mietvertrag von ‹Mieter› wird übernommen, mit dem Auszug am ‹Datum› als Mietende. | – |

Was sich ändert: Die Begründung mit Stichtag und Bestand entfällt (Programmlogik); eine Aussage statt drei; Stufe 3 statt 1.

Fundstellen: `components/pruefbildschirm.tsx:1649`, `lib/server/uebernahme.ts:1182`, `lib/server/uebernahme.ts:1249`

#### U95 · Dem Schreiben fehlt Stichtag oder Betrag der neuen Miete

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Im Schreiben steht kein Stichtag | hält an | rot am Feld | Im Schreiben steht nicht, ab wann die neue Miete gilt. Tragen Sie das Datum ein. | – |
| Im Schreiben steht kein neuer Betrag | hält an | rot am Feld | Im Schreiben steht kein neuer Betrag. Tragen Sie die neue Miete in Euro ein. | – |

Was sich ändert: „vermerken Sie es ohne Stufe als erledigt“ entfällt (den Knopf gibt es laut ADR 0226 Festlegung 16 nicht); „Stichtag“ wird „ab wann … gilt“; zwei Beträge-Sätze werden einer.

**Offene Frage:** m680 bis m682 nennen einen Weg („ohne Stufe als erledigt vermerken“), den die Oberfläche absichtlich nicht anbietet. Wohin geht ein Schreiben ohne Datum oder Betrag, wenn der Vermieter nichts einträgt (Archiv)? Siehe auch Frage bei 28.

Fundstellen: `lib/server/mietanpassung.ts:1515`, `lib/server/mietanpassung.ts:1534`, `lib/server/mietanpassung.ts:1536`

#### U96 · Zu diesem Mietverhältnis ist kein Mieter (mit Namen) erfasst

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abschluss der Abrechnung | hält an | roter Hinweis | Bei ‹Einheit› fehlt der Name des Mieters. | Eintragen |
| Zeile im Objekt | zu prüfen | Prüfmarke | Der Name des Mieters fehlt. | – |

Was sich ändert: Eine Fassung statt dreier („kein Mieter“, „kein Mieter mit Namen“, „Mieter ohne Namen“); der Knopf führt dorthin, wo der Name steht.

Fundstellen: `components/objekt-ansicht.tsx:202`, `lib/ausgang/angaben.ts:179`, `lib/server/mieter.ts:196`

#### U97 · Ein Betrag im Vertrag: gehört er zur monatlichen Miete oder ist er einmalig?

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Betrag im Mietvertrag: monatlich oder einmalig? | Frage | Frage mit Antworten | Gehört ‹Zeile› (‹Betrag›) zur monatlichen Miete? | Ja · Nein |
| Einmalige Zahlung | zur Kenntnis | neutraler Satz | ‹Zeile› (‹Betrag›) ist einmalig und zählt nicht zur Miete. | – |
| Schalter einer Zeile | zur Kenntnis | Anzeige ohne Satz | Monatlich / Einmalig | – |

Was sich ändert: Die Rechenbegründung („ohne Zeile ergeben … genau die Gesamtmiete“) entfällt; eine Frage mit Ja und Nein; der Schalter heißt Monatlich/Einmalig.

Fundstellen: `components/einmalzahlungen.tsx:108`, `components/einmalzahlungen.tsx:48`, `lib/beleg/pruefung.ts:2481`

#### U98 · Das Schreiben gehört zu einem Vertrag, der noch nicht übernommen ist

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokumente: Schreiben kann nicht weiter | hält an | roter Hinweis | Das Schreiben gehört zu einem Mietvertrag, der noch nicht übernommen ist. | Zum Mietvertrag |
| Startseite | zur Kenntnis | neutraler Satz | Das Schreiben gehört zu dem Mietvertrag von ‹Mieter›, der noch nicht übernommen ist. | Zum Mietvertrag |

Was sich ändert: Eine Aussage, auf beiden Bildschirmen ein Knopf zum Mietvertrag statt der Anweisung „Übernehmen Sie zuerst den Vertrag“.

Fundstellen: `lib/mietanpassung.ts:839`, `lib/server/archiv.ts:539`, `lib/server/archiv.ts:585`

#### U99 · Ein Schreiben gilt erst nach dem Ende des Mietverhältnisses

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokumente | hält an | roter Hinweis | Das Schreiben gilt ab dem ‹Datum›, das Mietverhältnis von ‹Mieter› endet am ‹Datum›. | – |
| Startseite | zur Kenntnis | neutraler Satz | Das Schreiben gilt ab dem ‹Datum›, das Mietverhältnis von ‹Mieter› endet am ‹Datum›. | – |

Was sich ändert: Beide Bildschirme sagen dasselbe; „Beginn liegt nach dem Ende“ und „Gilt ab“ ohne Nennung des Schreibens entfallen.

Fundstellen: `components/lueckenkarten.tsx:231`, `lib/server/archiv.ts:662`, `lib/server/mietanpassung.ts:1329`

#### U100 · Zwei Erhöhungen (Stufen) gelten ab demselben Tag

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einrichtung: Betrag hat schon eine Mietanpassung aus einem Schreiben | hält an | rot am Feld | Für ‹die Kaltmiete› gilt ab dem ‹Datum› schon eine Mietanpassung aus einem Schreiben. | – |
| Einrichtung: zwei Mietanpassungen am selben Tag | hält an | rot am Feld | Zwei Mietanpassungen gelten ab dem ‹Datum›. | – |
| Objekt: Tag ist schon belegt | hält an | rot am Feld | Ab dem ‹Datum› gilt schon eine Mietanpassung. | – |

Was sich ändert: Immer „Mietanpassung“ statt Erhöhung oder Stufe; der Tag steht im Satz; „gibt es nicht“ entfällt. Der dritte Fall ist derselbe wie in 28.

Vermeiden: Datumsauswahl, die Tage mit vorhandener Mietanpassung nicht zulässt.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:1229`, `lib/betragsherkunft.ts:254`, `lib/server/vertragsanpassungen.ts:335`

#### U101 · Die Abrechnung nennt eine neue Vorauszahlung, die der Vermieter eintragen kann

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abrechnung nennt eine neue Vorauszahlung ab einem Datum; darunter Tabelle „Auf dem Dokument \| Eingetragen“ (Betriebskosten und Heizkosten getrennt) | Frage | Frage mit Antworten | Soll die Vorauszahlung von ‹Mieter› (‹Einheit›) ab dem ‹Datum› geändert werden? | Übernehmen · Nicht übernehmen |
| Abrechnung nennt die Vorauszahlung, aber nicht ab wann | zu prüfen | Prüfmarke | Die Abrechnung nennt für ‹Mieter› (‹Einheit›) eine Vorauszahlung von ‹Betrag› im Monat, aber nicht ab wann. | – |

Was sich ändert: Drei Satzbauten werden eine Frage mit Tabelle; Einrichtung und Dokumente zeigen dasselbe; der Fall ohne Datum bekommt eine Prüfmarke statt Halbsatz.

Fundstellen: `components/vorauszahlungsaenderung.tsx:93`, `lib/vorauszahlungsaenderung.ts:164`, `lib/vorauszahlungsaenderung.ts:185`

#### U102 · Rückfrage zu Versicherungskosten

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zu prüfen | Prüfmarke | Die Abrechnung nennt für Versicherungen nur die Summe ‹Betrag›; ein Anteil für Rechtsschutz wäre nicht umlagefähig. Fordern Sie bei der Verwaltung eine Aufschlüsselung an. | – |

Was sich ändert: Paragraphen und Belegeinsicht entfallen (gehören in den Hilfetext); drei Fassungen werden eine; Stufe 2 statt rot; der Entwicklerhinweis „angezeigt von components/…“ im Nutzertext entfällt.

Vermeiden: m612 und m613 sind derselbe Text doppelt (Oberfläche und Server) und m612 trägt einen Entwicklervermerk mit Dateiname und Zeile; nur eine Quelle zeigen. Die Kurzfassung m704 „Rückfrage offen“ entfällt, die Prüfmarke ist der Hinweis.

**Offene Frage:** Soll die offene Versicherungs-Rückfrage die Abrechnung anhalten (heute rot, Stufe 1) oder nur als Prüfmarke mitlaufen (hier vorgeschlagen)?

Fundstellen: `components/rechnungsmaske.tsx:2102`, `lib/katalog.ts:78`

#### U103 · Es ist nicht eingetragen, ob die Vorauszahlung vollständig gezahlt wurde

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| je Mieter, Zahlung nicht eingetragen | Frage | Frage mit Antworten | Hat ‹Mieter› (‹Einheit›) die Vorauszahlung für ‹Abrechnungszeitraum› vollständig gezahlt? | Ja · Betrag eintragen |
| Sammelfrage oben für alle Mieter ohne Eintrag | Frage | Frage mit Antworten | Haben alle ‹Anzahl› Mieter die Vorauszahlung für ‹Abrechnungszeitraum› vollständig gezahlt? | Ja, alle · Je Mieter |
| Server meldet, dass für diese Vorauszahlung nichts mehr zu beantworten ist (Frage schon beantwortet) | zur Kenntnis | Anzeige ohne Satz | _kein Satz, die Meldung fällt weg_ | – |

Was sich ändert: Zwei Hinweise und ein Sammelknopf werden zwei Fragen mit Antworten als Knöpfen; der Satz „nichts mehr zu beantworten“ entfällt, die beantwortete Frage verschwindet einfach.

Vermeiden: Eine bereits beantwortete Frage gar nicht erst anbieten; der Satz m1118 kommt sonst nur bei veraltetem Stand, also bei einem Programmfehler.

Fundstellen: `app/texte/serverhindernisse.ts:60`, `components/hinderniswege.tsx:148`, `lib/server/betragsherkunft.ts:283`

#### U104 · Abweichung zwischen Vorauszahlung laut Vertrag und Eingang

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Rückstand: weniger eingegangen als vereinbart | zu prüfen | Prüfmarke | Bei ‹Mieter› (‹Einheit›) sind ‹Betrag› weniger eingegangen als die Vorauszahlung laut Mietvertrag (‹Betrag›). | – |
| Überzahlung: mehr eingegangen als vereinbart | zu prüfen | Prüfmarke | Bei ‹Mieter› (‹Einheit›) sind ‹Betrag› mehr eingegangen als die Vorauszahlung laut Mietvertrag (‹Betrag›). | – |
| Sammelzeile über allen Mietern | zu prüfen | Prüfmarke | Bei ‹Anzahl› Mietern weicht die eingegangene Vorauszahlung von der im Mietvertrag ab. Abgezogen wird, was eingegangen ist. | – |
| alles eingegangen | erledigt | grüne Meldung | Die Vorauszahlungen sind vollständig eingegangen. | – |

Was sich ändert: Statt Schablone mit drei Zuständen: je Mieter ein Satz mit Betrag und Vertragsbetrag, eine Sammelzeile, eine grüne Meldung; „Abweichung/Abweichungen“ entfällt.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:592`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:637`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:645`

#### U143 · Eine Einheit ist als vermietet geführt, aber ohne Mietverhältnis

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Startseite (Zentrale) | zur Kenntnis | neutraler Satz | Für ‹Einheit› in ‹Objekt› ist noch kein Mietverhältnis angelegt, obwohl sie als vermietet geführt ist. | Mietverhältnis anlegen |
| Zeile in der Objektansicht | zu prüfen | Prüfmarke | Vermietet, aber kein Mietverhältnis angelegt. | – |

Was sich ändert: „Für … ist noch kein Mietverhältnis angelegt“ wie im abgenommenen Beispiel; die Zeile sagt „Vermietet, aber …“ statt „leer“.

Fundstellen: `app/(anwendung)/start/page.tsx:171`, `components/objekt-ansicht.tsx:202`

#### U144 · Ein Vertrag überschneidet sich mit einem vorhandenen Mietverhältnis

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietbeginn liegt im Zeitraum eines vorhandenen Mietverhältnisses derselben Einheit | hält an | roter Hinweis | Der Mietbeginn ‹Datum› liegt im Zeitraum des Mietverhältnisses von ‹Mieter› für ‹Einheit› (‹Datum› bis ‹Datum›). | – |
| Dieselbe Person hat schon ein laufendes Mietverhältnis (andere Einheit) | hält an | roter Hinweis | ‹Name› hat bereits ein laufendes Mietverhältnis für ‹Einheit› in ‹Objekt›, seit dem ‹Datum›. Mit diesem Mietvertrag hätte ‹Name› zwei. | – |

Was sich ändert: Kein „Es fehlt noch etwas“, kein „Bitte“; beide Hinweise nennen Mieter, Einheit und Datum; die Handlungsvorschläge („trennen Sie“, „Mieter ausgezogen“) entfallen aus dem Satz.

Vermeiden: Die Maske kann die Überschneidung schon beim Eintragen des Mietbeginns erkennen und den Beginn auf den Tag nach dem Ende des vorhandenen Mietverhältnisses vorbelegen.

**Offene Frage:** Soll der zweite Fall als Frage erscheinen („Ist ‹Name› aus ‹Einheit› ausgezogen?“, Knöpfe „Ausgezogen“ und „Nicht ausgezogen“) statt als roter Hinweis?

Fundstellen: `components/pruefbildschirm.tsx:1273`, `lib/server/wiedererkennung.ts:455`

#### U145 · Mindestens ein Mieter muss Hauptmieter sein

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Beim Mietverhältnis ‹Einheit› muss mindestens ein Mieter Hauptmieter sein. | – |

Was sich ändert: Überall „Mieter“ statt „Person“; der Satz nennt das Mietverhältnis.

Vermeiden: Den ersten Mieter eines Mietverhältnisses als Hauptmieter vorbelegen.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:1673`, `lib/server/stammdaten.ts:569`

#### U146 · Wie viele Mieter der Vertrag nennt

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zur Kenntnis | neutraler Satz | Der Mietvertrag nennt ‹Anzahl› Mieter. | – |

Was sich ändert: Zwei Sätze werden einer; „nur den Hauptmieter“ entfällt, die Zahl sagt dasselbe.

Vermeiden: Der Satz ist nur nötig, wenn die Zahl von den erfassten Mietern abweicht; sonst zeigt die Mieterliste daneben dasselbe.

Fundstellen: `components/pruefbildschirm.tsx:877`, `components/vertragsmieter.tsx:105`

#### U147 · Die Mieter sind ausgezogen; die Abrechnung braucht eine neue Anschrift

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mieter ausgezogen, keine neue Anschrift eingetragen | Frage | Frage mit Antworten | ‹Name› ist / ‹Name und Name› sind ausgezogen. Soll die Abrechnung trotzdem an die bisherige Anschrift gehen? | Trotzdem dorthin · Doch nicht |
| Mieter ausgezogen, Abschluss verlangt die neue Anschrift | hält an | roter Hinweis | ‹Name› ist / ‹Name und Name› sind ausgezogen, die Anschrift für die Abrechnung fehlt. | – |

Was sich ändert: Der Abschlusshinweis nennt, was fehlt, statt zu erklären warum; die Frage steht als Frage mit den schon vorhandenen Antworten.

Fundstellen: `components/abrechnung-an-mieter.tsx:470`, `lib/ausgang/angaben.ts:194`

#### U148 · Betriebs- und Heizkosten stehen im Vertrag in einem Betrag oder derselbe Betrag steht in zwei Zeilen

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Auswahl, ob Betriebs- und Heizkosten in einem Betrag stehen | Frage | Frage mit Antworten | Stehen Betriebs- und Heizkosten im Mietvertrag in einem Betrag? | Ja · Nein |
| Derselbe Betrag aus dem Mietvertrag steht bei zwei Feldern | zu prüfen | Prüfmarke | Der Betrag ‹Betrag› steht im Mietvertrag nur einmal, ist aber bei ‹Kaltmiete und Vorauszahlung Heizkosten› eingetragen. Sehen Sie im Mietvertrag nach, wohin er gehört. | – |

Was sich ändert: Die Anweisung „setzen Sie das Häkchen, und die Felder werden zusammengelegt“ entfällt; vier Varianten des Satzes mit „Vorbelegt ist …“ und Zitat werden eine.

Vermeiden: Statt der Frage ein Auswahlfeld mit der Beschriftung „Betriebs- und Heizkosten stehen im Mietvertrag in einem Betrag“; dann gibt es keine Meldung.

Fundstellen: `components/pruefbildschirm.tsx:900`, `lib/beleg/vertragsangaben.ts:368`

#### U149 · Die Lage der Einheit im Vertrag ist unklar

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Im Mietvertrag steht eine Auswahl, welche gilt ist nicht sicher gelesen | zu prüfen | Prüfmarke | Im Mietvertrag steht bei der Lage eine Auswahl (‹links – rechts›), welche gilt, ließ sich nicht sicher lesen. | – |
| Keine Lage gelesen | zu prüfen | Prüfmarke | Die Lage der Einheit ließ sich im Mietvertrag nicht lesen. | – |

Was sich ändert: Ohne „Bitte“; zwei Fälle statt Marke mit eingerückter Kurzfassung.

Fundstellen: `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:59`, `app/texte/vertragsbefunde.ts:31`

#### U150 · Überschneidung der Belegung/Mietverhältnisse

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zwei Angaben zur Personenzahl überschneiden sich | hält an | roter Hinweis | Bei ‹Einheit› gelten zwei Angaben zur Personenzahl gleichzeitig, ‹Datum› bis ‹Datum› und ‹Datum› bis ‹Datum›. Die frühere muss ‹Anzahl› Tage früher enden oder die spätere ‹Anzahl› Tage später beginnen. | – |
| Zwei Mietverhältnisse derselben Einheit überschneiden sich | hält an | roter Hinweis | Die Mietverhältnisse von ‹Mieter› und ‹Mieter› für ‹Einheit› überschneiden sich um ‹Anzahl› Tage. Das ältere muss ‹Anzahl› Tage früher enden oder das neuere ‹Anzahl› Tage später beginnen. | – |

Was sich ändert: Mehrzeilig mit ae/ue und „ADR 0029“ wird je Fall ein Satz-Paar; „Kennung“ wird Mieter; die Begründung („Auch ein einziger Tag ist zu viel …“) entfällt.

Vermeiden: Beim Eintragen eines Beginns oder Endes gegen vorhandene Zeiträume prüfen und den Beginn auf den Tag nach dem Ende des Vorherigen vorbelegen; die Meldung bleibt für Altbestand. Der Satz zu „Einlesen aus Verträgen“ (ADR 0029) gehört nicht in den Nutzertext.

Fundstellen: `lib/abrechnung/zeit.ts:222`, `lib/abrechnung/zeit.ts:375`

#### U151 · Das Schreiben ist keine Mietanpassung

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zur Kenntnis | neutraler Satz | ‹Dokument› ist nach dem Lesen kein Schreiben zur Mietanpassung. | Neu lesen |

Was sich ändert: Zwei Sätze werden einer, der Weg ist der Knopf statt „lesen Sie es neu“.

Fundstellen: `lib/server/archiv.ts:531`, `lib/server/archiv.ts:725`

#### U152 · Für die Zeit zwischen Mietbeginn und dem ersten bekannten Betrag ist kein Betrag erfasst

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abrechnung: für die Zeit vor dem ersten Betrag fehlt die Vorauszahlung | hält an | roter Hinweis | Für ‹Mieter› (‹Einheit›) fehlt die Vorauszahlung vom ‹Datum› bis ‹Datum›. | Eintragen |
| Mietverhältnisse im Objekt: Miete, Vorauszahlung oder Personenzahl gilt erst ab einem späteren Datum | zu prüfen | Prüfmarke | ‹Die Miete / Die Vorauszahlung / Die Personenzahl› gilt erst ab dem ‹Datum›, das Mietverhältnis beginnt aber am ‹Datum›. Galt sie schon ab Mietbeginn, setzen Sie den Stichtag auf den Mietbeginn. | – |

Was sich ändert: Der durchgereichte Satz ohne Umlaute und mit Zeilenumbruch („Fuer die Zeit dazwischen …“) entfällt; die Abrechnung sagt, was fehlt, mit dem Beispiel „Vorauszahlung fehlt“; „Anfang“ entfällt.

Vermeiden: Beim ersten Betrag eines Mietverhältnisses den Stichtag fest auf den Mietbeginn setzen; die Lücke kann dann nicht entstehen.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:589`, `lib/abrechnung/abrechnung.ts:344`

#### U153 · Die Kaution ist höher als drei Kaltmieten

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | zu prüfen | Prüfmarke | Die Kaution von ‹Betrag› liegt über drei Kaltmieten (‹Betrag›). | – |

Was sich ändert: Karte und Marke werden eine Prüfmarke mit einem Satz; Rechenweg „× 3“, Rechtshinweis und „Bitte prüfen Sie“ entfallen (Hilfetext); „EUR“ wird „€“.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:566`, `components/mietverhaeltnisse-erfassung.tsx:974`

### Eingaben: Datum, Betrag, Pflichtfelder

#### U20 · Ein Datum liegt außerhalb des Erlaubten

Heute 12 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Auszug liegt nach heute | hält an | rot am Feld | Der Auszug am ‹Datum› liegt nach heute. Ein künftiges Ende tragen Sie als Mietende ein. | – |
| Auszug liegt vor dem Mietbeginn | hält an | rot am Feld | Der Auszug am ‹Datum› liegt vor dem Mietbeginn (‹Datum›). | – |
| Beginn des Wirtschaftsjahres: Tag oder Monat außerhalb des Bereichs | hält an | rot am Feld | Tragen Sie für den Beginn des Wirtschaftsjahres ‹einen Tag von 1 bis 31 / einen Monat von 1 bis 12› ein. | – |
| Tag liegt außerhalb des Mietverhältnisses (Abrechnung) | hält an | rot am Feld | Der ‹Gegenstand› am ‹Datum› liegt außerhalb des Mietverhältnisses (‹Datum› bis ‹Datum›). | – |
| Mietanpassung, Miete oder Vorauszahlung gilt ab einem Datum vor dem Mietbeginn | hält an | rot am Feld | ‹Die 2. Mietanpassung / Die Kaltmiete / Die Vorauszahlung› gilt ab dem ‹Datum›, das Mietverhältnis beginnt aber erst am ‹Datum›. | – |
| Mietanpassung, Miete oder Vorauszahlung gilt ab einem Datum nach dem Mietende | hält an | rot am Feld | ‹Die 2. Mietanpassung / Die Kaltmiete / Die Vorauszahlung› gilt ab dem ‹Datum›, das Mietverhältnis endet aber am ‹Datum›. | – |

Was sich ändert: Zwölf Fassungen in sechs Fälle; überall wird benannt, was gilt (Auszug, Mietanpassung, Vorauszahlung) und beide Daten stehen im Satz; „Erhöhung“, „Anpassung“, „Lesefehler“ und das Feldkürzel „geaendert_ab“ entfallen; „Der Auszug ist kein Datum“ (m118) geht in den Fall „Dieses Datum gibt es nicht“.

Vermeiden: Datumsauswahl, die nur Tage im Mietverhältnis zulässt (Auszug bis heute); Monat und Tag des Wirtschaftsjahres als Auswahl statt Freitext. Die Mietanpassungs-Fälle hängen von der Datumsauswahl ab.

Fundstellen: `components/aenderungskarte.tsx:183`, `lib/beleg/wiedererkennung.ts:1000`, `lib/betragsherkunft.ts:236`, `lib/betragsherkunft.ts:482`, `lib/server/mietanpassung.ts:1326`, `lib/server/personenzahl.ts:95`, `lib/server/stammdaten.ts:446`, `lib/server/uebernahme.ts:622`, `lib/server/vertragsanpassungen.ts:329`, `lib/server/vertragsanpassungen.ts:333`, `lib/vorauszahlungsaenderung.ts:86`, `lib/vorauszahlungsaenderung.ts:89`

#### U23 · Im Profil oder bei den persönlichen Angaben ist eine Pflichtangabe leer

Heute 12 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Pflichtangabe leer (Oberfläche und Server) | hält an | rot am Feld | ‹Der Vorname / Der Nachname / Der Name der Gesellschaft / Die Rechtsform der Gesellschaft / Die Straße / Die Hausnummer / Die Postleitzahl / Der Ort / Die Anschrift› fehlt. | – |
| Weder Privatperson noch Gesellschaft gewählt | hält an | rot am Feld | Wählen Sie, ob Sie als Privatperson oder als Gesellschaft vermieten. | – |

Was sich ändert: Der Sammelsatz des Servers, „Rechnungsadresse“ (wird Anschrift) und „Zur Rechtsform Gesellschaft gehören Name und Form“ entfallen, weil dasselbe am Feld steht; „Bitte wählen Sie“ ohne „Bitte“.

Vermeiden: Privatperson als Voreinstellung; der Server meldet nur, welches Feld fehlt, den Satz setzt die Oberfläche.

Fundstellen: `components/profilformular.tsx:126`, `components/profilformular.tsx:127`, `components/profilformular.tsx:129`, `components/profilformular.tsx:132`, `components/profilformular.tsx:135`, `components/profilformular.tsx:137`, `components/profilformular.tsx:138`, `components/profilformular.tsx:139`, `components/profilformular.tsx:140`, `lib/server/profil.ts:64`, `lib/server/profil.ts:77`, `lib/server/profil.ts:90`

#### U46 · Der Server lehnt das Speichern ab, weil Angaben fehlen

Heute 7 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Server lehnt ab, weil Angaben fehlen: Sammelzeile oben; der Satz je Angabe steht am Feld | hält an | roter Hinweis | ‹Anzahl› Angaben fehlen | – |
| Speichern oder Übernehmen scheitert aus technischem Grund | Systemfehler | Systemfehler neben dem Knopf | ‹Gegenstand› wurde nicht ‹gespeichert / übernommen›. | – |

Was sich ändert: Sieben verschiedene Titel („Es fehlt noch etwas“, „Nicht bestätigt“ …), Doppelpunkt/Gedankenstrich und „Unerwarteter Fehler“ werden die abgenommene Sammelzeile plus der feste Systemfehler-Satz; die Sätze je Angabe stehen am Feld.

Vermeiden: Der Server sollte immer das Feld nennen, damit es rot werden kann; ohne Feldbezug bleibt nur der Systemfehler.

Fundstellen: `app/(anwendung)/einstellungen/konto/page.tsx:175`, `components/abrechnungspruefung.tsx:1851`, `components/finanzierungsformular.tsx:468`, `components/maengelliste.tsx:46`, `components/rechnungsmaske.tsx:1892`, `components/umlagepraxis.tsx:288`, `lib/server/stammdaten.ts:1129`

#### U52 · Finanzierung und Kaufpreis: Feldmeldungen unterscheiden sich in der Schablone

Heute 6 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Datum fehlt (Auszahlungstag, Stichtag der Restschuld) | hält an | rot am Feld | ‹Der Auszahlungstag / Der Stichtag der Restschuld› fehlt. | – |
| Betrag fehlt oder ist kein Betrag (Kaufpreis, Rate, Restschuld) | hält an | rot am Feld | Tragen Sie einen Betrag in Euro ein, etwa 1.240,00. | – |
| Sollzins nicht eingetragen oder keine Zahl | hält an | rot am Feld | Tragen Sie den Sollzins in Prozent ein, etwa 3,25. | – |

Was sich ändert: Alle sechs folgen der Schablone „fehlt“ oder „Tragen Sie … ein, etwa …“; „Der Kaufpreis ist ein Betrag über null“ und „Die Rate ist ein Betrag je Monat“ entfallen (null und negativ siehe Ursache 64).

Vermeiden: Betragsfeld, das „€“ und Leerzeichen hinnimmt; Datumsauswahl für Auszahlungstag und Stichtag; Zinsfeld mit festem „%“.

Fundstellen: `components/finanzierungsformular.tsx:106`, `components/finanzierungsformular.tsx:122`, `components/finanzierungsformular.tsx:123`, `components/finanzierungsformular.tsx:124`, `components/finanzierungsformular.tsx:125`, `components/finanzierungsformular.tsx:127`

#### U64 · Im Finanzierungsformular oder beim Abzug ist ein Betrag null oder negativ, wo er größer sein muss

Heute 5 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Kaufpreis ist null oder negativ | hält an | rot am Feld | Der Kaufpreis muss mehr als 0,00 € betragen. | – |
| Erwerbsnebenkosten, Rate oder Restschuld sind negativ | hält an | rot am Feld | ‹Die Erwerbsnebenkosten / Die Rate von Darlehen ‹Nummer› / Die Restschuld von Darlehen ‹Nummer›› dürfen nicht unter 0,00 € liegen. | – |
| Abzugszeile hat Betrag null oder kleiner | hält an | rot am Feld | Der Abzug in Zeile ‹Nummer› muss mehr als 0,00 € betragen. Wer nichts abziehen will, entfernt die Zeile. | – |

Was sich ändert: „über null“ und „ab null“ werden „mehr als 0,00 €“ und „nicht unter 0,00 €“, jeweils mit dem, wovon die Rede ist; „lässt die Zeile weg“ wird „entfernt“.

Vermeiden: Betragsfeld, das kein Minuszeichen annimmt.

Fundstellen: `lib/server/finanzen.ts:331`, `lib/server/finanzen.ts:332`, `lib/server/finanzen.ts:345`, `lib/server/finanzen.ts:346`, `lib/server/vorwegabzug.ts:87`

#### U76 · Bei einer Erhöhung oder Zeile fehlt jeder Betrag; mindestens einer muss eingetragen sein

Heute 4 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietanpassung ohne jeden neuen Betrag | hält an | rot am Feld | Bei der ‹Nummer›. Mietanpassung fehlt ein neuer Betrag für Kaltmiete, Vorauszahlung Betriebskosten oder Vorauszahlung Heizkosten. | – |
| Änderung der Vorauszahlung ohne Betrag | hält an | rot am Feld | Tragen Sie die neue Vorauszahlung für Betriebskosten oder Heizkosten ein. | – |
| Kostenzeile ohne Betrag | hält an | rot am Feld | Bei ‹Name› fehlt ein Betrag, für das ganze Objekt oder für die Einheit. | – |

Was sich ändert: „Mindestens einer der drei“ nennt jetzt die drei Beträge; „Stufe“ und „Nicht berichtigt:“ entfallen; „bitte“ entfällt; der Kostenzeilen-Fall gleicht dem aus Ursache 106.

Fundstellen: `components/blatteckdaten.tsx:289`, `lib/server/mietanpassung.ts:2134`, `lib/server/vertragsanpassungen.ts:344`, `lib/server/vorauszahlungsaenderung.ts:351`

#### U105 · Beim Anlegen des Kontos fehlt die E-Mail-Adresse oder das Passwort, und bei Zahlungskonto fehlt die IBAN

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | ‹Die E-Mail-Adresse / Das Passwort / Die IBAN› fehlt. | – |

Was sich ändert: Nur die Fassung der IBAN vom Server geht auf, sie sagt „fehlt“ nur noch, wenn nichts eingetragen ist; Unstimmiges steht in Ursache 109.

Fundstellen: `app/einrichtung/konto/page.tsx:59`, `app/einrichtung/konto/page.tsx:65`, `lib/iban.ts:34`

#### U106 · Bei einer Zahl (neuer Betrag, Betrag einer Zeile) fehlt der Betrag

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Neuer Betrag im Schreiben nicht eingetragen | hält an | rot am Feld | Tragen Sie einen Betrag in Euro ein, etwa 1.240,00. | – |
| Nachgetragene Kostenzeile ohne Betrag | hält an | rot am Feld | Bei ‹Name› fehlt ein Betrag, für das ganze Objekt oder für die Einheit. | – |
| Server meldet Betrag der Position als fehlend oder keine ganze Zahl | Systemfehler | Systemfehler neben dem Knopf | ‹Dokument› wurde nicht übernommen. | – |

Was sich ändert: „betrag_cent“ und „Cent“ entfallen, es gibt dort den Systemfehler-Satz; „Bitte den neuen Betrag“ wird der abgenommene Betragssatz; Zeilen-Satz wie in Ursache 76.

Vermeiden: Betragsfeld, das „€“ und Leerzeichen hinnimmt; der Server-Satz m644 kommt dann nur bei einem Programmfehler.

Fundstellen: `components/vertragsanpassungen.tsx:62`, `lib/server/bestaetigen.ts:155`, `lib/server/eigene-abrechnung.ts:1318`

#### U107 · Bei einer Kostenzeile fehlt die Bezeichnung

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Bezeichnung einer Zeile fehlt | hält an | rot am Feld | Die Bezeichnung fehlt. | – |
| Neue Kostenart ohne Bezeichnung | hält an | rot am Feld | Tragen Sie ein, wie die Kostenart heißen soll. | – |

Was sich ändert: „Zeile ‹Nummer›:“ und „Nachgetragene Zeile“ entfallen (der Satz steht an der Zeile); „Nicht berichtigt:“ und „bitte“ entfallen.

Fundstellen: `components/blatteckdaten.tsx:277`, `lib/server/eigene-abrechnung.ts:1299`, `lib/server/eigene-abrechnung.ts:688`

#### U108 · Miteigentumsanteil ist keine zulässige Zahl

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Tragen Sie den Miteigentumsanteil von ‹Einheit› wie in der Teilungserklärung ein, als Zahl über null mit höchstens vier Stellen nach dem Komma. | – |

Was sich ändert: Drei Fassungen (negativ, zu viele Stellen, keine Zahl) werden eine; der Wert wird nicht mehr im Satz wiederholt.

Vermeiden: Feld, das nur Zahlen mit höchstens vier Nachkommastellen annimmt und kein Minuszeichen.

Fundstellen: `lib/server/eigene-abrechnung.ts:669`, `lib/server/stammdaten.ts:517`, `lib/server/stammdaten.ts:523`

#### U109 · Die IBAN ist falsch

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Länge einer deutschen IBAN stimmt nicht | hält an | rot am Feld | Eine deutsche IBAN hat 22 Zeichen, diese hat ‹Anzahl›. | – |
| Form oder Prüfziffer stimmen nicht | hält an | rot am Feld | Diese IBAN gibt es nicht. Prüfen Sie die Ziffern. | – |

Was sich ändert: „Form einer IBAN“ und „Prüfziffer“ entfallen; Form und Prüfziffer werden ein Satz.

Vermeiden: IBAN-Feld, das Leerzeichen hinnimmt, in Vierergruppen darstellt und die Zeichen mitzählt.

Fundstellen: `lib/iban.ts:36`, `lib/iban.ts:39`, `lib/iban.ts:42`

#### U110 · Bei der Prüfseite des Mietvertrags: Meldungen mit dem Präfix 'Es fehlt noch etwas:' für Dinge, die gar nicht fehlen, sondern kollidieren

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Unter der Anschrift gibt es schon ein Objekt | Frage | Frage mit Antworten | Unter dieser Anschrift ist schon das Objekt ‹Objekt› angelegt. Gehört der Mietvertrag dazu? | Dieses Objekt · Neues Objekt |
| Zusammenlegung mit bisherigem Mietverhältnis offen | Frage | Frage mit Antworten | Gehört der Mietvertrag zum bisherigen Mietverhältnis von ‹Mieter› (‹Einheit›)? | Zusammenlegen · Trennen |
| Mietanpassung ohne Datum | hält an | rot am Feld | Beim Schreiben vom ‹Datum› fehlt, ab wann die neue Miete gilt. | – |
| Mietanpassung ohne Betrag | hält an | rot am Feld | Tragen Sie die neue Miete in Euro ein, etwa 1.240,00. | – |
| Weitere Person ohne Namen | hält an | rot am Feld | Bei Person ‹Nr› fehlt der Vor- oder Nachname. | – |

Was sich ändert: Das Präfix „Es fehlt noch etwas:“ entfällt. Die zwei Konflikte (Anschrift belegt, Zusammenlegung) werden Fragen mit Antworten als Knöpfen statt roter Mängel mit „unten bestätigen“; die Sätze zu Mietanpassung und weiteren Personen nennen den Gegenstand und stehen am Feld.

Vermeiden: Die Konflikte sind keine fehlenden Angaben; als Frage verschwindet „Bitte unten bestätigen“ und der Verweis nach unten. Die Mietanpassung braucht kein „Bitte“ mehr.

**Offene Frage:** Die Fälle zu m59 sind aus dem Code (vertragsanpassungen.tsx, vertragsmieter.tsx) abgeleitet. Die Beträge-ändern-Sätze (betragsaenderung.tsx) habe ich nicht gesehen und unter „Mietanpassung ohne Betrag“ mit abgedeckt.

Fundstellen: `components/pruefbildschirm.tsx:1260`, `components/pruefbildschirm.tsx:1266`, `components/pruefbildschirm.tsx:1268`

#### U154 · Bei einem Objekt oder einer Einheit fehlt die Bezeichnung

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Objekt ohne Bezeichnung | hält an | rot am Feld | Dem Objekt fehlt die Bezeichnung. | – |
| Einheit im Mietvertrag ohne Bezeichnung | hält an | rot am Feld | Der Einheit fehlt die Bezeichnung. | – |

Was sich ändert: Eine Schablone „… fehlt die Bezeichnung“ für Objekt und Einheit; Präfix „Es fehlt noch etwas“ und „braucht“ entfallen.

Vermeiden: Das Objekt kann seine Bezeichnung aus der Anschrift vorschlagen (Straße und Hausnummer), die Einheit aus der Lage im Mietvertrag (etwa 2. Obergeschoss links); dann bleibt das Feld selten leer.

Fundstellen: `components/pruefbildschirm.tsx:1206`, `lib/server/stammdaten.ts:434`

#### U155 · Ein Darlehen hat keine Bezeichnung

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Dem Darlehen fehlt die Bezeichnung. | – |

Was sich ändert: Eine Fassung für Oberfläche und Server; „Darlehen ‹Nummer›:“ entfällt, weil der Satz am Feld der Zeile steht; das Beispiel „etwa der Name der Bank“ geht als Platzhalter ins Feld.

Vermeiden: Platzhalter im Feld: „etwa Name der Bank“. Der Server prüft dasselbe nur noch als Rückhalt; dort gilt der Satz der Oberfläche.

Fundstellen: `components/finanzierungsformular.tsx:120`, `lib/server/finanzen.ts:341`

#### U156 · Die Darlehenssumme fehlt oder ist nicht über null

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Darlehenssumme fehlt oder ist kein Betrag | hält an | rot am Feld | Tragen Sie die Darlehenssumme in Euro ein, etwa 120.000,00. | – |
| Darlehenssumme ist 0 oder negativ | hält an | rot am Feld | Die Darlehenssumme muss über 0,00 € liegen. | – |

Was sich ändert: Zwei Fälle statt einem Satz, der beides vermischt; der Vorsatz „Darlehen ‹Nummer›:“ entfällt; Euro-Beispiel wie im abgenommenen Betragssatz.

Vermeiden: Betragsfeld, das „€“ und Leerzeichen hinnimmt; Serverprüfung nur als Rückhalt mit demselben Satz.

Fundstellen: `components/finanzierungsformular.tsx:121`, `lib/server/finanzen.ts:342`

#### U157 · Die Restschuld ist höher als die Darlehenssumme

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Die Restschuld (‹Betrag›) ist höher als die Darlehenssumme (‹Betrag›). | – |

Was sich ändert: Der Satz nennt den Fehler statt der Regel („nicht höher als“) und trägt beide Beträge; Vorsatz mit Nummer entfällt.

Fundstellen: `components/finanzierungsformular.tsx:126`, `lib/server/finanzen.ts:347`

#### U158 · Der Stichtag der Restschuld liegt vor der Auszahlung des Darlehens

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Der Stichtag der Restschuld (‹Datum›) liegt vor der Auszahlung (‹Datum›). | – |

Was sich ändert: Der Satz nennt den Fehler statt der Regel und beide Daten; Vorsatz mit Nummer entfällt; beide Stellen sagen dasselbe.

Vermeiden: Datumsauswahl, die Tage vor der Auszahlung sperrt; dann bleibt die Meldung nur für getippte Daten.

Fundstellen: `components/finanzierungsformular.tsx:128`, `lib/server/finanzen.ts:349`

#### U159 · Der Nutzungszeitraum ragt aus dem Abrechnungszeitraum heraus

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Der Nutzungszeitraum (‹Beginn› bis ‹Ende›) reicht über den Abrechnungszeitraum (‹Beginn› bis ‹Ende›) hinaus. | – |

Was sich ändert: Ein Satz für beide Bildschirme mit den vier Daten; „Nicht berichtigt:“ entfällt.

Vermeiden: Datumsauswahl für den Nutzungszeitraum, begrenzt auf den Abrechnungszeitraum.

**Offene Frage:** „Nutzungszeitraum“ ist kein festes Wort der Wortliste. Soll es so bleiben?

Fundstellen: `components/blatteckdaten.tsx:241`, `lib/server/eigene-abrechnung.ts:2586`

#### U160 · Der Grundanteil liegt außerhalb von 0 bis 100 Prozent

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Der Grundanteil bei ‹Kostenart› liegt bei ‹Wert› %, möglich sind 0 bis 100 %. | – |

Was sich ändert: Der Satz sagt, was eingetragen ist und was möglich ist; vorher las er sich wie eine Aussage und meinte das Gegenteil; Bezug einheitlich über die Kostenart statt Zeilennummer.

Vermeiden: Feld, das nur 0 bis 100 annimmt.

Fundstellen: `lib/praxismaengel.ts:117`, `lib/server/eigene-abrechnung.ts:698`

#### U161 · Die Einheit hat keinen Namen oder keine Bezeichnung

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Der Einheit fehlt die Bezeichnung. | – |

Was sich ändert: Dieselbe Schablone wie bei Ursache 154; „Namen“ und „Bezeichnung“ fallen zu „Bezeichnung“ zusammen; die Begründung „lässt sich später nicht zuordnen“ entfällt.

Vermeiden: Bezeichnung vorbelegen (etwa „Einheit 1“), dann bleibt das Feld nie leer.

Fundstellen: `components/objektformular.tsx:284`, `lib/server/stammdaten.ts:492`

#### U162 · Die Wohnfläche ist ungültig oder ungewöhnlich

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Wohnfläche keine Zahl über 0 | hält an | rot am Feld | Tragen Sie die Wohnfläche in m² ein, etwa 62,5, oder lassen Sie das Feld leer. | – |
| Wohnfläche ungewöhnlich groß | zu prüfen | Prüfmarke | Eine Wohnfläche von ‹Fläche› m² ist für eine Einheit ungewöhnlich groß. | – |

Was sich ändert: Der harte Fall bekommt ein Beispiel statt „Entweder eine Zahl größer null oder gar keine“; der weiche Fall wird Prüfmarke ohne „Bitte prüfen Sie“.

Vermeiden: Zahlfeld, das „m²“ und Komma hinnimmt.

Fundstellen: `components/objektformular.tsx:504`, `lib/server/stammdaten.ts:502`

#### U163 · Menge in Wassermengen unzulässig

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Eingabe ist keine Menge | hält an | rot am Feld | Tragen Sie die Menge für ‹Zähler› in m³ ein, etwa 42,5. | – |
| Umrechnung beim Speichern scheitert (Programmfehler) | Systemfehler | Systemfehler neben dem Knopf | Die Wassermengen wurden nicht gespeichert. | – |

Was sich ändert: Nur noch Kubikmeter für den Nutzer (nie Liter); der Litersatz des Servers entfällt, weil er nur bei einem Programmfehler erscheint; „Nicht gespeichert:“ als Vorsatz entfällt.

Vermeiden: Feld, das „m³“ und Komma hinnimmt und selbst in Liter umrechnet.

Fundstellen: `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:83`, `lib/server/verbrauchsmengen.ts:51`

### Kosten und Verteilung

#### U16 · Ist dieser Betrag umlagefähig? (Rückfrage)

Heute 14 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Kabel, Antenne, Breitband | Frage | Frage mit Antworten | Seit dem 1. Juli 2024 dürfen bei Kabel und Breitband nur Strom, Prüfung der Anlage und die Bereitstellung von Glasfaser umgelegt werden. Ist das bei ‹Position› so? | Ja · Nein |
| Sonstige Betriebskosten | Frage | Frage mit Antworten | Sonstige Betriebskosten lassen sich nur umlegen, wenn der Mietvertrag sie ausdrücklich nennt. Nennt er ‹Position›? | Ja · Nein |
| Messdienst oder Hausgeldabrechnung | Frage | Frage mit Antworten | Messdienste dürfen umgelegt werden, die Gebühr für die Hausgeldabrechnung nicht. Ist ‹Position› ein Messdienst wie Techem, ista, Brunata oder Minol? | Ja · Nein |
| Wartung oder Reparatur | Frage | Frage mit Antworten | Umgelegt werden darf die Wartung, nicht die Reparatur. Enthält ‹Position› nur Wartung? | Ja · Nein |
| Hausmeister | Frage | Frage mit Antworten | Umgelegt werden darf nur die Hausmeistertätigkeit, nicht Instandhaltung oder Reparatur. Ist der Betrag bei ‹Position› schon getrennt? | Ja · Nein |
| Gewerk unklar | Frage | Frage mit Antworten | Wartung darf je nach Anlage umgelegt werden, Instandsetzung nie. Gehört ‹Position› zur Wartung einer Anlage, deren Wartung umlagefähig ist? | Ja · Nein |

Was sich ändert: Aus 14 Fassungen in sechs Längen werden sechs Fragen derselben Form: ein Satz zur Regel, ein Satz als Frage, Antworten als Knöpfe; Paragraphen, „Belegeinsicht“, „Aufschlüsselung anfordern“, „Gewerk“, „Instandsetzung“ und der Vorsatz „Rückfrage (Hinweis …)“ entfallen. Jede Frage ist so gestellt, dass Ja = darf umgelegt werden.

**Offene Frage:** Drei Punkte für Lasse: (1) Soll die Antwort immer Ja/Nein lauten, mit Ja = umlegen, statt „Darf umgelegt werden / Darf nicht umgelegt werden“? (2) Fällt der Paragraph ganz weg, oder soll die Rechtsgrundlage (nicht anwaltlich geprüft) klein dahinter stehen? (3) Bei „Wartung oder Reparatur“ und „Hausmeister“ lautete der alte Rat, die Reparaturteile als eigene Zeile herauszunehmen; die Frage fragt das nur ab. Wo steht künftig der Weg bei „Nein“ (auf der Rechnung getrennte Position anlegen)? Außerdem entfällt beim Kabel-Fall das Errichtungsdatum der Anlage (vor/nach 1. Dezember 2021).

Fundstellen: `components/rechnungsmaske.tsx:1333`, `lib/katalog.ts:101`, `lib/katalog.ts:102`, `lib/katalog.ts:103`, `lib/katalog.ts:104`, `lib/katalog.ts:105`, `lib/katalog.ts:79`, `lib/katalog.ts:82`

#### U21 · Eine Kostenart ist nicht gewählt oder nicht erkannt

Heute 12 Meldungen auf 5 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Kostenart ist nicht gewählt | hält an | rot am Feld | Bei ‹Position› fehlt die Kostenart. | – |
| Position steht nicht in einem Kostenabschnitt und wird nicht umgelegt | zu prüfen | Prüfmarke | Die Position steht auf dem Dokument unter ‹Abschnitt› und wird nicht umgelegt. Die Kostenart fehlt noch. | – |
| Mehrere Kostenarten kommen infrage | Frage | Frage mit Antworten | ‹Bezeichnung› passt zu ‹Kostenart›, ‹Kostenart› oder ‹Kostenart›. Zu welcher gehört sie hier? | ‹Kostenart› |
| Bezeichnung passt zu keiner Kostenart | zu prüfen | Prüfmarke | ‹Bezeichnung› ließ sich keiner Kostenart zuordnen. | – |
| Auf dem Dokument ist keine Kostenart gelesen | zu prüfen | Prüfmarke | Auf dem Dokument ist keine Kostenart gelesen. | – |

Was sich ändert: Aus 12 Fassungen und acht Begründungstexten werden fünf Fälle; „Bitte ordnen Sie die Kostenart zu, die der Leistung entspricht“, „kostenart_code“, „Blatt“, „System“ und die Folgesätze entfallen; die Kandidaten (Betriebsstrom, Außenanlagen, Gerätemiete, Heizung und Warmwasser, Grundbesitzabgaben …) stehen als Antworten statt als Erklärtext; „Nachgetragene Zeile“ und „Zeile“ werden „Position“.

Vermeiden: Wo die Lesung genau eine Kostenart vorschlagen kann, vorbelegen; dann entfällt die Meldung ganz.

**Offene Frage:** Die acht Erklärsätze (z. B. „Heizung und Warmwasser stehen hier zusammen. Kommt beides aus einer Anlage, ist es die verbundene Anlage.“) tragen Fachwissen, das die einheitliche Frage nicht mehr zeigt. Genügt die Liste der Kostenarten als Antworten, oder soll bei einzelnen Kandidaten (verbundene Anlage, Grundbesitzabgaben) ein Halbsatz bleiben?

Fundstellen: `components/blatteckdaten.tsx:282`, `components/paketpruefung.tsx:151`, `components/rechnungsmaske.tsx:1190`, `components/rechnungsmaske.tsx:1845`, `lib/beleg/pruefung.ts:3661`, `lib/beleg/zuordnung-worte.json:531`, `lib/beleg/zuordnung.ts:380`, `lib/praxismaengel.ts:136`, `lib/rueckfragen.ts:988`, `lib/server/bestaetigen.ts:154`, `lib/server/eigene-abrechnung.ts:1352`, `lib/server/vorwegabzug.ts:69`

#### U32 · Der Abrechnungszeitraum fehlt oder stimmt nicht

Heute 9 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Auf dem Dokument ist der Abrechnungszeitraum nicht vollständig gelesen | zu prüfen | Prüfmarke | Auf dem Dokument ist kein vollständiger Abrechnungszeitraum gelesen. | – |
| Abrechnungszeitraum nicht eingetragen | hält an | rot am Feld | Tragen Sie Beginn und Ende des Abrechnungszeitraums ein. | – |
| Ende vor Beginn | hält an | rot am Feld | Das Ende des Abrechnungszeitraums liegt vor dem Beginn (‹Datum›). | – |
| Nutzungszeitraum unvollständig | hält an | rot am Feld | Tragen Sie Beginn und Ende des Nutzungszeitraums ein, oder lassen Sie beides leer. | – |

Was sich ändert: Neun Fassungen werden vier Fälle; „Anfang“ wird „Beginn“; die Begründungen („nicht zu sagen, für welches Jahr diese Praxis galt“, „in welche Abrechnung das Paket gehört“), der Feldname „abrechnungszeitraum“ und „Form JJJJ-MM-TT“ entfallen.

Vermeiden: Datumsauswahl für Beginn und Ende; dann sind „Form JJJJ-MM-TT“ und Ende vor Beginn fast unmöglich.

**Offene Frage:** m454 enthält zusätzlich „objekt_strasse fehlt“ und „absender fehlt“ mit Feldnamen. Diese beiden Sätze gehören nicht zu dieser Ursache und brauchen in ihren eigenen Ursachen eine Fassung.

Fundstellen: `components/abrechnungspruefung.tsx:1282`, `components/blatteckdaten.tsx:229`, `lib/beleg/pruefung.ts:1497`, `lib/beleg/pruefung.ts:3628`, `lib/beleg/pruefung.ts:3790`, `lib/server/eigene-abrechnung.ts:1234`, `lib/server/eigene-abrechnung.ts:2578`, `lib/server/eigene-abrechnung.ts:2582`, `lib/server/eigene-abrechnung.ts:647`

#### U37 · Eine Kostenzeile hat keinen Verteilerschlüssel

Heute 8 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Verteilerschlüssel am Feld nicht gewählt | hält an | rot am Feld | Bei ‹Position› fehlt der Verteilerschlüssel. | – |
| Schritt „Stimmt die Grundlage?“ | hält an | roter Hinweis | Bei ‹Kostenart› von ‹Lieferant› fehlt der Verteilerschlüssel. | Kosten prüfen |
| Schritt „Stimmen die Kosten?“, Sammelhinweis | zu prüfen | Prüfmarke | Bei ‹Anzahl› Positionen fehlt der Verteilerschlüssel; sie zählen nicht zur Summe. | – |
| Finanzen, Übersicht | zur Kenntnis | neutraler Satz | Bei ‹Anzahl› Positionen fehlt der Verteilerschlüssel, die Kennzahlen sind vorläufig. | – |
| Finanzen, Zeile am Objekt | zur Kenntnis | Anzeige ohne Satz | Ohne Verteilerschlüssel: ‹Betrag› | – |

Was sich ändert: „Schlüssel“, „wie verteilt wird“ und „Kostenzeile“ werden „Verteilerschlüssel“ und „Position“; die Aufzählung der Kennzahlen (Vermieterkosten, Nettomietertrag, Cashflow, Renditen) entfällt; „Bitte“ entfällt.

Vermeiden: Verteilerschlüssel aus Katalog, Vorjahr oder bestätigter Praxis vorbelegen; die Meldung bleibt dann nur für unbekannte Kostenarten.

**Offene Frage:** Der Knopf „Zu den Kosten“ im Prüfen-Schritt setzt voraus, dass der Verteilerschlüssel im Schritt „Stimmen die Kosten?“ gewählt wird. Stimmt das? In m1086 stand heute kein Weg.

Fundstellen: `app/(anwendung)/finanzen/[id]/page.tsx:189`, `app/texte/serverhindernisse.ts:64`, `components/abrechnungspruefung.tsx:1603`, `components/ausgaben-karte.tsx:67`, `components/blatteckdaten.tsx:283`, `components/finanzen-ansicht.tsx:56`, `components/positionstabelle.tsx:195`, `lib/server/eigene-abrechnung.ts:1363`

#### U40 · Die Heizungsart fehlt oder weicht ab

Heute 7 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Heizungsart am Objekt fehlt | zu prüfen | Prüfmarke | Für ‹Objekt› ist die Heizungsart noch nicht eingetragen. | – |
| Abschluss, Anzeige der Heizungsart | zur Kenntnis | Anzeige ohne Satz | nicht eingetragen | – |
| Dokument nennt keinen Brennstoff | zur Kenntnis | neutraler Satz | Auf dem Dokument steht kein Brennstoff. | Zum Objekt |
| Brennstoff lässt keine Heizungsart folgern | zur Kenntnis | neutraler Satz | Zum Brennstoff „‹Brennstoff›“ lässt sich keine Heizungsart bestimmen. | Zum Objekt |
| Dokument weicht vom Objekt ab | zu prüfen | Prüfmarke | Das Dokument nennt eine andere Heizungsart als am Objekt eingetragen. Welche stimmt? [Tabelle: Auf dem Dokument \| Eingetragen] | Zum Objekt |
| Dokument noch keinem Objekt zugeordnet | zur Kenntnis | neutraler Satz | Die Heizungsart ‹Heizungsart› (auf dem Dokument: „‹Fundstelle›“) lässt sich erst übernehmen, wenn das Dokument einem Objekt zugeordnet ist. | – |
| Heizungsart nicht übernommen | zur Kenntnis | neutraler Satz | Die Heizungsart wurde nicht übernommen. | – |

Was sich ändert: Sieben Fassungen werden sieben benannte Fälle; „Heizung“ und „angegeben“ werden „Heizungsart“ und „eingetragen“; der Hinweis „am Objekt eintragen“ wird zum Knopf „Zum Objekt“; die Abweichung steht als kleine Tabelle statt im Satz; „geändert wird hier nichts“ und „jederzeit“ entfallen.

**Offene Frage:** Beim Fall „Dokument weicht vom Objekt ab“ gab es bisher keine Antwort, nur den Weg zum Objekt. Soll hier später „Übernehmen“ / „Beibehalten“ als Frage mit Antworten stehen?

Fundstellen: `app/einrichtung/abschluss/page.tsx:226`, `components/objekt-punkte.ts:25`, `components/paketpruefung.tsx:181`, `components/paketpruefung.tsx:182`, `components/paketpruefung.tsx:185`, `components/paketpruefung.tsx:192`, `components/paketpruefung.tsx:220`

#### U41 · Der Verbrauchsanteil ist unzulässig oder weicht ab

Heute 7 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Eingabe liegt nicht in 50 bis 70 % | hält an | rot am Feld | Der Verbrauchsanteil ‹Heizkosten / Warmwasser› muss zwischen 50 und 70 % liegen. | – |
| Dokument nennt einen Anteil, der am Objekt nicht möglich ist | hält an | roter Hinweis | Auf dem Dokument stehen ‹Prozent› nach Verbrauch. Möglich sind ganze Prozent von 50 bis 70. | – |
| Dokument nennt keinen Verbrauchsanteil | zur Kenntnis | neutraler Satz | Auf dem Dokument steht kein Verbrauchsanteil. | – |
| Dokumente nennen verschiedene Anteile | Frage | Frage mit Antworten | Die Dokumente nennen verschiedene Verbrauchsanteile für ‹Heizkosten / Warmwasser›. Soll der aus dem jüngsten Dokument (‹Prozent›) gelten? | Übernehmen · Dokument ansehen |
| Dokument nennt Anteil, am Objekt nichts eingetragen | zu prüfen | Prüfmarke | ‹Quelle› verteilt ‹Prozent› der ‹Kosten› nach Verbrauch. Am Objekt ist noch kein Verbrauchsanteil eingetragen. | – |
| Dokument und Objekt weichen ab | zu prüfen | Prüfmarke | ‹Quelle› verteilt ‹Prozent› der ‹Kosten› nach Verbrauch, am Objekt stehen ‹Prozent›. | – |

Was sich ändert: Immer Prozent statt Dezimalzahl 0,50 bis 0,70; zwei Sätze (außerhalb des Bereichs, nicht ganzzahlig) werden einer; „Dokument ansehen“ und „Übernehmen“ sind Antworten der Frage; Stufe der Meldung „kein Verbrauchsanteil“ von rot auf zur Kenntnis.

Vermeiden: Eingabefeld nur für 50 bis 70 %; dann entfällt der Eingabefall.

**Offene Frage:** Soll das Objekt auch Prozent mit Nachkommastellen annehmen? Dann entfiele „ganze Prozent“, und der Fall „Dokument nennt einen Anteil, der am Objekt nicht möglich ist“ wäre nur noch außerhalb 50 bis 70. Bei den letzten zwei Fällen fehlt wie heute ein Weg; wollen Sie dort „Übernehmen“?

Fundstellen: `components/verbrauchsanteil-vorschlag.tsx:61`, `lib/server/stammdaten.ts:464`, `lib/server/verbrauchsanteil.ts:218`, `lib/server/verbrauchsanteil.ts:223`, `lib/server/verbrauchsanteil.ts:232`, `lib/server/verbrauchsanteil.ts:87`, `lib/server/verbrauchsanteil.ts:89`

#### U48 · Beträge stehen in D-Mark

Heute 6 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietvertrag, alle Beträge in DM | zu prüfen | Prüfmarke | Die Beträge im Mietvertrag stehen in DM und wurden nicht als Euro übernommen. Tragen Sie die heutige Miete selbst ein. | – |
| Mietvertrag, Kaution in DM, Miete ohne Währung | zu prüfen | Prüfmarke | Die Kaution steht im Mietvertrag in DM, bei der Miete steht keine Währung. Steht auch die Miete in DM, tragen Sie sie selbst in Euro ein. | – |
| Schreiben zur Mietanpassung in DM | zu prüfen | Prüfmarke | Die Beträge im Schreiben stehen in DM und wurden nicht als Euro übernommen. Tragen Sie die neue Miete selbst in Euro ein. | – |
| DM und Euro gemischt | zur Kenntnis | neutraler Satz | Auf dem Dokument steht ein Betrag in DM, ein anderer in Euro. Tragen Sie die Miete selbst in Euro ein. | – |
| DM, Dokument aber nicht aus der Zeit der DM | zu prüfen | Prüfmarke | Auf dem Dokument stehen Beträge in DM, es ist aber vom ‹Datum›. | – |

Was sich ändert: „Mark“ und „DM“ einheitlich „DM“; „Vertrag“ und „Schreiben“ einheitlich Mietvertrag und Schreiben; „Bitte selbst eintragen“ wird „Tragen Sie … selbst ein“; die Begründung „die heutige Miete ergibt sich in der Regel aus späteren Erhöhungen“ entfällt; die Stufe 3 für den Fall „aus der Zeit nach der DM“ wird Prüfmarke.

**Offene Frage:** Beim Fall „Dokument nicht aus der Zeit der DM“ meldete die Startseite bisher stufe 3. Das ist ein Hinweis auf eine Fehllesung; soll er überhaupt auf der Startseite stehen oder nur am Dokument?

Fundstellen: `lib/beleg/pruefung.ts:2266`, `lib/beleg/pruefung.ts:2278`, `lib/beleg/pruefung.ts:3030`, `lib/rueckfragen.ts:860`, `lib/server/archiv.ts:570`, `lib/server/archiv.ts:571`

#### U65 · Eine nicht umlagefähige Kostenart wird trotzdem auf die Mieter verteilt

Heute 5 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Umlagepraxis: Kostenart gilt als nicht umlagefähig, wurde aber verteilt | zu prüfen | Prüfmarke | ‹Kostenart› ist nicht umlagefähig, wurde aber auf die Mieter verteilt. | – |
| Position als nicht umlagefähig eingetragen, hat aber einen Verteilerschlüssel | hält an | rot am Feld | Position ‹Nr› ist nicht umlagefähig, hat aber den Verteilerschlüssel ‹Schlüssel›. | – |
| Position umlagefähig, aber als Verteilerschlüssel „nicht umlegen“ | hält an | rot am Feld | Position ‹Nr› ist umlagefähig, hat aber den Verteilerschlüssel „nicht umlegen“. | – |
| Position umlagefähig, aber kein Verteilerschlüssel gewählt | hält an | rot am Feld | Bei Position ‹Nr› fehlt der Verteilerschlüssel. | – |
| Änderung scheitert (unbekannter Verteilerschlüssel, falsche Einheit, Programmfehler) | Systemfehler | Systemfehler neben dem Knopf | Die Änderung wurde nicht gespeichert. | – |
| Prüfen-Schritt: Kostenart nicht umlagefähig, aber verteilt | Frage | Frage mit Antworten | ‹Kostenart› von ‹Lieferant› gilt als nicht umlagefähig. Wirklich auf die Mieter umlegen? | Ja, umlegen · Doch nicht |

Was sich ändert: Fünf Fassungen werden sechs Fälle nach Lage und Stufe; „Beides zugleich geht nicht“, „Das widerspricht sich“, „Es ist nichts zu ändern“, Feldname „einheit_id“ und „Direktzuordnung“ entfallen; Sätze, die nur bei Programmfehlern erscheinen, werden der Systemfehler; die „Katalog“-Formulierung entfällt.

Vermeiden: Der Fall „nichts zu ändern“ (weder Verteilerschlüssel noch umlagefähig) entfällt: Speichern bleibt gesperrt, solange nichts geändert ist.

**Offene Frage:** Fall „Position umlagefähig, aber „nicht umlegen““: Ich kenne den genauen Namen des Gegen-Verteilerschlüssels nicht. Heißt er so? Außerdem: Soll die Rechtsgrundlage („rechtlich nicht geprüft“) im Fragesatz bleiben, wie sie in m1100 stand?

Fundstellen: `app/texte/auffaelligkeiten.ts:30`, `app/texte/serverhindernisse.ts:112`, `components/hinderniswege.tsx:559`, `lib/klaerung.ts:75`, `lib/server/bestaetigen.ts:1023`

#### U77 · Bei der Umlagepraxis wurde die Zuordnung nicht erkannt: Nichts ist vorbelegt, bitte wählen

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Verschiedene Verteilerschlüssel ohne Mehrheit | zu prüfen | Prüfmarke | Die Abrechnungen nennen für ‹Kostenart› verschiedene Verteilerschlüssel: ‹Schlüssel›, ‹Schlüssel›. | – |
| Weder Kostenart noch Verteilerschlüssel erkannt | zu prüfen | Prüfmarke | ‹Bezeichnung› ließ sich weder einer Kostenart noch einem Verteilerschlüssel zuordnen. | – |
| Kostenart nicht erkannt | zu prüfen | Prüfmarke | ‹Bezeichnung› ließ sich keiner Kostenart zuordnen. | – |
| Verteilerschlüssel nicht gedeutet | zu prüfen | Prüfmarke | Der Verteilerschlüssel „‹Text›“ ließ sich nicht deuten. | – |

Was sich ändert: Der Schlusssatz „Nichts ist vorbelegt — bitte wählen“ entfällt in allen vier; „Katalogeintrag“ und „Schlüssel“ allein entfallen; Stufe von rot auf Prüfmarke, weil noch nichts getan wurde.

Fundstellen: `app/texte/auffaelligkeiten.ts:54`, `app/texte/auffaelligkeiten.ts:57`, `app/texte/auffaelligkeiten.ts:59`, `app/texte/auffaelligkeiten.ts:60`

#### U78 · Für den Verteilerschlüssel fehlt eine Grundlage bei einer Einheit

Heute 4 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Personen fehlen | hält an | roter Hinweis | Bei ‹Mieter› (‹Einheit›) fehlt die Zahl der Personen ab dem ‹Datum›. | Eintragen |
| Wohnfläche fehlt | hält an | roter Hinweis | Bei ‹Einheit› fehlt die Wohnfläche. | Eintragen |
| Miteigentumsanteil fehlt | hält an | roter Hinweis | Bei ‹Einheit› fehlt der Miteigentumsanteil. | Eintragen |
| Menge, Betrag oder Gewicht fehlt | hält an | rot am Feld | Für ‹Einheit› fehlen ‹Mengen›. Fiel nichts an, tragen Sie 0 ein. | – |

Was sich ändert: Die Schablone „Es wird nach X verteilt, und …“ entfällt; die Sätze folgen dem abgenommenen „Bei ‹Mieter› (‹Einheit›) fehlt …“; die lange Begründung in m1110 und die fehlenden Umlaute entfallen, übrig bleibt der Hinweis auf die 0.

Vermeiden: Wohnfläche und Miteigentumsanteil schon beim Anlegen der Einheit abfragen; die Meldung kommt dann nur für unvollständige Altbestände.

**Offene Frage:** Der Knopf „Eintragen“ führt zu der Seite, auf der die Angabe fehlt (Einheit oder Mietverhältnis). Gilt das für alle drei, oder liegt etwas davon schon im selben Schritt?

Fundstellen: `app/texte/serverhindernisse.ts:37`, `app/texte/serverhindernisse.ts:78`, `app/texte/serverhindernisse.ts:87`, `lib/abrechnung/umlage.ts:135`

#### U79 · Woher ein vorgeschlagener Verteilerschlüssel kommt

Heute 4 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Kurzangabe an der Stelle | zur Kenntnis | Anzeige ohne Satz | aus Ihrer Abrechnung ‹Jahr› / aus dem Vorjahr / aus dem Katalog / von Ihnen gewählt / vom Messdienst abgerechnet | – |
| Vorbelegung auf der Rechnung | zur Kenntnis | neutraler Satz | Vorbelegt aus ‹Herkunft›: ‹Verteilerschlüssel›. | – |
| Verteilerschlüssel aus alter Abrechnung noch nicht durchgesehen | Frage | Frage mit Antworten | ‹Anzahl› Verteilerschlüssel stammen aus Ihrer alten Abrechnung. Haben Sie sie durchgesehen? | Durchgesehen |

Was sich ändert: Vier Herkunftsformulierungen werden eine Reihe aus fünf festen Kurzangaben; „Sie können abweichen“, „gilt erst nach Durchsicht“ und „kein Schlüssel“ als Ersatzwort entfallen; der Fall mit Knopf wird eine Frage.

**Offene Frage:** Die Durchsicht ist ein Pflichtschritt (Regel 8). Ist „Durchgesehen“ als Antwort auf die Frage so gewollt, oder soll sie mit dem Übernehmen zusammenfallen wie bei Regel 9? Und: Bleibt „aus dem Katalog“ als Wort, oder wollen Sie ein anderes?

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:349`, `components/blatteckdaten.tsx:103`, `components/rechnungsmaske.tsx:154`, `components/umlagepraxis.tsx:390`

#### U80 · Aus diesem Dokument entsteht keine Kostenzeile (kein Betrag, kein Kostendokument)

Heute 4 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokument über 0,00 € hat noch Positionen | hält an | roter Hinweis | Das Dokument lautet auf 0,00 €, hat aber Positionen. Entfernen Sie sie, oder tragen Sie den Betrag ein. | – |
| Dokument über 0,00 € ohne Positionen | zur Kenntnis | neutraler Satz | Das Dokument lautet auf 0,00 €, daraus entstehen keine Kosten. | – |
| Dokumentart trägt keine Kosten | hält an | roter Hinweis | Als ‹Dokumentart› trägt das Dokument keine Kosten. Bestätigen Sie zuerst eine Dokumentart, die Kosten trägt. | – |
| Dokument noch ohne Dokumentart | hält an | roter Hinweis | Das Dokument hat noch keine Dokumentart. Bestätigen Sie zuerst eine Dokumentart, die Kosten trägt. | – |
| Eigene Abrechnung soll trotzdem als Dokument mit Kosten gelten | Frage | Frage mit Antworten | Aus Ihrer eigenen Abrechnung entstehen keine Kosten. Trotzdem als ‹Dokumentart› bestätigen? | Trotzdem bestätigen · Doch nicht |

Was sich ändert: „Beleg“, „Unterlage“ und „Kostenzeile“ entfallen zugunsten von „Dokument“, „Positionen“ und „Kosten“; „Art“ wird „Dokumentart“; der Fall 0,00 € bekommt je nach Lage rot (mit Handlung) oder zur Kenntnis; der Frage-Fall hat statt des Server-Satzes einen festen Satz.

**Offene Frage:** Bei „Eigene Abrechnung soll trotzdem …“ lautete der heutige Satz „Wirklich als Dokument mit Kosten?“ plus Server-Text. Gibt es neben der Eigenen Abrechnung noch andere Dokumentarten, bei denen dieselbe Frage kommt?

Fundstellen: `components/artwahl.tsx:94`, `components/rechnungsmaske.tsx:1801`, `lib/server/bestaetigen.ts:265`, `lib/server/bestaetigen.ts:434`

#### U111 · Bei einer Kostenart, die einer einzelnen Einheit zugeordnet ist, fehlt die Einheit

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Bei ‹Kostenart› fehlt die Einheit. | – |

Was sich ändert: Ein Satz für alle drei Bildschirme; „Direktzuordnung“, „direkt zugeordnet“ und „keine Einheit gewählt“ entfallen; Position und Kostenart je nach Bildschirm im Platzhalter. Der zweite Satz von m419 („steht schon an einer anderen Zeile mit anderem Schlüssel“) gehört zu einer anderen Ursache und braucht dort eine eigene Fassung.

Vermeiden: Die Einheit als Pflichtfeld, sobald die Kostenart einer Einheit zugeordnet ist.

Fundstellen: `components/abrechnungspruefung.tsx:579`, `lib/praxismaengel.ts:129`, `lib/server/bestaetigen.ts:186`

#### U112 · Beim Abzug für Gewerbe (Vorwegabzug) steht keine Einheit, die ihn trägt

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Im Schritt Kosten | hält an | rot am Feld | Beim Abzug für Gewerbe fehlt die Einheit, die ihn trägt. | – |
| Im Schritt „Passt das Ergebnis?“ | hält an | roter Hinweis | Beim Abzug für Gewerbe fehlt die Einheit, die ihn trägt. | Kosten prüfen |

Was sich ändert: „Vorwegabzug“ und „Abzug“ werden „Abzug für Gewerbe“; die Folge („lässt sich die Abrechnung nicht rechnen“) und „Bitte wählen Sie unten …“ entfallen; im Ergebnisschritt gibt es den Knopf „Zu den Kosten“ statt des Textverweises.

**Offene Frage:** m1021 enthält zusätzlich den Satz „Bitte zu jeder Zeile eine Kostenart wählen“; der gehört zu Ursache 21 und ist dort mit „Bei ‹Position› fehlt die Kostenart.“ abgedeckt, steht aber nicht in deren Liste.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:213`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:401`, `lib/server/abrechnung.ts:1579`

#### U113 · Bei einer Messdienst-Kostenart (externe Abrechnung) fehlen die Beträge je Einheit

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Rechnung prüfen, Beträge fehlen | hält an | rot am Feld | Bei Position ‹Nr› fehlen die Beträge je Einheit. | – |
| Rechnung prüfen, Betrag kein Euro-Betrag | hält an | rot am Feld | Tragen Sie einen Betrag in Euro ein, etwa 1.240,00. | – |
| Abrechnung, Beträge vom Messdienst fehlen | hält an | roter Hinweis | Bei ‹Kostenart› fehlen die Beträge je Einheit, die der Messdienst abrechnet. | Dokumente |

Was sich ändert: Drei Fassungen werden drei Fälle; „ganze Zahl in Cent“ und „externe Abrechnung“ entfallen; „Wählen Sie einen anderen Schlüssel“ entfällt, der Weg ist der Knopf zu den Dokumenten, wo die Messdienstabrechnung bestätigt wird.

Vermeiden: Betragsfeld, das Euro und Komma hinnimmt; dann kommt der zweite Fall nicht mehr vor.

**Offene Frage:** Der Weg „anderen Verteilerschlüssel wählen“ wird als Knopf nicht mehr angeboten; er bleibt am Feld möglich. Ist das gewollt?

Fundstellen: `app/texte/serverhindernisse.ts:66`, `lib/server/bestaetigen.ts:1120`, `lib/server/bestaetigen.ts:217`

#### U114 · Beim Rechnen fehlen Angaben, die Abrechnung bleibt stehen

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| im Schritt Prüfen selbst | hält an | roter Hinweis | Die Abrechnung lässt sich noch nicht rechnen: ‹Gründe vom Server, je Grund ein Satz mit seinem Weg›. | – |
| in den Schritten „Passt das Ergebnis?“ und Abschluss | hält an | roter Hinweis | Die Abrechnung lässt sich noch nicht rechnen: ‹Gründe vom Server, je Grund ein Satz›. | Zum Prüfen |

Was sich ändert: Ein Anfang statt „So kann noch nicht gerechnet werden“; die Sätze „Erledigen Sie diese Punkte im Schritt Prüfen …“ und „Danach wird gerechnet“ entfallen, der Verweis wird ein Knopf nur dort, wo die Lösung in einem anderen Schritt liegt; im Schritt Prüfen trägt jeder Grund seinen eigenen Weg.

Vermeiden: Die Schritte „Passt das Ergebnis?“ und Abschluss erst freischalten, wenn im Schritt Prüfen nichts mehr offen ist. Dann erscheint der Satz nur noch im Schritt Prüfen, und der zweite Fall entfällt.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:513`, `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:239`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:176`

#### U115 · Eine Einheit passt nur bei einer Direktzuordnung

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einheit gewählt, der Verteilerschlüssel ist aber keine Direktzuordnung | hält an | rot am Feld | Bei ‹Gegenstand› ist eine Einheit gewählt, der Verteilerschlüssel ist aber nicht Direktzuordnung. | – |
| Direktzuordnung gewählt, aber keine Einheit | hält an | rot am Feld | Bei ‹Gegenstand› fehlt die Einheit, die die Kosten trägt. | – |

Was sich ändert: Die drei Fassungen waren zwei verschiedene Lagen (m1030 meint das Gegenteil von m520 und m646); jede Lage hat jetzt einen Satz. ‹Gegenstand› ist die Kostenart oder „Position ‹Nr›“, der Feldname einheit_id entfällt.

Vermeiden: Das Feld Einheit nur zeigen, wenn Direktzuordnung gewählt ist, und beim Wechsel des Verteilerschlüssels die Einheit leeren. Dann entfällt der erste Fall ganz.

Fundstellen: `lib/praxismaengel.ts:132`, `lib/server/bestaetigen.ts:1130`, `lib/server/bestaetigen.ts:174`

#### U116 · Grundlage der Umlagepraxis ist die neuere Abrechnung; diese hier zählt nicht oder ist übernommen

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Diese Abrechnung ist noch nicht übernommen, eine neuere zählt (‹Jahr› = Jahr der neueren) | zur Kenntnis | neutraler Satz | Für die Umlagepraxis zählt die Abrechnung ‹Jahr›. Diese Abrechnung brauchen Sie nicht zu prüfen. | – |
| Diese Abrechnung ist übernommen | erledigt | grüne Meldung | Die Abrechnung ‹Jahr› ist übernommen. [Gibt es eine neuere: Für die Umlagepraxis zählt die Abrechnung ‹Jahr›.] | – |

Was sich ändert: Die Überschrift „Grundlage ist die Abrechnung“ und der Satz „Übernehmen können Sie sie trotzdem“ entfallen; „ihre Verteilerschlüssel gelten als Umlagepraxis Ihres Objekts“ (Programmlogik) entfällt; ‚Prüfen‘ wird nur noch dort verlangt, wo es nötig ist.

Fundstellen: `components/abrechnungspruefung.tsx:1703`, `components/abrechnungspruefung.tsx:333`, `components/abrechnungspruefung.tsx:381`

#### U117 · Die Rechenproben der übernommenen Abrechnungen gehen nicht auf (Flächen, Zeiträume)

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Flächen der Abrechnungen ergeben nicht die genannte Gesamtfläche | zu prüfen | Prüfmarke | Die Flächen auf den Abrechnungen ergeben ‹Fläche› m², als Gesamtfläche steht ‹Fläche› m² da. | – |
| Die Abrechnungen nennen verschiedene Zeiträume | zu prüfen | Prüfmarke | Die Abrechnungen nennen verschiedene Abrechnungszeiträume (‹Zeiträume›). | – |

Was sich ändert: Das Fachwort „Rechenproben“ entfällt, auch der Sammelsatz auf der Objektseite zeigt dieselben zwei Sätze; „Bitte prüfen, welche Zahl stimmt“ und „Zu einer Praxis gehören Abrechnungen desselben Zeitraums“ (Programmlogik) entfallen; „Wohnflächen“ wird „Flächen“.

Fundstellen: `app/texte/proben.ts:43`, `app/texte/proben.ts:47`, `components/umlagepraxis.tsx:307`

#### U118 · Das Zahlungsdatum oder Zahlungsjahr einer Rechnung ist unplausibel oder passt nicht zusammen

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zahlungsdatum liegt in einem anderen Abrechnungsjahr als dem eingetragenen | hält an | rot am Feld | Das Zahlungsdatum ‹Datum› liegt nicht im Abrechnungsjahr ‹Jahr›, sondern in ‹Jahr›. | – |
| Zahlungsdatum liegt außerhalb des zulässigen Bereichs | hält an | rot am Feld | Das Zahlungsdatum ‹Datum› liegt nicht zwischen ‹Jahr› und ‹Jahr›. | – |

Was sich ändert: „bezahlt_im_jahr“ (Feldname) entfällt, ebenso „Ändern Sie das Jahr oder das Datum“; m605 bekommt keinen Satz mehr, weil das Jahr aus einer Auswahl kommt.

Vermeiden: Das Abrechnungsjahr der Zahlung aus einer Auswahl der zulässigen Jahre nehmen (oder aus dem Zahlungsdatum ableiten) statt frei einzutragen; dann entfällt m605 ganz, und die Meldung wegen Jahr gegen Datum kommt nur noch bei gelesenen Werten.

Fundstellen: `lib/abfluss.ts:337`, `lib/abfluss.ts:346`, `lib/abfluss.ts:354`

#### U119 · Es ist nicht bekannt, wann die Rechnung bezahlt wurde (Abflussprinzip)

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zahlungsjahr fehlt, in der Dokumentliste | zu prüfen | Prüfmarke | Bei der Rechnung von ‹Lieferant› fehlt, in welchem Abrechnungsjahr sie bezahlt wurde. | – |
| Zahlungsjahr fehlt, im Schritt Prüfen | hält an | roter Hinweis | Bei der Rechnung von ‹Lieferant› fehlt, in welchem Abrechnungsjahr sie bezahlt wurde. | Zur Rechnung |
| Rechnung liegt in den letzten 45 Tagen des Abrechnungszeitraums | zu prüfen | Prüfmarke | Die Rechnung von ‹Lieferant› ist vom ‹Datum›, kurz vor Ende des Abrechnungszeitraums. Wurde sie noch in diesem Abrechnungsjahr bezahlt? | – |

Was sich ändert: Ein Satz für „Zahlungsjahr fehlt“ auf beiden Bildschirmen (Stufe 3 in der Liste wird Prüfmarke), „Belege“ und „Zahlungsangabe“ entfallen, „Bitte“ entfällt; der dritte Fall ist jetzt als Frage formuliert.

**Offene Frage:** Soll der dritte Fall (Rechnung kurz vor Ende des Zeitraums) eine echte Frage mit den Antworten „Ja“ und „Nein, danach“ werden, statt einer Prüfmarke mit Fragesatz ohne Antwortknöpfe?

Fundstellen: `app/(anwendung)/dokumente/page.tsx:384`, `app/texte/serverhindernisse.ts:46`, `lib/server/abrechnung.ts:917`

#### U120 · Der Verteilerschlüssel einer Kostenart hat gegenüber dem Vorjahr gewechselt

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Verteilerschlüssel hat gegenüber dem Vorjahr gewechselt | zu prüfen | Prüfmarke | Bisher galt ‹Verteilerschlüssel› seit ‹Jahr›. Warum hat sich der Verteilerschlüssel geändert? | – |
| Kein Vorjahr zum Vergleichen, Hinweis im leeren Begründungsfeld | zur Kenntnis | neutraler Satz | Warum dieser Verteilerschlüssel? | – |

Was sich ändert: „Schlüssel“ wird überall „Verteilerschlüssel“; die Feststellung „hat gewechselt“ (m527) entfällt, weil dieselbe Frage schon gestellt wird; die Antwort „unverändert übernommen“ bleibt als Auswahl am Begründungsfeld und ist kein Meldungstext.

Fundstellen: `app/texte/auffaelligkeiten.ts:31`, `app/texte/auffaelligkeiten.ts:50`, `components/umlagepraxis.tsx:441`

#### U164 · Es wurde keine Einheit gewählt, obwohl eine nötig ist, nach Objektwechsel oder in der Vertragsprüfung

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Wählen Sie die Einheit in ‹Objekt›. | – |

Was sich ändert: Die Erklärung „Mit dem Objekt wechselt auch die Einheit“ und „Es fehlt noch etwas“ entfallen, „Bitte“ entfällt; beide Lagen (Vertragsprüfung, Objektwechsel) sagen dasselbe und nennen das Objekt.

Vermeiden: Nach einem Objektwechsel die Einheit leeren und, hat das Objekt nur eine Einheit, diese vorwählen; rot erst nach dem ersten Weiter.

Fundstellen: `components/pruefbildschirm.tsx:1264`, `lib/server/eigene-abrechnung.ts:1205`

#### U165 · Das Objekt hat keine gewerblich genutzte Einheit, die den Abzug tragen könnte

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abzug soll gespeichert werden, das Objekt hat keine gewerblich genutzte Einheit | hält an | rot am Feld | ‹Objekt› hat keine Einheit mit der Nutzung Gewerbe oder Gemischt, die den Abzug tragen könnte. | – |
| Abzug ist eingetragen, die gewerbliche Einheit ist inzwischen weg | zu prüfen | Prüfmarke | Für den eingetragenen Abzug hat ‹Objekt› keine Einheit mit der Nutzung Gewerbe oder Gemischt mehr. | – |

Was sich ändert: „Zeile ‹Nummer›“ entfällt (die Meldung steht an der Zeile); „Die eingetragenen Abzüge bleiben, bis Sie sie entfernen“ (Programmlogik) entfällt; die Überschrift „Keine gewerbliche Einheit mehr“ entfällt.

Vermeiden: Die Eingabe eines Abzugs gar nicht anbieten, solange das Objekt keine gewerbliche Einheit hat; dann entfällt der erste Fall.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:394`, `lib/server/vorwegabzug.ts:131`

#### U166 · Ein Abzug für Gewerbe ist eingetragen, aber die Rechnung dazu fehlt oder ist kleiner

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Es gibt gar keine Rechnung zur Kostenart | hält an | roter Hinweis | Für ‹Kostenart› ist ein Vorwegabzug von ‹Betrag› € eingetragen, im Abrechnungszeitraum gibt es dazu aber keine Rechnung. | – |
| Die Rechnungen ergeben weniger als der Abzug | hält an | roter Hinweis | Für ‹Kostenart› ist ein Vorwegabzug von ‹Betrag› € eingetragen, die Rechnungen des Abrechnungszeitraums ergeben nur ‹Betrag› €. | Kosten prüfen |

Was sich ändert: Cent-Angabe wird Euro; „Belege“ wird „Rechnungen“; die Handlungsanweisungen („Entfernen Sie den Abzug oder prüfen Sie …“) entfallen; der zweite Fall hat einen Knopf, weil er erst im Schritt „Passt das Ergebnis?“ erscheint und die Lösung in den Kosten liegt.

Vermeiden: Den Abzug nur eintragen lassen, solange er die Summe der Rechnungen der Kostenart nicht übersteigt (Obergrenze im Betragsfeld).

Fundstellen: `app/texte/serverhindernisse.ts:103`, `lib/server/abrechnung.ts:1589`

#### U167 · Rechnung zu einem Abschlag oder einer Mahnung fehlt

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zu einer Vorauszahlung oder Mahnung fehlt die Rechnung, im Schritt Prüfen | hält an | roter Hinweis | Zu der ‹Vorauszahlung/Mahnung› von ‹Lieferant› fehlt die Rechnung. | Hochladen |
| Startseite: Rechnungen sind unvollständig | zur Kenntnis | neutraler Satz | ‹Anzahl› Rechnungen sind noch unvollständig. | Ansehen |
| Startseite: noch keine Rechnung | zur Kenntnis | neutraler Satz | Es ist noch keine Rechnung hochgeladen. | Hochladen |

Was sich ändert: „Abschlag“ wird „Vorauszahlung“; „Mahnkosten gehören nie in die Kosten“ und die Anweisung, die Art auf „Rechnung“ zu stellen, entfallen; die Startseite bekommt statt „erfasst“ das Wort „hochgeladen“; der Fall „keine Rechnung“ ist vom Fall „unvollständig“ getrennt.

Fundstellen: `app/(anwendung)/start/page.tsx:277`, `app/texte/serverhindernisse.ts:52`

#### U168 · Umlagepraxis: Angaben je Kostenart fehlen

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Katalogeintrag fehlt | hält an | rot am Feld | Wählen Sie den Katalogeintrag für ‹Kostenart›. | – |
| Verteilerschlüssel fehlt | hält an | rot am Feld | Wählen Sie den Verteilerschlüssel für ‹Kostenart›. | – |
| Direktzuordnung gewählt, die Einheit fehlt (wie 115) | hält an | rot am Feld | Bei ‹Kostenart› fehlt die Einheit, die die Kosten trägt. | – |
| Direktzuordnung gewählt, das Objekt hat noch keine Einheit | hält an | roter Hinweis | ‹Objekt› hat noch keine Einheit. | Einheit anlegen |
| Kostenart ist nicht bestätigt | hält an | rot am Feld | ‹Kostenart› ist noch nicht bestätigt. | – |
| Begründung fehlt | hält an | rot am Feld | Bei ‹Kostenart› fehlt die Begründung. | – |
| Oben auf der langen Seite, sobald etwas rot ist | hält an | roter Hinweis | ‹Anzahl› Angaben fehlen. | – |
| Keine Kostenart zu bestätigen | zur Kenntnis | neutraler Satz | Es gibt keine Kostenart zu bestätigen. | – |

Was sich ändert: Die Sammelliste mit „… und ‹Anzahl› weitere“ entfällt zugunsten von Satz am Feld und „‹Anzahl› Angaben fehlen“ oben; „Bitte“ entfällt; „Auch ‚unverändert übernommen‘ ist eine“ entfällt.

Vermeiden: Das Begründungsfeld mit der Antwort „unverändert übernommen“ vorbelegen, wenn der Verteilerschlüssel gleich geblieben ist; dann kann die Begründung nicht leer sein.

**Offene Frage:** Das Häkchen „prüfen und abhaken“ je Kostenart widerspricht der Regel 9 (kein Geprüft-Häkchen, bestätigt wird mit dem Übernehmen). Gilt Regel 9 auch für die Umlagepraxis, oder bleibt das Häkchen dort?

Fundstellen: `components/umlagepraxis.tsx:181`, `lib/praxismaengel.ts:123`

#### U169 · Ein Zeitraum oder Mengenangabe ist nicht gültig

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Beginn oder Ende fehlt | hält an | rot am Feld | Beim Nutzungszeitraum von ‹Einheit› fehlt ‹Beginn/Ende›. | – |
| Zwei Nutzungszeiträume überschneiden sich | hält an | rot am Feld | Zwei Nutzungszeiträume von ‹Einheit› überschneiden sich (‹Datum› bis ‹Datum›). | – |

Was sich ändert: „Zeile ‹Nummer›“ entfällt; „oder keines von beiden“ entfällt; die Einheit wird genannt, und der Zeitraum der Überschneidung steht im Satz.

Vermeiden: Beginn und Ende des Nutzungszeitraums als Datumsauswahl; ein leeres Ende heißt „bis heute“ und braucht keine Meldung.

Fundstellen: `lib/server/verbrauchsmengen.ts:73`, `lib/server/verbrauchsmengen.ts:97`

#### U170 · Ein Mieterwechsel im Abrechnungszeitraum: der Messdienst weist den Betrag nicht je Mieter aus

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| beim Prüfen der Messdienst-Rechnung | zur Kenntnis | neutraler Satz | Bei ‹Kostenart› steht ‹Einheit› ‹Anzahl›-mal ohne Zeitraum je Mieter. | – |
| im Schritt Prüfen | zur Kenntnis | neutraler Satz | In ‹Einheit› hat im Zeitraum der Messdienstabrechnung der Mieter gewechselt, der Messdienst weist aber keinen Betrag je Mieter aus. | Zur Rechnung |

Was sich ändert: „Die Beträge sind zusammengezählt“ und „wird nach Tagen auf die Mieter geteilt“ (Programmlogik) entfallen; „Weist der Messdienst je Mieter einen eigenen Betrag aus, tragen Sie ihn je Mieter ein“ wird der Knopf zur Rechnung.

**Offene Frage:** Soll der Hinweis im Schritt Prüfen bleiben, wenn der Mieterwechsel schon beim Lesen der Rechnung gemeldet wurde, oder genügt eine der beiden Stellen?

Fundstellen: `lib/belegvorbelegung.ts:317`, `lib/server/abrechnung.ts:1250`

#### U171 · Ein Vorwegabzug ist bei dieser Verteilung nicht möglich

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Vorwegabzug eingetragen, die Verteilung lässt ihn nicht zu | hält an | roter Hinweis | Bei ‹Kostenart› ist ein Vorwegabzug eingetragen, aber der Verteilerschlüssel ‹Verteilerschlüssel› lässt keinen zu. | Kosten prüfen |
| nur falls der Bereich Vorwegabzug sichtbar bleibt: noch keine passende Kostenart | zur Kenntnis | neutraler Satz | Ein Vorwegabzug ist erst möglich, wenn eine Kostenart nach Fläche, Anteilen, Einheiten, Personen oder Verbrauch verteilt wird. | – |

Was sich ändert: Die Anweisung „Entfernen Sie den Abzug, oder verteilen Sie …“ entfällt; der Weg ist der Knopf; „Positionen gibt es noch nicht“ wird zum Satz mit der Bedingung.

Vermeiden: Den Bereich Vorwegabzug erst anzeigen, wenn eine passende Kostenart da ist; dann entfällt der zweite Fall.

**Offene Frage:** Soll der Bereich Vorwegabzug ausgeblendet werden, solange er nicht möglich ist, oder mit Satz sichtbar bleiben?

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:408`, `app/texte/serverhindernisse.ts:105`

#### U172 · Die Verteilerschlüssel gelten nicht mehr, weil die Abrechnung zu einem anderen Objekt gehört

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einrichtung: Abrechnung ist zu einem anderen Objekt gewandert | zur Kenntnis | neutraler Satz | Die Abrechnung gehört jetzt zu ‹Objekt›. Beim bisherigen Objekt fehlen dadurch ‹Anzahl› Verteilerschlüssel. | Festlegen |
| Abrechnung, Schritt Prüfen | zur Kenntnis | neutraler Satz | Die Verteilerschlüssel für ‹Kostenarten› sind entfernt, weil ‹die Abrechnung› jetzt zu ‹Objekt› gehört. | Kosten prüfen |

Was sich ändert: Stufe in der Einrichtung von grün (4) auf neutral (3), weil etwas zu tun bleibt; „zurückgesetzt“ wird „entfernt“, „Zeile/Zeilen der Umlagepraxis weggefallen“ wird „Verteilerschlüssel fehlen“, „Bitte legen Sie … neu fest“ wird der Knopf.

Fundstellen: `components/blatteckdaten.tsx:383`, `lib/server/pruefung.ts:356`

#### U173 · Bei einer Hausgeldabrechnung wurde der Betrag des ganzen Hauses statt Ihres Anteils übernommen

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | rot am Feld | Bei ‹Bezeichnung› ist ‹Betrag› € eingetragen, das ist der Betrag des ganzen Objekts. Ihr Anteil laut Dokument ist ‹Betrag› €. | – |

Was sich ändert: Der Obersatz „In der Hausgeldabrechnung ist die Spalte ‚Ihr Anteil‘ zu übernehmen“ entfällt, jede Zeile trägt ihren eigenen Satz; „Haus“ wird „Objekt“.

Vermeiden: Beim Lesen der Hausgeldabrechnung gleich die Spalte „Ihr Anteil“ übernehmen; die Meldung bleibt nur, wenn diese Spalte auf dem Dokument fehlt.

Fundstellen: `lib/beleg/hausgeld.ts:132`, `lib/server/bestaetigen.ts:476`

#### U174 · Ein Verteilerschlüssel stammt aus der alten Abrechnung und ist noch nicht durchgesehen

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Schritt Kosten: Verteilerschlüssel stammt aus der alten Abrechnung | zu prüfen | Prüfmarke | Aus Ihrer Abrechnung ‹Jahr› übernommen. | – |
| Schritt Prüfen: noch nicht durchgesehen | Frage | Frage mit Antworten | Gilt der Verteilerschlüssel ‹Verteilerschlüssel› aus Ihrer Abrechnung ‹Jahr› auch für ‹Kostenart›? | Ja · Ändern |

Was sich ändert: „Sehen Sie ihn durch und bestätigen Sie ihn“ wird eine Frage mit den Antworten als Knöpfe; „alte“ Abrechnung entfällt; im Schritt Kosten bleibt es eine Prüfmarke.

**Offene Frage:** Der Schritt Prüfen verlangt je übernommenem Verteilerschlüssel eine Bestätigung. Eine Frage je Kostenart (wie hier) oder eine Sammelfrage „Gelten diese ‹Anzahl› Verteilerschlüssel?“ mit einem Ja?

Fundstellen: `app/texte/serverhindernisse.ts:74`, `components/positionstabelle.tsx:113`

#### U175 · Anteil oder Fläche ist größer als das Ganze

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Miteigentumsanteil größer als der Gesamtanteil | zu prüfen | Prüfmarke | Der Miteigentumsanteil der Einheit (‹Anteil›) ist größer als der Gesamtanteil des Objekts auf dem Dokument (‹Anteil›). | – |
| Fläche größer als die Gesamtfläche | zu prüfen | Prüfmarke | Die Fläche der Einheit (‹Fläche› m²) ist größer als die Gesamtfläche des Objekts auf dem Dokument (‹Fläche› m²). | – |

Was sich ändert: Umlaute („größer“, „Fläche“); „Wohnung“ wird „Einheit“, „Haus“ wird „Objekt“, „Blatt“ wird „Dokument“; „Eine der beiden Zahlen ist verlesen“ entfällt, die beiden Werte stehen im Satz.

Fundstellen: `lib/beleg/pruefung.ts:3692`, `lib/beleg/pruefung.ts:3716`

#### U176 · Beim Berichtigen einer übernommenen Abrechnung wurde nichts geändert

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Nichts wurde geändert | zur Kenntnis | neutraler Satz | An der Abrechnung ‹Jahr› ist nichts geändert. | – |
| Berichtigt | erledigt | grüne Meldung | Die Abrechnung ‹Jahr› ist berichtigt. | – |

Was sich ändert: „Nichts geändert“ ist nicht mehr rot (1) und nicht mehr grün formuliert („Es war schon so gespeichert“), sondern neutral (3); „Nicht berichtigt:“ entfällt.

Vermeiden: Den Knopf Berichtigen erst aktiv schalten, wenn sich etwas geändert hat; dann entfällt der erste Fall.

Fundstellen: `components/blatteckdaten.tsx:376`, `components/blatteckdaten.tsx:385`

#### U177 · Ein Wert stammt aus einer eigenen, früheren Abrechnung (Herkunftshinweis)

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Wert stammt aus einer Abrechnung | zur Kenntnis | neutraler Satz | Aus Ihrer Abrechnung ‹Jahr›. [Mehrere: Aus ‹Anzahl› Abrechnungen des Jahres ‹Jahr›.] | Ansehen |

Was sich ändert: „Vorbelegt“ entfällt; auf beiden Bildschirmen steht derselbe Satz, der Verweis ist der Knopf „Ansehen“ statt „· ansehen“ im Satz.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:509`, `components/umlagepraxis.tsx:421`

#### U178 · Bei einer mitvermieteten Zeile fehlt etwas, so dass sie nicht gespeichert werden kann

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Art fehlt | hält an | rot am Feld | Wählen Sie die Art der mitvermieteten Sache. | – |
| Betrag eingetragen, aber für diesen Zeitraum ist keine Kaltmiete eingetragen | hält an | rot am Feld | Für die Zeit ab ‹Datum› ist keine Kaltmiete eingetragen. | – |

Was sich ändert: „Ohne … lässt sich … nicht speichern“ entfällt; „Stufe“ wird zu einem Datum; die Meldung sagt, was zu tun oder was fehlt.

Fundstellen: `components/mietverhaeltnisse-erfassung.tsx:799`, `components/mietverhaeltnisse-erfassung.tsx:829`

#### U179 · Die Abrechnung ist noch nicht übernommen beziehungsweise ihre übernommenen Werte liegen nicht vor

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | hält an | roter Hinweis | Die Abrechnung ‹Jahr› ist noch nicht übernommen. | – |

Was sich ändert: „Übernehmen Sie sie auf der Karte / zuerst“ entfällt, weil der Knopf Übernehmen auf der Karte steht; „keine übernommenen Werte mehr“ und „noch nicht übernommen“ werden ein Satz.

Vermeiden: Berichtigen und Bestätigen erst anbieten, wenn die Abrechnung übernommen ist; die Meldung kommt dann nur noch bei einem Programmfehler und könnte der Systemfehler-Satz sein.

Fundstellen: `lib/server/eigene-abrechnung.ts:1057`, `lib/server/eigene-abrechnung.ts:1623`

#### U180 · Eine ungeprüfte Rechnung liegt im Zeitraum, ist aber noch nicht in der Abrechnung

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Rechnung liegt im Zeitraum und ist noch nicht übernommen | hält an | roter Hinweis | Die Rechnung von ‹Lieferant› ist noch nicht übernommen und fehlt deshalb in der Abrechnung. | Zur Rechnung |
| Rechnung gehört vermutlich in den Zeitraum | zur Kenntnis | neutraler Satz | Die Rechnung von ‹Lieferant› vom ‹Datum› gehört vermutlich in den Abrechnungszeitraum und ist noch nicht übernommen. | Zur Rechnung |

Was sich ändert: „Geprüft“ und „löschen“ entfallen (übernommen, entfernen); „Bestätigen Sie sie unter Belege, oder löschen Sie sie“ wird der Knopf; ist der Lieferant nicht bekannt, steht „Eine Rechnung“.

Fundstellen: `app/texte/serverhindernisse.ts:40`, `lib/server/abrechnung.ts:221`

### Bestätigen, Entfernen, Freigeben

#### U17 · Erledigt-Meldung nach einer Handlung

Heute 14 Meldungen auf 10 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einrichtung abgeschlossen | erledigt | grüne Meldung | ‹Objekt› ist eingerichtet. [Mehrere: Ihre ‹Anzahl› Objekte sind eingerichtet.] | – |
| Alle Rechnungen abgearbeitet | erledigt | grüne Meldung | Es ist keine Rechnung mehr offen. | – |
| Abrechnung freigegeben | erledigt | grüne Meldung | Die Abrechnung ist freigegeben. [Mehrere: Alle ‹Anzahl› Abrechnungen sind freigegeben.] | – |
| Stand des Versands | zur Kenntnis | neutraler Satz | Verschickt sind ‹Anzahl› von ‹Anzahl›. | – |
| Eine Seite oder Angabe gespeichert | erledigt | grüne Meldung | ‹Gegenstand› ist gespeichert. | – |
| Einzelne Angabe wird gespeichert, kleine Anzeige am Feld | erledigt | Anzeige ohne Satz | gespeichert | – |
| Objekt angelegt | erledigt | grüne Meldung | ‹Objekt› ist angelegt. Ergänzen Sie, was der Mietvertrag nicht nennt, etwa die Heizungsart. [Mehrere: ‹Anzahl› Objekte sind angelegt.] | Zum Objekt |
| Mietvertrag übernommen | erledigt | grüne Meldung | Der Mietvertrag von ‹Mieter› ist übernommen. [Sammelzeile: ‹Anzahl› Mietverträge sind übernommen, ‹Anzahl› warten noch.] | – |
| Mietvertrag übernommen, kleine Anzeige an der Zeile | erledigt | Anzeige ohne Satz | übernommen | – |
| Angabe zum Objekt berichtigt | erledigt | grüne Meldung | Für ‹Objekt› berichtigt: ‹Merkmale, z. B. Postleitzahl und Ort›. | – |

Was sich ändert: Eine Form für Stufe 4: ein kurzer Satz „‹Gegenstand› ist ‹Verb›.“ mit den festen Verben gespeichert, übernommen, berichtigt, angelegt; Vorspänne („Abgeschlossen:“, „Berichtigt:“, „Alles abgearbeitet:“, „Gespeichert –“) entfallen; „bestätigt“ wird „übernommen“; „Kennzahlen oben sind neu gerechnet“ und die Erklärung zum Versand („für den Abschluss zählt er nicht“) entfallen.

**Offene Frage:** Ist „angelegt“ (Objekt) neben gespeichert, übernommen, berichtigt als festes Verb recht, oder soll es „gespeichert“ heißen?

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:554`, `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:520`, `app/(anwendung)/belege/pruefen/page.tsx:284`, `app/(anwendung)/einstellungen/konto/page.tsx:140`, `app/einrichtung/spaeter/page.tsx:58`, `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:418`, `components/abrechnungspruefung.tsx:1923`, `components/abrechnungspruefung.tsx:921`, `components/anschrift-berichtigen.tsx:62`, `components/blattpruefer.tsx:1236`, `components/finanzierungsformular.tsx:470`, `components/objekt-aus-unterlagen.tsx:241`, `components/pruefbildschirm.tsx:2811`, `components/willkommen.tsx:221`

#### U33 · Eine freigegebene Abrechnung lässt sich nicht ändern

Heute 9 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dokument soll entfernt werden, steht aber in einer freigegebenen Abrechnung | Frage | Frage mit Antworten | Das Dokument steht in der freigegebenen Abrechnung ‹Jahr› für ‹Mieter›. Soll es trotzdem entfernt werden? | Trotzdem entfernen · Doch nicht |
| Rechnung fällt jetzt in ein anderes Jahr, die freigegebene Abrechnung enthält sie nicht | zur Kenntnis | neutraler Satz | Die Rechnung fällt jetzt in das Jahr ‹Jahr›, die freigegebene Abrechnung ‹Jahr› für ‹Mieter› enthält sie nicht. | Neue Fassung |
| Die freigegebene Abrechnung enthält eine Rechnung, die jetzt in ein anderes Jahr fällt | zur Kenntnis | neutraler Satz | Die freigegebene Abrechnung ‹Jahr› für ‹Mieter› enthält diese Rechnung, die jetzt in das Jahr ‹Jahr› fällt. | Neue Fassung |
| Verteilerschlüssel geändert, die freigegebene Abrechnung ist noch mit dem alten gerechnet | zur Kenntnis | neutraler Satz | Die freigegebene Abrechnung ‹Jahr› für ‹Mieter› ist noch mit dem bisherigen Verteilerschlüssel gerechnet. | Neue Fassung |
| Neu rechnen, obwohl der Stand freigegeben, verschickt oder ersetzt ist (Server lehnt ab) | Systemfehler | Systemfehler neben dem Knopf | Die Abrechnung wurde nicht gespeichert. | – |
| Diese Fassung ist durch eine neuere ersetzt | hält an | roter Hinweis | Diese Fassung ist durch eine neuere ersetzt und wird nicht mehr verschickt. | Neuere Fassung |
| Der Versand ist schon eingetragen | zur Kenntnis | neutraler Satz | Der Versand der Abrechnung für ‹Mieter› ist schon eingetragen. | – |
| Versand eintragen, bevor die Abrechnung freigegeben ist | hält an | roter Hinweis | Die Abrechnung für ‹Mieter› ist noch nicht freigegeben und lässt sich nicht verschicken. | – |

Was sich ändert: Die vier Zustände heißen einheitlich freigegeben, verschickt, ersetzt (nicht mehr „geprueft/versendet“, nicht mehr Du-Form); „Die Bestätigung ist zurückgenommen, bestätigen Sie sie wieder“ und „Die Abrechnung bleibt, wie sie ist“ entfallen; „Soll …, erstellen Sie eine neue Fassung“ wird der Knopf „Neue Fassung“; das Entfernen wird eine Frage mit zwei Antworten; m1010 und m1011 bekommen den Systemfehler-Satz, weil sie nur kommen, wenn die Oberfläche das Rechnen anbietet.

Vermeiden: Den Knopf Rechnen bei freigegebenem, verschicktem oder ersetztem Stand nicht anzeigen (statt dessen „Neue Fassung“); den Versand erst eintragbar machen, wenn freigegeben ist; dann entfallen der fünfte, siebte und achte Fall bis auf den Systemfehler.

**Offene Frage:** Sollen die Hinweise an geänderten Rechnungen und Verteilerschlüsseln (Fälle 2 bis 4) den Knopf „Neue Fassung“ tragen, der gleich die neue Fassung erstellt, oder genügt der Verweis in den Schritt Abschluss?

Fundstellen: `app/texte/freigegebene-fassungen.ts:36`, `app/texte/freigegebene-fassungen.ts:39`, `app/texte/freigegebene-fassungen.ts:42`, `app/texte/freigegebene-fassungen.ts:44`, `components/dokument-entfernen.tsx:149`, `lib/server/ausgang.ts:104`, `lib/server/ausgang.ts:558`, `lib/server/schnappschuss.ts:212`, `lib/server/schnappschuss.ts:662`

#### U38 · Erst die Bestätigung zurücknehmen

Heute 8 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Aufteilen eines übernommenen Dokuments | hält an | roter Hinweis | Dieses Dokument ist übernommen und lässt sich nicht aufteilen. Nehmen Sie zuerst die Übernahme zurück. | – |
| Entfernen eines übernommenen Dokuments | hält an | roter Hinweis | Dieses Dokument ist übernommen und lässt sich nicht entfernen. Nehmen Sie zuerst die Übernahme zurück. | – |
| Eine Datei aus einem übernommenen Dokument entfernen | hält an | roter Hinweis | ‹Name› gehört zu einem übernommenen Dokument und lässt sich nicht entfernen. Nehmen Sie zuerst die Übernahme zurück. | – |
| Einem anderen Objekt zuordnen | hält an | roter Hinweis | Dieses Dokument ist übernommen und lässt sich keinem anderen Objekt zuordnen. Nehmen Sie zuerst die Übernahme zurück. | – |
| Noch einmal übernehmen (Mietvertrag, Rechnung, Dokument) | zur Kenntnis | neutraler Satz | ‹Dieser Mietvertrag› ist schon übernommen. | – |

Was sich ändert: Überall „übernommen“ und „Übernahme zurücknehmen“ statt „bestätigt“, „Beleg“ und „Datei“; je Handlung ein fester Satz; „Spalten Sie sie ab“ und die Begründung mit den verdoppelten Positionen entfallen; erneutes Übernehmen ist ein neutraler Satz statt rot.

Vermeiden: Aufteilen, Entfernen und Zuordnen bei einem übernommenen Dokument gar nicht erst anbieten und an deren Stelle „Übernahme zurücknehmen“ zeigen; die Sätze erscheinen dann nur noch, wenn das Dokument in einem zweiten Fenster übernommen wurde.

**Offene Frage:** Soll durchgängig „Übernahme zurücknehmen“ gelten, oder bleibt „Bestätigung zurücknehmen“ dort, wo die Oberfläche schon „Bestätigt“ und „Zurücknehmen“ sagt (etwa bei Mietverhältnissen im Schritt Prüfen)?

Fundstellen: `lib/server/belege.ts:2593`, `lib/server/belege.ts:3119`, `lib/server/belege.ts:3127`, `lib/server/belege.ts:3251`, `lib/server/belege.ts:3269`, `lib/server/bestaetigen.ts:441`, `lib/server/uebernahme.ts:1056`, `lib/server/uebernahme.ts:1631`

#### U42 · Wirklich entfernen? (mit allem, was daran hängt)

Heute 7 Meldungen auf 6 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Objekt entfernen | Frage | Frage mit Antworten | Objekt ‹Name› entfernen? Mit ihm werden ‹Anzahl› Einheiten, ‹Anzahl› Mietverhältnisse und ‹Anzahl› Rechnungen entfernt. | Entfernen · Doch nicht |
| Einheit entfernen | Frage | Frage mit Antworten | Einheit ‹Name› entfernen? Mit ihr werden ‹Anzahl› Mietverhältnisse entfernt. | Entfernen · Doch nicht |
| Mietverhältnis entfernen | Frage | Frage mit Antworten | Mietverhältnis ‹Mieter› (‹Einheit›) entfernen? | Entfernen · Doch nicht |
| Darlehen entfernen | Frage | Frage mit Antworten | Darlehen ‹Bezeichnung› entfernen? | Entfernen · Doch nicht |
| Dokument entfernen | Frage | Frage mit Antworten | Dieses Dokument entfernen? Mit ihm werden die daraus übernommenen Werte entfernt. | Entfernen · Doch nicht |

Was sich ändert: Überall dieselbe Form: Frage mit dem Gegenstand und den Folgen in Zahlen, Knöpfe „Entfernen“ und „Doch nicht“; die Aussagesätze „wird entfernt“ ohne Knopf und „Wirklich entfernen“ entfallen; der Satz „die bestätigte Umlagepraxis bleibt, wie sie ist“ entfällt.

Fundstellen: `app/(anwendung)/objekte/[id]/page.tsx:684`, `app/(anwendung)/objekte/[id]/page.tsx:872`, `components/dokument-entfernen.tsx:50`, `components/entfernen-rueckfrage.tsx:43`, `components/finanzierungsformular.tsx:427`, `components/mietverhaeltnisse-erfassung.tsx:2216`, `components/mietverhaeltnisse-erfassung.tsx:2235`

#### U54 · Schon übernommen, nicht noch einmal

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietvertrag ist ohne Blick übernommen, das Mietverhältnis noch nicht geprüft | zu prüfen | Prüfmarke | Aus diesem Mietvertrag ist schon ein Mietverhältnis angelegt, das Sie noch nicht geprüft haben. | Prüfen |
| Abrechnung ist übernommen, die Umlagepraxis noch nicht bestätigt | zur Kenntnis | neutraler Satz | Diese Abrechnung ist übernommen, die Umlagepraxis daraus ist noch nicht bestätigt. | Zur Umlagepraxis |
| Abrechnung noch einmal übernehmen | zur Kenntnis | neutraler Satz | Diese Abrechnung ist schon übernommen. | – |
| Schon bei einem anderen Objekt übernommen | zu prüfen | Prüfmarke | ‹Dieser Mietvertrag› ist schon bei ‹Objekt› übernommen. | – |
| Art ändern, obwohl das Dokument übernommen ist | hält an | roter Hinweis | Dieses Dokument ist übernommen und seine Art lässt sich nicht ändern. Nehmen Sie zuerst die Übernahme zurück. | – |
| Art ändern, obwohl schon etwas daraus entstanden ist | hält an | roter Hinweis | Aus diesem Dokument ist schon ‹ein Mietverhältnis / eine Mietanpassung / eine Position / eine eigene Abrechnung / ein früherer Vertrag› entstanden. Die Art ändern Sie dort. | Öffnen |

Was sich ändert: Gleiche Wörter („übernommen“ statt geprüft, abgelegt, bestätigt, Blatt); der Hinweis „nur wenn er für beide Objekte gilt“ entfällt; der Satz zu einem schon übernommenen Dokument ist derselbe wie bei Ursache 38; das Anderes-Objekt-Hinweis ist Prüfmarke ohne Handlungsanweisung.

Fundstellen: `components/dieselbe-datei.tsx:50`, `lib/server/bestaetigte-art.ts:122`, `lib/server/eigene-abrechnung.ts:756`, `lib/server/eigene-abrechnung.ts:766`, `lib/server/uebernahme.ts:1069`

#### U81 · Trotzdem weiter: etwas ist noch nicht übernommen/gelesen/hochgeladen

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Dateien beim Hochladen nicht angekommen | Frage | Frage mit Antworten | ‹Anzahl› Dateien wurden nicht hochgeladen. Ohne sie weitergehen? | Trotzdem weiter · Zurück |
| Mietverträge nicht übernommen | Frage | Frage mit Antworten | Aus ‹Anzahl› nicht übernommenen Mietverträgen entsteht kein Mietverhältnis. Trotzdem weiter? | Trotzdem weiter · Zurück |
| Abrechnungen werden noch gelesen | Frage | Frage mit Antworten | ‹Anzahl› Abrechnungen werden noch gelesen und stehen danach unter Dokumente. Trotzdem weiter? | Trotzdem weiter · Zurück |
| Abrechnungen nicht übernommen | Frage | Frage mit Antworten | ‹Anzahl› Abrechnungen sind nicht übernommen und fließen nicht in die Umlagepraxis ein. Trotzdem weiter? | Trotzdem weiter · Zurück |

Was sich ändert: Aus der Hinweisschablone mit Weg-Anweisung wird eine Frage, deren Antworten die Knöpfe sind; die Folge steht im ersten Satz, die Anweisungen „Übernehmen Sie oben …“ und „Laden Sie sie erneut hoch“ entfallen (der Grund steht bei der Datei).

Fundstellen: `app/einrichtung/upload/abrechnung/pruefen/page.tsx:280`, `app/einrichtung/upload/abrechnung/pruefen/page.tsx:295`, `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:436`, `components/upload.tsx:234`

#### U82 · Die Software hat etwas vorgeschlagen oder vorausgewählt; Begründung

Heute 4 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Objekt ist vorgeschlagen | zur Kenntnis | neutraler Satz | ‹Objekt› ist vorgeschlagen, weil das Dokument ‹Straße, Hausnummer und Postleitzahl› dieses Objekts nennt. | – |
| Mietverhältnis ist vorgeschlagen | zur Kenntnis | neutraler Satz | ‹Mieter› ist vorgeschlagen, weil Anschrift, Empfänger und Datum nur zu diesem Mietverhältnis passen. | – |
| Kompakte Zeile in der Rechnungsabfolge | zur Kenntnis | Anzeige ohne Satz | Vorgeschlagen: ‹Objekt› | – |

Was sich ändert: Überall „vorgeschlagen“ statt vorausgewählt, vorgewählt, erkannt; die Begründung beginnt immer mit „weil“ und nennt den Gegenstand.

Fundstellen: `components/anpassungspruefung.tsx:364`, `components/objekt-fall.tsx:73`, `components/pruefbildschirm.tsx:2159`, `components/rechnungsmaske.tsx:944`

#### U121 · Ein Dokument ist noch nicht bestätigt oder übernommen

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietvertrag ohne Prüfbildschirm übernommen (Bestand) | zu prüfen | Prüfmarke | Dieser Mietvertrag ist übernommen, aber noch nicht von Ihnen geprüft. | Bestätigen |
| Etwas verlangt ein übernommenes Dokument | hält an | roter Hinweis | Dieses Dokument ist noch nicht übernommen. | Prüfen |
| Abrechnung wartet auf einen noch nicht geprüften Mietvertrag | hält an | roter Hinweis | Der Mietvertrag von ‹Mieter› (‹Einheit›) ist noch nicht geprüft. | Prüfen |

Was sich ändert: Zwei Zustände getrennt benannt: „noch nicht übernommen“ und „übernommen, aber noch nicht geprüft“; die Weganweisungen („am Abschluss berichtigen“, „auf dem Prüfbildschirm übernehmen“) entfallen, der Weg ist der Knopf; der erste Fall war rot, ist jetzt Prüfmarke.

Fundstellen: `app/texte/serverhindernisse.ts:84`, `components/pruefbildschirm.tsx:2951`, `lib/server/uebernahme.ts:1634`

#### U122 · Ein Dokument steht nicht im Archiv und lässt sich nicht archivieren oder zurückholen

Heute 3 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Zurückholen eines Dokuments, das gar nicht im Archiv steht | Systemfehler | Systemfehler neben dem Knopf | ‹Dokument› ließ sich nicht zurückholen. | – |
| Aus dem Schreiben ist eine Mietanpassung geworden | hält an | roter Hinweis | Aus diesem Schreiben ist eine Mietanpassung geworden. Zurücknehmen können Sie sie beim Mietverhältnis. | Zum Mietverhältnis |
| Das Schreiben ist schon zu prüfen | zur Kenntnis | neutraler Satz | Dieses Schreiben ist noch zu prüfen. | – |

Was sich ändert: Der Satz „steht nicht im Archiv“ entfällt als Dreifachfassung; „Mietstufe“ heißt „Mietanpassung“, „offene Aufgabe“ heißt „noch zu prüfen“, der Weg zum Mietverhältnis ist ein Knopf.

Vermeiden: „Zurückholen“ nur bei Dokumenten anbieten, die wirklich im Archiv stehen; der erste Satz erscheint dann nur noch bei einem Programmfehler (daher der Systemfehler-Satz).

Fundstellen: `lib/server/archiv.ts:961`, `lib/server/archiv.ts:968`, `lib/server/archiv.ts:986`

#### U123 · Etwas lässt sich nicht entfernen oder leeren, weil Daten daran hängen

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Mietverhältnis mit Zahlungen, Mietanpassungen oder Abrechnung | hält an | roter Hinweis | Das Mietverhältnis ab ‹Datum› lässt sich nicht entfernen. Daran hängen ‹eine eingetragene Zahlung, 2 Mietanpassungen, eine Abrechnung und ein freigegebenes Schreiben an den Mieter›. | – |
| Position, die auf der Abrechnung steht | hält an | roter Hinweis | ‹Bezeichnung› steht auf der Abrechnung und lässt sich nicht entfernen. | – |
| Abrechnungszeitraum | hält an | rot am Feld | Der Abrechnungszeitraum lässt sich nicht entfernen, nur ändern. | – |

Was sich ändert: „leeren“ und „entfernen“ heißen überall „entfernen“; „Gespeichert wurde nichts“ entfällt; Zahlung heißt „eingetragen“, nicht „erfasst“.

Vermeiden: Beim Mietverhältnis mit Zahlung, Mietanpassung oder Abrechnung „Entfernen“ nicht anbieten und stattdessen „Mietende eintragen“ zeigen; am Abrechnungszeitraum keinen Entfernen-Knopf.

Fundstellen: `lib/server/eigene-abrechnung.ts:1220`, `lib/server/eigene-abrechnung.ts:1333`, `lib/server/stammdaten.ts:1826`

#### U181 · Wirklich als Dokument mit Kosten bestätigen?

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | Frage | Frage mit Antworten | Dieses Dokument ist als ‹bisherige Art› eingeordnet, daraus entsteht keine Position. Als ‹neue Art› übernehmen? | Übernehmen · Doch nicht |

Was sich ändert: Frage mit den beiden Arten statt zwei Aussagesätzen; „Blatt“, „Kostenzeile“, „bestätigt“ und die Aufzählung aller Arten entfallen.

Fundstellen: `lib/beleg/weiche.ts:285`, `lib/server/bestaetigte-art.ts:239`

#### U182 · Eine Angabe am Objekt soll aus dem Dokument geändert werden

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
|  | Frage | Frage mit Antworten | Soll ‹Objekt› nach dem Dokument geändert werden? [kleine Tabelle: ‹Merkmal› \| Auf dem Dokument ‹neu› \| Eingetragen ‹alt›, bei Postleitzahl und Ort je eine Zeile] | Ändern · Doch nicht |

Was sich ändert: Die Frage steht als Satz, die Abweichung als Tabelle „Auf dem Dokument | Eingetragen“ statt im Satz; die Knöpfe sind „Ändern“ und „Doch nicht“ statt „Ja, am Objekt ändern / Abbrechen“.

Fundstellen: `components/abrechnungspruefung.tsx:1958`, `components/anschrift-berichtigen.tsx:79`

#### U183 · Übernahme oder Anpassung ist gescheitert und ließ sich nicht ganz zurücknehmen

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Übernahme des Mietvertrags unvollständig | hält an | roter Hinweis | Der Mietvertrag wurde nicht übernommen. [Das neue Objekt ‹Objekt› steht ohne Einheit und Mietverhältnis da][ und ‹Anzahl› Schreiben darunter sind ohne Mietanpassung übernommen]. | – |
| Mietanpassung eingetragen, Schreiben nicht zurückgesetzt | hält an | roter Hinweis | Die Mietanpassung wurde nicht eingetragen, das Schreiben gilt trotzdem als übernommen. Tragen Sie die neue Miete am Mietverhältnis von Hand ein. | Zum Mietverhältnis |

Was sich ändert: Auf zwei Sätze gekürzt, „Beleg“ und „Mietstufe“ entfallen; die Warnung „Löschen Sie das Objekt nicht“ entfällt, weil die Entfernen-Frage (Ursache 42) die Folgen nennt.

Vermeiden: Übernehmen in einem Zug (ganz oder gar nicht), dann bleibt kein Rest stehen; die Sätze kämen nur noch bei einem Programmfehler.

Fundstellen: `lib/server/mietanpassung.ts:1576`, `lib/server/uebernahme.ts:512`

#### U184 · Rückfrage der Software mit vorbestimmten Antworten

Heute 2 Meldungen auf 1 Seite.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Ja-Nein-Frage | Frage | Frage mit Antworten | ‹Frage vom Server, mit Gegenstand›, etwa „Gehört das Dokument zu ‹Objekt›?“ | Ja · Nein |
| Auswahl eines Objekts | Frage | Frage mit Antworten | Zu welchem Objekt gehört das Dokument? | ‹Objekt› · Neues Objekt · Keines davon |
| Wert prüfen | Frage | Frage mit Antworten | Stimmt ‹Wert› für ‹Angabe›? | Stimmt · Korrigieren |
| Doppelte Kopie | Frage | Frage mit Antworten | ‹Dokument› ist schon bei ‹Objekt› übernommen. Trotzdem übernehmen? | Trotzdem übernehmen · Kopie entfernen |
| Frage beantwortet | erledigt | neutraler Satz | Ihre Antwort: ‹Antwort›. | Ändern |

Was sich ändert: Eine feste Antwortenliste je Frageart; die langen Antworten („Ja, ‹Objekt›“, „Nein, ein anderes Objekt“, „Ja, gehört dazu“) werden „Ja“ und „Nein“, weil die Frage den Gegenstand schon nennt; die gegebene Antwort steht immer als „Ihre Antwort: …“ mit „Ändern“.

Fundstellen: `components/rueckfragen.tsx:146`, `components/rueckfragen.tsx:221`

#### U185 · Beispielzeile während des Rundgangs, verschwindet danach

Heute 2 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Beispielzeile im Rundgang (Liste und Startseite) | zur Kenntnis | Anzeige ohne Satz | Beispiel | – |

Was sich ändert: Nur noch die Marke „Beispiel“ an der Zeile statt „Beispiel, verschwindet nach der Tour“; im Produkt heißt es „Rundgang“, nicht „Tour“.

Vermeiden: Dass Beispielzeilen nach dem Rundgang verschwinden, einmal zu Beginn des Rundgangs sagen und nicht an jeder Zeile.

Fundstellen: `app/(anwendung)/dokumente/page.tsx:67`, `components/start-uebersicht.tsx:72`

### Leere Zustände und Zähler

#### U5 · Zähler: so viel ist noch offen

Heute 22 Meldungen auf 9 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Rechnungen zu prüfen (Dokumentenliste, Objektliste, Objekt, Startseite, Alle Rechnungen abarbeiten) | zu prüfen | Prüfmarke | ‹Anzahl› Rechnungen zu prüfen (Einzahl: Eine Rechnung zu prüfen) | – |
| Startseite: nichts zu prüfen | erledigt | grüne Meldung | Keine Rechnung zu prüfen. | – |
| Startseite: Dokumente unsicher gelesen | zu prüfen | Prüfmarke | ‹Anzahl› Dokumente zu prüfen | Prüfen |
| Startseite: Dokumente mit Fragen | zu prüfen | Prüfmarke | ‹Anzahl› Dokumente mit Fragen | Beantworten |
| Mietvertrag: kurze Fragen offen | zu prüfen | Prüfmarke | ‹Anzahl› Fragen zu beantworten | – |
| Objekt und Startseite: Sammelzähler | zu prüfen | Prüfmarke | ‹Anzahl› Punkte offen (ist nichts offen: vollständig) | – |
| Pflichtangaben fehlen (Mietvertrag, Abrechnung, Einrichtung) | hält an | rot am Feld | ‹Anzahl› Angaben fehlen: ‹Angabe›, ‹Angabe› (Einzahl: Eine Angabe fehlt: ‹Angabe›). Jede Angabe ist ein Sprungverweis zum Feld, am Feld steht der Satz. | – |
| Angaben unsicher gelesen | zu prüfen | Prüfmarke | ‹Anzahl› Angaben zu prüfen, darunter je Zeile ‹Wo›, ‹Zeilenname›, ‹Grund› | – |
| Einrichtung: Objekte noch nicht geprüft | hält an | roter Hinweis | ‹Anzahl› Objekte sind noch zu prüfen. | – |
| Einrichtung: Fortschritt | zur Kenntnis | neutraler Satz | ‹Anzahl› von ‹Anzahl› Objekten geprüft | – |
| Abrechnung, Schritt Prüfen: Mietverhältnisse | zu prüfen | Prüfmarke | ‹Anzahl› Mietverhältnisse noch nicht bestätigt | – |

Was sich ändert: Zwei Zählwörter statt sieben: „zu prüfen“ für Gelesenes und „fehlen“ für Pflichtangaben („offen“ bleibt nur im Sammelzähler „Punkte“); immer mit Gegenstand; „Beleg“ und „Angabe ansehen“ entfallen; Sternchenhinweis, „N von N Angaben gefunden“, „mehr als 3“, „Sie können trotzdem weitergehen“ und „Fast alles ist sicher gelesen“ entfallen; „Noch 1 Objekt prüfen, dann lässt sich die Einrichtung abschließen“ ist ein einfacher Satz ohne Folge.

Vermeiden: In der Dokumentenliste nur einen Zähler zeigen (m805, m808 und m810 melden dasselbe), im roten Rund keinen zusätzlichen Text; der Beispielwert des Rundgangs ist Ursache 185; die Startseite zeigt „Punkte“ und „Rechnungen“ getrennt, nicht dasselbe zweimal.

Fundstellen: `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:418`, `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:420`, `app/(anwendung)/belege/pruefen/page.tsx:237`, `app/(anwendung)/dokumente/page.tsx:106`, `app/(anwendung)/dokumente/page.tsx:511`, `app/(anwendung)/objekte/[id]/page.tsx:580`, `app/(anwendung)/objekte/page.tsx:191`, `app/(anwendung)/start/page.tsx:595`, `app/einrichtung/abschluss/page.tsx:475`, `app/einrichtung/abschluss/page.tsx:548`, `app/einrichtung/abschluss/page.tsx:599`, `components/abrechnungspruefung.tsx:1768`, `components/aenderungskarte.tsx:179`, `components/hauptnavigation.tsx:512`, `components/objekt-ansicht.tsx:77`, `components/pruefbildschirm.tsx:1975`, `components/rueckfragen.tsx:74`, `components/start-uebersicht.tsx:670`, `components/tagesgruss.tsx:220`, `lib/rueckfragen.ts:753`

#### U7 · Es ist noch nichts da (leere Liste)

Heute 21 Meldungen auf 14 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Archiv | zur Kenntnis | neutraler Satz | Im Archiv liegt noch kein Dokument. | – |
| Dokumentenliste | zur Kenntnis | neutraler Satz | Noch kein Dokument hochgeladen. | Dokument hochladen |
| Startseite: Rechnungen | zur Kenntnis | neutraler Satz | Noch keine Rechnung hochgeladen. | Rechnung hochladen |
| Finanzen: Kosten (Übersicht und Objekt) | zur Kenntnis | neutraler Satz | Noch keine Rechnung übernommen. | Rechnung hochladen |
| Objektseite: Rechnungen | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Rechnung übernommen. | – |
| Objektliste: Zelle ohne Rechnung | zur Kenntnis | Anzeige ohne Satz | keine Rechnung | – |
| Abrechnung, Schritt Kosten | zur Kenntnis | neutraler Satz | Im Abrechnungszeitraum ist für ‹Objekt› noch keine Rechnung übernommen. | Rechnung hochladen |
| Abrechnung, Schritt Prüfen | hält an | roter Hinweis | Im Abrechnungszeitraum ist für ‹Objekt› keine Rechnung übernommen. | Rechnung hochladen |
| Abrechnungen-Liste | zur Kenntnis | neutraler Satz | Noch keine Abrechnung angelegt. | Objekte |
| Objektseite: Abrechnungen | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Abrechnung angelegt. | – |
| Einrichtung, Umlagepraxis | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Abrechnung übernommen. | – |
| Objektseite, Umlagepraxis | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Abrechnung übernommen. | Abrechnung hochladen |
| Einstellungen, Bankverbindungen | zur Kenntnis | neutraler Satz | Noch kein Bankkonto verbunden. Zahlungen tragen Sie bis dahin in der Abrechnung selbst ein. | – |
| Startseite: Termine | zur Kenntnis | neutraler Satz | In den nächsten 90 Tagen steht nichts an. | – |
| Einrichtung: nichts hochgeladen | zur Kenntnis | neutraler Satz | Noch ‹kein Mietvertrag / keine Abrechnung› hochgeladen. | Hochladen |
| Finanzen: Darlehen | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch kein Darlehen eingetragen. (Übersicht ohne Objekt: Noch kein Darlehen eingetragen.) | Eintragen |
| Finanzen, Objekt: Finanzierung | zur Kenntnis | neutraler Satz | Für ‹Objekt› sind noch kein Kaufpreis und kein Darlehen eingetragen. | – |

Was sich ändert: Eine Form: „Noch kein ‹Gegenstand› ‹hochgeladen / übernommen / angelegt / eingetragen›.“ oder „Für ‹Objekt› ist noch kein … “, immer mit dem Gegenstand und dem Verb der Lage; Erklärsätze („Die Praxis entsteht erst aus …“, „Ohne Darlehen ist der Cashflow der Nettomietertrag“, „Rechnungen sind die Kosten, die die Abrechnung verteilt“) entfallen; „Beleg“, „Datei“, „erfasst“, „ablegen“ entfallen; Knopf nur, wo die Lösung auf einem anderen Bildschirm liegt.

Vermeiden: Die Zeile „Im Abrechnungszeitraum ist keine Rechnung übernommen“ im Schritt Prüfen und im Schritt Kosten ist dieselbe Lage in zwei Stufen; der Schritt Kosten braucht sie nur, wenn er ohne Prüfen erreichbar ist.

Fundstellen: `app/(anwendung)/abrechnungen/page.tsx:170`, `app/(anwendung)/dokumente/page.tsx:486`, `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:109`, `app/(anwendung)/finanzen/[id]/page.tsx:178`, `app/(anwendung)/finanzen/[id]/page.tsx:233`, `app/(anwendung)/finanzen/page.tsx:228`, `app/(anwendung)/objekte/[id]/page.tsx:736`, `app/(anwendung)/objekte/[id]/page.tsx:756`, `app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx:115`, `app/(anwendung)/objekte/page.tsx:195`, `app/einrichtung/upload/abrechnung/pruefen/page.tsx:248`, `app/einrichtung/upload/abrechnung/umlage/page.tsx:176`, `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:318`, `app/texte/serverhindernisse.ts:39`, `components/archivliste.tsx:71`, `components/ausgaben-karte.tsx:25`, `components/finanzen-ansicht.tsx:129`, `components/finanzierungsformular.tsx:343`, `components/positionstabelle.tsx:92`, `components/start-uebersicht.tsx:316`, `components/start-uebersicht.tsx:630`

#### U22 · Das Objekt hat noch keine Einheit

Heute 12 Meldungen auf 10 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einrichtung, Objekte bestätigen | hält an | rot am Feld | ‹Objekt› braucht mindestens eine Einheit. | – |
| Abrechnung, Schritt Prüfen | hält an | roter Hinweis | Für ‹Objekt› ist noch keine Einheit angelegt. | Einheit anlegen |
| Objektliste und Objektseite | zu prüfen | Prüfmarke | Noch keine Einheit angelegt. | – |
| Startseite: Objekt ohne Einheit | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Einheit angelegt. | – |
| Startseite: Vermietung der Einheiten | zur Kenntnis | neutraler Satz | Noch keine Einheit angelegt. / ‹Anzahl› Einheiten stehen leer. / Alle Einheiten sind vermietet. | – |
| Auswahl: noch kein Objekt gewählt | zur Kenntnis | Anzeige ohne Satz | Zuerst ein Objekt wählen. | – |
| Auswahl: das gewählte Objekt hat keine Einheit | zur Kenntnis | neutraler Satz | Für ‹Objekt› ist noch keine Einheit angelegt. | – |
| Auswahl: keine Einheit zuordnen | zur Kenntnis | Anzeige ohne Satz | Keine Einheit zuordnen | – |
| Einrichtung, Abschluss: noch kein Objekt | hält an | roter Hinweis | Es ist noch kein Objekt angelegt. | Neues Objekt |
| Einrichtung, Abschluss: Objekte ohne Einheit | zu prüfen | Prüfmarke | ‹Anzahl› Objekte ohne Einheit. | – |

Was sich ändert: Überall „Für ‹Objekt› ist noch keine Einheit angelegt.“ statt sechs Wortlauten; „Bitte tragen Sie sie unten ein“, „Alles Weitere können Sie später ergänzen“ und die Begründung „Für die Abrechnung braucht jedes Objekt …“ entfallen; „Noch nicht zuordnen“ und „Keine zuordnen“ heißen „Keine Einheit zuordnen“.

Vermeiden: In der Auswahl die Einheit erst anbieten, wenn ein Objekt mit Einheit gewählt ist.

Fundstellen: `app/(anwendung)/objekte/page.tsx:187`, `app/(anwendung)/start/page.tsx:223`, `app/einrichtung/abschluss/page.tsx:627`, `app/einrichtung/upload/objekte/page.tsx:215`, `app/texte/serverhindernisse.ts:29`, `components/abrechnungspruefung.tsx:1889`, `components/blatteckdaten.tsx:406`, `components/objekt-ansicht.tsx:89`, `components/pruefbildschirm.tsx:2334`, `components/start-uebersicht.tsx:555`, `components/umlagepraxis.tsx:405`, `lib/server/profil.ts:552`

#### U39 · Es ist noch kein Objekt angelegt

Heute 8 Meldungen auf 8 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Objektliste, Finanzen, Startseite, Einrichtung (Objekte bestätigen) | zur Kenntnis | neutraler Satz | Noch kein Objekt angelegt. | Neues Objekt |
| Einrichtung, Abrechnung hochladen: ohne Objekt geht es nicht weiter | hält an | roter Hinweis | Für die Abrechnung ist noch kein Objekt angelegt. | Neues Objekt |
| Einrichtung, Abrechnung prüfen | zu prüfen | Prüfmarke | Für diese Abrechnung ist noch kein Objekt angelegt. | Neues Objekt |
| Auswahl und Umlagepraxis ohne Objekt | zur Kenntnis | neutraler Satz | Noch kein Objekt angelegt. | – |

Was sich ändert: Ein Satz „Noch kein Objekt angelegt.“ mit dem Knopf „Neues Objekt“, wo es etwas zu drücken gibt; alle Wegbeschreibungen („Gehen Sie einen Schritt zurück“, „im Schritt Prüfen mit Übernehmen“, „Legen Sie zuerst ein Objekt an“) entfallen.

Fundstellen: `app/(anwendung)/finanzen/page.tsx:131`, `app/(anwendung)/objekte/page.tsx:146`, `app/(anwendung)/start/page.tsx:211`, `app/einrichtung/upload/abrechnung/page.tsx:101`, `app/einrichtung/upload/abrechnung/umlage/page.tsx:161`, `app/einrichtung/upload/objekte/page.tsx:276`, `components/pruefbildschirm.tsx:2245`, `lib/rueckfragen.ts:672`

#### U124 · Keine Treffer zu Suche und Filter

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Liste mit Suche und Filter | zur Kenntnis | neutraler Satz | Keine ‹Rechnung / Abrechnung / Dokument› passt zu Suche und Filter. | – |
| Kostenart suchen | zur Kenntnis | neutraler Satz | Keine Kostenart passt zu „‹Suche›“. | – |

Was sich ändert: Nur noch zwei feste Sätze mit wechselndem Gegenstand; die Fassungen sind inhaltlich unverändert.

Fundstellen: `app/(anwendung)/abrechnungen/page.tsx:212`, `app/(anwendung)/dokumente/page.tsx:560`, `components/kostenartwahl.tsx:473`

### Konto, Profil, Versand

#### U55 · Für den Versand fehlt das Konto für Zahlungen

Heute 5 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abschluss: mehrere Angaben fehlen für den Versand | hält an | roter Hinweis | ‹Anzahl› Angaben fehlen. (Darunter je Angabe ein Satz mit eigenem Knopf.) | – |
| Abschluss: Bankkonto fehlt | hält an | roter Hinweis | Weder bei ‹Objekt› noch in den Einstellungen ist ein Bankkonto eingetragen. | Bankkonto eintragen |
| Einstellungen, Bankkonto | zur Kenntnis | neutraler Satz | Noch kein Bankkonto eingetragen. | – |
| Objektseite, kein eigenes Bankkonto und keines in den Einstellungen | zu prüfen | Prüfmarke | Weder bei ‹Objekt› noch in den Einstellungen ist ein Bankkonto eingetragen. | – |
| Objektseite, es gilt das Bankkonto aus den Einstellungen | zur Kenntnis | neutraler Satz | Für ‹Objekt› gilt das Bankkonto aus den Einstellungen: ‹Bankkonto›. | – |

Was sich ändert: „Konto für Zahlungen“ heißt „Bankkonto“; „Ohne Konto entsteht keine Abrechnung zum Versenden“ und „So lässt sich die Abrechnung noch nicht erzeugen“ entfallen; „Profil“ heißt „Einstellungen“, weil das Bankkonto nicht zu den Profildaten gehört.

Fundstellen: `app/(anwendung)/objekte/[id]/page.tsx:835`, `app/(anwendung)/objekte/[id]/page.tsx:836`, `components/abrechnung-an-mieter.tsx:401`, `components/zahlungskonto.tsx:120`, `lib/ausgang/angaben.ts:208`

#### U56 · Es ist kein Bankkonto verbunden

Heute 5 Meldungen auf 4 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Einstellungen, Übersicht | zur Kenntnis | Anzeige ohne Satz | Kein Bankkonto verbunden. | – |
| Einstellungen, Bankverbindungen | zur Kenntnis | neutraler Satz | Noch kein Bankkonto verbunden. Zahlungen tragen Sie bis dahin in der Abrechnung selbst ein. | – |
| Finanzen und Startseite | zur Kenntnis | neutraler Satz | Noch kein Bankkonto verbunden. | Bankkonto verbinden |

Was sich ändert: Überall „Bankkonto verbunden“ statt Konto, Bank, Bankverbindung, „Keins“ und „nicht prüfbar“; die Erklärung zum Selbsteintragen steht nur noch auf der Seite Bankverbindungen.

Vermeiden: Auf Startseite und in Finanzen nichts melden, wenn die Bankanbindung ein Angebot und kein Mangel ist; dort genügt der Knopf als ruhige Karte ohne Satz.

**Offene Frage:** Ist das fehlende verbundene Bankkonto ein Mangel (dann bleibt der Satz auf Startseite und in Finanzen) oder nur ein Angebot (dann dort kein Satz, nur ein Knopf)?

Fundstellen: `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:82`, `app/(anwendung)/einstellungen/page.tsx:49`, `app/(anwendung)/start/page.tsx:296`, `components/finanzen-ansicht.tsx:185`, `components/start-uebersicht.tsx:603`

#### U125 · Das Profil oder die Anschrift des Vermieters fehlt

Heute 3 Meldungen auf 3 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abschluss: Profildaten fehlen | hält an | roter Hinweis | Ihre Profildaten fehlen. | Profildaten eintragen |
| Einstellungen, Bankkonto: Profildaten fehlen | zur Kenntnis | neutraler Satz | Ihre Profildaten fehlen noch. | Profildaten eintragen |
| Startseite: Anschrift fehlt | zur Kenntnis | neutraler Satz | In Ihren Profildaten fehlt die Anschrift. | Profildaten eintragen |

Was sich ändert: „Profil“, „Angaben“ und „Absender“ heißen „Profildaten“; die Begründung („Ohne Absender entsteht kein Dokument“, „sie steht als Absender auf der Abrechnung“) und „Legen Sie zuerst … an, danach tragen Sie hier das Konto ein“ entfallen.

Fundstellen: `app/(anwendung)/einstellungen/zahlungskonto/page.tsx:40`, `app/(anwendung)/start/page.tsx:200`, `lib/ausgang/angaben.ts:207`

#### U126 · Die Frist der Abrechnung läuft oder ist abgelaufen

Heute 3 Meldungen auf 2 Seiten.

| Fall | Stufe | Darstellung | Satz | Knöpfe |
|---|---|---|---|---|
| Abrechnung, Abschluss: Frist abgelaufen | zu prüfen | Prüfmarke | Die Frist für diese Abrechnung endete am ‹Datum›. Eine Nachforderung ist danach in der Regel ausgeschlossen. | – |
| Startseite, Karte: Frist läuft (darunter die Objekte, begonnen und nicht begonnen, als Liste) | zur Kenntnis | neutraler Satz | Betriebskostenabrechnung ‹Jahr›: Frist bis ‹Datum›, noch ‹Anzahl› Tage. | Fortsetzen |
| Startseite, Karte: Frist abgelaufen (darunter die Objekte als Liste) | zu prüfen | Prüfmarke | Betriebskostenabrechnung ‹Jahr›: Frist am ‹Datum› abgelaufen. | Fortsetzen |
| Startseite, Zähler | zu prüfen | Anzeige ohne Satz | ‹Anzahl› von ‹Anzahl› Objekten begonnen · Frist abgelaufen / noch ‹Anzahl› Tage | – |

Was sich ändert: Überall „Frist bis ‹Datum›“ und „abgelaufen“; „Angefangen“ heißt „Begonnen“; „Sie können das Dokument trotzdem freigeben“, „außer die Verspätung lag nicht bei Ihnen“ und der Zusatz „Hinweis, rechtlich nicht geprüft“ entfallen aus dem Satz; der Knopf „Beginnen“ gilt, wenn noch kein Objekt begonnen ist, sonst „Fortsetzen“.

Vermeiden: Die Startseite zeigt Frist und Fortschritt zweimal (Zähler und Karte); eine Stelle genügt.

**Offene Frage:** Der Paragraph (§ 556 Abs. 3 BGB) ist nicht anwaltlich geprüft: soll er im Satz sichtbar bleiben, oder soll der Satz nur sagen, dass eine Nachforderung danach in der Regel nicht mehr geht?

Fundstellen: `components/start-uebersicht.tsx:264`, `components/start-uebersicht.tsx:570`, `lib/ausgang/angaben.ts:273`

## D. Meldungen ohne Dopplung (336)

Diese Meldungen kommen nur einmal vor. Sie werden beim Umbau nach den Regeln aus ADR 0334 formuliert; einen Vorschlag gibt es für sie nicht.

| Bereich | Seite | Heute | Stufe | Herkunft | Fundstelle |
|---|---|---|---|---|---|
| Einrichtung | Einrichtung → Persönliche Angaben | Die Gesellschaftsform ist keine der bekannten. | hält an | Server | `lib/server/profil.ts:94` |
| Einrichtung | Einrichtung → Persönliche Angaben | Eine Privatperson trägt keine Gesellschaftsangaben. | hält an | Server | `lib/server/profil.ts:98` |
| Einrichtung | Einrichtung → Konto erstellen | Eine E-Mail-Adresse hat die Form name@beispiel.de. | hält an | Oberfläche | `app/einrichtung/konto/page.tsx:61` |
| Einrichtung | Einrichtung → Konto erstellen | Mindestens 10 Zeichen. | hält an | Oberfläche | `app/einrichtung/konto/page.tsx:67` |
| Einrichtung | Einrichtung → Mietverträge hochladen | wird entfernt … | zur Kenntnis | Oberfläche | `components/upload.tsx:644` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Mit anderem Dokument zusammenfügen \| Wählen Sie das Dokument, das zu diesem gehört. Dieses steht danach vorne, und das Ganze wird neu gelesen. | hält an | Oberfläche | `components/dokumente-verbinden.tsx:157` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Bitte tragen Sie ein, wann der Mieter ausgezogen ist. | hält an | Oberfläche | `components/mieter-ausgezogen.tsx:64` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Zusammengelegt, bitte prüfen: ‹Satz vom Server› [Kästchen:] Ja, das ist dieselbe Einheit. So zusammenlegen. [Knopf:] Trennen: als neue Einheit anlegen | hält an | Server | `components/pruefbildschirm.tsx:2364` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Die Beträge stehen in Mark: Mietbeträge in Mark werden nicht als Euro übernommen. Bitte tragen Sie die Beträge in Euro ein, bevor Sie übernehmen. | hält an | Oberfläche | `components/pruefbildschirm.tsx:2905` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Sind alle Angaben richtig? Mit dem Übernehmen bestätigen Sie alle Angaben auf diesem Bildschirm, auch die gelb markierten. [Knöpfe:] Zurück / Ja, übernehmen | hält an | Oberfläche | `components/rueckfrage.tsx:46` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Aktuell: ‹Mieter›, seit dem ‹TT.MM.JJJJ›. Vorher: ‹Mieter›, bis zum ‹TT.MM.JJJJ›[ (bisher ‹TT.MM.JJJJ›)]. ‹Mieter› bis zum ‹TT.MM.JJJJ›[ (der Vertrag nennt den ‹TT.MM.JJJJ›)], danach ‹Mieter›. | hält an | Server | `lib/beleg/wiedererkennung.ts:1178` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Wählen Sie eines der angebotenen Objekte. | hält an | Server | `lib/rueckfragen.ts:213` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der Betrag braucht ganze Cent als Ziffern. | hält an | Server | `lib/rueckfragen.ts:224` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der Wert darf nicht leer und höchstens ‹Anzahl› Zeichen lang sein. | hält an | Server | `lib/rueckfragen.ts:225` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Gehört das Schreiben vom ‹TT.MM.JJJJ›, das die Miete ab dem ‹TT.MM.JJJJ› bestätigt (‹Kaltmiete 650,00 €, Vorauszahlung Betriebskosten …›), zu diesem Vertrag? / Gehört das Schreiben, das die Miete ab dem ‹TT.MM.JJJJ› bestätigt (‹Beträge›), zu diesem Vertrag? / Gehört die Erhöhung aus dem Schreiben vom ‹TT.MM.JJJJ› (ab dem ‹TT.MM.JJJJ›: ‹Kaltmiete von 600,00 € auf 650,00 €, Vorauszahlung Betriebskosten 150,00 €›) zu diesem Vertrag? / Gehört die Erhöhung ab dem ‹TT.MM.JJJJ› (‹Beträge›) zu diesem Vertrag? | hält an | Server | `lib/rueckfragen.ts:345` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Bei der ‹2.›. Person im Vertrag fehlt der Vorname / Nachname. Wie lautet er? / Bei der ‹2.›. Person im Vertrag („‹bekannter Teil des Namens›“) fehlt der Vorname / Nachname. Wie lautet er? | hält an | Server | `lib/rueckfragen.ts:445` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Gehört das neue Objekt zu einer Eigentümergemeinschaft? | hält an | Server | `lib/rueckfragen.ts:548` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Es fehlen Objekt, Einheit oder der Beginn des Vertrags als JJJJ-MM-TT. | hält an | Server | `lib/server/uebernahme.ts:1165` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Zu diesem Vertrag gibt es kein Mietverhältnis mehr. Übernehmen Sie ihn nicht erneut, sondern legen Sie das Mietverhältnis unter Mieter an. | hält an | Server | `lib/server/uebernahme.ts:1703` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Für dieses Dokument ist kein Objekt erkannt. / Das Dokument meint nach seiner Anschrift nicht dieses Objekt. / Am Objekt ist für dieses Dokument nichts zu berichtigen. | Systemfehler | Server | `lib/anschrift.ts:1129` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Weder ein Mietvertrag noch ein Mieterhöhungsschreiben. | zu prüfen | Oberfläche | `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:29` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Hinweis zu einer Angabe, Satz vom Server; zuerst nur der erste Satz› Mehr/Weniger | zu prüfen | Server | `components/blattpruefer.tsx:195` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | bitte kurz prüfen | zu prüfen | Oberfläche | `components/blattpruefer.tsx:1145` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Satz vom Server zu einer Stelle, an der etwas gegen die Verbindung spricht, z. B. eine andere Wohnung auf einem Blatt› | zu prüfen | Server | `components/dokumente-verbinden.tsx:136` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Satz vom Server zur Straße, die andere Dokumente desselben Hauses anders lesen› „‹Straße›“ übernehmen | zu prüfen | Server | `components/pruefbildschirm.tsx:1523` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Ob der Vertrag befristet ist, war nicht sicher zu erkennen. | zu prüfen | Oberfläche | `components/pruefbildschirm.tsx:1676` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Das Schreiben nennt keinen Stichtag. | zu prüfen | Oberfläche | `components/vertragsanpassungen.tsx:159` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Die gelesene IBAN besteht ihre eigene Pruefziffer nicht. Sehr wahrscheinlich ist eine Ziffer verlesen. | zu prüfen | Server | `lib/beleg/pruefung.ts:2653` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Die Kaution ist ‹Betrag› bei ‹Betrag› Kaltmiete, also mehr als drei Monatsmieten. Entweder ist eine Ziffer verlesen, oder die Klausel ist nach § 551 BGB unwirksam. | zu prüfen | Server | `lib/beleg/pruefung.ts:2666` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der Vertrag ist als unbefristet gelesen, nennt aber ein Mietende (‹TT.MM.JJJJ›). Eines von beiden ist falsch gelesen; bitte auf dem Dokument nachsehen. | zu prüfen | Server | `lib/beleg/pruefung.ts:2700` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Die gelesene Wohnflaeche ist ‹Zahl› Quadratmeter. Das ist fuer eine Wohnung ungewoehnlich; sieh nach, ob eine Stelle verrutscht ist. | zu prüfen | Server | `lib/beleg/pruefung.ts:2723` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Auf dem Vertrag ist kein Mieter mit Nachnamen zu lesen. | zu prüfen | Server | `lib/beleg/pruefung.ts:2735` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Bei der Lage stehen im Vertrag mehrere Angaben zur Auswahl ("‹links – rechts›"). Welche davon gilt, war nicht sicher zu erkennen. Bitte die Lage prüfen und bestätigen. | zu prüfen | Server | `lib/beleg/vertragsangaben.ts:106` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der gelesene Mietbeginn ‹TT.MM.JJJJ› steht so nicht im Vertrag; dort steht "‹Zitat›". Bitte auf dem Dokument prüfen. / Das gelesene Mietende ‹TT.MM.JJJJ› steht so nicht im Vertrag; dort steht "‹Zitat›". Bitte auf dem Dokument prüfen. | zu prüfen | Server | `lib/beleg/vertragsangaben.ts:262` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Sie haben den Vertrag aus dem Archiv zurückgeholt. | zu prüfen | Server | `lib/rueckfragen.ts:858` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Zum Vertrag gehören Mieterhöhungen, die zu bestätigen sind. | zu prüfen | Server | `lib/rueckfragen.ts:859` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Anzahl› von ‹Anzahl› Dokumenten lesen „‹Straße›“. | zu prüfen | Server | `lib/vertragsordnung.ts:248` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Noch nicht als Objekt angelegt. | zur Kenntnis | Oberfläche | `app/einrichtung/upload/mietvertraege/pruefen/ordnung.ts:71` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Mieterhöhungsschreiben \| Ein Schreiben hat keine Wirkung auf die heutige Miete. Die Software hat es ins Archiv eingeordnet, nicht von Ihnen geprüft. Es steht unter „Dokumente“, Schalter „Archiv“, und lässt sich zurückholen. / ‹Anzahl› Schreiben haben keine Wirkung auf die heutige Miete. Die Software hat sie ins Archiv eingeordnet, nicht von Ihnen geprüft. Sie stehen unter „Dokumente“, Schalter „Archiv“, und lassen sich zurückholen. | zur Kenntnis | Oberfläche | `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:402` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Ihre Anschrift im Profil bleibt: ‹Anschrift›. Ändern können Sie sie in den Einstellungen. | zur Kenntnis | Oberfläche | `components/abgleich-vermieter.tsx:325` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Gelesen war ‹Betrag›. Ohne Häkchen gilt ‹Betrag› als richtig gelesen, ab Mietbeginn. | zur Kenntnis | Oberfläche | `components/betragsaenderung.tsx:117` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Keine Seite: Zu diesem Dokument liegt keine Datei vor. | zur Kenntnis | Oberfläche | `components/blattpruefer.tsx:789` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Dieses Foto ist im HEIC-Format des iPhones, und dieser Browser kann es nicht anzeigen. Safari zeigt es; die gelesenen Angaben daneben stimmen trotzdem. Foto öffnen | zur Kenntnis | Oberfläche | `components/blattpruefer.tsx:931` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Benötigt für: ‹Zweck der Angabe›. | zur Kenntnis | Oberfläche | `components/blattpruefer.tsx:1174` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Es gibt kein weiteres ungeprüftes Dokument aus diesem Schritt zu diesem Objekt. | zur Kenntnis | Oberfläche | `components/dokumente-verbinden.tsx:167` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Gelesen als Mietanpassung: Ein Schreiben, das Miete oder Vorauszahlung ab einem Stichtag ändert. Passt es zu einem Vertrag auf dieser Seite, steht es dort unter „Mieterhöhungen zu diesem Vertrag“ und wird mit ihm übernommen. Sonst wenden Sie es nach der Einrichtung unter „Belege“ an. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:278` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Übernommen wird die Anschrift des gewählten Objekts. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:1498` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Im Vertrag steht die Kaution in Mark: ‹Betrag› DM. Zum amtlichen Kurs von 1,95583 DM je Euro sind das ‹Betrag›. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:1597` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Die Miteigentumsanteile tragen Sie später am Objekt ein, aus der Teilungserklärung oder der Abrechnung Ihres Verwalters. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:2294` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | In einem neuen Objekt gibt es noch keine. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:2307` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Angelegt wird ein Mietverhältnis für ‹Name› ab dem ‹Datum› bis zum Auszug am ‹Datum› mit einer weiteren Person/‹Anzahl› weiteren Personen, Kaltmiete ‹Betrag› je Monat, dazu eine Mieterhöhung als Mietstufe/‹Anzahl› Mieterhöhungen als Mietstufen. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:2404` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Abgelegt als früherer Vertrag. Es ist kein Mietverhältnis daraus entstanden; der Vertrag bleibt bei den Dokumenten. | zur Kenntnis | Oberfläche | `components/pruefbildschirm.tsx:2755` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Merkmal›: im Dokument „‹Wert›“, am Objekt „‹Wert›“ | zur Kenntnis | Oberfläche | `components/rueckfragen.tsx:226` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Angehakte Schreiben werden mit dem Vertrag übernommen und zur Mietstufe. Ohne Haken bleiben sie, wo sie sind. | zur Kenntnis | Oberfläche | `components/vertragsanpassungen.tsx:103` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | „‹Zeile, z. B. Elektrogeräte-Ablöse›“ (‹Betrag›) ist eine einmalige Zahlung und zählt nicht zur Miete. | zur Kenntnis | Server | `lib/beleg/pruefung.ts:2398` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der Vertrag nennt „‹Lage›“, und so heißt die Einheit auch im Bestand. / Der Vertrag nennt keine Einheit, und im Objekt wird nur „‹Einheit›“ vermietet. / Die Lage „‹Lage›“ passt zur vorhandenen Einheit „‹Einheit›“. / Im Objekt gibt es nur die Einheit „‹Einheit›“, und die Lage „‹Lage›“ widerspricht ihr nicht. / Die Lage „‹Rest›“ hinter der Nummer „‹Nummer›“ passt zur vorhandenen Einheit „‹Einheit›“. | zur Kenntnis | Server | `lib/beleg/wiedererkennung.ts:709` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Der Vertrag ist übernommen / Alle Verträge sind übernommen \| Ein Mietverhältnis / ‹Anzahl› Mietverhältnisse in einem Objekt / ‹Anzahl› Objekten angelegt. Damit ist dieser Schritt fertig. Weiter geht es mit der letzten Betriebskostenabrechnung. / Weiter geht es mit den Objekten: dort sehen Sie den Bestand, wie er jetzt dasteht. | erledigt | Oberfläche | `app/einrichtung/upload/mietvertraege/pruefen/page.tsx:378` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | ‹Haus› (neu), ‹Einheit› (neu), ‹Mieter›, ab ‹Datum›, ‹Vormieter› endet am ‹Datum›, mit einer Mieterhöhung/mit ‹Anzahl› Mieterhöhungen | erledigt | Oberfläche | `components/pruefbildschirm.tsx:2819` |
| Einrichtung | Einrichtung → Aus den Verträgen gelesen (Mietverträge prüfen) | Schon als Mietstufe übernommen. | erledigt | Oberfläche | `components/vertragsanpassungen.tsx:124` |
| Einrichtung | Einrichtung → Objekt anlegen | Gespeichert. Es fehlt noch eine Angabe an einem Objekt oder einer Einheit. Bitte prüfen Sie die Felder oben. | hält an | Oberfläche | `app/einrichtung/objekt/page.tsx:387` |
| Einrichtung | Einrichtung → Mietverhältnisse | Die Abrechnung braucht sie. 0,00 heißt: nichts vorausgezahlt; leer lassen, wenn Sie es nicht wissen. | zu prüfen | Oberfläche | `components/mietverhaeltnisse-erfassung.tsx:144` |
| Einrichtung | Einrichtung → Mietverhältnisse | Nicht bestätigt: ‹Angaben, durch Komma getrennt›. Bitte vergleichen Sie mit dem Vertrag. | zu prüfen | Oberfläche | `components/mietverhaeltnisse-erfassung.tsx:750` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Zahl der Einheiten im Objekt ist mindestens 1. | hält an | Server | `lib/server/eigene-abrechnung.ts:660` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Zahl der Personen im Objekt ist keine Zahl ab null mit höchstens zwei Nachkommastellen. | hält an | Server | `lib/server/eigene-abrechnung.ts:675` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Einheit gehört nicht zu diesem Objekt. | hält an | Server | `lib/server/eigene-abrechnung.ts:1212` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Nachgetragene Zeile ‹Nummer›: die Bezeichnung ist länger als 200 Zeichen. | hält an | Server | `lib/server/eigene-abrechnung.ts:1301` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Für diese Einheit ist für ‹den Nutzungszeitraum ‹Datum› bis ‹Datum› / den Zeitraum ‹Datum› bis ‹Datum›› schon eine Abrechnung übernommen[ („‹Dateiname›“)]. Ist diese hier eine berichtigte Fassung, nehmen Sie die Übernahme der alten zurück. Gehört sie zu einem anderen Mieter, tragen Sie seinen Nutzungszeitraum ein. | hält an | Server | `lib/server/eigene-abrechnung.ts:2629` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Verteilerschlüssel konnten nicht bestätigt werden. / ‹Satz vom Server› | Systemfehler | Server | `components/abrechnungspruefung.tsx:1409` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Verteilerschlüssel sind nicht bestätigt: ‹Grund vom Server› | zu prüfen | Oberfläche | `app/einrichtung/upload/abrechnung/pruefen/page.tsx:129` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | ‹Objekt›: bitte nachsehen \| ‹Satz 1› ‹Satz 2› … Die übrigen Verteilerschlüssel sind bestätigt. Ändern können Sie sie unter Objekt → Umlagepraxis. | zu prüfen | Oberfläche | `app/einrichtung/upload/abrechnung/pruefen/page.tsx:232` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Für das Objekt ist seit ‹Jahr› „‹Schlüssel›“ bestätigt, diese Abrechnung nennt einen anderen. Wählen Sie, welcher gilt. / Laut Abrechnung: ‹Text› | zu prüfen | Oberfläche | `components/abrechnungspruefung.tsx:1606` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Ihre Mietverträge nennen im Abrechnungszeitraum wechselnde Personenzahlen. Tragen Sie die Zahl aus der Abrechnung ein. | zu prüfen | Oberfläche | `components/personen-aus-vertraegen.tsx:39` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Kein Absender gelesen. Ohne ihn ist nicht zu pruefen, ob die Abrechnung von Ihnen stammt. | zu prüfen | Server | `lib/beleg/pruefung.ts:3619` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Das Ende des Abrechnungszeitraums liegt vor seinem Anfang. | zu prüfen | Server | `lib/beleg/pruefung.ts:3635` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Der gelesene Nutzungszeitraum ist unvollstaendig oder liegt nicht im Abrechnungszeitraum. Er wird nicht uebernommen. | zu prüfen | Server | `lib/beleg/pruefung.ts:3651` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Zeile ‹N› traegt keine Bezeichnung. Ohne sie ist der Betrag keiner Kostenart zuzuordnen. | zu prüfen | Server | `lib/beleg/pruefung.ts:3669` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Diese Abrechnung ist schon übernommen. | zu prüfen | Server | `lib/rueckfragen.ts:992` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Abrechnung ließ sich nicht von selbst übernehmen. | zu prüfen | Server | `lib/rueckfragen.ts:993` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Abrechnung braucht eine Durchsicht. | zu prüfen | Server | `lib/rueckfragen.ts:1075` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Abrechnung nennt als Absender "‹Absender›", Ihr Profil "‹Name im Profil›". | zu prüfen | Server | `lib/server/eigene-abrechnung.ts:473` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Schlüssel wie seit ‹Jahr› für das Objekt bestätigt | zur Kenntnis | Oberfläche | `components/abrechnungspruefung.tsx:1563` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Ihre bestätigten Mietverträge nennen zusammen ‹Personen›, im ganzen Abrechnungszeitraum. Gezählt sind nur die erfassten Einheiten. | zur Kenntnis | Oberfläche | `components/personen-aus-vertraegen.tsx:37` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Personen nennen nur Mietverträge, die Sie noch nicht bestätigt haben. Sie werden nicht gezählt. | zur Kenntnis | Oberfläche | `components/personen-aus-vertraegen.tsx:43` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Nicht gezählt, noch nicht bestätigt: Mietvertrag ‹Anschrift› / ohne lesbare Anschrift | zur Kenntnis | Oberfläche | `components/personen-aus-vertraegen.tsx:70` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Abrechnung gehört zur Einheit „‹Einheit›“. | zur Kenntnis | Server | `lib/eigene-abrechnung-zusammenfassung.ts:211` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Eine Abrechnung übernommen / ‹Anzahl› Abrechnungen übernommen \| ‹Anzahl› Kostenart/Kostenarten gespeichert. | erledigt | Oberfläche | `app/einrichtung/upload/abrechnung/pruefen/page.tsx:219` |
| Einrichtung | Einrichtung → Aus den Abrechnungen gelesen (Abrechnung prüfen) | Die Betriebskostenabrechnung[ ‹Jahr›][ für ‹Haus›, ‹Wohnung›, ‹Mieter›] summierte sich auf ‹Betrag›. / … liegt vor. [Nach ‹Betrag› Vorauszahlungen blieb ‹eine Nachzahlung von ‹Betrag› / ein Guthaben von ‹Betrag› / nichts offen›. / Es blieb ‹…›. / Vorausgezahlt wurden ‹Betrag›.] | erledigt | Server | `lib/eigene-abrechnung-zusammenfassung.ts:87` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Nicht berichtigt: Der Nutzungszeitraum braucht Anfang und Ende, oder er bleibt leer. | hält an | Oberfläche | `components/blatteckdaten.tsx:239` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Es ist keine einzige Kostenart bestätigt. | hält an | Server | `lib/praxismaengel.ts:82` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Der Verbrauchsanteil liegt außerhalb der Spanne von 50 bis 70 Prozent. Die Spanne gilt für Heizung und Warmwasser getrennt. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:36` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Diese Kostenart wurde umgelegt, ohne dass der Vertrag es vereinbart. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:38` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Die Abrechnung ist nach Ablauf der Frist erstellt worden. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:39` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Eine Prüfregel schlägt an: ‹Regel›. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:48` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Die Abrechnung verteilt geteilt: ‹Zahl› % Grundanteil, der Rest nach Verbrauch. Für einen geteilten Schlüssel gibt es hier noch keine Darstellung. Vorbelegt ist die Verteilung des Restes. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:64` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Der Schlüssel wäre „externe Abrechnung“ (vom Messdienst bereits verteilt, unverändert übernommen), aber nur ‹Anzahl› von ‹Anzahl› Abrechnungen nennen einen Betrag je Einheit. Ohne alle Beträge lässt sich nichts übernehmen. Wählen Sie einen anderen Schlüssel, dann wird automatisch verteilt. | zu prüfen | Oberfläche | `app/texte/auffaelligkeiten.ts:66` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Das Objekt hat ‹Anzahl› Einheiten, übernommen sind ‹Anzahl› Abrechnung/Abrechnungen. Je Einheit gehört eine dazu. Vollständig wird die Praxis erst mit allen. | zu prüfen | Oberfläche | `app/texte/proben.ts:35` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | ‹Dateiname›: neben „‹Sammelposition›“ steht auch „‹Einzelposten›“. Steckt dieser Betrag in der Summe schon drin, legen Sie ihn zweimal um. Sind es getrennte Beträge, ist alles richtig. | zu prüfen | Oberfläche | `app/texte/proben.ts:53` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | noch nicht geprüft | zu prüfen | Oberfläche | `components/blatteckdaten.tsx:124` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Nicht in die Verteilerschlüssel übernommen: ‹Kostenart› (ohne Einheit/doppelt mit anderem Schlüssel), …. | zu prüfen | Oberfläche | `components/blatteckdaten.tsx:308` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | So sind die Werte gespeichert. Kostenart und Schlüssel berichtigen Sie unten in der Praxis. | zur Kenntnis | Oberfläche | `components/blatteckdaten.tsx:80` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | für das ganze Objekt/kein Betrag/Anteil der Einheit, gesamt ‹Betrag› | zur Kenntnis | Oberfläche | `components/blatteckdaten.tsx:146` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Für ‹Kostenarten› bleibt der bestätigte Verteilerschlüssel des Objekts stehen; ändern können Sie ihn unten. | zur Kenntnis | Oberfläche | `components/blatteckdaten.tsx:312` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Laut Abrechnung: ‹Text› | zur Kenntnis | Oberfläche | `components/blatteckdaten.tsx:460` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Berichtigt \| ‹Satz zur Berichtigung der übernommenen Abrechnung› | erledigt | Oberfläche | `app/einrichtung/upload/abrechnung/umlage/page.tsx:135` |
| Einrichtung | Einrichtung → Umlagepraxis bestätigen | Im Objekt gilt jetzt für ‹Kostenart› „‹Schlüssel›“ statt „‹Schlüssel›“, …. | erledigt | Oberfläche | `components/blatteckdaten.tsx:304` |
| Einrichtung | Einrichtung → Angaben prüfen (Abschluss) | Es gibt noch kein Profil. Der Schritt Profil kommt vor dem Abschluss. | hält an | Server | `lib/server/profil.ts:565` |
| Einrichtung | Einrichtung → Angaben prüfen (Abschluss) | beginnt nach heute | zu prüfen | Oberfläche | `app/einrichtung/abschluss/ansehen.ts:122` |
| Einrichtung | Einrichtung → Angaben prüfen (Abschluss) | keine Vorauszahlung | zu prüfen | Oberfläche | `app/einrichtung/abschluss/ansehen.ts:131` |
| Einrichtung | Einrichtung → Angaben prüfen (Abschluss) | ‹Kaltmiete / Vorauszahlung / Personenzahl [und …]› hat / haben mehrere Stufen und wird / werden im Schritt „Mieter“ geändert. [Verweis: Zum Schritt „Mieter“] | zur Kenntnis | Oberfläche | `components/aenderungskarte.tsx:149` |
| Einrichtung | Einrichtung → Bis später | Sie können dieses Fenster jetzt schließen. Wenn Sie sich das nächste Mal anmelden, geht es genau dort weiter, wo Sie aufgehört haben. | zur Kenntnis | Oberfläche | `app/einrichtung/spaeter/page.tsx:70` |
| Einrichtung | Einrichtung → Angekommen | Was Ihrer ersten Abrechnung noch fehlt, steht auf Ihrer Übersicht. | zur Kenntnis | Oberfläche | `components/willkommen.tsx:222` |
| Einrichtung | Einrichtung → Angekommen | Die Software hat jetzt alles, was sie für Ihre erste Abrechnung braucht. | erledigt | Oberfläche | `components/willkommen.tsx:223` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Satz des Servers zur Position, beginnt mit „Position ‹Nr›:“› | hält an | Server | `components/rechnungsmaske.tsx:1468` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Am Objekt ist für dieses Dokument nichts zu berichtigen. | hält an | Server | `lib/anschrift.ts:1133` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Position ‹Nr.›: die Rückfrage zu „‹Kostenart›“ ist nicht beantwortet. Umlagefähig oder nicht umlagefähig? | hält an | Server | `lib/klaerung.ts:69` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Position ‹Nr.›: die Antwort lautet „umlagefähig“, der Verteilerschlüssel ist aber „nicht umlagefähig“. Beides zugleich geht nicht. | hält an | Server | `lib/klaerung.ts:79` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Die Angabe auf dem Dokument ist zu lang, um sie am Objekt einzutragen. | hält an | Server | `lib/server/anschrift-berichtigen.ts:100` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Es ist keine Kostenposition angegeben. Ein Beleg ohne Positionen ist nicht abrechenbar. | hält an | Server | `lib/server/bestaetigen.ts:148` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Position ‹Nr›: Beträge je Einheit gibt es nur bei externer Abrechnung. | hält an | Server | `lib/server/bestaetigen.ts:176` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Dieser Beleg liegt noch im Eingang. Ordnen Sie ihn einem Objekt zu, bevor Sie ihn bestätigen. | hält an | Server | `lib/server/bestaetigen.ts:361` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Ohne ein gewähltes Mietverhältnis wird keine Miete geändert. | hält an | Server | `lib/server/mietanpassung.ts:1450` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Nicht alle Zeilen erfasst / Die erfassten Zeilen ergeben ‹Betrag›, die Rechnung nennt ‹Betrag›. Es fehlen ‹Betrag›. Auch Zeilen, die nicht umgelegt werden, gehören erfasst, mit dem Schlüssel „nicht umlagefähig“. | zu prüfen | Oberfläche | `app/texte/zeilenluecke.ts:24` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Die umlagefähigen Zeilen ergeben nicht die Zwischensumme / Zusammen ‹Betrag›, die Abrechnung nennt ‹Betrag›.[ Eine Zeile hat keinen Betrag./ ‹Anzahl› Zeilen haben keinen Betrag.] | zu prüfen | Oberfläche | `app/texte/zwischensumme.ts:20` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Laut Schreiben bisher ‹Betrag›, gespeichert ‹Betrag› — das weicht um ‹Betrag› ab. Verlesen, veraltet oder das falsche Mietverhältnis. | zu prüfen | Oberfläche | `components/anpassungspruefung.tsx:88` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Satz des Servers zur erkannten Anschrift› [Knopf: ‹Objekt› wählen] | zu prüfen | Server | `components/rechnungsmaske.tsx:982` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Noch offen: ‹eine gelesene Angabe ansehen / ‹Anzahl› gelesene Angaben ansehen›, ‹Objekt auswählen / Von wem die Rechnung stammt / Rechnungsdatum / Gesamtbetrag der Rechnung / Mindestens eine Kostenart / Position ‹Nr›: Kostenart auswählen / Position ‹Nr›: Rückfrage beantworten / Position ‹Nr›: Einheit nennen›. | zu prüfen | Oberfläche | `components/rechnungsmaske.tsx:1769` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Das Modell merkt an: ‹Anmerkung des Textmodells› | zu prüfen | Server | `lib/beleg/pruefung.ts:3150` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Nur bei Eigentumswohnungen. Tragen Sie den Betrag aus der Spalte „Ihr Anteil“ der Hausgeldabrechnung ein, nicht den Betrag für das ganze Haus. Verteilt wird er nur auf Ihre eigenen Wohnungen, nach deren Miteigentumsanteilen. | zu prüfen | Oberfläche | `lib/katalog.ts:50` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Kassenzeichen laut Bescheid: ‹Kassenzeichen›. Es zählt nicht als Rechnungsnummer. | zur Kenntnis | Oberfläche | `app/texte/doppelverdacht.ts:61` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Das Schreiben nennt keinen bisherigen Betrag — kein Vergleich möglich. | zur Kenntnis | Oberfläche | `components/anpassungspruefung.tsx:85` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Laut Schreiben bisher ‹Betrag› — stimmt mit der gespeicherten Kaltmiete überein. | zur Kenntnis | Oberfläche | `components/anpassungspruefung.tsx:87` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Objekt›. ‹Satz vom Server› Die Miete gilt dort schon so. Anwenden ändert nur etwas mit einem anderen Datum oder Betrag. | zur Kenntnis | Server | `components/anpassungspruefung.tsx:384` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Anzahl› ähnliche Belege liegen schon vor: Zu diesem Objekt liegen schon Belege, die wie diese Rechnung aussehen. Bitte sehen Sie nach, ob alle gemeint sind. [Liste: Absender · Datum · Betrag – Ansehen] [Knopf: Diese Rechnung entfernen] | zur Kenntnis | Oberfläche | `components/doppelverdacht-hinweis.tsx:67` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Freiwillig. Die Abrechnung legt die Verteilerschlüssel gesammelt zur Durchsicht vor. | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1138` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Ergibt sich aus den Beträgen je Einheit. | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1244` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Weicht von der bestätigten Praxis ab (‹Schlüssel›). Das ist erlaubt und ändert die Praxis nicht; gerechnet wird mit dem, was hier steht. | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1370` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Entwurf nicht wiederhergestellt: Ihr Entwurf vom ‹Datum› ließ sich nicht wiederherstellen. Das Formular zeigt, was an der Rechnung steht. | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1538` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Summen laut Abrechnung [und ggf. Satz aus app/texte/zwischensumme] mit Liste der Zwischensummen ‹Bezeichnung / Abschnitt / Zwischensumme› und „Gesamt“ | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1593` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Ihr Entwurf vom ‹Datum›, ‹Uhrzeit› Uhr. | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1777` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Wortlaut der Zeile / Kostenart / Position ‹Nr›› · nicht umlegbar laut Abrechnung[ („‹Abschnitt›“)] [Knopf: Ansehen] | zur Kenntnis | Oberfläche | `components/rechnungsmaske.tsx:1812` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Seit wann genau, sagt das Schreiben nicht. | zur Kenntnis | Server | `lib/mietanpassung.ts:914` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Dieser Beleg ist entfernt worden, während er gelesen wurde. | zur Kenntnis | Server | `lib/server/belege.ts:543` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Archiviert: Das Schreiben steht unter seinem Objekt im Archiv, als von Ihnen archiviert. Eine Mietstufe ist daraus nicht geworden. | erledigt | Oberfläche | `components/anpassungspruefung.tsx:223` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | ‹Kostenart› gewählt. / ‹Kostenart› entfernt. | erledigt | Oberfläche | `components/kostenartwahl.tsx:139` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Gespeichert: Als Entwurf gespeichert. In die Abrechnung geht die Rechnung erst, wenn sie als geprüft gespeichert ist. [Verweis: Zu den Rechnungen / Weitere offene Rechnungen] | erledigt | Oberfläche | `components/rechnungsmaske.tsx:773` |
| Belege/Rechnungen | Dokumente → Rechnung oder Mieterhöhungsschreiben prüfen | Gespeichert: Gespeichert und als geprüft markiert. Die Rechnung geht in die Abrechnung ein. [Verweis: Zu den Rechnungen / Weitere offene Rechnungen] | erledigt | Oberfläche | `components/rechnungsmaske.tsx:796` |
| Belege/Rechnungen | Dokumente → Alle Rechnungen abarbeiten | ‹Postleitzahl/Ort› auf der Rechnung „‹gelesen›“, am Objekt „‹bestand›“. (je abweichendem Merkmal ein Satz) Am Objekt berichtigen | zu prüfen | Oberfläche | `components/anschrift-berichtigen.tsx:74` |
| Belege/Rechnungen | Dokumente → Alle Rechnungen abarbeiten | Sieht aus wie ein Beleg, der schon vorliegt. Beim Prüfen sehen Sie, welcher. | zur Kenntnis | Oberfläche | `app/(anwendung)/belege/pruefen/page.tsx:200` |
| Belege/Rechnungen | Dokumente → Alle Rechnungen abarbeiten | geprüft | erledigt | Oberfläche | `app/(anwendung)/belege/pruefen/page.tsx:376` |
| Belege/Rechnungen | Dokumente (Liste) | Die Angabe zur Zahlung passt nicht. | hält an | Server | `lib/server/belegzahlung.ts:122` |
| Belege/Rechnungen | Dokumente (Liste) | zu erfassen | zu prüfen | Oberfläche | `app/(anwendung)/dokumente/page.tsx:105` |
| Belege/Rechnungen | Dokumente (Liste) | zu prüfen | zu prüfen | Oberfläche | `app/(anwendung)/dokumente/page.tsx:137` |
| Belege/Rechnungen | Dokumente (Liste) | ‹Anzahl› nicht übernommen | zu prüfen | Oberfläche | `app/(anwendung)/dokumente/page.tsx:515` |
| Belege/Rechnungen | Dokumente (Liste) | gelesen / abgelegt / früherer Vertrag / im Archiv | zur Kenntnis | Oberfläche | `app/(anwendung)/dokumente/page.tsx:138` |
| Belege/Rechnungen | Dokumente (Liste) | Freigegebene Abrechnung bleibt, wie sie ist: ‹Sätze aus app/texte/freigegebene-fassungen› | zur Kenntnis | Oberfläche | `app/(anwendung)/dokumente/page.tsx:455` |
| Belege/Rechnungen | Dokumente (Liste) | Nichts weiter gelesen. | zur Kenntnis | Oberfläche | `components/archivliste.tsx:93` |
| Belege/Rechnungen | Dokumente (Liste) | Von Ihnen archiviert. | zur Kenntnis | Server | `lib/server/archiv.ts:143` |
| Belege/Rechnungen | Dokumente (Liste) | Von der Software eingeordnet, nicht von Ihnen geprüft: ‹Grund: gilt vor Beginn des heutigen Mietverhältnisses / gehört zu einem früheren Vertrag / Miete ist schon so erfasst / Beträge in DM / die Anschrift gehört zu keinem Ihrer Objekte›. | zur Kenntnis | Server | `lib/server/archiv.ts:145` |
| Belege/Rechnungen | Dokumente (Liste) | Zurückgeholt: ‹Name› ist zurückgeholt und wieder offen. Die Software ordnet es nicht mehr von selbst ein.[ Haben Sie beim Markieren als früherer Vertrag einen Auszug angegeben, geben Sie ihn bei der Übernahme wieder an: er steht nicht am Dokument.] | erledigt | Oberfläche | `components/archivliste.tsx:60` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Dieses Dokument entfernen?/Diese Rechnung entfernen? Nur die Datei wird entfernt. Das Mietverhältnis, das daraus übernommen wurde, bleibt bestehen. [Knöpfe:] Wirklich entfernen / Doch nicht | hält an | Oberfläche | `components/dokument-entfernen.tsx:47` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Diese Rechnung entfernen? Die Rechnung und ihre Kostenpositionen werden entfernt. In Abrechnungen, die noch Entwurf sind, fehlen sie danach. [Knöpfe:] Wirklich entfernen / Doch nicht | hält an | Oberfläche | `components/dokument-entfernen.tsx:53` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Dieses Dokument entfernen? Die Datei und was daraus übernommen wurde, werden entfernt. Das lässt sich nicht rückgängig machen. [Knöpfe:] Wirklich entfernen / Doch nicht | hält an | Oberfläche | `components/dokument-entfernen.tsx:55` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Der Name darf höchstens 120 Zeichen lang sein. | hält an | Server | `lib/beleg/benennung.ts:397` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Diese Abrechnung spricht keine Änderung der Vorauszahlung aus. | hält an | Server | `lib/server/vorauszahlungsaenderung.ts:304` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Dieses Mietverhältnis ist nicht das der Abrechnung. | hält an | Server | `lib/server/vorauszahlungsaenderung.ts:323` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Die Abrechnung nennt nicht, ab wann. Geben Sie den Tag an. | hält an | Server | `lib/server/vorauszahlungsaenderung.ts:336` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Eine Probe geht / ‹Anzahl› Proben gehen nicht auf. Der häufigste Grund ist eine ausgelassene Einheit — vergleichen Sie die Einheiten auf dem Dokument mit Ihren. | zu prüfen | Oberfläche | `components/paketpruefung.tsx:155` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Heizungsart aus dem Dokument übernehmen? Auf dem Dokument steht „‹Fundstelle›“. Soll die Heizungsart von ‹Objekt› auf „‹Heizungsart›“ gesetzt werden? Eingetragen wird nur, was Sie hier bestätigen. [Knöpfe: Übernehmen, Nicht übernehmen] | zu prüfen | Oberfläche | `components/paketpruefung.tsx:195` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Kein Messdienst gelesen. | zu prüfen | Server | `lib/beleg/pruefung.ts:1491` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Keine einzige Zeile je Einheit gelesen. Die verteilten Betraege sind der Zweck dieses Dokuments. | zu prüfen | Server | `lib/beleg/pruefung.ts:1513` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Zeile ‹N› ist unvollstaendig: ‹Einheit / (keine Einheit)› / ‹Kostenart / (keine Kostenart)› / ‹Betrag / (kein Betrag)›. | zu prüfen | Server | `lib/beleg/pruefung.ts:1523` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Fuer "‹Kostenart›" summieren sich die Einzelbetraege auf ‹Betrag›, auf dem Blatt stehen dazu aber keine Gesamtkosten. Die Summe ist damit nicht zu pruefen. | zu prüfen | Server | `lib/beleg/pruefung.ts:1585` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Als CO2-Anteil des Vermieters / des Mieters stehen ‹Betrag› da, mehr als die Heiz- und Warmwasserkosten dieser Einheit (‹Betrag›). Das ist vermutlich der Wert der ganzen Liegenschaft; als Anteil der Einheit wird er nicht gefuehrt. | zu prüfen | Server | `lib/beleg/pruefung.ts:1619` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Daraus entstanden: das Mietverhältnis von ‹Mieter›[ ab dem ‹Datum›] in ‹Objekt›. Was dort heute steht, gilt. [Verweis: Zum Mietverhältnis] | zur Kenntnis | Oberfläche | `app/(anwendung)/dokumente/[id]/page.tsx:180` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Die Kostenarten und Schlüssel stehen in der Umlagepraxis von ‹Objekt›. [Verweis: Zur Umlagepraxis] | zur Kenntnis | Oberfläche | `app/(anwendung)/dokumente/[id]/page.tsx:186` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Ändert sich mit der Art, was gelesen wird, liest die Software das Dokument neu. Bei mehreren Seiten kann das eine Minute dauern. | zur Kenntnis | Oberfläche | `components/artwahl.tsx:89` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Dateien dieses Dokuments – Diese ‹Anzahl› Dateien wurden als ein Dokument gelesen. Was nicht dazugehört, spalten Sie als eigenes Dokument ab oder entfernen es. Danach wird neu gelesen. | zur Kenntnis | Oberfläche | `components/dokument-dateien.tsx:228` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Ohne die erste Datei steht die übrige / stehen die übrigen danach für sich und wird / werden neu gelesen. (und an der Datei: „, steht danach für sich“) | zur Kenntnis | Oberfläche | `components/dokument-dateien.tsx:281` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Vorschlag nach der Regel: „‹Name›“ | zur Kenntnis | Oberfläche | `components/dokumentname.tsx:84` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Kostenart der Zeile ‹Nr› / Betrag der Zeile ‹Nr› (Beschriftung der Zeile) | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:68` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | position.‹Nr›.umlageschluessel: ‹Verteilungscode oder Wortlaut der Überschrift› [Zeile in der Liste der Angaben] | zur Kenntnis | Server | `components/feldabgleich.tsx:69` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Gelesen war ‹Wert›, von Ihnen berichtigt. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:89` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Nicht gelesen, von Ihnen ergänzt. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:91` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Gelesen war ‹Wert›, nicht übernommen. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:96` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Gelesen war ‹Wert›, von Ihnen gelöscht. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:97` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Gelesen und übernommen – Alles so übernommen, wie es gelesen wurde. / ‹Anzahl› Angabe/Angaben bei der Übernahme geändert, der Rest so, wie gelesen. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:248` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Nicht ‹im Mietvertrag / im Dokument› gefunden: ‹Angabe›, ‹Angabe›, …. | zur Kenntnis | Oberfläche | `components/feldabgleich.tsx:311` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Abrechnung einer Einheit | zur Kenntnis | Oberfläche | `components/paketpruefung.tsx:38` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | kein Gesamtbetrag genannt | zur Kenntnis | Oberfläche | `components/paketpruefung.tsx:58` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Der CO2-Kostenanteil wird angezeigt, aber noch nicht von den Kosten abgezogen. | zur Kenntnis | Oberfläche | `components/paketpruefung.tsx:141` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | ‹Name›. Konfidenz des Lesens ‹Zahl› von 100 Punkten. | zur Kenntnis | Oberfläche | `components/paketpruefung.tsx:237` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | In der Einheit dieser Abrechnung läuft im Abrechnungszeitraum nicht genau ein Mietverhältnis. | zur Kenntnis | Server | `lib/server/vorauszahlungsaenderung.ts:111` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | geht auf | erledigt | Oberfläche | `components/paketpruefung.tsx:60` |
| Belege/Rechnungen | Dokumente → Dokument öffnen | Heizungsart am Objekt passt zum Dokument: ‹Heizungsart› | erledigt | Oberfläche | `components/paketpruefung.tsx:215` |
| Abrechnung | Abrechnung → Übersicht einer Abrechnung | Die Verteilung je Mieter zeigt der Schritt „Bestätigen“, die Abrechnungen an die Mieter entstehen im Schritt „Abschluss“. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/page.tsx:126` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Wohin soll die Abrechnung an ‹Mietverhältnis› gehen, nachdem die Mieter ausgezogen sind? Die Anschrift gilt für alle Mieter dieses Mietverhältnisses. (Felder: Straße und Hausnummer, PLZ und Ort) | hält an | Oberfläche | `components/abrechnung-an-mieter.tsx:447` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Die früheste Vorauszahlung für die Wohnung ‹Bezeichnung› gilt erst ab ‹Datum›, das Mietverhältnis beginnt aber am ‹Datum›. Für die Zeit dazwischen ist kein Betrag bekannt. | hält an | Server | `lib/abrechnung/abrechnung.ts:346` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Diese Zeichen lassen sich nicht drucken: ‹Zeichen›. Ändern Sie die Angabe, in der sie stehen. | hält an | Server | `lib/ausgang/angaben.ts:245` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Das Dokument hat sich seit dem Öffnen geändert. Gespeichert wurde nichts. Bitte sehen Sie es noch einmal an. | hält an | Server | `lib/server/ausgang.ts:466` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Der Tag des Versands liegt in der Zukunft. / Der Tag des Versands liegt vor der Freigabe. | hält an | Server | `lib/server/ausgang.ts:550` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Für ‹eine Einheit / Anzahl Einheiten› konnte nicht gerechnet werden. Der Sollbetrag wäre zu niedrig.  ‹Bezeichnung›: ‹Satz des Rechenkerns› | hält an | Server | `lib/server/einnahmen.ts:389` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Die Anschrift ist zu lang. | hält an | Server | `lib/server/mieter.ts:190` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Bestätigung überholt — Bestätigt wurden am ‹Datum› ‹Betrag›. Heute stehen ‹Betrag› da. Prüfen Sie erneut. | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:326` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Vor der Freigabe nachsehen — Der Abrechnungszeitraum läuft noch. Rechnungen, die bis zu seinem Ende kommen, fehlen. / Die Frist für den Versand ist abgelaufen. / ‹Anzahl› Kostenart/Kostenarten ohne Rechnung, nicht als „keine Kosten“ bestätigt. / ‹Anzahl› Mietverhältnis/Mietverhältnisse nicht bestätigt. / ‹Sätze vom Server zur Abrechnung› (Knopf: Zum Schritt Prüfen) | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:376` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Entwurf vom ‹Datum›, nicht freigegeben[; es gilt Fassung ‹Nr›] | zu prüfen | Oberfläche | `components/abrechnung-an-mieter.tsx:247` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Fassung ‹Nr›, freigegeben am ‹Datum›, Versand nicht eingetragen | zu prüfen | Oberfläche | `components/abrechnung-an-mieter.tsx:251` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | noch nicht erzeugt | zu prüfen | Oberfläche | `components/abrechnung-an-mieter.tsx:252` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Haben Sie die Abrechnung vom ‹Datum› schon verschickt? — Fassung ‹Nr› ist freigegeben, ihr Versand ist nicht eingetragen. War sie schon beim Mieter, nennt die neue Fassung sie als ersetzt. (Knöpfe: Ja, Versand eintragen / Nein) | zu prüfen | Server | `components/abrechnung-an-mieter.tsx:379` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Beispielrechnung — Die Abrechnungen zeigen die Zahlen des Referenzfalls aus dem Backend, nicht Ihre. Die Form ist die, in der Ihre Abrechnung später erscheint. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:535` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | ‹Anzahl› von ‹Anzahl› freigegeben, ‹Anzahl› verschickt[, ‹Anzahl› Entwurf/Entwürfe offen] — Je Mietverhältnis: erzeugen, ansehen, freigeben, verschicken und den Versand hier eintragen. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx:555` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Gespeichert. Das Mietverhältnis hat kein Ende; die Wahl gilt erst, wenn eines eingetragen ist. | zur Kenntnis | Oberfläche | `components/abrechnung-an-mieter.tsx:505` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Fassung ‹Nr›, abgelöst[, verschickt am ‹Datum›] | zur Kenntnis | Oberfläche | `components/abrechnung-an-mieter.tsx:522` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Dieses Dokument ist schon freigegeben. Korrigiert wird über einen neuen Entwurf. | zur Kenntnis | Server | `lib/server/ausgang.ts:463` |
| Abrechnung | Abrechnung → Schritt Abschluss („Bereit zum Versand?“) | Fassung ‹Nr›, verschickt am ‹Datum› per Post / per E-Mail / persönlich übergeben | erledigt | Oberfläche | `components/abrechnung-an-mieter.tsx:249` |
| Abrechnung | Abrechnung → Schritt „Passt das Ergebnis?“ | Zu diesem Mietverhältnis gibt es in dieser Abrechnung kein Ergebnis. | hält an | Server | `lib/server/schnappschuss.ts:676` |
| Abrechnung | Abrechnung → Schritt „Passt das Ergebnis?“ | ‹Anzahl› von ‹Anzahl› noch nicht freigegeben. Sie können weitergehen; im Abschluss geben Sie die Abrechnung am PDF frei. | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:337` |
| Abrechnung | Abrechnung → Schritt „Passt das Ergebnis?“ | Keine Kostenzeilen. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:77` |
| Abrechnung | Abrechnung → Schritt „Passt das Ergebnis?“ | Beispielrechnung — Der Rechenkern ist noch nicht angebunden. Die Zahlen stammen aus dem Referenzfall des Backends: ein real verwaltetes Objekt mit drei Einheiten, Wirtschaftsjahr ‹von› – ‹bis›, jeder Anteil von Hand nachgerechnet. Sie gehören nicht zu Ihren Objekten; die Form ist die, in der Ihre Zahlen später erscheinen. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:286` |
| Abrechnung | Abrechnung → Schritt „Passt das Ergebnis?“ | alle freigegeben, bereit für den Abschluss | erledigt | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx:335` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Bei ‹Anzahl› Mietverhältnis/Mietverhältnissen fehlt, was gezahlt wurde. Die Abrechnung hält an, bis es eingetragen ist: als Betrag oder mit „Vollständig gezahlt“. | hält an | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:643` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Mindestens eine dieser Kostenzeilen gibt es bei diesem Objekt nicht. Durchgesehen wurde nichts. | hält an | Server | `lib/server/bestaetigen.ts:1374` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Die eingegangene Summe ist eine ganze Zahl in Cent und nicht negativ. | hält an | Server | `lib/server/pruefung.ts:761` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Zeile ‹Nummer›: das Objekt hat mehrere Einheiten mit Gewerbe. Welche verursacht den Abzug? | hält an | Server | `lib/server/vorwegabzug.ts:137` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Aufteilung nach Fläche ist der letzte Weg — Sie gilt nur, wenn eine getrennte Erfassung — eigene Rechnung, Zwischenzähler, Angabe eines Dritten — nicht möglich ist. Ob das so war, wissen nur Sie. | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:499` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Sind alle Anteile dieser Kostenposition umlagefähig? [aufgeklappt: ‹Text der Kostenart›[ (‹Rechtsgrundlage›)] Fachwissen, nicht anwaltlich geprüft.] | zu prüfen | Oberfläche | `components/positionstabelle.tsx:219` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Noch kein Vorwegabzug eingetragen. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:416` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Dann tragen Sie den Betrag selbst. Beim Rest dieser Kostenart zählt die Einheit trotzdem nicht mit. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:484` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Zuletzt gespeichert am ‹Datum›. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:522` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Gespeichert wird die ganze Liste. Eine entfernte Zeile ist nach dem Speichern weg; so nehmen Sie einen Abzug zurück. | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:529` |
| Abrechnung | Abrechnung → Schritt „Stimmen die Kosten?“ | Alle übernommenen Verteilerschlüssel sind durchgesehen (‹Anzahl›). | erledigt | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx:350` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Dieses Objekt gibt es nicht mehr. | hält an | Oberfläche | `app/texte/serverhindernisse.ts:28` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Wasser wird nach Verbrauch verteilt, aber für eine Einheit fehlt/‹Anzahl› Einheiten fehlt die abgelesene Menge. Tragen Sie die Kubikmeter je Einheit ein, 0 für keinen Verbrauch. | hält an | Oberfläche | `app/texte/serverhindernisse.ts:71` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ‹Satz des Hindernisses (app/texte/serverhindernisse)› mit Weg: Miteigentumsanteil(e) eintragen / Zum Objekt / Zu den Mietverhältnissen / Rechnung hochladen / Rechnung von ‹Lieferant› öffnen / Rechnung öffnen / Mahnung öffnen / Abschlag öffnen / Wassermengen eintragen / Vertrag bestätigen + Vertrag ansehen / Schlüssel stimmt / Abzug entfernen / Nicht umlegen + Umlegen / Ja, vollständig gezahlt + Nein, Betrag eintragen | hält an | Oberfläche | `components/hinderniswege.tsx:98` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Den Vorwegabzug von ‹Betrag› entfernen? (Knöpfe: Ja, entfernen / Doch nicht) | hält an | Oberfläche | `components/hinderniswege.tsx:415` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ${was} verweisen auf Wohnungen, die es in diesem Objekt nicht gibt: ‹Wohnungen›. Wurde eine Wohnung geloescht und neu angelegt, muss die Angabe neu zugeordnet werden. | hält an | Server | `lib/abrechnung/umlage.ts:108` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Diese Kostenzeile wird nicht auf die Mieter verteilt. Hier ist nichts zu bestätigen. / Diese Kostenart ist nicht als nie umlagefähig eingestuft. Hier ist nichts zu bestätigen. | hält an | Server | `lib/server/bestaetigen.ts:1274` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Zu diesem Tag gibt es für dieses Mietverhältnis schon eine Anpassung. | hält an | Server | `lib/server/betragsherkunft.ts:339` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Für diesen Tag ist schon eine Personenzahl eingetragen. | hält an | Server | `lib/server/personenzahl.ts:96` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Abrechnungszeitraum, läuft noch | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:255` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Frist für den Versand: abgelaufen | zu prüfen | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:267` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | ‹Anzahl› Frage/Fragen zu den Kosten (Knopf: Durchgehen). Seit 2026-11-10 ein Satz für alle Fragen: Kostenarten ohne geprüfte Rechnung, Wann bezahlt?, abweichende Vorauszahlungen. Beim Laden: Fragen zu den Kosten werden geladen … | zu prüfen | Oberfläche | `components/kostenfragen.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | Alle Fragen zu den Kosten beantwortet (nach dem Durchgang) / Keine Fragen zu den Kosten / ‹Anzahl› Frage/Fragen für später mit den Namen darunter (Uhr; Knopf: Jetzt beantworten); darunter ‹Anzahl› hochgeladene Rechnung/Rechnungen noch prüfen (Knopf: Prüfen) | erledigt | Oberfläche | `components/kostenfragen.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | Durchgang: Gab es ‹Jahr› Kosten dafür? (Info: Warum diese Frage? – womit verglichen wurde); Stimmt die eingetragene Vorauszahlung? (Ändern / Eingetragene behalten); Wann wurde sie bezahlt? (Liste: Monat wählen, im Grenzmonat Feld „Tag der Zahlung“; Knopf: Eintragen); Zurück zur vorigen Frage; Durchgegangen: ‹Anzahl› gab es nicht, hochgeladen, Zahlung/Zahlungen eingetragen, Vorauszahlung/Vorauszahlungen behalten, für später | zu prüfen | Oberfläche | `components/kostenfragen.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | Klappzeilen: Alle Kosten ansehen · umlagefähig ‹Betrag› EUR; Zahlungen des Mietverhältnisses / der ‹Anzahl› Mietverhältnisse · offen / Abweichung / vollständig | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten), Liste der Kosten | Info an der Kostenart: Sind alle Anteile dieser Kostenposition umlagefähig? (bis 2026-11-09 ein Knopf in der Zeile) | zur Kenntnis | Oberfläche | `components/positionstabelle.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | 1 Rechnung / ‹Anzahl› Rechnungen: Wann bezahlt? — je Rechnung ‹Lieferant› · ‹Datum› · ‹Betrag› mit Monatswahl, im Grenzmonat „Tag der Zahlung“ (Info: Warum diese Frage zu ‹Lieferant›?; Knopf: Eintragen im Durchgang). Bis 2026-11-09 unter „Zur Kenntnis“ in Prüfen | zu prüfen | Oberfläche | `components/wann-bezahlt.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | Gab es ‹Jahr› Kosten dafür? (Antwortflächen: Ja – Rechnung hochladen, sie liegt danach unter „Dokumente“ / Nein – Gab es nicht, die Kostenart fehlt mit Absicht / Später entscheiden) | zu prüfen | Oberfläche | `components/kostenfragen.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Zur Kenntnis (bis 2026-10-12 „Gut zu wissen“, #987): ‹Satz vom Server zur Abrechnung, z. B. ungeprüfte Rechnungen, Wassermengen, nicht übernommene alte Abrechnung› (mit Verweisen „Rechnung öffnen“, „Wassermengen ändern“, „Abrechnung übernehmen“) | zur Kenntnis | Server | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:205` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ‹Lieferant oder „Rechnung“› · ‹Datum› · ‹Betrag› (Verweis: Rechnung öffnen) | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:220` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ‹Kostenart› (‹Betrag›, ‹von› – ‹bis›) geht nicht in die Abrechnung ein: dieselben Kosten trägt schon die Messdienstabrechnung. (Verweis: Rechnung öffnen) | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:238` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Frist für den Versand: noch ‹Anzahl› Tage | zur Kenntnis | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:267` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Eingetragener Vorwegabzug: ‹Betrag› | zur Kenntnis | Oberfläche | `components/hinderniswege.tsx:403` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ‹Einheit›, ‹Mieter› · Vorauszahlungen laut Vertrag: ‹Betrag› (‹von› bis ‹bis›) | zur Kenntnis | Oberfläche | `components/hinderniswege.tsx:628` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Alle Vorauszahlungen vom ‹von› bis ‹bis› zusammen. / Alle Vorauszahlungen im Abrechnungszeitraum zusammen. | zur Kenntnis | Oberfläche | `components/hinderniswege.tsx:668` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Für dieses Objekt liegt eine alte Abrechnung, die noch nicht übernommen ist. Ohne sie werden die Verteilerschlüssel nicht mit dem Vorjahr verglichen. | zur Kenntnis | Server | `lib/server/abrechnung.ts:199` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | ‹Anzahl› Rechnungen gehören vermutlich in diesen Zeitraum und sind noch nicht geprüft. Sie sind in dieser Abrechnung nicht enthalten. | zur Kenntnis | Server | `lib/server/abrechnung.ts:223` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Heizkosten können doppelt zählen: die Messdienstabrechnung deckt den Zeitraum der Heizkosten aus der Hausgeldabrechnung nur teilweise. Bitte prüfen. | zur Kenntnis | Server | `lib/server/abrechnung.ts:879` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Aufgeteilt nach Tagen: In ‹Einheit› hat im Abrechnungszeitraum der Mieter gewechselt. Die Wassermenge von ‹x› m³ gilt für das ganze Jahr, deshalb wird ihr Anteil nach Tagen auf die Mieter aufgeteilt. Haben Sie beim Wechsel abgelesen, tragen Sie die Menge je Mieter ein. | zur Kenntnis | Server | `lib/server/abrechnung.ts:1276` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | Die Wasserzähler der Einheiten ergeben zusammen ‹x› m³, der Hauptzähler zeigt ‹y› m³. Das weicht um mehr als 20 % ab. Verteilt wird die ganze Rechnung im Verhältnis der Einheiten. Bitte prüfen Sie die Ablesung. Bei einer großen Abweichung kann es sein, dass Sie die Differenz nicht auf die Mieter umlegen dürfen. | zur Kenntnis | Server | `lib/server/abrechnung.ts:1296` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | ‹Anzahl› Kostenart gab / Kostenarten gab es nicht (Knöpfe: Ändern/Zuklappen, Zurücknehmen) | erledigt | Oberfläche | `components/kostenfragen.tsx` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Grundlage?“ (Prüfen) | alles geprüft | erledigt | Oberfläche | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx:416` |
| Abrechnung | Abrechnung → Schritt „Stimmt die Kosten?“ (Kosten) | Durchgegangen — ‹Anzahl› gab es nicht, ‹Anzahl› hochgeladen, ‹Anzahl› für später. (Knopf: Fertig) | erledigt | Oberfläche | `components/kostenfragen.tsx` |
| Finanzen | Finanzen (Übersicht) | wie erwartet/‹Betrag› unter Soll/‹Betrag› über Soll | zu prüfen | Oberfläche | `components/finanzen-ansicht.tsx:171` |
| Finanzen | Finanzen (Übersicht) | Beträge in EUR, für das Wirtschaftsjahr ‹Jahr›. Zins und Tilgung sind aus Restschuld, Rate und Sollzins gerechnet. | zur Kenntnis | Oberfläche | `app/(anwendung)/finanzen/page.tsx:222` |
| Finanzen | Finanzen (Übersicht) | Rendite unvollständig/Rendite noch nicht berechenbar: Für ‹Objekt› ist kein Kaufpreis erfasst. Mit Kaufpreis erscheinen hier Brutto-, Netto- und Eigenkapitalrendite./Für ‹Anzahl› Objekte ist kein Kaufpreis erfasst. Mit Kaufpreis erscheinen hier Brutto-, Netto- und Eigenkapitalrendite. | zur Kenntnis | Oberfläche | `components/finanzen-ansicht.tsx:266` |
| Finanzen | Finanzen → Objekt | Darlehen ‹Nummer›: Der Zinssatz liegt zwischen 0 und 100 Prozent. | hält an | Server | `lib/server/finanzen.ts:344` |
| Finanzen | Finanzen → Objekt | Zu den Kosten dieses Objekts: ‹Sätze vom Server› | zur Kenntnis | Server | `app/(anwendung)/finanzen/[id]/page.tsx:169` |
| Finanzen | Finanzen → Objekt | Beträge in EUR. Zins und Tilgung sind aus Restschuld, Rate und Sollzins gerechnet, Monat für Monat ab dem Stichtag der Restschuld. | zur Kenntnis | Oberfläche | `app/(anwendung)/finanzen/[id]/page.tsx:212` |
| Finanzen | Finanzen → Objekt | Die Heizkostenabrechnung zählt in den Finanzen nicht als Ausgabe, denn sie verteilt nur Kosten. Die Heizkosten stehen hier, sobald die Rechnungen hochgeladen sind, über die sie bezahlt wurden, etwa für Brennstoff, Wartung und den Messdienst. | zur Kenntnis | Server | `lib/server/finanzen.ts:314` |
| Objekte | Objekte (Liste) | Fläche: fehlt | zu prüfen | Oberfläche | `app/(anwendung)/objekte/page.tsx:266` |
| Objekte | Objekte (Liste) | Belege geprüft | erledigt | Oberfläche | `app/(anwendung)/objekte/page.tsx:194` |
| Objekte | Objekte → Objekt ansehen | Wählen Sie den Anlass. | hält an | Oberfläche | `components/miete-anpassen.tsx:88` |
| Objekte | Objekte → Objekt ansehen | An diesem Objekt hängen ‹eine freigegebene Abrechnung, 3 erfasste Zahlungen und eine Mietanpassung›. Es wird deshalb nicht gelöscht, und gelöscht wurde nichts, auch keine Datei. | hält an | Server | `lib/server/stammdaten.ts:1510` |
| Objekte | Objekte → Objekt ansehen | Zwei Einheiten heißen „‹Einheit›“. | zu prüfen | Oberfläche | `components/objekt-punkte.ts:34` |
| Objekte | Objekte → Objekt ansehen | ‹Die Abrechnung des Messdienstes / Ihre Betriebskostenabrechnung› [bis ‹Datum›] verteilt ‹Prozent› der ‹Heizkosten/Warmwasserkosten› nach Verbrauch. Erlaubt sind 50 bis 70 %. Bitte sehen Sie im Dokument nach. | zu prüfen | Server | `lib/server/verbrauchsanteil.ts:85` |
| Objekte | Objekte → Objekt ansehen | Die Miete war von Anfang an falsch eingetragen? Dann korrigieren Sie sie im Mietverhältnis. | zur Kenntnis | Oberfläche | `components/miete-anpassen.tsx:139` |
| Objekte | Objekte → Objekt ansehen | vollständig | zur Kenntnis | Oberfläche | `components/objekt-ansicht.tsx:77` |
| Objekte | Objekte → Objekt ansehen | Eingetragen \| Die Frage bleibt offen. / Für diesen Anlass ist keine Zustimmung nötig. | zur Kenntnis | Oberfläche | `components/zustimmung.tsx:122` |
| Objekte | Objekte → Objekt ansehen | Eingetragen \| Die Zustimmung ist eingetragen; die neue Kaltmiete gilt. / Das Nein ist eingetragen; die Kaltmiete ist entsprechend gesetzt. | erledigt | Oberfläche | `components/zustimmung.tsx:120` |
| Objekte | Objekte → Objekt → Mietverhältnisse | ‹Herkunft›: laut Vertrag/als Lesefehler korrigiert/laut Mieterhöhung [vom ‹Datum›]/von Hand eingetragen [am ‹Datum›] · Stichtag nicht bekannt, frühestens ‹Datum› · erfasst am ‹Datum› | zur Kenntnis | Oberfläche | `components/mietverhaeltnisse-erfassung.tsx:515` |
| Objekte | Objekte → Objekt → Umlagepraxis | bitte prüfen / nichts vorbelegt (an der Kostenart) | zu prüfen | Oberfläche | `components/umlagepraxis.tsx:350` |
| Objekte | Objekte → Objekt → Umlagepraxis | Zur Kenntnis: ‹Sätze aus app/texte/proben› | zur Kenntnis | Oberfläche | `components/umlagepraxis.tsx:314` |
| Objekte | Objekte → Objekt → Umlagepraxis | Im Katalog ist dafür „‹Schlüssel›“ üblich. (Knopf: Katalogwert übernehmen) | zur Kenntnis | Oberfläche | `components/umlagepraxis.tsx:430` |
| Objekte | Objekte → Objekt → Umlagepraxis | Nicht übernommen. (Knopf: Doch übernehmen) | zur Kenntnis | Oberfläche | `components/umlagepraxis.tsx:469` |
| Objekte | Objekte → Objekt → Umlagepraxis | Mit der Bestätigung gelten auch die Werte der übernommenen Abrechnung/Abrechnungen oben als von Ihnen geprüft. | zur Kenntnis | Oberfläche | `components/umlagepraxis.tsx:494` |
| Objekte | Objekte → Objekt → Umlagepraxis | Praxis für ‹Jahr› bestätigt — ‹Anzahl› Kostenart/Kostenarten gespeichert. Beim nächsten Abrechnungslauf wird damit verglichen. Bestätigen Sie später erneut, wird der Eintrag berichtigt und nicht doppelt angelegt. | erledigt | Oberfläche | `components/umlagepraxis.tsx:281` |
| Objekte | Objekte → Objekt → Wassermengen | Zeile ‹Nummer›: die Menge ist keine ganze Zahl in Litern ab null. | hält an | Server | `lib/server/verbrauchsmengen.ts:68` |
| Objekte | Objekte → Objekt → Wassermengen | Eine Zeile ist leer und wird nicht gespeichert./‹Anzahl› Zeilen sind leer und werden nicht gespeichert. | zu prüfen | Oberfläche | `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:183` |
| Objekte | Objekte → Objekt → Wassermengen | Eine Menge je Mieter./Hier hat der Mieter gewechselt. Ohne Ablesung beim Wechsel wird die Menge nach Tagen aufgeteilt. | zur Kenntnis | Oberfläche | `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:147` |
| Objekte | Objekte → Objekt → Wassermengen | Gespeichert: Die Wassermengen sind gespeichert. Zur Abrechnung ‹Jahr› | erledigt | Oberfläche | `app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx:119` |
| Objekte | Objekte → Objekt anlegen | Kein Mietvertrag unter den Unterlagen \| Aus den Unterlagen entsteht nur mit einem Mietvertrag ein Objekt. Tragen Sie die Angaben selbst ein; die Unterlagen liegen unter „Dokumente“. | hält an | Oberfläche | `components/objekt-aus-unterlagen.tsx:197` |
| Objekte | Objekte → Objekt anlegen | Nur die Zahl, ohne Prozentzeichen. | hält an | Oberfläche | `components/objektformular.tsx:597` |
| Objekte | Objekte → Objekt anlegen | Erlaubt sind 50 bis 70. | hält an | Oberfläche | `components/objektformular.tsx:598` |
| Objekte | Objekte → Objekt anlegen | Je Dokument dauert das einige Sekunden. | zur Kenntnis | Oberfläche | `components/objekt-aus-unterlagen.tsx:177` |
| Objekte | Objekte → Objekt anlegen | Sie liegen unter „Dokumente“. Ein Objekt entsteht aus ihnen nicht. | zur Kenntnis | Oberfläche | `components/objekt-aus-unterlagen.tsx:235` |
| Objekte | Objekte → Objekt anlegen | Die Abrechnung ‹Datum› – ‹Datum› nennt ‹Zahl›. [‹Zahl› übernehmen] | zur Kenntnis | Oberfläche | `components/objektformular.tsx:615` |
| Einstellungen | Einstellungen → Bankverbindungen | getrennt [Marke] | hält an | Oberfläche | `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:23` |
| Einstellungen | Einstellungen → Bankverbindungen | Zustimmung erneuern [Marke] – Zustimmung läuft am ‹Datum› ab | zu prüfen | Oberfläche | `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:22` |
| Einstellungen | Einstellungen → Bankverbindungen | Noch nicht abgerufen \| Zuletzt abgerufen heute, ‹Uhrzeit› Uhr \| Zuletzt abgerufen am ‹Datum›, ‹Uhrzeit› Uhr | zur Kenntnis | Oberfläche | `app/(anwendung)/einstellungen/bankverbindungen/page.tsx:30` |
| Einstellungen | Einstellungen → Darstellung | Für diesen Besuch angehalten — das Gerät kam beim Zeichnen nicht mit. Beim nächsten Laden wird neu gemessen. | zur Kenntnis | Oberfläche | `components/darstellung.tsx:178` |
| Einstellungen | Einstellungen → Konto für Zahlungen | Legen Sie zuerst Ihr Profil an, dann das Konto. | hält an | Server | `lib/server/zahlungskonto.ts:83` |
| Anmeldung | Anmeldung | Adresse und Passwort werden beide gebraucht. | hält an | Server | `app/api/anmeldung/route.ts:20` |
| Anmeldung | Anmeldung | Diese Adresse und dieses Passwort passen nicht zusammen. | hält an | Server | `lib/server/anmeldung.ts:50` |
| Übergreifend | Auf jeder Seite | Der Eintrag überschneidet sich mit einem vorhandenen. Bitte prüfen Sie die Zeiträume. | hält an | Server | `lib/server/supabase.ts:96` |
| Übergreifend | Leseleiste (unten, auf jeder Seite) | Mehr als 200 Dateien: jede bleibt ein eigenes Dokument. | zur Kenntnis | Oberfläche | `components/lesevorgang.tsx:286` |
| Übergreifend | Leseleiste (unten, auf jeder Seite) | ‹Mietverträge/Abrechnungen›: bereit zum Prüfen [Knopf:] Jetzt prüfen | erledigt | Oberfläche | `components/leseleiste.tsx:230` |
| Übergreifend | Leseleiste (unten, auf jeder Seite) | Fertig gelesen | erledigt | Oberfläche | `components/leseleiste.tsx:231` |
| Übergreifend | Leseleiste (unten, auf jeder Seite) | 1 Angabe gefunden/‹Anzahl› Angaben gefunden | erledigt | Oberfläche | `components/leseleiste.tsx:269` |
| Übergreifend | Meldung nach dem Entfernen (auf jeder Seite) | „‹Name›“ ist wieder da. [Verweis:] Öffnen | erledigt | Oberfläche | `components/entfernt-hinweise.tsx:88` |
| Übergreifend | Meldung nach dem Entfernen (auf jeder Seite) | „‹Name›“ entfernt. [Knopf:] Zurückholen | erledigt | Oberfläche | `components/entfernt-hinweise.tsx:97` |
| Übergreifend | AGB | Dieser Text steht noch aus. | zur Kenntnis | Oberfläche | `app/agb/page.tsx:11` |
| Übergreifend | Einrichtung, jeder Schritt | Weiter, wo Sie aufgehört haben – Ihr Stand ist gespeichert. Es geht an dieser Stelle weiter. | zur Kenntnis | Oberfläche | `components/seitenrahmen.tsx:215` |
| Übergreifend | Hilfe | Sie haben die Tour bei Schritt ‹Nr.› von ‹Anzahl› unterbrochen bei „‹Titel des Schritts›“. [Knöpfe: Tour fortsetzen / Von vorn beginnen] | zur Kenntnis | Oberfläche | `app/(anwendung)/hilfe/page.tsx:130` |
| Übergreifend | Hilfe | Die Tour braucht ein Fenster von mindestens ‹Zahl› Pixeln Breite. Ihres ist schmaler, deshalb lässt sie sich gerade nicht starten — sie würde neben der Navigationsleiste keinen Platz finden. Machen Sie das Fenster breiter, dann geht es. | zur Kenntnis | Oberfläche | `app/(anwendung)/hilfe/page.tsx:157` |
| Übergreifend | Startseite (Zentrale) | ‹Anzahl› Rechnung / Rechnungen prüfen – ‹Lieferant›, ‹Objekt›. Was nicht klar gelesen ist, geht erst geprüft in die Abrechnung. / ‹Lieferant›, ‹Objekt› und ‹Anzahl› weitere. [Knopf: Prüfen] | zu prüfen | Oberfläche | `components/start-uebersicht.tsx:160` |
| Übergreifend | Startseite (Zentrale) | Zustimmung zur Mieterhöhung offen – ‹Mieter›, ‹Einheit›, ‹Objekt›: ‹alter Betrag› auf ‹neuer Betrag› ab ‹Datum›. / ‹Mieter›, ‹Einheit›, ‹Objekt› ab ‹Datum›. [Knopf: Antwort eintragen] | zu prüfen | Oberfläche | `components/start-uebersicht.tsx:185` |
| Übergreifend | Startseite (Zentrale) | Neue Vorauszahlung eintragen / ‹Mieter, Einheit, Objekt›: ‹240,00 EUR Betriebskosten und 80,00 EUR Heizkosten› im Monat[ ab ‹Datum›], laut Abrechnung. | zur Kenntnis | Oberfläche | `app/texte/vorauszahlungsaenderung.ts:40` |
| Übergreifend | Startseite (Zentrale) | Neue Vorauszahlung: Mietverhältnis wählen / ‹240,00 EUR Betriebskosten und 80,00 EUR Heizkosten› im Monat[ ab ‹Datum›], laut Abrechnung. Zu welchem Mietverhältnis sie gehört, ist nicht klar. | zur Kenntnis | Oberfläche | `app/texte/vorauszahlungsaenderung.ts:46` |
| Übergreifend | Startseite (Zentrale) | Monatlich. Zahlt der Mieter nichts voraus, tragen Sie 0 ein. | zur Kenntnis | Oberfläche | `components/lueckenkarten.tsx:69` |
| Übergreifend | Startseite (Zentrale) | Wie viele Menschen in der Einheit leben. | zur Kenntnis | Oberfläche | `components/lueckenkarten.tsx:78` |
| Übergreifend | Startseite (Zentrale) | Steht auf der Heizkostenabrechnung. | zur Kenntnis | Oberfläche | `components/lueckenkarten.tsx:109` |
| Übergreifend | Startseite (Zentrale) | Zum Beispiel „Einheit 2“ oder „EG links“. | zur Kenntnis | Oberfläche | `components/lueckenkarten.tsx:122` |
| Übergreifend | Startseite (Zentrale) | Eine Angabe fehlt / Angabe ‹Nr› von ‹Anzahl› | zur Kenntnis | Oberfläche | `components/lueckenkarten.tsx:496` |
| Übergreifend | Startseite (Zentrale) | Ein Schreiben braucht Ihre Entscheidung / ‹Anzahl› Schreiben brauchen Ihre Entscheidung – ‹Satz vom Server› [ Dazu ‹Anzahl› weitere.] [Knopf: Ansehen] | zur Kenntnis | Oberfläche | `components/start-uebersicht.tsx:204` |
| Übergreifend | Startseite (Zentrale) | Mietverhältnis endet – ‹Mieter›, ‹Einheit›, ‹Objekt›, zum ‹Datum›. [Knopf: Ansehen] | zur Kenntnis | Oberfläche | `components/start-uebersicht.tsx:301` |
| Übergreifend | Startseite (Zentrale) | ‹Anzahl› Mietverhältnisse enden in den nächsten 90 Tagen – ‹Mieter›, ‹Mieter› und ‹Anzahl› weitere. [Knopf: Ansehen] | zur Kenntnis | Oberfläche | `components/start-uebersicht.tsx:341` |
| Übergreifend | Startseite (Zentrale) | Noch keine Rechnung. | zur Kenntnis | Oberfläche | `components/start-uebersicht.tsx:701` |
| Übergreifend | Startseite (Zentrale) | Die Kaltmiete liegt bei ‹Betrag› im Monat. | zur Kenntnis | Oberfläche | `components/tagesgruss.tsx:234` |
| Übergreifend | Startseite (Zentrale) | ‹Anzahl› Abrechnung ist / Abrechnungen sind fällig[, die erste Frist endet am ‹Datum›]. | zur Kenntnis | Oberfläche | `components/tagesgruss.tsx:239` |
| Übergreifend | Startseite (Zentrale) | Sie haben dieses Schreiben aus dem Archiv zurückgeholt; die Software ordnet es nicht wieder ein. | zur Kenntnis | Server | `lib/server/archiv.ts:136` |
| Übergreifend | Startseite (Zentrale) | Die Anschrift auf dem Schreiben gleicht Ihrer eigenen; vermutlich ist der Absender gelesen. | zur Kenntnis | Server | `lib/server/archiv.ts:389` |
| Übergreifend | Startseite (Zentrale) | Ab wann das Schreiben gilt, ist nicht gelesen. | zur Kenntnis | Server | `lib/server/archiv.ts:578` |
| Übergreifend | Startseite (Zentrale) | Die Miete in der Einheit „‹Einheit›“ ist ‹am/ab dem Datum› schon so erfasst; die Anschrift auf dem Schreiben ist aber nicht zu lesen und bestätigt das Objekt nicht. | zur Kenntnis | Server | `lib/server/archiv.ts:614` |
| Übergreifend | Startseite (Zentrale) | Ändert ab dem ‹Datum› die Miete in der Einheit „‹Einheit›“. | zur Kenntnis | Server | `lib/server/archiv.ts:616` |
| Übergreifend | Startseite (Zentrale) | Gilt ab dem ‹Datum›, vor Beginn des Mietverhältnisses ‹in der Einheit „‹Einheit›“› am ‹Datum›, ist aber vom ‹Datum›: eines der beiden Daten ist verlesen. | zur Kenntnis | Server | `lib/server/archiv.ts:640` |
| Übergreifend | Startseite (Zentrale) | Gilt ab dem ‹Datum›, vor Beginn des Mietverhältnisses ‹in der Einheit „‹Einheit›“› am ‹Datum›. Der Vertrag davor reicht in den Abrechnungszeitraum und ist nicht im System. | zur Kenntnis | Server | `lib/server/archiv.ts:657` |
| Übergreifend | Startseite (Zentrale) | Alles erfasst – Die Einrichtung ist vollständig. Sie können die Abrechnung starten. | erledigt | Oberfläche | `app/(anwendung)/start/page.tsx:584` |
