---
id: 0390
titel: Eine sicher andere Wohnung und ein sicher anderes Haus entstehen beim Mietvertrag ohne Frage, gefragt wird nur, was unklar ist; die Postleitzahl kommt aus den Dokumenten desselben Hauses, ein Ortsteil derselben Stadt ist kein Hinweis, und die gelesene Etage wird nicht mehr übernommen
status: entschieden
datum: 2026-10-16
bereich: fachlogik
betrifft:
  - lib/beleg/wiedererkennung.ts
  - lib/server/wiedererkennung.ts
  - lib/rueckfragen.ts
  - lib/server/rueckfragen.ts
  - lib/anschrift.ts
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/__tests__/vertragsangaben.test.ts
  - lib/beleg/wohnungsnummer.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/vertragsordnung.ts
  - lib/server/uebernahme.ts
  - lib/vertragsordnung.ts
  - docs/fachwissen/wohnung-wiedererkennen.md
  - docs/fachwissen/anschrift.md
grundlage: []
verwandt: [0098, 0206, 0213, 0219, 0223, 0228, 0235, 0281, 0294, 0297, 0334, 0337, 0351, 0384]
ersetzt:
geprueft: entfaellt
---

## Kontext

Zwei Issues aus den Läufen vom 2026-10-08.

**Issue #936 (Nico), Wohnung und Haus.** Haus A hat je Obergeschoss vier
Wohnungen: links, Mitte links, Mitte rechts, rechts. Beim Prüfen der Verträge
war bei zwölf von dreizehn Wohnungen „Eine vorhandene Einheit“ vorgewählt,
weil „links“ und „Mitte links“ nach `achseVereinbar`
(lib/beleg/wiedererkennung.ts) vereinbar sind: „links“ liegt in der Menge
„links + mitte“. Das war beim Bau gesetzt, nicht eigens entschieden (ADR 0294,
Folgen 2026-10-07). Nico, Notiz 9: „Bei jeder Einheit erkennen wir das es
eine neue Einheit ist aber es ist ausgewählt das es eine vorhandene Einheit
ist.“ Die Wohnungsnummer auf dem Vertrag („Wohnung Nr: 19“) wurde meist nicht
gelesen, und eine vorangestellte Nummer las `zerlegeLage` als zweites
Geschoss. Ein neues Haus ohne Kandidat ging immer auf die Prüfseite, mit dem
Grund, dass nur dort nach der Eigentümergemeinschaft gefragt wird; diese Frage
ist seit ADR 0337 aus der Vertragsprüfung genommen, der Kommentar in
`lib/rueckfragen.ts` (`hausklaerungVertrag`) ist seitdem veraltet.

Nicos Sollwert vom 2026-10-09 (Testfall A6): ist die Wohnung nicht dieselbe
wie eine vorhandene, legt die App ohne Frage eine neue Einheit an; „2.OG
links“ und „2.OG Mitte links“ sind nie dieselbe Wohnung. Die Regel hat er an
Lasse gegeben („Lasses Issues soll lasse entscheiden“).

**Issue #911 (Lasse), Anschrift und Lage.** Ein Vertrag nennt beim Objekt nur
den Ortsteil und keine Postleitzahl; drei andere Verträge desselben Hauses
nennen sie. Lasse tippte sie ab, in Haus B die der Vermieterin, weil sie die
einzige auf dem Blatt war. ADR 0235, Punkt 7, verbietet, die Postleitzahl
über die Mehrheit vorzuschlagen. 16 von 20 Abrechnungen nannten nur die
Stadt, das Objekt trug Stadt und Ortsteil, und die Prüfseite zeigte dazu einen
Hinweis (Notiz 41: „Diese Fehelermeldung sollte ich nicht bekommen“). Das war
entschieden so (ADR 0294, Punkt 6, und Folgen 2026-10-06). Die Lage wurde mit
dem gedruckten Wort „Geschoss“ übernommen („UG Geschoss“, Notiz 20), eine
Seite aus dem leeren Vordruck erfunden oder trotz Streichung geliefert, „UG“
als „U6“ gelesen, und eine verlesene Etage („21. Obergeschoss“) ging
ungesehen in den Bestand.

Lasse am 2026-10-09 zu #911: „ja ich würde auch sagen, dass die aus den
dokumenten des selben hauses übenommen werden wenn die häuser noch nicht
geprüft sind aber die relevanten felder mit hoher knofidenz ausgelesen
wurden“.

Lasse hat am 2026-10-16 entschieden (Bündel C, Punkt C2): eine eindeutig
andere Wohnung ohne Frage; „links“ ist nicht „Mitte links“; die
Wohnungsnummer erkennt mit; ein ähnliches Haus nach der Regel aus ADR 0228;
die Postleitzahl aus anderen Dokumenten desselben Hauses; der Ortsteil auch
auf der Prüfseite kein Hinweis; die Lage ohne „Geschoss“ und ohne erfundene
Seite; und zur Etage: sie ist nur ein Hilfsmittel zur Lage, „1 oder EG ist
egal“.

## Entscheidung

**1. Eine eindeutig andere Wohnung entsteht ohne Frage.** Widerspricht die
gelesene Wohnung jeder vorhandenen Einheit des Hauses eindeutig, legt die
Übernahme des Mietvertrags eine neue Einheit an, ohne Frage und auch auf der
Prüfseite ohne Vorwahl, die der Vermieter umstellen müsste. Gefragt wird nur,
wo es dieselbe Wohnung sein kann. Das ändert ADR 0294, Punkt 3 („Neu anlegen
ist eine ausdrückliche Wahl“), für diesen Fall, und ADR 0351, Punkt 3: die
Kurzabfrage „dieselbe Wohnung?“ kommt nur noch bei einer Wohnung, die nicht
eindeutig widerspricht.

**2. „links“ ist nicht „Mitte links“.** Nennen beide Lagen eine Seite, sind
„links“, „Mitte links“, „Mitte rechts“ und „rechts“ verschiedene Wohnungen.
Die Mengenregel in `achseVereinbar` gilt dafür nicht mehr. Sicher verschieden
sind nur diese vier Stellen untereinander. Andere Mengen auf dieser Achse,
etwa „links“ neben „links vorne“, „Mitte“ neben „Mitte links“ oder „links
und rechts“ neben „links“, sind weder sicher gleich noch sicher verschieden:
unklar, und dazu kommt eine Frage.

**3. Die Wohnungsnummer erkennt mit.** Sie wird gelesen und getrennt von der
Lage zum Erkennen genutzt: vor der Lage („20 DG rechts“) oder im Kopf und in
§ 1 („Wohnung Nr: 19“, „Whg.-Nr. 3“), nicht als „WE“ der Teilungserklärung.
Nennen Lage und Text zwei verschiedene, gilt keine. Sie zählt nur, wenn sie
sicher gelesen ist; nur dann wird sie auch an einer neuen Einheit abgelegt.
Verschiedene Wohnungsnummern derselben Art heißen sicher „verschieden“, auch
bei gleicher Lage. Eine gleiche Wohnungsnummer heißt nie von selbst „gleich“;
dafür braucht es die übrigen Zeichen wie bisher, und sie hält eine Einheit,
deren Lage widerspricht, als Frage offen. Eine vorangestellte Nummer ist
keine Etage.

**4. Ein neues Haus ohne Kandidat geht nicht mehr auf die Prüfseite.** Der
Grund dafür (die Frage nach der Eigentümergemeinschaft) ist mit ADR 0337
entfallen. Ohne Frage entsteht es nur, wenn Straße und Hausnummer sicher
gelesen sind. Sonst fragt die Kurzabfrage nach ihnen, und mit den Antworten
wird das Haus noch einmal gesucht: steht es schon im Bestand, gilt es oder
die Frage „dasselbe Haus?“, statt still ein zweites anzulegen. Bis die
Anschrift beantwortet ist, wird nichts angelegt.

**5. Ein ähnliches Haus wird nach der Regel aus ADR 0228 entschieden**, beim
Mietvertrag:

- **gleich**: dasselbe Haus ohne Frage nur, wenn die Stufe „passt“ ist und
  die Straße buchstabengleich, nach Abkürzung, Groß- und Kleinschreibung und
  ohne die Punkte eines Umlauts (ADR 0364): „Hauptstr. 3“ und „Hauptstraße
  3“, „Kahlerweg“ und „Kählerweg“ (Lasses Antwort 38 a, 2026-10-16);
- **unklar**: eine kurze Frage. Darunter fällt eine Straße, die nur innerhalb
  der Staffel der Lesefehler (`lib/lesefehler.ts`) gleich ist, aber nicht
  buchstabengleich, etwa die Paare Berg/Burg, Bach/Buch, Eichen/Eschen,
  Heide/Heine, Kirchen/Lerchen; ebenso ein erkanntes Haus mit abweichender
  Postleitzahl. Platzhalter von
  Lasse: „Gelesen: X. Ist das dasselbe Haus wie Y? Ja / Nein, ein anderes
  Haus“. „Nein, ein anderes Haus“ legt sofort ein neues Haus an;
- **verschieden**, etwa eine andere, sicher gelesene Hausnummer derselben
  Straße oder eine Straße weit über der Staffel (Stufe „fremd“): ein neues
  Haus, ohne Frage.

Bei der Abrechnung bleibt die Grenze, wie sie ist (`hausOhnePruefseite`);
dort halten auch die Umlautpunkte weiter an.

Auch der Fall „anderer Ort“ (Postleitzahl und Ort beide abweichend) bekommt
keine eigene Stufe: es gilt, wie `lib/anschrift.ts` ihn einstuft, verschieden
heißt neues Haus ohne Frage, unklar heißt Frage. Nie wird still
zusammengelegt.

**6. Die Postleitzahl kommt aus den Dokumenten desselben Hauses.** Fehlt sie
bei der Anschrift des Objekts, schlägt der Server sie aus den anderen
Dokumenten desselben Hauses vor: nur wenn sie dort mit hoher Sicherheit
gelesen und eindeutig ist, mit Fundstelle, und nie als stiller Wert.
Dasselbe Haus heißt die Straße nach ADR 0228 gleich, die Hausnummer Zeichen
für Zeichen in ihrer Normalform und, wo beide einen Ort nennen, derselbe Ort
oder dieselbe Stadt; eine Doppelnummer ist nicht dasselbe Haus wie eine
Nummer darin (Nicos Sollwert A7, #911). Nennen die anderen Dokumente zwei
verschiedene Postleitzahlen, gibt es keinen Vorschlag. Zeugen sind die
anderen gelesenen Mietverträge des Kontos, nicht Abrechnungen oder Schreiben;
vorgeschlagen wird nur für ein neues Haus, denn ist ein Haus des Bestands
erkannt, gilt dessen Postleitzahl. Eine gelesene Postleitzahl wird nicht
überstimmt. Das ändert
ADR 0235, Punkt 7, für die fehlende Postleitzahl; für die gelesene und für die
Hausnummer gilt er weiter. Lässt sich keine vorschlagen, bleibt das Feld offen
und wird wie heute als fehlende Angabe abgefragt; geraten wird nie. Der
Befundsatz zur fehlenden Postleitzahl nennt die Postleitzahl von Vermieter
oder Mieter nicht mehr.

**7. Ein Ortsteil derselben Stadt ist nirgends ein Hinweis.** Nennt das
Dokument dieselbe Stadt wie das Objekt, mit oder ohne Ortsteil, und ist die
Postleitzahl gleich oder fehlt sie, gibt es auch auf der Prüfseite keinen
Hinweis (`dieselbeStadt` gilt überall, nicht nur ohne Prüfseite). Eine andere
Stadt oder eine abweichende Postleitzahl bleibt ein Hinweis. Das ändert
ADR 0294, Punkt 6, mit dem Zusatz vom 2026-10-06 („Auf der Prüfseite bleibt
der abweichende Ort ‚sicher‘ mit Hinweis“), und in ADR 0228, Punkt 2, ist der
Ortsteil derselben Stadt kein Fall von „abweichend“ mehr. Er zählt als
„nicht abweichend“, nicht als „bestätigt“: zwei gleichnamige Häuser trennt er
nicht (ADR 0228, Punkt 4).

**8. Die Lage, wie sie auf dem Blatt gilt.**

- Das gedruckte Wort „Geschoss“ des Vordrucks hinter einem Geschosskürzel
  kommt nicht in die Lage („UG Geschoss“ wird „UG“). „1. Geschoss“ bleibt:
  dort ist das Wort das Geschoss selbst.
- Lässt sich die Seite wegen Streichung oder Kreuz nicht sicher lesen, bleibt
  sie offen, und eine kurze Frage stellt sie. Nie wird eine Seite vorgegeben.
  Als nicht sicher gilt sie, wo der Vordruck an der Stelle der Lage die
  Seiten zur Wahl druckt („links – rechts“, „r./m./l.“); die Frage nennt diese
  Seiten. Das beantwortet für die Seitenwahl den offenen Punkt „Streichungen
  und Kreuze in Auswahlzeilen“ aus ADR 0219 (heute in ADR 0281).
- „U6“ ist nur dann das Untergeschoss, wenn es eindeutig ist; im Zweifel
  wird gefragt. Eindeutig ist es mit dem gedruckten Wort dahinter: „U6
  Geschoss“ wird „UG“. Das ist beim Bau gesetzt und nicht von Lasse
  entschieden. Ein „U“ mit einer Ziffer von 3 bis 9 ohne dieses Wort gilt als
  unklar, und die Lage wird gefragt.

**9. Die gelesene Etage wird nicht mehr in die Wohnung übernommen.** Die Etage
ist ein Hilfsmittel zur Lage (Lasse: „1 oder EG ist egal“). Die Spalte bleibt
und wird leer gelassen; keine Migration. Das ändert ADR 0351, Punkt 6 („Die
Etage einer neuen Wohnung kommt aus der Antwort“): sie kommt aus nichts mehr.

Nennt die Lage kein Geschoss, der Vertrag es aber getrennt (Lage „links“,
Etage „2. Obergeschoss“), geht das Geschoss der Etage in die Lage: „2. OG
links“. Sonst ginge es mit der Etage verloren. Zum Erkennen nimmt der Server
die gelesene Etage nur, wenn die Lage kein Geschoss nennt; nennt sie eines,
gilt die Lage, und eine verlesene Etage („21. Obergeschoss“) stört nicht.

## Begründung

**Ohne Frage, wenn die Antwort feststeht.** ADR 0294 hat „lieber nachfragen
als still neu anlegen“ gesetzt, und das bleibt für alles Unklare. Eine Frage,
deren Antwort bei zwölf von dreizehn Wohnungen „neu“ ist, ist Lärm (so schon
Lasse am 2026-10-07 zu `widersprechenEindeutig`), und eine Vorwahl, die das
Gegenteil sagt, ist schlimmer: wer nicht hinsieht, legt zwei Verträge in
eine Wohnung. Seit ADR 0384 gilt Tempo vor Einzelprüfung.

**„Mitte links“ ist eine eigene Seite**, weil ein Haus mit vier Wohnungen je
Geschoss genau so beschriftet ist. Die Mengenregel trägt Fälle wie „EG“ in
„EG + 1. OG“ und trifft hier die Nachbarwohnung.

**Die Wohnungsnummer nur in einer Richtung**, weil zwei verschiedene Nummern
derselben Art zwei Wohnungen sind, aber dieselbe Nummer in einem anderen
Zählwerk (Hausverwaltung gegen Vertrag) eine andere Wohnung meinen kann.

**Die Postleitzahl aus demselben Haus**, weil sie dort mit hoher Sicherheit
steht und der Vermieter sonst abtippt, im schlechtesten Fall die falsche.
ADR 0235 hat sie aus der Mehrheit herausgehalten, weil eine Mehrheit einen
gelesenen Wert überstimmen könnte; für eine fehlende Zahl gibt es nichts zu
überstimmen. Dass es ein Vorschlag mit Fundstelle bleibt, hält ADR 0219.

**Der Ortsteil ist keine Abweichung**, weil Abrechnung und Objekt dieselbe
Stadt meinen. Ein Hinweis, der nichts zu entscheiden gibt, lehrt Hinweise zu
übersehen.

**Die Etage leer statt geprüft**, weil sie aus der Lage folgt und sonst ein
zweiter, ungeprüfter Wert neben ihr steht, der widersprechen kann („21.
Obergeschoss“).

## Verworfene Alternativen

**Bei jeder Abweichung weiter „Eine vorhandene Einheit“ vorwählen** (ADR 0294,
Punkt 3, wie gebaut). Der Zustand aus #936.

**Neu anlegen immer vorwählen, auch wo dieselbe Wohnung möglich ist** (Nico,
Notiz 5: „Standart sollte immer neue anlegen sein“). Dann entstehen bei
Vor- und Nachmieter und bei einer Wohngemeinschaft zwei Einheiten für eine
Wohnung, und die Abrechnung findet sie erst später.

**Die Postleitzahl aus einem Verzeichnis nach dem Ortsteil** (Notiz 7). Das
Verzeichnis kennt einen Ort je Postleitzahl und keinen Ortsteil, und eine
Stadtteilliste hat ADR 0223, Punkt 1, verworfen (Pflege ohne Ende).

**Die Etage behalten und auf der Prüfseite zeigen.** Ein Feld mehr, das nichts
entscheidet, was die Lage nicht schon sagt.

## Folgen

- `lib/beleg/wiedererkennung.ts`: `achseVereinbar` und
  `widersprechenEindeutig` trennen „links“ von „Mitte links“; die
  Wohnungsnummer geht getrennt von der Lage ein; `zerlegeLage` liest eine
  vorangestellte Nummer nicht als Geschoss. `docs/fachwissen/wohnung-wiedererkennen.md`,
  Abschnitt 3, wird nachgezogen.
- `lib/rueckfragen.ts`: `hausklaerungVertrag` schickt ein Haus ohne Kandidat
  nicht mehr auf die Prüfseite (der Stand trägt dann `objekt_neu`); die Frage
  zum ähnlichen Haus nach Punkt 5 ist `rueckfrage_haus` mit
  `dasselbe_objekt`, Ja ist `dieses`, Nein ist `neu`. Die Grenze des Vertrags
  ist `hausOhnePruefseiteVertrag` in `lib/anschrift.ts`: die der Abrechnung,
  nur die Umlautpunkte lässt sie durch.
- `lib/anschrift.ts`: `vergleichePlzOrt` stuft den Ortsteil derselben Stadt
  als `fehlt` mit dem Kennzeichen `stadtteil` ein; `plzAusDemselbenHaus`
  schlägt die Postleitzahl vor, die Zeugen sammelt `plzZeugen` in
  `lib/server/vertragsordnung.ts`. Der Vorschlag steht am leeren Feld
  (`vorschlag_aus_dokument`) und in der Wertfrage, nie als Wert.
- `lib/beleg/wohnungsnummer.ts`: `wohnungsnummerImText` liest die Nummer aus
  Kopf und § 1 mit ihrer Wortsicherheit.
- `lib/beleg/vertragsangaben.ts`: `plzAusObjektanschrift` nennt im Satz keine
  fremde Postleitzahl mehr; `lageOhneAuswahl` nimmt das gedruckte
  „Geschoss“ heraus, `seiteOffen` und `lageUnklar` halten die Lage offen. Der
  Test in `lib/beleg/__tests__/vertragsangaben.test.ts`, der „DG Geschoss“
  als Ergebnis festhält, ändert sich mit Verweis auf diese Entscheidung; das
  ist eine neue Entscheidung, keine Testanpassung (Regel 5).
- Die Übernahme schreibt keine gelesene Etage mehr in eine neue Einheit und
  nur eine sicher gelesene Wohnungsnummer.
- Der Wortlaut jeder Frage ist ein Platzhalter des Servers und geht durch die
  Meldungsdurchsicht (ADR 0334); dort gilt „Objekt“ statt „Haus“
  (`dasselbe_objekt_frage`, `plz_aus_anderem_dokument`, `lage_seite_offen`).
- Die zunächst offenen Punkte zu „Nein, ein anderes Haus“, zur Stufe
  „anderer Ort“, zum neuen Haus ohne Postleitzahl, zu „links vorne“ und zum
  Ortsteil hat Claude am 2026-10-16 für Lasse im Rahmen seiner Antworten
  festgelegt (Punkte 2, 5, 6 und 7).
- 2026-10-16: Punkt 5 nach Lasses Antwort 38 a nachgezogen: ohne Frage
  dasselbe Haus nur bei buchstabengleicher Straße. Beim Bau hatte kurz auch
  eine nur fast gleiche Straße mit der Stufe „passt“ als dasselbe Haus
  gegolten.
- 2026-10-16: Beim Bau in der Durchsicht nachgeschärft, nicht eigens von
  Lasse entschieden: ein neues Haus ohne Frage nur bei sicher gelesener
  Anschrift (Punkt 4), die Wohnungsnummer nur sicher gelesen (Punkt 3), „links
  und rechts“ gegen „links“ unklar (Punkt 2), das Geschoss der Etage in die
  Lage (Punkt 9) und „U6 Geschoss“ als „UG“ (Punkt 8).
- In ADR 0219, 0228, 0235, 0294 und 0351 steht unter „Folgen“ ein datierter
  Verweis hierher.

## Offene Punkte

- 2026-10-16: **Ein Haus mit nur einem Vertrag bekommt keinen Vorschlag zur
  Postleitzahl.** Zeugen sind nur andere Mietverträge (Punkt 6); Haus B aus
  #911 hat einen Vertrag und bekommt deshalb keinen Vorschlag. Ob dafür auch
  Abrechnungen oder andere Dokumente desselben Hauses zeugen sollen, ist
  nicht entschieden.
