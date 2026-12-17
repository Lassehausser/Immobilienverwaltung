---
id: 0117
titel: Prüfen und Übernehmen sind ein Bildschirm — jeder gelesene Wert ist ein Feld
status: entschieden
datum: 2026-09-18
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/blattpruefer.tsx
  - components/seitenrahmen.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
grundlage: []
verwandt: [0002, 0045, 0072, 0089, 0091, 0092, 0094, 0107]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0094 hat den Prüfbildschirm des Mietvertrags festgelegt: das Blatt links,
die gelesenen Werte rechts, und darunter „Übernehmen“. Dort steht auch der
Satz, alles Übrige komme aus dem Vorschlag, „vorbelegt und berichtigbar — der
Server nimmt, was der Vermieter schickt, nicht, was er gelesen hat“.

Am Bildschirm hält der Satz nicht, was er sagt. Ein Feld haben nur die Anschrift
des neuen Hauses, die Bezeichnung der Wohnung und die Wohnfläche. **Mietbeginn,
Mietende, Kaltmiete, Kaution, beide Vorauszahlungen, Hauptmieter, Etage,
Zimmer, Nutzungsart und die Personenzahl bei Einzug gehen unverändert aus dem
Gelesenen in die Übernahme** — sichtbar in der Liste oben, unerreichbar für
eine Korrektur. Wer sieht, dass der Mietbeginn falsch gelesen wurde, kann ihn
nicht berichtigen; der Bildschirm sagt ihm stattdessen, er möge ihn „im Schritt
‚Mieter‘ eintragen“ — in einem Schritt, der erst nach der Übernahme kommt.

Dazu die Breite. Der gemeinsame Seitenrahmen der Einrichtung ist 680px breit.
Das ist ein Lesemaß und für Formulare richtig; für einen Bildschirm, dessen
ganzer Zweck ein Blatt neben Werten ist, ist es zu wenig: vom Blatt bleiben
knapp 300px, und eine A4-Seite ist darin nicht zu lesen. Das Dokument ist die
schmalere der beiden Spalten, obwohl es das ist, wogegen geprüft wird.

Rückmeldung des Projektinhabers vom 2026-09-18, an zwei Bildschirmfotos: die
verfügbare Breite werde nicht genutzt, und „Prüfen“ und „Übernehmen“ gehörten
zu **einem** Bildschirm — korrigieren müsse überall möglich sein, nicht erst
unten.

## Entscheidung

**Eine Prüfseite ist breit.** `Seitenrahmen` bekommt eine breite Fassung
(1120px statt 680px), die nur Seiten nehmen, die zwei Spalten nebeneinander
zeigen. Alle übrigen Schritte bleiben bei 680px. **Das Dokument ist die
breitere der beiden Spalten**, nicht die schmalere.

**Prüfen und Übernehmen sind ein Bildschirm, nicht zwei untereinander.** Es
gibt nicht mehr eine Werteliste und darunter ein Formular mit denselben Werten.
Es gibt eine Liste, und **jede Zeile darin ist das Feld selbst**: Beschriftung,
Eingabe mit dem gelesenen Wert darin, darunter die Marke des Lesezustands, die
Wortsicherheit bei „am Blatt nachsehen“, der Verweis auf die Seite und die
Befunde, die an der Zeile hängen. Was die Zeile über das Lesen sagt, bleibt
also vollständig erhalten — sie bekommt nur ein Feld dazu.

**Jeder gelesene Wert, der übernommen wird, ist änderbar.** Ohne Ausnahme und
ohne Zwischenschritt: kein „Ändern“-Knopf je Zeile, kein zweiter Bildschirm,
keine Unterscheidung danach, wie sicher gelesen wurde. Gerade der klar gelesene
Wert braucht das Feld — ein falsch gelesener Betrag mit hoher Wortsicherheit
ist der Fall, den niemand sonst auffängt.

**Was gelesen, aber nicht übernommen wird, steht als Zeile ohne Feld und sagt
das.** Vermieter, Zahl der Mieter laut Vertrag, IBAN, E-Mail und Telefon des
Mieters liest die Software, und die Übernahme hat für sie kein Ziel: der
Rumpf von `POST /api/belege/[id]/uebernahme` führt sie nicht. Ein Feld, dessen
Inhalt beim Abschicken verfällt, wäre eine Lüge; die Zeile zeigt den Wert und
schreibt daneben, dass er nicht übernommen wird.

**Was der Vertrag nicht nennt, steht weiter unter den gelesenen Werten.** Haus
oder neues Haus, Heizungsart, Wirtschaftsjahr, Verbrauchsanteil, Gesamtfläche,
die Wahl der Wohnung: das sind keine gelesenen Werte, sie haben keine
Fundstelle und keinen Lesezustand. Sie bleiben ein Formularteil, klar getrennt
und darunter.

**Die bereits übernommene Karte behält die reine Leseansicht.** Nach der
Übernahme gibt es nichts mehr zu ändern (ADR 0094: die Übernahme lässt sich
nicht zurücknehmen); dort steht die Werteliste wie bisher.

**Aus ADR 0094 gelten „das Blatt links, die Werte rechts“ als Größenverhältnis
und „Übernehmen unter den Werten“ nicht mehr.** Alles Übrige aus 0094 bleibt:
die Rahmen und ihre Regeln, PDF gegen Foto, „am Blatt nachsehen“ am Block statt
am Wort, was beim Übernehmen entsteht, und die Frage nach dem, was kein Vertrag
nennt.

## Begründung

Die Trennung in „ansehen“ oben und „eintragen“ unten stammt aus der Stufenfolge
der Entwicklung, nicht aus der Aufgabe. Stufe 1 (ADR 0091) zeigte nur, Stufe 2
(ADR 0094) hat das Übernehmen darunter gehängt. Für den Vermieter ist es aber
eine einzige Handlung: vergleichen und berichtigen. Zwei Listen derselben Werte
übereinander zwingen ihn, jede Angabe zweimal zu lesen, und die obere ist genau
die, an der er den Fehler sieht.

Jeder Wert änderbar und nicht nur die unsicheren, weil die Marke eine Aussage
über die Lesbarkeit des Blattes ist und keine über die Richtigkeit. Ein sauber
gedruckter, klar gelesener Mietbeginn kann im Vertrag falsch stehen oder sich
auf ein anderes Verhältnis beziehen. Die Software darf ihre eigene Sicherheit
nicht zur Schranke für den machen, der prüft — das wäre die Umkehrung des
Pflichtschritts aus ADR 0002.

Kein „Ändern“-Knopf je Zeile, weil er nur den Weg verlängert, den ADR 0002
ausdrücklich will. Ein Feld, das schon dasteht, lädt zum Nachsehen ein; ein
Knopf, den man erst drücken muss, sieht aus wie eine Ausnahme für den Notfall.

Breit, weil das Blatt der Maßstab ist, gegen den geprüft wird. Der
Lesezeilen-Grund für 680px gilt für Fließtext und Formularspalten; eine
Dokumentenansicht daneben ist kein Fließtext. Nur die Prüfseiten und nicht
alle, damit die übrigen Schritte ihre ruhige Spaltenbreite behalten.

Ehrlich statt vollständig bei Vermieter, IBAN, E-Mail und Telefon: ein Feld
anzubieten, dessen Inhalt beim Abschicken stillschweigend verfällt, ist
schlechter als keines. Was fehlt, steht als offener Punkt unten und geht als
Änderungswunsch an den Kern.

## Verworfene Alternativen

**Ein „Ändern“-Knopf je Zeile, der das Feld erst aufklappt.** Spart Fläche und
kostet den Weg: der Vermieter müsste je Zeile entscheiden, ob er sie überhaupt
antasten darf. Genau der Eindruck, der heute entsteht, soll weg.

**Nur die unsicher gelesenen Zeilen bekommen ein Feld.** Macht die
Wortsicherheit zur Schranke. Der Fall aus ADR 0084 — hohe Sicherheit, falscher
Wert — bliebe unerreichbar.

**Ein dritter Schritt „Korrigieren“ zwischen Prüfen und Übernehmen.** Dieselbe
verworfene Alternative wie in ADR 0094 („ein eigener Teilschritt“), aus
demselben Grund: der Vermieter müsste sich merken, was er eben verglichen hat.

**Die ganze Einrichtung auf 1120px verbreitern.** Formularseiten mit einer
Spalte werden davon nicht besser, nur leerer. Die Breite gehört an die zwei
Seiten, die sie brauchen.

**Das Blatt in voller Bildschirmbreite und die Werte darunter.** Dann steht
der Rahmen wieder nicht neben dem Wert, den er erklärt — der Grund, aus dem
ADR 0094 zweispaltig entschieden hat.

## Folgen

2026-09-18: `Seitenrahmen` trägt `breit`; gesetzt auf den beiden Prüfseiten
(Mietvertrag, eigene Abrechnung). Ohne die Eigenschaft bleibt alles bei 680px.

2026-09-18: `components/blattpruefer.tsx` bekommt neben `Werteliste` eine
zweite Darstellung derselben Zeile mit Eingabe. Die Leseansicht bleibt — sie
trägt die übernommene Karte und die Abrechnungsprüfung (ADR 0107).

2026-09-18: Die Werte des Vertrags liegen im Prüfbildschirm als Zustand, nicht
mehr als Ableitung aus `vorschlag.felder`. Was abgeschickt wird, ist damit das,
was am Bildschirm steht.

2026-09-20: **Nach der Übernahme faltet sich die Karte zusammen.** Bis dahin
blieb sie in voller Höhe stehen, mit Blatt und Leseansicht, und der Hinweis
„Übernommen" stand oben im Kopf — dort, wo der Vermieter nach dem Knopf
„Übernehmen und anlegen" am unteren Rand nicht hinsah. Jetzt: Kopf mit
Statusmarke, die Zusammenfassung (Haus, Wohnung, Mietverhältnis für wen ab
wann), ein Textknopf zum Blatt. Der Stand der Seite („Ein Vertrag übernommen"
beziehungsweise „Alle Verträge sind übernommen" mit der Zahl der Häuser und
Mietverhältnisse) steht am Ende der Seite vor der Fußzeile und wird nach der
Übernahme ins Bild geholt. Rückmeldung des Projektinhabers: er sah die
Bestätigung nicht und wünschte sich ein Zeichen, dass er fertig ist.

2026-09-19: Die breite Fassung ist **1440px** statt 1120px. Seit die gelesenen
Angaben zu zweit nebeneinander stehen (2026-09-19), ist jede Zelle nur halb so
breit, und die Sätze unter dem Feld brachen über drei Zeilen um. Das Verhältnis
der Spalten bleibt bei 7 zu 6, das Blatt also die breitere; es gewinnt von rund
500 auf 670px, die Werte von 430 auf 580. Rückmeldung des Projektinhabers.

2026-09-19: Die Marke „am Blatt nachsehen" nennt das Dokument beim Namen: „im
Mietvertrag nachsehen", „in der Abrechnung nachsehen". `Lesemarke` und
`Werteliste` bekommen dafür `im`, `MARKE.schwach` trägt nur noch „nachsehen"
und `marke(zustand, im)` setzt beides zusammen. Der Satz darunter ist auf
„Nicht sicher gelesen." gekürzt — er wiederholte die Marke und brach in der
halben Spalte um. Rückmeldung des Projektinhabers: „Blatt" ist ein Wort aus der
Entwicklung, hochgeladen hat der Vermieter einen Mietvertrag.

2026-09-19: Eine nicht gefundene Zeile läuft über beide Spalten. Unter ihr
steht ein ganzer Satz — der Grund vom Server („Benötigt für: …") oder, wo er
keinen nennt, „Diese Angabe ist im Vertrag nicht genannt." Welche
Zeilen breit sind, entscheidet deshalb nicht mehr `ZEILEN` allein, sondern
`weiteZeilen()` am Vorschlag — und dort auch, dass eine breite Zeile an zweiter
Stelle einer Doppelzeile die Zeile davor mitnimmt, statt eine Zelle ohne
Trennlinie leer zu lassen.

2026-09-20: Das Wort „Blatt" ist auch aus der Abrechnungsprüfung heraus
(ADR 0098). Dort heißt das hochgeladene Dokument jetzt durchweg „die
Abrechnung": Kopfzeile, Hinweise, Info-Texte, der Knopf „Abrechnung
übernehmen", die Einleitung und die Meldungen der Seite darüber. In der
gemeinsamen Seitenansicht heißt es „die Seite" — sie zeigt eine Seite und weiß
nicht, welches Dokument dazu gehört. Die Kommentare im Code behalten „Blatt"
als Wort für die eingescannte Seite; es steht nur nicht mehr auf dem Bildschirm.

2026-09-20: **Die Reihe ist der Listeneintrag, und der Eintrag vom 2026-09-19
gilt nicht mehr.** Die volle Breite für nicht gefundene Zeilen hat gegen die
Paarbildung gearbeitet: ein unbefristeter Vertrag nennt kein Mietende, die
Zeile wurde breit, riss den Mietbeginn mit, und die beiden standen
untereinander statt nebeneinander — bei Kaltmiete und Kaution ebenso, sobald
eine davon fehlte. Der Projektinhaber hat das am 2026-09-20 beanstandet und
die drei Paare ausdrücklich benannt: Mietbeginn und Mietende, Kaltmiete und
Kaution, die beiden Vorauszahlungen. Seitdem ist ein `<li>` die ganze Reihe
mit dem Raster darin, `weiteZeilen()` ist durch `reihen()` ersetzt, und allein
`ZEILEN` bestimmt, was ein Paar ist. Der Preis: ein langer Satz unter einem
Feld bricht in der halben Spalte wieder um. Er steht dafür immer unter seinem
Feld, und beide Zellen einer Reihe sind gleich hoch. Gemessen am Mock bei
1440px: je Zelle 288px, Paare auf gleicher Oberkante und gleicher Höhe.

2026-09-20: **Auch eine Angabe ohne Eingabe steht in einem Feld.** Die fünf
gelesenen, aber nicht übernommenen Zeilen (Vermieter, Mieter laut Vertrag,
IBAN, E-Mail, Telefon) standen als Zeile da — Beschriftung links, Wert rechts.
Neben einem echten Feld sah das aus, als fehle etwas: bei „Mieter laut Vertrag"
neben „Personen bei Einzug" stand dieselbe Zahl einmal rechts in der Zeile und
einmal links im Kasten. Sie benutzen jetzt dasselbe `Feld`, nur `readOnly` —
eine Form, die das Designsystem schon führt (`read-only:` in
`components/feld.tsx`, Fläche Beige 8 %). Rückmeldung des Projektinhabers.

2026-09-23: **Die Gegenüberstellung gilt auch in der Anwendung.** Auf
`/belege/[id]` stand die Maske einer Rechnung ohne das Blatt; das Blatt lag
auf `/dokumente/[id]`, und wer vergleichen wollte, verließ die Maske (Issue
#360). Die Seite zeigt es jetzt links neben den Werten, ab Desktop-Breite
nebeneinander, in gleich breiten Spalten, weil die Maske dort Reihen mit drei
Feldern trägt. Ohne Datei entfällt die Spalte. Rahmen gibt es dort noch nicht:
für eine Rechnung liefert der Server keine Fundstellen. Gibt es für den Beleg
einen Feldabgleich (ADR 0173), zeigt der das Blatt schon, mit Rahmen je Feld;
dann entfällt die Spalte ebenfalls, statt das Blatt doppelt zu zeigen.

## Offene Punkte

2026-09-18: **Vermieter, Mieteranzahl, IBAN, E-Mail und Telefon werden gelesen
und fallen weg.** `Uebernahmeeingabe` und `Mieter` führen kein Ziel dafür. Als
Änderungswunsch an den Kern zu stellen; bis dahin sagt die Zeile es.

2026-09-20: **Der Schritt „Blätter" und die Umlagepraxis sagen weiter „Blatt".**
Dort ist es kein einzelnes Wort mehr, sondern der Name des Schritts und die
Zähleinheit („Vorbelegt aus 3 Blättern"); dazu kommen die Befundtexte, die vom
Server kommen. Ob sie mitziehen, ist nicht entschieden.

2026-09-18: **Die eigene Abrechnung (ADR 0107) bekommt nur die Breite, nicht
die Felder.** Ihre Prüfseite hat eine eigene Übernahme mit eigenen Zeilen; ob
dort dieselbe Zusammenlegung richtig ist, ist nicht entschieden.

2026-09-23: **Fundstellen für die Rechnung fehlen am Server.** Für Mietvertrag
und eigene Abrechnung liefert der Server sie (`fundstellen()` in
`lib/server/blatt.ts`), für eine Rechnung nicht. Ohne sie zeigt `/belege/[id]`
das Blatt ohne Rahmen. Als Änderungswunsch an den Kern zu stellen.

2026-09-23: **Erledigt: die Rechnung hat ihre Rahmen.** `GET /api/belege/[id]/fundstellen`
liefert die Stellen jedes gelesenen Belegs nach seinem Fragebogen, derselbe
Zeichenvergleich wie beim Mietvertrag (`lib/server/belegfundstellen.ts`). Die
Belegseite zeigt sie auf dem Blatt, benannt wie die Felder der Maske
(`app/texte/rechnungsstellen.ts`, Issue #360).
