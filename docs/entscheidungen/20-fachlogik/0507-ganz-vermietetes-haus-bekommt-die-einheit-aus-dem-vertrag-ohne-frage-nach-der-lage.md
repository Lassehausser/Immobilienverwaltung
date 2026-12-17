---
id: 0507
titel: Ein ganz vermietetes Haus bekommt die eine Einheit mit dem Namen aus dem Vertrag, sonst „Ganzes Haus“, und das System fragt dort nicht nach der Lage
status: entschieden
datum: 2026-11-16
bereich: fachlogik
betrifft:
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/ganzes-haus.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/feldverzeichnis.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/ganzes-haus.ts
  - lib/server/rueckfragen.ts
  - lib/rueckfragen.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/ganzes-haus/route.ts
  - scripts/pruefe-woerter.mjs
grundlage: []
verwandt: [0072, 0219, 0256, 0297, 0306, 0351, 0390, 0419, 0491, 0496]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1717, aus dem Lauf „Objekt anlegen“ vom 2026-11-15 (Notiz 9, Frage
F8). Der Mietvertrag gilt für ein ganzes Reihenmittelhaus: „Vermietet wird
das Reihen-Mittel-Haus …“ (§ 1). Eine Lage im Haus gibt es nicht. Das System
fragte trotzdem „Bezeichnung der Einheit: nicht sicher gelesen. Wie heißt die
Einheit im Vertrag, etwa „1. OG links“?“, und Lasse tippte „1“. Das Haus
entstand mit der Einheit „1“.

Lasse (Notiz 9): „wir gehen momentan noch zu stark von Wohnungen aus nicht
ganzen Häusern“.

Ursachen am Commit `3010f5a0`: Der Fragebogen beschreibt die Lage nur als
„wie der Vertrag die Wohnung im Haus bezeichnet“ und kennt den Fall „ganzes
Haus“ nicht. Jede neue Einheit braucht eine Bezeichnung
(`pflichtfelderVertrag`), und ein unklares Pflichtfeld wird gefragt
(`FELDFRAGEN.einheit_bezeichnung`). Am 2026-11-09 und 2026-11-10 las dasselbe
Modell aus derselben Datei „Reihen-Mittel-Haus“ als Lage, am 2026-11-15
nichts: Modellstreuung. Das Datenmodell bildet ein ganzes Haus schon heute
als Objekt mit genau einer Einheit ab; eine eigene Art „ganzes Haus“ gibt es
nicht und braucht es nicht.

**Von Lasse entschieden** (2026-11-16):

1. Sagt der Mietvertrag, dass das ganze Haus vermietet ist, legt das System
   die eine Einheit mit dem Namen aus dem Vertrag an (etwa
   „Reihen-Mittel-Haus“), sonst „Ganzes Haus“, und fragt nicht nach der
   Lage. Nie „1“, nie „1. OG links“.
2. Erkannt wird das nur am Vertrag selbst: an Wörtern wie Haus, Reihenhaus,
   Reihenmittelhaus, Einfamilienhaus, Doppelhaushälfte im Mietgegenstand,
   mit der Stelle im Blatt. Dass im Haus bisher nur eine Einheit angelegt
   ist, reicht nicht.
3. Dazu ein Kästchen in der Oberfläche: „Das ganze Haus ist an einen Mieter
   vermietet“. Der Vermieter kann es setzen, wenn das Lesen es nicht erkannt
   hat, oder es abwählen. Der Server nimmt die Angabe an, auch als Antwort
   auf die Rückfrage nach der Lage, und behandelt sie wie eine gelesene. Ist
   sie gesetzt, entfällt die Frage nach der Lage, und die Einheit bekommt
   den Namen nach Punkt 1. Das Kästchen baut Nico.

Alles Weitere unten ist **von Claude beim Bau festgelegt**.

## Entscheidung

**1. Der Fragebogen fragt den Mietgegenstand als Haus eigens ab.** Zwei neue
Felder im Fragebogen des Mietvertrags: `mietgegenstand_haus`, wie der Vertrag
das Haus nennt, wenn er das ganze Haus vermietet und keine Wohnung darin,
wörtlich („Reihen-Mittel-Haus“, „Einfamilienhaus“, „Doppelhaushälfte“), sonst
null; und `mietgegenstand_haus_fundstelle`, die Zeile wörtlich („Vermietet
wird das Reihen-Mittel-Haus“). Die Lage (`einheit_lage`) bleibt in diesem
Fall null. Ein eigenes Feld und nicht die Lage, weil die Lage eine Stelle
im Haus meint und eine Lesung „Reihen-Mittel-Haus“ als Lage von einer
Wohnung „Vorderhaus“ nicht zu unterscheiden wäre.

**2. Der Server nimmt die Lesung nur mit ihrem Wort und ihrer Stelle an.**
Ganz vermietet gilt das Haus nach der Lesung nur, wenn alle drei stimmen,
geprüft ohne Modell (`ganzesHausGelesen`, lib/beleg/ganzes-haus.ts):

- das erste Wort von `mietgegenstand_haus`, ohne Artikel und „ganze“, ist
  ein Hauswort: Haus, Reihenhaus, Reihenmittelhaus, Reihenendhaus,
  Reiheneckhaus, Einfamilienhaus, Einfamilienreihenhaus, Doppelhaus,
  Doppelhaushälfte, gleich geschrieben mit oder ohne Bindestrich und groß
  oder klein. Mehrfamilienhaus, Zweifamilienhaus, Wohnhaus, Vorderhaus,
  Hinterhaus, Gartenhaus und Ähnliches zählen nicht: dort ist meist eine
  Wohnung darin vermietet oder eine Nebensache;
- die Bezeichnung nennt kein Geschoss und keine Wohnung (EG, OG, DG,
  Geschoss, Etage, Wohnung);
- das Wort steht in der Fundstelle, und, wo der Text der Seiten vorliegt,
  auch auf einer Seite des Vertrags.

Fehlt eines, gilt die Lesung nicht, und es bleibt beim bisherigen Weg. Wie
viele Einheiten das Objekt schon hat, zählt nicht (Punkt 2 von Lasse).

**3. Der Name der Einheit** ist das Hauswort, wie es im Vertrag steht
(„Reihen-Mittel-Haus“), sonst „Ganzes Haus“; das bloße „Haus“ ergibt
ebenfalls „Ganzes Haus“, weil es allein kein Name ist. Er steht im Vorschlag als
`felder.einheit_bezeichnung`, klar und mit der Stelle des Hausworts als
Rahmen, und ist damit eine Vorbelegung wie jede gelesene Bezeichnung: die
Prüfseite zeigt sie als Zeile mit Haken und Stift (ADR 0306), und der
Vermieter kann sie ändern. Eine Seite, die zur Wahl offen war
(`seite_offen`), fällt weg.

**4. Die Angabe des Vermieters gilt vor der Lesung.** Sie liegt am Kopf des
Dokuments in `beleg.hinweis_antworten` unter dem Schlüssel
`angabe_ganzes_haus`, mit `ja` oder `nein` (keine Migration). `ja` setzt den
Namen nach Punkt 3, auch ohne Lesung, dann „Ganzes Haus“, wenn das Blatt
kein Hauswort trägt; `nein` nimmt eine Lesung nach Punkt 2 zurück, und die
Bezeichnung ist wieder die gelesene Lage, nach der gefragt wird, wenn sie
fehlt. Ohne Angabe gilt die Lesung. Gesetzt wird sie über
`PUT /api/belege/[id]/ganzes-haus` mit `{ ganzes_haus: true | false | null }`
(null nimmt sie zurück), und ebenso als Antwort `ganzes_haus` auf die Frage
nach der Lage (`rueckfrage_wert|einheit_bezeichnung|…`): die Antwort wird als
Angabe `ja` gespeichert, nicht als Wert der Frage, damit es eine Stelle
gibt, an der sie steht. Steht die Frage schon nicht mehr da, schadet das
zweite Ja nicht; es wird ebenso gespeichert. Ein übernommener oder als
früherer Vertrag abgelegter Vertrag nimmt keine Angabe mehr an.

**5. Der Vorschlag sagt es ausdrücklich.** `Vertragsvorschlag.ganzes_haus`
trägt `gilt` (ganz vermietet nach Angabe und Lesung), `gelesen` (nach
Punkt 2), `angabe` (`true`, `false` oder null), `bezeichnung` (das Hauswort
vom Blatt oder null), `ausschnitt` (die Fundstelle wörtlich) und `fundstelle`
(der Rahmen). Das Kästchen zeigt `gilt`. Die Frage nach der Lage bietet
dazu die Antwort `ganzes_haus` an, wo sie gestellt wird.

**6. Keine Bestätigung.** Das Kästchen ist eine Angabe wie jede andere auf
der Prüfseite und kein „Geprüft“-Häkchen (ADR 0306). Bestätigt wird wie
bisher mit dem Übernehmen.

## Begründung

**Ein eigenes Feld im Fragebogen** statt einer Deutung der Lage: die
Lesungen vom 2026-11-09/10 hatten „Reihen-Mittel-Haus“ als Lage, die vom
2026-11-15 nichts. Hoffen, dass das Modell es an die Lage schreibt, ist
genau die Streuung, die den Fall ausgelöst hat; ein Feld, das nur diese
Frage stellt, lässt sich messen.

**Die Prüfung am Wort und an der Stelle** hält die Lesung am Vertrag fest
(Punkt 2 von Lasse) und schützt vor dem teureren Fehler: eine Wohnung in
einem Mehrfamilienhaus, die als ganzes Haus gälte, bekäme ihre Lage nie
gefragt, und zwei Verträge im selben Haus landeten in derselben Einheit.
Die Liste ist deshalb eine Positivliste. Ein Haus, das sie nicht kennt
(„Bungalow“), wird gefragt wie bisher, und das Kästchen hilft.

**Die Angabe in `hinweis_antworten`**, weil dort schon jede Antwort des
Vermieters zu diesem Dokument liegt, bedingt geschrieben (ADR 0419), und weil
der Vorschlag sie dort schon liest. Eine neue Spalte wäre eine Migration für
ein Ja oder Nein.

**Eine eigene Route** statt einer Rückfrage oder eines Hinweises: eine
Rückfrage, die nicht beantwortet ist, hielte den Weg ohne Prüfseite an
(`standAus`), und ein Hinweis stünde auf jeder Prüfseite. Das Kästchen ist
weder Frage noch Hinweis.

## Verworfene Alternativen

**Ein Objekt mit einer Einheit gilt als ganzes Haus.** Ausdrücklich nicht
(Punkt 2 von Lasse): das erste Mietverhältnis eines Mehrfamilienhauses ist
auch eines mit einer Einheit.

**Eine eigene Objektart „ganzes Haus“ im Datenmodell.** Das Modell trägt den
Fall schon als Objekt mit einer Einheit; ADR 0491 und ADR 0496 behandeln ihn
dort. Eine Art daneben müsste mit der Zahl der Einheiten übereinstimmen.

**„1“ oder „Haus“ als Name ohne Vertrag.** Lasse: nie „1“. „Ganzes Haus“ sagt,
was es ist.

**Das Modell entscheidet allein.** Kein Modell rechnet (Regel 3); hier deutet
es, und eine Deutung ohne Gegenprobe am Blatt ist der Fall vom 2026-10-22
(„Vorderhaus“ aus dem Hilfetext des Vordrucks).

**Die Angabe als Feld der Übernahme.** Dann wüsste nur die Prüfseite davon,
und die Kurzabfrage fragte weiter nach der Lage.

## Folgen

- Keine Migration. Ein neuer Zugang `ganzesHausSetzen`
  (`PUT /api/belege/[id]/ganzes-haus`), Rumpf `Ganzeshauseingabe`, Antwort
  `Ganzeshausgesetzt` mit dem Stand danach (`ganzes_haus`, `rueckfragen`).
  Im Protokoll steht er als `beleg.hinweis_beantwortet` mit dem Schlüssel
  `angabe_ganzes_haus`, wie jede Antwort in derselben Spalte.
- „Ganzes Haus“ steht gegen die Wortliste aus ADR 0145 („Objekt“ statt
  „Haus“). Es bleibt mit Grund als Ausnahme in `scripts/pruefe-woerter.mjs`:
  der Name nennt den Mietgegenstand, nicht das Objekt im Bestand. Der Satz
  des Kästchens braucht in der Oberfläche dieselbe Ausnahme.
- Eine Lesung von vor dieser Entscheidung kennt `mietgegenstand_haus` nicht;
  sie erkennt das Haus nicht, bis der Vertrag neu gelesen ist. Das Kästchen
  geht auch dort.
- Nico bindet an: das Kästchen „Das ganze Haus ist an einen Mieter
  vermietet“ unter „Objekt anlegen“ und auf der Prüfseite an
  `Vertragsvorschlag.ganzes_haus.gilt`, gesetzt über den Zugang
  `ganzesHausSetzen`; die Antwort `ganzes_haus` an der Frage nach der Lage;
  danach den Vorschlag oder die Rückfragen neu laden, denn die Bezeichnung
  der Einheit ändert sich mit. Die Karte nennt die Einheit unter dem
  gesetzten Namen.
- Hat das Objekt schon Einheiten, sucht der Vorschlag die Einheit unter dem
  Namen nach Punkt 3 wie unter jeder Bezeichnung; findet er keine, gilt der
  bisherige Weg.

## Offene Punkte

- 2026-11-16: Die Gegenprobe am Lesen (ob das Modell `mietgegenstand_haus`
  bei den Verträgen über ganze Häuser verlässlich füllt und bei Wohnungen
  leer lässt) macht Lasse selbst.
- 2026-11-16: Die Mietanpassung fragt die Lage weiter als Wohnung ab
  (`mietanpassung-schema.json`). Ob ein Erhöhungsschreiben zu einem ganzen
  Haus seine Einheit ohne Lage findet, ist nicht geprüft.
