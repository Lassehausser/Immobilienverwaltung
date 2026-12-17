---
id: 0226
titel: Eine Mieterhöhung gehört zu dem Vertrag, dessen Miete sie ändert — erkannt an Anschrift, Empfänger und Datum, vorbelegt nur, wenn alle drei passen, und bestätigt mit dem Vertrag
status: entschieden
datum: 2026-09-29
bereich: fachlogik
betrifft:
  - lib/mietanpassung.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsanpassungen.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/server/rohfassung.ts
  - lib/server/stammdaten.ts
  - lib/server/protokoll.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/mietanpassung-schema.json
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/verankerung.ts
  - app/api/belege/[id]/anpassungsvorschlag/route.ts
  - app/api/belege/[id]/anpassung/route.ts
  - app/api/belege/[id]/uebernahme/route.ts
grundlage: []
verwandt: [0085, 0119, 0156, 0172, 0209, 0213, 0218, 0219, 0223]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-29 hat Lasse die Einrichtung mit den echten Unterlagen eines Hauses
mit fünf Wohnungen durchlaufen, darunter sieben Mieterhöhungsschreiben
(Issues #459 bis #474). Keines davon ist in eine Mietstufe gekommen. Danach
führte das System die Anfangsmieten aus den Verträgen als heute gültig, in
einer Wohnung die von 2013 (#469, #470).

Die Schreiben, ohne Personenbezug und nach der Wohnung benannt:

| Wohnung | Schreiben | wirksam ab | laut Blatt |
|---|---|---|---|
| UG | 2019 | 01.07.2019 | 340 € „zusätzlich Nebenkosten“ |
| UG | 2025, „Bestätigung Miethöhe“ | — | 340 € kalt und 95 € Vorauszahlung |
| EG | 2009 | 01.01.2010 | um 55 € auf 620 € „zusätzlich NK“ |
| EG | 2019 | 01.07.2019 | 700 € „zusätzlich Nebenkosten“ |
| 2. OG | 2009 | 01.01.2010 | um 50 € auf 590 € „zusätzlich NK“ |
| 2. OG | 2019 | 01.07.2019 | 670 € „zusätzlich Nebenkosten“ |
| 1. OG, Vormieterin | 2009 und 2019 | 2010 und 2019 | 640 € und 720 € |

Der Vertrag der Vormieterin ist nie angekommen; die beiden Schreiben von 2019
im UG und von 2025 lagen in einer Datei. Auf keinem Blatt steht die alte Miete
als Zahl.

Vier Dinge standen im Weg:

- **Es gab keinen Ort.** Die Einrichtung schickte jede erkannte Mieterhöhung
  unter „Belege“; dort ließ sie sich nicht anwenden, weil das Schreiben noch
  kein Objekt hatte, und kein Bildschirm ordnete es zu (#469).
- **Die Zuordnung hätte kaum getroffen.** ADR 0119 vergleicht den Nachnamen
  des ersten Empfängers genau mit dem des Hauptmieters und die Lage
  „enthaltend“ mit der Wohnung. Die Lage stand auf den Schreiben nicht oder
  anders („Souterrain-Geschoss“ gegen „UG Geschoss“), ein Nachname war im
  Vertrag verlesen (ein „K“ als „H“, der Umlaut ohne Punkte), und Anschrift und
  Datum wurden gar nicht verglichen. Auf der Bestätigung von 2025 standen zwei
  Ziffern der Postleitzahl vertauscht, und zwar so auf dem Papier.
- **Zwei Schreiben waren falsch gelesen.** „Erhöhung um 50 € auf 590 €
  zusätzlich NK“ kam als Gesamtmiete 590 ohne Kaltmiete an. Eine Anpassung
  daraus hätte keinen neuen Betrag gehabt, und die Datenbank hätte sie
  abgewiesen (`ma_aendert_etwas`). Für den Erhöhungsbetrag gab es kein Feld.
- **Eine Datei mit zwei Schreiben ergab eine Mischung**: den Stichtag von 2019
  mit der Vorauszahlung von 2025. Angewendet, hätte sie die 95 € auf 2019
  gelegt, obwohl laut Blatt 2019 noch 50 € galten.

Lasse hat am 2026-09-29 dazu festgelegt:

1. Vorbelegt wird nur, wenn alle drei Zeichen passen — Anschrift, Empfänger,
   Datum nach dem Einzug — und das genau ein Mietverhältnis oder einen Vertrag
   trifft. Der Unterzeichner zählt nie: Eigentümer, Profilinhaber und
   Unterzeichner können drei verschiedene sein (ADR 0223, Festlegung 5); bei
   Lasse unterschreibt ein Verwalter aus der Familie mit anderem
   Familiennamen. Die Gegenprobe Vermieter gegen Profil wird an Schreiben
   nicht angeschlossen.
2. Bestätigt wird mit dem Vertrag. Ohne diese Bestätigung entsteht keine
   Stufe; ebenso für Erhöhungen der Vorauszahlung.
3. Eine reine Bestätigung der Miethöhe ergibt, wo ein Betrag abweicht, eine
   Stufe zum Datum des Schreibens, mit dem Satz „Seit wann genau, sagt das
   Schreiben nicht.“ und änderbarem Datum. Kein Betrag wird auf ein früheres
   Datum gelegt, als ein Blatt belegt.
4. „Erhöhung um X auf Y zuzüglich Nebenkosten“: Y ist die neue Kaltmiete, X
   der Erhöhungsbetrag, ein neues Feld im Fragebogen und keine Spalte. Eine
   Mark wird nie als Euro genommen (ADR 0219).
5. Für den Weg über den Vertrag ersetzt diese Entscheidung den Satz aus
   ADR 0119 „Die Zuordnung schlägt vor und entscheidet nie. … Vorausgewählt
   wird allein der einzige beidseitige Treffer.“ Die Freigabe durch den
   Vermieter bleibt Pflicht (Regel 8).
6. Auch die Belegseite eines einzeln hochgeladenen Schreibens ordnet über
   dieselben drei Zeichen zu und wählt bei allen dreien und Eindeutigkeit vor;
   angewendet wird weiter nur auf Bestätigung.
7. Ein mit dem Vertrag übernommenes Schreiben gehört danach zu dessen Haus und
   Mietverhältnis — ohne Migration.

**Die Probe.** Die Zuordnung ist vor der Abgabe nachgespielt worden, ohne Namen
in der Ausgabe. Echte Lesungen des Tages sind dabei fünf Schreiben — die Datei
mit den beiden Schreiben des UG, EG 2009, EG 2019, 2. OG 2009, 2. OG 2019 —
und fünf Verträge. Nachgebaut sind der am 29.09. entfernte EG-Vertrag, dessen
Mieter aus seinem eigenen Schreiben übernommen ist (das Zeichen Empfänger ist
dort gesetzt, nicht gemessen), und die beiden Schreiben der Vormieterin. Für den
Lauf nach dem Aufteilen sind außerdem die beiden Schreiben des UG und die beiden
von 2009 mit dem neuen Fragebogen nachgebaut: Anschrift und Empfänger aus den
echten Lesungen, die Beträge vom Papier. Der echte Vertrag des 2. OG liegt in
den Daten als Folgeseite eines anderen Dokuments; als offener Vertrag zählt er
erst nach dem Aufteilen (ADR 0218). An den fünf echten Lesungen landeten EG
2009 (620 €), EG 2019, 2. OG 2009 (590 €) und 2. OG 2019 bei ihren Verträgen;
die Datei mit zwei Schreiben stand dort nur als möglich. Nach dem Aufteilen
landeten alle acht wie in #470 — davon zwei echte Lesungen. Dabei fiel auf, was
die erste Fassung von Festlegung 1 — „passen nur zwei: möglicher Treffer“ — für
„Anschrift und Datum“ hieß: die passen auf jedes Mietverhältnis im Haus, das vor
dem Schreiben begann. Die Schreiben der Vormieterin standen so als mögliche
Treffer unter den Verträgen im UG, EG und 2. OG, und auf der Belegseite stand
die Erhöhung des EG gegen den Bestand vom Mittag als wählbarer Kandidat am
Mietverhältnis im UG. Lasse hat daraufhin am selben Tag festgelegt:

8. Ein möglicher Treffer sind zwei Zeichen, von denen eines der Empfänger ist.
   Anschrift und Datum allein sind keiner, weder beim Vertrag noch auf der
   Belegseite; dort werden nur Mietverhältnisse des angeschriebenen Mieters
   angeboten.

**Die Durchsicht.** Eine unabhängige Fehlerdurchsicht am 2026-09-30 hat den
Bau an erfundenen Fällen und an einem Nachbau der Datenbank nachgestellt.
Schwerster Befund: im selben Haus unterscheidet allein der Empfänger die
Wohnungen — Anschrift und Datum sind für alle gleich —, und der Name durfte in
beiden Teilen je einen Lesefehler haben, ein fehlender Vorname oder ein „u.“ galt
als passend. Das Schreiben einer Vormieterin „Hanna Möller“ wäre beim Vertrag
von „Anna Müller“ vorbelegt gewesen, mit dem Satz „Anschrift, Empfänger und
Datum passen“, und hätte deren Miete mit einem Klick geändert (Namen erfunden;
am 29.09. lag der echte Name weit genug von jedem Mieter entfernt). Dazu: ein
Schreiben an die Ehefrau, wenn der Vertrag nur den Ehemann nennt, ließ sich auf
der Belegseite an keinem Mietverhältnis mehr anwenden, auf main schon; die
Belegseite nahm weder ein anderes „gilt ab“ noch einen Betrag, eine Bestätigung
ohne Abweichung und ein Schreiben in Mark blieben für immer im Eingang, und der
Stichtag wurde dort nicht gegen Beginn und Ende gehalten. Seltener: scheiterten
beim Übernehmen das Abhaken und danach das Zurücksetzen der Schreiben, nahm der
Rückbau mit dem neuen Haus die Schreiben samt Lesung mit; und ein schon
angewendetes Schreiben ergab beim Vertrag die Absage mit dem falschen Grund.
Lasse hat daraufhin festgelegt:

9. Der Empfänger zählt für die Vorbelegung nur, wenn Vor- und Familienname
   dastehen und höchstens einer der beiden um Lesefehler abweicht. Anreden und
   Bindewörter („Frau“, „Herrn“, „Familie“, „Eheleute“, „u.“, „und“, „&“)
   zählen nie als Vorname oder Anfangsbuchstabe.
10. Stimmt nur der Familienname ohne Lesefehler, zählt der Empfänger für einen
    möglichen Treffer, nicht für die Vorbelegung. Ein möglicher Treffer braucht
    weiter zwei Zeichen, eines davon der Empfänger.
11. Auf der Belegseite lässt sich das „gilt ab“ einer Bestätigung ändern; eine
    Bestätigung, die nichts ändert, und ein Schreiben in Mark werden nicht
    vorausgewählt und lassen sich als erledigt vermerken, ohne dass eine Stufe
    entsteht — eine Mark nie als Euro.

Außerdem hat Lasse, unabhängig von der Durchsicht, festgelegt:

12. Eine Erhöhung, die mit dem Vertrag bestätigt wird und vor heute gilt, fragt
    nicht nach der Zustimmung: die Bestätigung beim Einrichten ist die Angabe
    des Vermieters, dass die Miete so gilt, wie bei der Stufe von Hand in der
    Mietermaske (ADR 0209). Nur eine, die ab heute oder später gilt, fragt wie
    bisher (ADR 0119).

**Die zweite Durchsicht.** Eine zweite Fehlerdurchsicht am 2026-09-30 hat den
korrigierten Bau noch einmal nachgestellt. Drei Befunde betrafen die Regeln
selbst:

- Dass ein ungefährer Treffer bei der Eindeutigkeit nicht mitzählte, machte
  zwei Fälle zur Vorbelegung, die vorher keine waren: dieselbe Person mit
  Wohnung und Garage, der Garagenvertrag nennt „K. Beispiel“ oder keinen
  Vornamen; und die Eltern ohne Vornamen im Vertrag neben dem Sohn, der wie
  der Vater heißt. Die Erhöhung für Garage oder Eltern stand dann als „alle
  drei passen“ am anderen Mietverhältnis.
- Derselbe Familienname mit dem Datum war auch in einem anderen Haus ein
  möglicher Treffer: das Schreiben an „Erna Beispiel“ in Grünleswiesen 21
  stand wählbar am Mietverhältnis von „Egon Beispiel“ im Lindenweg 4, und
  angewendet änderte es dessen Miete.
- Eine Mieterhöhung, die mit dem Vertrag bestätigt ist und schon galt
  (`nicht_noetig`), nahm kein Nein des Mieters mehr an: „Diese Anpassung
  braucht keine Zustimmung“ — über den Anlass das Gegenteil dessen, was diese
  Entscheidung für `nicht_noetig` festhält. Bei einer Erhöhung von vor zwanzig
  Tagen kann die Antwort noch ausstehen.

Dazu drei Befunde am Bau: ein Schreiben ohne Stichtag ließ sich auf der
Belegseite weder datieren noch erledigen; `aendert_nichts` war auch bei einem
Schreiben wahr, aus dem nur kein Betrag gelesen war, und die Anweisung an die
Oberfläche hätte dort „Anwenden“ durch „Erledigen“ ersetzt; und nach dem
doppelten Fehler beim Rückbau standen das neue Haus und die Schreiben darunter
still als „erledigt“ da, ohne dass es jemand erfuhr. Lasse hat daraufhin am
Morgen des 2026-09-30 festgelegt — bei 13 anders, als die Durchsicht
vorschlug:

13. Beim genauen Namen wird vorbelegt, auch wenn derselbe Mensch an einem
    zweiten Vertrag nur ungefähr steht, ohne Vornamen. Vorgeschlagen war, dass
    ein solcher Treffer die Vorbelegung sperrt; Lasse hat den genauen Namen
    gewinnen lassen, mit dem Preis, dass bei Eltern ohne Vornamen neben dem
    Sohn mit dem Vornamen des Vaters das Schreiben an den Vater beim Sohn
    vorbelegt ist und der Vermieter es abwählt. Zwei genaue Treffer belegen
    weiter bei keinem vor. Ein passender Anfangsbuchstabe zählt dabei als
    Vorname, wenn der Familienname gleich ist: „K. Beispiel“ ist Karl
    Beispiel.
14. Der ungefähre Empfänger zählt für einen möglichen Treffer nur zusammen mit
    der Anschrift: Treffer ist der genaue Empfänger mit Anschrift oder Datum,
    der ungefähre nur mit der Anschrift.
15. Bei einer Mieterhöhung, die mit dem Vertrag bestätigt ist und schon galt,
    wird nicht gefragt; eine Antwort des Mieters lässt sich trotzdem
    eintragen, auch das Nein, das die Kaltmiete zurücknimmt (ADR 0119).
16. Ein Schreiben ohne Wirkung — vor dem Beginn des heutigen
    Mietverhältnisses, schon so erfasst, in Mark — ist keine offene Aufgabe.
    Ein Knopf „Ohne Stufe erledigen“ wäre irreführend. Sind die neuesten und
    relevanten Dokumente eines Hauses bestätigt, soll das System die übrigen
    selbst ablegen und in einem Archiv führen, zugeordnet, so gut es geht.
    Das kommt in einer eigenen Einreichung (Issue #495).

## Entscheidung

**Ein Anpassungsschreiben gehört zu dem Mietverhältnis oder Vertrag, auf den
Anschrift, Empfänger und Datum passen. Passen alle drei bei genau einem mit
Vor- und Familienname des Empfängers — und bei keinem zweiten so —, sind neue
Miete und Stichtag dort vorbelegt; passen der genaue Empfänger und eines der beiden anderen, oder
der ungefähre Empfänger und die Anschrift, ist es ein möglicher Treffer; sonst
gehört es nicht dorthin. Eine Mietstufe entsteht erst, wenn der Vermieter die
Erhöhung bestätigt — beim Vertrag mit dessen Übernahme, ganz oder gar nicht.**

Im Einzelnen:

**1. Drei Zeichen.**

- **Anschrift:** Straße und Hausnummer des Empfängers gegen die des Hauses —
  beim Mietverhältnis die des Objekts, beim noch nicht übernommenen Vertrag
  die gelesene. Die Straße bis auf Lesefehler wie in ADR 0213, die Hausnummer
  genau. Postleitzahl und Ort zählen nicht. Die Lage im Haus ist kein Zeichen.
- **Empfänger:** eine Person, an die das Schreiben geht, ist ein Mieter dieses
  Vertrags; alle Personen beider Seiten. In zwei Stärken (`namensvergleich`):
  - **genau**: Vor- und Familienname stehen auf beiden Seiten, ausgeschrieben,
    und höchstens einer der beiden weicht um Lesefehler ab (`aehnlicherName`,
    Umlaute auch ohne Punkte), der andere ist nach der Umformung gleich
    (`gleicherName`). Ebenso ein Doppelname, den das Modell anders in Vor- und
    Familienname zerlegt hat. Ein passender Anfangsbuchstabe zählt als
    Vorname, wenn der Familienname gleich ist („K. Beispiel“ gegen „Karl
    Beispiel“, Festlegung 13); bei nur ähnlichem Familiennamen nicht.
  - **ungefähr**: der Familienname ist ohne Lesefehler derselbe, gleich welcher
    Vorname; oder er ist bis auf Lesefehler derselbe, und kein Vorname
    widerspricht — einer fehlt, oder einer passt bis auf Lesefehler oder als
    Anfangsbuchstabe.

  Anreden, Bindewörter und ihre Kürzel („Frau“, „Herrn“, „Familie“,
  „Eheleute“, „u.“, „und“, „&“ und einige mehr) zählen nie als Vorname oder
  Anfangsbuchstabe, auch nicht im Feld des Familiennamens.
- **Datum:** das Datum des Schreibens liegt nach dem Beginn des
  Mietverhältnisses; ohne Datum des Schreibens sein Stichtag.

**2. Treffer und Vorbelegung.** Gezählt werden die Mietverhältnisse im Bestand
und die Verträge, die gelesen und noch nicht übernommen sind; ein früherer,
abgelegter Vertrag zählt nicht (ADR 0213).

- **Treffer** ist ein Ziel, bei dem der genaue Empfänger und mindestens eines
  der beiden anderen Zeichen passen, oder der ungefähre Empfänger und die
  Anschrift (Festlegung 14). Derselbe Familienname und das Datum allein sind
  keiner: sie passen auch auf einen fremden Mieter in einem anderen Haus.
- **Vorbelegt** ist das Schreiben beim einzigen Ziel mit allen drei Zeichen und
  genauem Empfänger, und nur, wenn sein Stichtag nach dem Beginn und nicht
  nach einem feststehenden Ende liegt. Passen alle drei so bei zweien, ist es
  bei keinem vorbelegt. **Mitgezählt werden dabei nur Ziele mit genauem
  Empfänger** (Festlegung 13): steht derselbe Mensch an einem zweiten Vertrag
  nur ungefähr, ohne Vornamen, belegt der genaue trotzdem vor.
- Ein Mietverhältnis, dessen Ende vor dem Stichtag liegt, kommt nicht in
  Frage.
- **Nicht vorbelegt wird** ein Schreiben ohne Stichtag, eines ohne jeden
  neuen Betrag, eines in Mark — auch wenn daneben ein Betrag ausdrücklich in
  Euro steht —, eines aus einer Datei, in der ein zweites Schreiben beginnt
  (ADR 0219) — dort können die Beträge aus beiden stammen — und eine
  Bestätigung, die nichts ändert. Für Vertrag und Belegseite gilt dieselbe
  Regel (`vorbelegbar`); ob eine Bestätigung etwas ändert, hält jeder Weg
  gegen den Stand seines Ziels.
- Wer das Schreiben unterschrieben hat, zählt nicht; die Gegenprobe
  Vermieter gegen Profil (ADR 0223, Punkt 8) wird an Schreiben nicht
  angeschlossen.

**3. Beim Vertrag.** Der Vertragsvorschlag nennt in `mietanpassungen` die
Schreiben, die für diesen Vertrag Treffer sind — außer eines ist bei einem
anderen Ziel vorbelegt, dann gehört es dorthin. Je Schreiben: neue Beträge,
ob ein Betrag in Euro fehlt (`betrag_fehlt`), Stichtag, Erhöhungsbetrag, die
Zeichen mit einem Satz, ob vorbelegt, der Zustimmungsstand, mit dem es
eingetragen würde, und die Hinweise. Das Blatt selbst zeigt die bestehende
Route des Belegs.

**4. Bestätigt wird mit dem Vertrag.** Die Übernahme nimmt in
`mietanpassungen` die Erhöhungen, die der Vermieter bestätigt hat —
abgewählte fehlen, geänderte stehen geändert da. Keine darf schon angewendet
oder als erledigt vermerkt sein — sonst antwortet die Übernahme zuerst mit
`bereits_bestaetigt` —, jede muss unter den Schreiben stehen, die der Vorschlag
zu diesem Vertrag nennt, und nach dem Beginn und nicht nach dem Ende des
Mietverhältnisses gelten; zwei zum selben Tag gibt es nicht. Geprüft wird das
alles, bevor etwas angelegt wird. Danach entstehen Haus, Wohnung und
Mietverhältnis wie bisher, dann die Erhöhungen vom frühesten Stichtag an als
Anpassungen mit Stufen — über dieselbe Stelle wie auf der Belegseite —, dann
werden die Schreiben vermerkt, zuletzt der Vertrag. **Scheitert ein Schritt,
wird alles Angelegte zurückgebaut**: die Anpassungen, das Mietverhältnis, eine
neue Wohnung oder ein neues Haus, das Ende des Vormieters, der Vermerk an den
Schreiben. **Der Rückbau löscht nie ein Schreiben**: hängt an einem neuen Haus
noch ein Beleg — weil sich ein Schreiben nicht zurücksetzen ließ —, bleibt das
Haus stehen, und nur Mietverhältnis und Wohnung fallen; ein Haus löscht seine
Belege mit (Migration 0001). **Bleibt so etwas stehen, sagt die Absage es**
(`rueckbauabsage`, `zustand_unmoeglich` mit `stehen_geblieben`): welches
Objekt und wie viele Schreiben darunter als geprüft stehen, ohne dass eine
Stufe aus ihnen wurde, dass das Objekt nicht gelöscht werden soll, weil die
Schreiben mitgingen, und dass der Vermieter den Vertrag noch einmal in dieses
Objekt übernimmt und die neuen Beträge danach von Hand einträgt. Die Route
vermerkt es im Protokoll (`beleg.unvollstaendig_zurueckgenommen`, am Vertrag
und an jedem Schreiben). Dasselbe gilt auf der Belegseite, wenn nach einem
gescheiterten Eintragen das Schreiben nicht zurückzusetzen ist. Ohne
`mietanpassungen` entsteht aus keinem Schreiben eine Stufe; eine Oberfläche,
die das Feld nicht kennt, übernimmt wie bisher. Das gilt für Erhöhungen der
Kaltmiete wie der Vorauszahlungen.

**Die Zustimmung einer Erhöhung, die mit dem Vertrag kommt.** Gilt ihr
bestätigtes „gilt ab“ vor heute, wird nicht nach der Zustimmung gefragt: die
Bestätigung beim Einrichten ist die Angabe des Vermieters, dass die Miete
seitdem so gilt — wie bei der Stufe von Hand in der Mietermaske (ADR 0209).
Gilt sie ab heute oder später, fragt sie wie bisher nach ADR 0119. Gespeichert
wird das mit dem Stand `nicht_noetig` (`zustimmungMitVertrag`), der Anlass
bleibt, wie er gelesen ist. **Nicht gefragt heißt nicht: nichts zu
beantworten** (Festlegung 15). Eine Antwort des Mieters lässt sich zu einer
solchen Mieterhöhung weiter eintragen, auch das Nein, das die Kaltmiete
zurücknimmt (`antwortMoeglich`); nur als offener Punkt erscheint sie nicht.
Bei jedem anderen Anlass bleibt es dabei, dass es zu `nicht_noetig` nichts zu
beantworten gibt. Auf der Belegseite fragt eine Erhöhung weiter wie bisher.

**5. Die reine Bestätigung.** Der Fragebogen fragt, ob ein Schreiben die Miete
nur bestätigt (`nur_bestaetigung`). Nennt es keinen eigenen Stichtag, gilt das
Datum des Schreibens, mit dem Satz „Seit wann genau, sagt das Schreiben
nicht.“; das Datum ist änderbar, beim Vertrag wie auf der Belegseite. In eine
Stufe geht nur, was von dem abweicht, was an diesem Tag gilt — im Vorschlag
gegen den Vertrag und die Erhöhungen davor, die dort vorbelegt sind, beim
Anlegen gegen die Stufen, die eben entstanden sind, auf der Belegseite gegen
den Stand am gewählten Tag. Weicht nichts ab, entsteht keine Anpassung, und
das Schreiben wird nur vermerkt — auf der Belegseite als erledigt, ohne Stufe
(Punkt 7). Eine Bestätigung steht als Anlass `sonstiges` da und fragt nicht
nach einer Zustimmung. Kein Betrag wird auf ein früheres Datum gelegt, als ein
Blatt belegt. Nennt ein Schreiben gar keinen Stichtag — eine Erhöhung, deren
„gilt ab“ nicht gelesen ist, oder eine Bestätigung aus einer Lesung von vor
dieser Entscheidung —, steht es ohne „gilt ab“ da, ist nie vorbelegt, und der
Vermieter trägt den Tag ein: beim Vertrag in der Bestätigung, auf der
Belegseite beim Anwenden.

**6. Lesen.** „Zuzüglich Nebenkosten“ direkt hinter einem Betrag, in den
Schreibweisen des Tages („zusätzlich NK“, „zzgl.“, „zuzgl.“, „plus“, „+“),
macht ihn zur Kaltmiete, auch wenn er unter der Gesamtmiete gelesen wurde; als
Gesamtzahlung fällt er dann weg. Der Erhöhungsbetrag ist eine neue Angabe im
Fragebogen (`erhoehung_betrag`) — gelesen, nie gerechnet, keine Spalte, und
aus ihm entsteht keine Stufe. Steht an einem Betrag des Schreibens das Zeichen
der Mark, am Wert oder im Ausschnitt, bleibt jeder Betrag leer, an dem nicht
ausdrücklich Euro steht, und ein leichter Hinweis sagt es. Die Gegenrechnung
läuft beim Vorschlag aus der abgelegten Rohfassung neu, damit diese Regeln
auch für Schreiben gelten, die vorher gelesen wurden.

**7. Die Belegseite.** Ein einzeln hochgeladenes Schreiben wird über dieselben
drei Zeichen zugeordnet. Hat es noch kein Objekt, wird in jedem gesucht; hat es
eines, in dessen Mietverhältnissen. Angeboten werden nur Treffer — auch mit
nur ungefährem Empfänger an derselben Anschrift, etwa das Schreiben an die
Ehefrau, wenn der Vertrag nur den Ehemann nennt. Das einzige Mietverhältnis
eines Hauses ohne Treffer, bis dahin als Ausschluss genannt (ADR 0119), wird
nicht mehr angeboten. Auch ein Schreiben ohne Stichtag bekommt seinen
Vorschlag, mit `gilt_ab: null` und ohne Vorauswahl. Vorausgewählt ist das
vorbelegte Mietverhältnis — und nichts, wenn ein noch nicht übernommener
Vertrag ebenso passt, wenn das Schreiben nach Punkt 2 nicht vorbelegt würde
oder wenn es an diesem Mietverhältnis nichts ändert. **`aendert_nichts`** heißt
dabei allein: eine Bestätigung, deren gelesene Beträge dem gleichen, was dort
am Stichtag gilt. Fehlt ein Betrag in Euro — keiner ist gelesen, oder einer
steht in Mark —, sagt das **`betrag_fehlt`**, und die Oberfläche fragt den
Betrag ab; ohne Stufe erledigen bleibt dort zusätzlich möglich, nie statt des
Anwendens. Angewendet wird weiter nur auf Bestätigung, und ein Schreiben nur
einmal; ein schon angewendetes oder erledigtes antwortet zuerst mit
`bereits_bestaetigt`. Beim Anwenden:

- nimmt die Belegseite wahlweise ein anderes „gilt ab“ und die drei neuen
  Beträge; ein Betrag, der dasteht, ersetzt den gelesenen, `null` heißt: er
  bleibt. So trägt der Vermieter bei einem Schreiben in Mark die Miete in Euro
  selbst ein; die Mark wird nie genommen. Nennt das Schreiben keinen Stichtag,
  ist das „gilt ab“ Pflicht; ohne es antwortet sie mit `rumpf_ungueltig` am
  Feld `gilt_ab`.
- muss der Stichtag nach dem Beginn und nicht nach dem Ende des gewählten
  Mietverhältnisses liegen, wie beim Vertrag. Eine Stufe am Beginn ersetzte
  die Miete des Vertrags selbst, eine davor gälte für eine Zeit, in der es das
  Mietverhältnis nicht gab.
- lässt sich jedes Schreiben an einem der angebotenen Mietverhältnisse ohne
  Stufe als erledigt vermerken (`ohne_stufe`), auch eines ohne Stichtag: es
  steht dann unter dessen Objekt und ist vom Vermieter geprüft, eine
  Anpassung entsteht nicht. Das ist der Weg für die Bestätigung, die nichts
  ändert, und für ein Schreiben zu einem früheren Vertrag. Bei einem Schreiben
  in Mark oder ohne gelesenen Betrag steht er nur neben dem Anwenden mit
  eingetragenem Betrag, nie an dessen Stelle.

**8. Danach gehört das Schreiben dazu.** Wird eine Erhöhung angewendet — mit
dem Vertrag oder auf der Belegseite — oder ohne Stufe erledigt, steht das
Schreiben danach unter dem Objekt des Mietverhältnisses und ist vom Vermieter
geprüft; mit dem Mietverhältnis verbindet es die Anpassung
(`mietanpassung.beleg_id`), ohne Stufe allein der Vermerk im Protokoll. Keine
Migration.

**9. Kein Modell entscheidet** (Regel 3). Verglichen werden Zeichenketten und
Daten; gerechnet wird nur, was abweicht, im Code.

## Begründung

**Warum auf dem Vertragsbildschirm.** Eine Mieterhöhung ändert die Miete eines
Vertrags. Wer seine Verträge mit den Erhöhungsschreiben hochlädt, prüft die
Miete dort, wo sie steht, und nicht nach der Einrichtung unter „Belege“, wo das
Schreiben kein Objekt hatte.

**Warum drei Zeichen statt Nachname und Lage.** Die Lage steht auf Schreiben
meist nicht, und wo sie steht, anders als am Bestand. Anschrift, Empfänger und
Datum stehen auf jedem Schreiben, und jedes schließt aus, was die anderen
offen lassen: dieselbe Anschrift hat jedes Mietverhältnis im Haus, denselben
Namen hat ein Mieter mit zwei Verträgen, und das Datum trennt dessen alten
Vertrag vom neuen und den Vormieter vom Nachmieter.

**Warum der Empfänger in jedem Treffer.** Anschrift und Datum sagen nur, dass
das Schreiben ins Haus ging, als dort jemand wohnte. Das trifft auf jedes
Mietverhältnis zu, das vor ihm begann. Als möglicher Treffer hätten sie die
Schreiben einer Vormieterin ohne Vertrag unter drei fremde Verträge gehängt
und auf der Belegseite die Erhöhung eines Mieters am Mietverhältnis eines
anderen wählbar gemacht — genau die Zuordnung, gegen die ADR 0119 die Sperre
gebaut hat: eine falsch zugeordnete Erhöhung ändert die Miete eines fremden
Mieters. Entschieden von Lasse am 2026-09-29 nach der Probe. Der Preis: ein
Schreiben, auf dem nicht einmal der Familienname eines Mieters steht — weil
er bis zur Unkenntlichkeit verlesen ist oder weil es an jemanden ohne Vertrag
geht —, ist nirgends ein Treffer. Auf main (ADR 0119) blieb es über die Lage
oder als einziges Mietverhältnis im Haus auf der Belegseite anwendbar; jetzt
bleibt es im Eingang, und die Stufe wird von Hand eingetragen (ADR 0156).

**Warum der Empfänger zwei Stärken hat.** Innerhalb eines Hauses sind Anschrift
und Datum für alle Mietverhältnisse gleich; die Vorbelegung hängt dort allein
am Namen. Ein Name, der in beiden Teilen um einen Lesefehler abweichen darf
oder dem der Vorname fehlt, trifft auch eine andere Person — die Vormieterin
mit ähnlichem Namen, die Frau Meier statt der Frau Maier. Für die Vorbelegung,
die der Vermieter in der Regel so bestätigt, verlangt die Regel deshalb Vor-
und Familienname und lässt nur in einem der beiden einen Lesefehler zu; am
2026-09-29 wichen die echten Treffer in höchstens einem Teil ab. Für einen
möglichen Treffer, den der Vermieter selbst anhakt, genügt weniger: derselbe
Familienname — das Schreiben an die Ehefrau, wenn der Vertrag nur den Ehemann
nennt, ließ sich auf main ebenso anwenden — oder ein ähnlicher Name ohne
widersprechenden Vornamen. Anreden und Bindewörter sind keine Namen: ein „u.“
als Anfangsbuchstabe passte zu jedem Vornamen mit U.

**Warum der ungefähre Empfänger die Anschrift braucht.** Derselbe Familienname
ist in einer Stadt kein seltener Zufall, und das Datum passt auf jedes
Mietverhältnis, das vor dem Schreiben begann. Zusammen machten sie einen
fremden Mieter gleichen Namens in einem anderen Haus zum wählbaren Kandidaten,
und ein Klick änderte seine Miete (zweite Durchsicht). Die Anschrift ist das
Zeichen, das diese Verwechslung ausschließt; das Schreiben an die Ehefrau geht
an dieselbe Anschrift und bleibt ein Treffer. Der genaue Empfänger braucht sie
nicht: derselbe Mensch mit einem Vertrag in einem anderen Haus — nach einem
Umzug, mit einer zweiten Wohnung — bleibt dort ein möglicher Treffer,
vorbelegt nie.

**Warum der genaue Name gewinnt.** Festlegung 1 belegt nur bei genau einem
Mietverhältnis vor; ob ein zweites, an dem derselbe Mensch nur ohne Vornamen
steht, als zweiter Treffer zählt, hat Lasse am 2026-09-30 entschieden: nein
(Festlegung 13). Der genaue Name ist das stärkere Zeichen, und die Vorbelegung
bleibt sichtbar und abwählbar. Der Preis ist bekannt: bei Eltern ohne Vornamen
im Vertrag neben dem Sohn mit dem Vornamen des Vaters ist das Schreiben an den
Vater beim Sohn vorbelegt. Nennen beide Verträge den Menschen genau — auch mit
Anfangsbuchstaben —, bleibt es bei keinem vorbelegt. An den echten Fällen vom
2026-09-29 ändert sich nichts.

**Warum es den Weg ohne Stufe gibt, aber keinen Knopf dafür.** Eine
Bestätigung, die nichts ändert, ein Schreiben in Mark und eines zu einem
früheren Vertrag ergeben keine Stufe, gehören aber zum Haus. Ließen sie sich
weder anwenden noch ablegen, blieben sie für immer im Eingang. Der Server
nimmt deshalb `ohne_stufe` an: das Schreiben wird abgelegt, ohne eine Miete
zu ändern, unter dem Objekt eines angebotenen Mietverhältnisses. Als Knopf
„Ohne Stufe erledigen“ vor dem Vermieter wäre das irreführend, und ein
Schreiben ohne Wirkung ist keine Aufgabe (Lasse, 2026-09-30, Festlegung 16):
es gehört ins Archiv, und zwar von selbst (Issue #495). Bis dahin zeigt die
Oberfläche den Weg nicht als allgemeinen Knopf. Ein
Schreiben, dem nur der Betrag in Euro fehlt, ändert dagegen etwas; es ist nur
nicht zu lesen, wie viel. Dort steht das Erledigen neben dem Anwenden mit
eingetragenem Betrag und nie an seiner Stelle — sonst stünde eine Erhöhung,
die angewendet gehört, als erledigt da (zweite Durchsicht, `betrag_fehlt`).

**Warum eine Erhöhung vor heute, mit dem Vertrag bestätigt, nicht fragt.** Wer
beim Einrichten eine Erhöhung von 2019 mit dem Vertrag bestätigt, sagt, dass
die Miete seitdem so gilt. Dieselbe Angabe als Stufe von Hand in der
Mietermaske fragt nicht (ADR 0209: eine Zustimmungsfrage zu einem Jahr wie
2015 wäre eine Frage ohne Nutzen); über die Einrichtung soll sie nicht anders
behandelt werden. Eine Erhöhung, die erst ab heute gilt, ist dagegen eine neue
Anpassung, und für sie bleibt es bei ADR 0119. Festgelegt von Lasse. Gespeichert
wird das mit dem einzigen vorhandenen Stand, der nicht fragt und kein Datum
einer Antwort verlangt: `erteilt` verlangt `zustimmung_am`
(`ma_datum_nur_mit_antwort`, Migration 0042), und einen Tag der Zustimmung
nennt kein Blatt. `nicht_noetig` heißt hier: es steht keine Frage offen; über
das Mietrecht sagt der Wert nichts. Deshalb bleibt die Antwort eintragbar
(Festlegung 15): eine Erhöhung, die vor zwanzig Tagen galt, ist beim
Einrichten bestätigt, und das Nein des Mieters kann noch kommen. Ohne diesen
Weg ginge die Kaltmiete danach nicht zurück, und die Oberfläche läse „braucht
keine Zustimmung“ über eine Mieterhöhung.

**Warum der Rückbau ein Haus stehen lässt.** `beleg.objekt_id` löscht mit
(Migration 0001). Scheitern das Abhaken und danach das Zurücksetzen der
Schreiben, fiele mit dem neuen Haus jedes Schreiben daran samt Lesung, und die
Dateien blieben ohne Zeile im Speicher. Das Haus, das stehen bleibt, ist dann
aber nicht leer: die Schreiben stehen darunter, als geprüft und ohne Stufe,
und löschte der Vermieter es, gingen sie doch mit — das Löschen eines Objekts
fragt nach Abrechnung, Zahlung und Anpassung, nicht nach Belegen. Bis zur
zweiten Durchsicht sagte das niemand: die Absage war der Serverfehler des
Schritts, der gescheitert war, mit dem Satz „versuchen Sie es noch einmal“,
und der zweite Versuch hörte „schon zu einer Mietstufe geworden oder als
erledigt vermerkt“. Jetzt sagt die Absage, was stehen geblieben ist, rät vom
Löschen ab und nennt den Weg, der die Miete richtig macht; das Protokoll hält
es am Vertrag und an jedem Schreiben fest, weil ein so stehen gebliebenes
Schreiben in der Datenbank aussieht wie ein erledigtes. Ein zweiter Versuch
nennt deshalb beide Lesarten, statt eine zu behaupten. Ein stehen gebliebenes
Objekt mit einer ehrlichen Absage ist der kleinere Schaden als ein verlorenes
Schreiben.

**Warum Postleitzahl und Ort nicht zählen.** Die Anschrift trennt die wenigen
Häuser eines Vermieters; das tun Straße und Hausnummer. Die Postleitzahl auf
einem der Schreiben war falsch gedruckt, und ein Ort wird mit und ohne Stadtteil
geschrieben (ADR 0223). Verglichen mit ihnen, fiele ein richtiges Schreiben
heraus; ohne sie fällt keines herein, das nicht auch Empfänger und Datum
teilt.

**Warum vorbelegt und nicht nur vorgeschlagen.** ADR 0119 wählte nur den
einzigen beidseitigen Treffer vor, weil vorausgewählt in der Praxis bestätigt
heißt. Hier stehen drei unabhängige Zeichen dahinter und die Eindeutigkeit
über alle Mietverhältnisse und offenen Verträge; die Vorbelegung ist sichtbar
und einzeln abzuwählen. Die Freigabe bleibt Pflicht (Regel 8): ohne sie
entsteht keine Stufe.

**Warum ganz oder gar nicht.** Ein Vertrag, dessen Mietverhältnis entsteht,
während eine seiner Erhöhungen scheitert, stünde mit der Anfangsmiete da — der
Zustand, den dieser Wunsch beheben soll —, und der Vermieter hielte ihn für
übernommen. Dasselbe Muster wie beim Lesen und Anhängen in ADR 0218.

**Warum der Unterzeichner nicht zählt.** Eigentümer, Profilinhaber und
Unterzeichner können drei verschiedene sein. Ein Vergleich mit dem Profil gäbe
bei jedem Schreiben eines Verwalters einen Hinweis, der keiner ist.

**Warum eine Bestätigung zum Datum des Schreibens.** Sie belegt, was an diesem
Tag galt, nicht seit wann. Jedes frühere Datum wäre geraten, und ein Betrag
auf einem Datum, das kein Blatt belegt, ebnet die Mietgeschichte ein (ADR 0085,
Issue #47). Nur, was abweicht, geht in die Stufe: eine Stufe mit demselben
Betrag wäre eine ohne Aussage.

**Warum die Datei mit zwei Schreiben nicht vorbelegt wird.** Ihre Lesung kann
den Stichtag des einen mit den Beträgen des anderen verbinden. Das Aufteilen
gibt es seit ADR 0218; bis dahin ist das Schreiben ein möglicher Treffer mit
Hinweis und keine Vorbelegung.

**Warum die Gegenrechnung beim Vorschlag noch einmal läuft.** Sie ist rein und
liest dieselbe Rohfassung wie beim Lesen. Ohne das gälten die neuen Regeln nur
für Schreiben, die danach gelesen werden, und die Schreiben vom 29.09. stünden
weiter ohne Kaltmiete da.

## Verworfene Alternativen

**Jede Kombination aus zwei Zeichen als möglicher Treffer.** Die erste Fassung
von Festlegung 1. Anschrift und Datum passen auf jedes Mietverhältnis im Haus;
siehe Begründung. Von Lasse am 2026-09-29 nach der Probe verworfen.

**Vorbelegen schon bei zwei Zeichen.** Anschrift und Empfänger passen auch zum
alten Vertrag desselben Mieters, Empfänger und Datum auch zu seinem Vertrag in
einem anderen Haus.

**Die Lage als Zeichen.** Sie steht auf den meisten Schreiben nicht; verlangt,
gäbe es fast nie eine Vorbelegung, und als Gegenzeichen schlösse ein anders
geschriebenes Geschoss den richtigen Vertrag aus.

**Postleitzahl oder Ort als Teil der Anschrift.** Siehe Begründung.

**Den Unterzeichner gegen das Profil halten**, wie beim Vertrag. Siehe
Begründung.

**Die Erhöhung sofort anwenden, sobald sie eindeutig ist.** Dann entstünde eine
Stufe ohne Handlung des Vermieters; Regel 8 und ADR 0119 schließen das aus.

**Das einzige Mietverhältnis im Haus weiter anbieten.** Es ist ein Ausschluss
und kein Treffer (ADR 0119) und wäre nach Festlegung 8 genau das fremde
Mietverhältnis, das nicht angeboten werden soll.

**Eine Bestätigung auf den Stichtag der letzten Erhöhung oder den Beginn
legen.** Das Blatt sagt nicht, seit wann der Betrag gilt.

**Den Erhöhungsbetrag als Spalte oder die alte Miete daraus rechnen.** Er ist
eine Differenz und eine Angabe des Blattes; eine Spalte bräuchte eine
Migration, und eine daraus gerechnete alte Miete stünde als gelesen da, ohne es
zu sein (ADR 0219).

**Die Erhöhungen nach der Übernahme einzeln auf der Belegseite anwenden
lassen.** Das ist der Weg, der am 2026-09-29 gescheitert ist; der Vermieter
müsste denselben Vertrag zweimal prüfen.

**Einen Lesefehler in beiden Namensteilen oder einen fehlenden Vornamen für
die Vorbelegung genügen lassen.** Die erste Fassung. Im selben Haus machte sie
aus einem ähnlichen Namen eine Vorbelegung an einem fremden Mietverhältnis
(Durchsicht vom 2026-09-30).

**Einen ungefähren Treffer ohne widersprechenden Vornamen die Vorbelegung
sperren lassen.** Vorschlag der zweiten Durchsicht; von Lasse am 2026-09-30
verworfen (Festlegung 13), siehe Begründung.

**Einen Anfangsbuchstaben nie als Vornamen zählen.** So gebaut nach der ersten
Durchsicht; von Lasse am 2026-09-30 verworfen: „K. Beispiel“ ist Karl
Beispiel, wenn der Familienname gleich ist.

**Den Personenabgleich aus ADR 0223 — gleicher Name ohne Lesefehler — auch für
den möglichen Treffer.** Dann fiele der im Vertrag verlesene Nachname vom
2026-09-29 („Köhler“ gegen „Hohler“) aus jedem Treffer heraus.

**Die Lage oder das einzige Mietverhältnis im Haus wieder als Kandidat auf der
Belegseite**, statt des Familiennamens allein. Beides passt ohne Empfänger und
ist nach Festlegung 8 genau das fremde Mietverhältnis, das nicht angeboten
werden soll.

**Ein Knopf „Ohne Stufe erledigen“ für den Vermieter**, bei jedem Schreiben
oder nur bei der Bestätigung ohne Abweichung und dem Schreiben in Mark. Von
Lasse am 2026-09-30 verworfen: irreführend, und ein Schreiben ohne Wirkung ist
keine Aufgabe (Festlegung 16, Issue #495).

**Eine Erhöhung vor heute als `erteilt` speichern.** Der Stand verlangt den Tag
der Zustimmung, und den nennt kein Blatt; ein ausgedachter Tag stünde als
Aussage des Mieters da.

**Ein ungefährer Treffer zählt bei der Eindeutigkeit nicht mit.** So stand es
nach der ersten Durchsicht. Dieselbe Person mit Wohnung und Garage und die
Eltern ohne Vornamen neben dem gleichnamigen Sohn wurden dadurch vorbelegt;
siehe Begründung. Nach der zweiten Durchsicht verworfen (Festlegung 13).

**Jeder ungefähre Treffer sperrt, auch mit widersprechendem Vornamen.** Dann
bekäme in einem Haus, in dem Eltern und Kind je einen Vertrag haben, oder in
dem „Hans Müller“ neben „Petra Müller“ wohnt, kein Schreiben eine Vorbelegung,
obwohl der Vorname sie trennt.

**Derselbe Familienname mit dem Datum als möglicher Treffer, ohne die
Anschrift.** Die Fassung nach der ersten Durchsicht; sie machte einen fremden
Mieter gleichen Namens in einem anderen Haus wählbar (Festlegung 14).

**Bei `nicht_noetig` jede Antwort abweisen.** Die Fassung bis zur zweiten
Durchsicht; das Nein eines Mieters zu einer eben bestätigten Mieterhöhung ließ
sich dann nicht eintragen, und die Kaltmiete ging nicht zurück
(Festlegung 15).

**Die Schreiben erst nach dem Abhaken des Vertrags vermerken**, damit der
doppelte Fehler beim Rückbau kein Schreiben stehen lässt. Er ließe dann den
Vertrag stehen: abgehakt, mit Objekt, aber ohne Mietverhältnis, und ein
zweiter Versuch hörte „bereits übernommen“. Der Fehler wandert, er
verschwindet nicht; entschieden ist deshalb die ehrliche Absage.

## Folgen

- 2026-09-29: Entscheidung und Code stehen in derselben Einreichung, entgegen
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
  Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
  ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
  und braucht keine Freigabe.
- 2026-09-29: `lib/mietanpassung.ts`: die Zuordnung ist ersetzt (`ordneZu` und
  `darfVorausgewaehltWerden` entfallen). Neu, rein: `anschriftPasst`,
  `personPasst`, `empfaengerPasst`, `datumPasst`, `zeichenZu`, `istTreffer`,
  `stichtagImMietverhaeltnis`, `ordneSchreibenZu`, `grundAus`, `zeichensatz`,
  `stichtagDes`, `geltendAm`, `abweichendeBetraege`. Der Typ `Betraege` steht
  jetzt dort. Die Werte von `Zuordnungsgrund` bleiben; `wohnung` und
  `einziges_im_haus` erzeugt der Server nicht mehr.
- 2026-09-29: `lib/server/mietanpassung.ts`: Schreiben und Ziele werden je
  Vermieter in einem Zug gelesen (`ladeSchreiben`, `offeneVertraege`,
  `zieleAusBestand`); `trageAnpassungEin` ist die eine Stelle, an der eine
  Anpassung entsteht, für Belegseite, Vertrag und Eingabe von Hand
  (ADR 0156); `vermerkeSchreiben` legt ein angewendetes Schreiben unter das
  Objekt. Der Anpassungsvorschlag trägt je Kandidat `zeichen`, `satz` und
  `objekt_id`, dazu `erhoehung_cent`, `nur_bestaetigung`,
  `stichtag_aus_schreiben` und `stichtag_satz`, alles additiv. Ein zweites
  Anwenden desselben Schreibens antwortet mit `bereits_bestaetigt`.
- 2026-09-29: `lib/server/vertragsanpassungen.ts` ist neu:
  `anpassungenZumVertrag` für den Vorschlag, `bestaetigungsmaengel`,
  `bereiteAnpassungenVor` und `wendeAnpassungenAn` für die Übernahme. Der
  Vertragsvorschlag trägt `mietanpassungen`, die Übernahme nimmt sie und
  antwortet mit `mietanpassungen` (Schreiben und entstandene Anpassung).
  `rohfassung` steht in `lib/server/rohfassung.ts`, damit Vertragsvorschlag
  und Mietanpassung nicht im Kreis voneinander abhängen; der
  Vertragsvorschlag reicht sie weiter.
- 2026-09-29: Die Übernahme baut zurück, was sie angelegt hat, wenn danach
  etwas scheitert — auch beim Verknüpfen und beim Abhaken des Vertrags, wo
  sie bis dahin nur eine Absage gab. `raeumeMieterAuf` aus
  `lib/server/stammdaten.ts` ist dafür exportiert.
- 2026-09-29: Der Vermerk `beleg.uebernommen` am Vertrag nennt die
  Erhöhungen; jedes mitbestätigte Schreiben bekommt einen eigenen, mit
  `mit_vertrag`.
- 2026-09-29: Der Fragebogen der Mietanpassung wächst von 36 auf 39 Angaben:
  `erhoehung_betrag` mit Fundstelle und `nur_bestaetigung`. Der
  Erhöhungsbetrag ist der einzige Betrag, der nur einmal gefragt wird —
  entgegen dem Grundsatz aus ADR 0085, jeden Betrag alt und neu zu fragen, und
  ohne dessen Grund zu berühren: er ist eine Differenz und keine Spalte, und
  mehrdeutig wird er nicht. Die Tabelle `HERKUNFT` hat 64 Einträge statt 63
  (`anpassung_waehrung_dm`, `nur_auffaellig`).
- 2026-09-29: Ein glatter Betrag mit Strich („700,-“) ist auch auf einem
  Anpassungsschreiben lesbar, wie seit ADR 0219 beim Vertrag.
- 2026-09-29: Nachgespielt (Kontext, „Die Probe“) an fünf echten Lesungen von
  Schreiben und fünf von Verträgen; nachgebaut sind der EG-Vertrag, die
  Schreiben der Vormieterin und für den Lauf nach dem Aufteilen die beiden
  Schreiben des UG und die beiden von 2009. An den echten Lesungen selbst:
  EG 2009 auf 620 €, 2. OG 2009 auf 590 €, EG 2019 auf 700 €, 2. OG 2019 auf
  670 € vorbelegt, die Datei mit zwei Schreiben nicht. Nach dem Aufteilen acht
  von acht wie in #470, davon zwei echte Lesungen (EG 2019, 2. OG 2019): dazu
  UG 2019 auf 340 €, die Bestätigung zum 28.10.2025 mit 95 € Vorauszahlung
  und unveränderter Kaltmiete, EG 2009 mit 55 €, 2. OG 2009 mit 50 €, die
  Schreiben der Vormieterin unter keinem Vertrag. Der echte Vertrag des 2. OG
  zählt in den Daten erst nach dem Aufteilen als offener Vertrag. Gegen den
  Bestand vom Mittag wählt die Belegseite die beiden Schreiben des UG vor und
  bietet für die übrigen kein Mietverhältnis an: ihre Verträge waren noch
  nicht übernommen.
- 2026-09-29: ADR 0119 bleibt in Kraft und ist unter Folgen fortgeschrieben,
  ADR 0223 unter Offene Punkte (die Gegenprobe an Schreiben ist entschieden),
  ADR 0085 unter Folgen (der Erhöhungsbetrag).
- 2026-09-29: Die Fälle mit Datenbank — Vorschlag, Übernahme mit Erhöhungen,
  die Absage ohne Anlegen, die Belegseite — stehen in `tests/uebernahme.test.ts`
  und laufen nur in der CI.
- 2026-09-29: **Für die Oberfläche (Nico)**, nichts davon ist hier gebaut:
  die Liste `mietanpassungen` unter dem Vertrag auf dem Prüfbildschirm mit
  Blatt, Hervorhebung von `vorbelegt`, Abwählen, Ändern von Beträgen und
  „gilt ab“ (bei `stichtag_aus_schreiben` mit `stichtag_satz`), und
  `mietanpassungen` in der Übernahme; `mietanpassungen` in ihrer Antwort; der
  Hinweis auf dem Prüfbildschirm, eine Mieterhöhung werde „nach der
  Einrichtung unter Belege“ angewendet; auf der Belegseite die Sätze aus
  `satz` statt `ZUORDNUNGSGRUND_TEXT` und die Hilfe zur Vorauswahl („Mieter
  und Einheit“), `erhoehung_cent`, `nur_bestaetigung`; die neuen Felder in
  `app/anbindung/typen.ts` und im Nachbau.
- 2026-09-30: Die Durchsicht ist eingebaut (Kontext, Festlegungen 9 bis 12).
  `lib/mietanpassung.ts`: `namensvergleich` (genau, ungefähr),
  `empfaengerVergleich`, `alleDrei`, `zustimmungMitVertrag`; `Zeichen` trägt
  `empfaenger_genau`; `personPasst` und `empfaengerPasst` heißen jetzt: genau
  oder ungefähr. `zeichensatz` sagt, wenn der Name nur teilweise stimmt;
  `grundAus` nennt dann „mieter“ statt „mieter_und_wohnung“.
- 2026-09-30: `lib/server/mietanpassung.ts`: `vorbelegbar` für Vertrag und
  Belegseite; je Kandidat `aendert_nichts`. `wendeAnpassungAn` nimmt
  `Anwendungsangaben` (`gilt_ab`, die drei neuen Beträge, `ohne_stufe`), prüft
  sie (`anwendungsmaengel`) und den Stichtag gegen das gewählte Mietverhältnis
  (`stichtagsmangel`, `rumpf_ungueltig` am Feld `gilt_ab`), antwortet zuerst
  mit `bereits_bestaetigt`, wenn das Schreiben angewendet oder erledigt ist,
  und nennt in der Antwort Schreiben, Objekt und Mietverhältnis;
  `mietanpassung_id` ist ohne Stufe null. `POST /api/belege/[id]/anpassung`
  reicht den Rumpf durch und vermerkt `beleg.uebernommen` am Schreiben, wie
  beim Vertrag.
- 2026-09-30: `lib/server/vertragsanpassungen.ts`: `planeAnpassungen`, rein,
  antwortet zuerst mit `bereits_bestaetigt` (409) und erst dann mit
  `rumpf_ungueltig` (422), und setzt die Zustimmung zum bestätigten
  „gilt ab“. `ordneSchreibenDemVertragZu`, `anpassungenZumVertrag` und
  `bereiteAnpassungenVor` nehmen den Tag.
- 2026-09-30: `lib/server/uebernahme.ts`: der Rückbau lässt ein neues Haus
  stehen, an dem noch ein Beleg hängt, und nimmt nur Mietverhältnis und
  Wohnung.
- 2026-09-30: Zwei Fälle mit Datenbank mehr in `tests/uebernahme.test.ts`,
  ebenfalls nur in der CI: auf der Belegseite eine Bestätigung ohne Stufe
  erledigt und ein Stichtag am Beginn abgewiesen; in der Übernahme ein schon
  angewendetes Schreiben mit `bereits_bestaetigt`. Die Abläufe dahinter sind
  vorher an einem Nachbau der Datenbank im Speicher gelaufen, mit ihren
  Bedingungen und der Kaskade an `beleg.objekt_id`.
- 2026-09-30: Eine mit dem Vertrag bestätigte Mieterhöhung vor heute trägt
  `nicht_noetig`, einen Stand, den der Kommentar der Spalte in Migration 0042
  mit „Der Anlass verlangt keine Zustimmung“ beschreibt. Anlass
  `mieterhoehung` mit `nicht_noetig` entsteht nur auf diesem Weg und bleibt
  daran erkennbar.
- 2026-09-30: **Für die Oberfläche (Nico)**, zusätzlich: `zeichen.empfaenger_genau`
  und der neue Satz; auf der Belegseite `aendert_nichts` je Kandidat, das
  Ändern von „gilt ab“ und Beträgen beim Anwenden, `ohne_stufe` — nicht als
  allgemeiner Knopf (Festlegung 16) —, die Antwort mit `mietanpassung_id` null und die Absagen
  `bereits_bestaetigt` und `rumpf_ungueltig` am Feld `gilt_ab`; beim Vertrag,
  dass sich `zustimmung` auf das gelesene „gilt ab“ bezieht.
- 2026-09-30: Die zweite Durchsicht ist eingebaut (Kontext, Festlegungen 13
  bis 15). `lib/mietanpassung.ts`: `istTreffer` nimmt den ungefähren
  Empfänger nur mit der Anschrift; `ordneSchreibenZu` zählt bei der
  Eindeutigkeit nur Ziele mit genauem Empfänger (Festlegung 13);
  `namensvergleich` nimmt einen passenden Anfangsbuchstaben bei gleichem
  Familiennamen als genau; neu `antwortMoeglich`.
- 2026-09-30: `lib/server/mietanpassung.ts`: der Belegvorschlag kommt ohne
  Stichtag aus (`gilt_ab` null, verglichen am Datum des Schreibens, keine
  Vorauswahl), `wendeAnpassungAn` verlangt dann `gilt_ab` und lässt
  `ohne_stufe` zu; `aendert_nichts` nur für eine Bestätigung mit gelesenen,
  gleichen Beträgen (`aendertNichts`), neu `betrag_fehlt` am Vorschlag
  (`betragFehlt`, auch in `vorbelegbar`); `beantworteZustimmung` nimmt die
  Antwort zu einer Mieterhöhung mit `nicht_noetig`; `vermerkeSchreiben` nennt
  beim Zurücknehmen, was sich nicht zurücksetzen ließ, und `wendeAnpassungAn`
  sagt es dann (`Liegengeblieben`); `GEPRUEFT_OHNE_STUFE` ist der Satz zu einem
  Schreiben, das geprüft ist, ohne dass eine Stufe daraus wurde.
- 2026-09-30: `lib/server/vertragsanpassungen.ts`: `betrag_fehlt` je
  Schreiben; `planeAnpassungen` trennt „schon eine Mietstufe“ von „geprüft ohne
  Stufe“. `lib/server/uebernahme.ts`: der Rückweg meldet, was stehen blieb
  (`Rueckstand`), und die Übernahme antwortet dann mit `rueckbauabsage` statt
  mit dem Fehler, der ihn auslöste. `lib/server/protokoll.ts`: neu
  `beleg.unvollstaendig_zurueckgenommen`, vermerkt von
  `POST /api/belege/[id]/uebernahme` und `POST /api/belege/[id]/anpassung`.
  `lib/vertrag.ts`: Kommentar zur Antwort auf die Zustimmungsfrage.
- 2026-09-30: Ein Fall mit Datenbank mehr in `tests/uebernahme.test.ts`, nur in
  der CI: auf der Belegseite ein Schreiben ohne Stichtag, angewendet erst mit
  „gilt ab“. Die Abläufe der zweiten Durchsicht (Schreiben ohne Stichtag,
  fehlender Betrag, doppelter Fehler beim Rückbau auch durch die Route mit
  Vermerk, das Nein zu einer bestätigten Mieterhöhung, derselbe Familienname in
  einem anderen Haus, Wohnung und Garage) sind vorher am Nachbau der
  Datenbank im Speicher gelaufen. An den echten Lesungen vom 2026-09-29 ändert
  sich nichts: die Probe gibt zeichengleich dasselbe aus.
- 2026-09-30: **Für die Oberfläche (Nico)**, zusätzlich: `betrag_fehlt` am
  Anpassungsvorschlag und je Erhöhung unter dem Vertrag — dann den Betrag in
  Euro abfragen, nie ein Ablegen an Stelle des Anwendens; `aendert_nichts` heißt nur
  noch „bestätigt, was gilt“; `gilt_ab` kann im Anpassungsvorschlag null sein,
  dann fragt die Belegseite das Datum ab; die Absage `zustand_unmoeglich` mit
  `stehen_geblieben` nach einer gescheiterten Übernahme oder Anwendung, deren
  Satz gezeigt gehört; und ein Ort, an dem sich die Antwort des Mieters zu
  einer bestätigten Mieterhöhung eintragen lässt, obwohl sie kein offener
  Punkt ist.
- 2026-09-30: **Postleitzahl und Ort bestätigen jetzt** (ADR 0228). Das
  Zeichen Anschrift ist die Stufe „passt“ der einen Regel für Anschriften:
  Straße und Hausnummer wie bisher, dazu Postleitzahl und Ort des Empfängers
  gegen die des Objekts oder des gelesenen Vertrags. Weicht eines ab — die
  vertauschten Ziffern vom 2026-09-29 —, passt die Anschrift weiter; weichen
  beide ab, nicht. `anschriftPasst` behält seine Signatur.
- 2026-09-30: Festlegung 16 ist mit ADR 0227 entschieden, gebaut wird in
  Einreichung B2b: ein Schreiben ohne Wirkung ordnet die Software ins Archiv
  ein, bei jedem Aufruf gegen den heutigen Stand berechnet, ohne Zuordnung zu
  Mieter oder Mietverhältnis und mit dem Satz, dass niemand es geprüft hat; es
  ist keine Aufgabe. Alles im Archiv kann der Vermieter zurückholen, auch was
  er selbst mit `ohne_stufe` archiviert hat: dann wird der Vermerk „geprüft
  ohne Stufe“ zurückgenommen, und es ist wieder eine Aufgabe. Ein Schreiben, zu
  dem kein Mietverhältnis gefunden wird oder das nach dessen Ende gilt, bleibt
  Aufgabe, auch an eine Person ohne Vertrag: der Vermieter wählt das
  Mietverhältnis dann selbst im Objekt, das die Einstufung dem Schreiben
  zuordnet (`von_hand`), oder archiviert es mit `ohne_stufe` auch ohne
  Mietverhältnis. Einen Knopf „Ohne Stufe erledigen“ gibt es weiter nicht.
- 2026-10-16: Punkt 2 geändert durch ADR 0392, im Absatz „Nicht vorbelegt
  wird“: eine Datei, in der ein zweites Schreiben beginnt, schließt die
  Vorbelegung nicht mehr aus, weil jeder Brief ein eigenes Schreiben ist.
  Punkt 5 geändert durch dieselbe Entscheidung: ohne lesbaren Stichtag fragt
  eine Erhöhung immer „Ab wann?“; eine reine Bestätigung gilt spätestens ab
  dem Briefdatum, wenn es vor dem Abrechnungsjahr des Hauses liegt, und fragt
  sonst „Seit wann?“, mit der dritten Antwort „Ab Briefdatum“. Punkt 4: mit
  zwei Briefen in einer Datei trägt jede Mietanpassung ihren Brief
  (Migration 0135), und die Datei gilt erst als geprüft, wenn jeder Brief
  erledigt ist.

## Offene Punkte

- 2026-09-29: ~~**Alte Erhöhungen fragen nach der Zustimmung.** Eine Erhöhung
  auf die Vergleichsmiete von 2019, beim Einrichten mit dem Vertrag bestätigt,
  steht wie jede andere mit offener Zustimmung da (ADR 0119). Ob beim
  Einrichten nachgetragene Erhöhungen ohne Frage bleiben, wie die Stufe von
  Hand (ADR 0209), ist nicht entschieden.~~ **Erledigt am 2026-09-30:** mit dem
  Vertrag bestätigt und vor heute geltend, fragt sie nicht (Festlegung 12);
  ab heute fragt sie wie bisher.
- 2026-09-30: **Auf der Belegseite fragt eine alte Erhöhung weiter** nach der
  Zustimmung, auch wenn sie Jahre zurückliegt. Festlegung 12 gilt für den Weg
  über den Vertrag; ob sie auch für ein einzeln angewendetes Schreiben gilt,
  ist nicht entschieden.
- 2026-09-29: **Eine Bestätigung erkennt nur eine neue Lesung.** Eine Lesung
  von vor dieser Entscheidung kennt `nur_bestaetigung` nicht; eine Bestätigung
  ohne Stichtag steht dort ohne „gilt ab“, und der Vermieter trägt es ein. Seit
  der zweiten Durchsicht (2026-09-30) auch auf der Belegseite; bis dahin endete
  ein solches Schreiben dort vor jeder Angabe.
- 2026-09-29: **Der Erhöhungsbetrag ist noch keine Gegenprobe.** Er ließe sich
  gegen die Stufe halten, die vor dem Stichtag gilt; gebaut ist das nicht.
- 2026-09-29: **Dieselbe Person mit zwei Verträgen im selben Haus** — eine
  Wohnung und eine Garage, oder der alte und der neue Vertrag nach einem Umzug
  ohne eingetragenes Ende — bekommt keine Vorbelegung. Ob dann die Lage oder
  die Art der Einheit entscheiden darf, ist offen. 2026-09-30: Das gilt, wenn
  beide Verträge sie genau nennen, auch mit Anfangsbuchstaben. Nennt einer sie
  nur ohne Vornamen, belegt der genaue vor (Festlegung 13).
- 2026-09-29: ~~**Ein Schreiben an jemanden ohne Vertrag** — am 2026-09-29 die
  Vormieterin — steht unter keinem Vertrag und auf der Belegseite ohne
  Kandidaten. Was der Vermieter damit tut, ablegen oder ihren Vertrag
  nachreichen, ist wie in ADR 0119 nicht entschieden. Das gilt nur, solange
  ihr Name keinem Mieter ähnelt; ähnelt er einem, steht das Schreiben dort als
  möglicher Treffer, vorbelegt nie (Festlegung 9). 2026-09-30: Ohne Kandidaten
  lässt es sich auch nicht als erledigt vermerken — dafür braucht es ein
  Mietverhältnis, dessen Objekt das Schreiben bekommt. Es bleibt im Eingang,
  bis das Archiv es übernimmt (Festlegung 16, Issue #495).~~ **Entschieden am
  2026-09-30** mit ADR 0227, gebaut wird in Einreichung B2b: steht sein Objekt
  fest, ist es eine Aufgabe „Zu diesem Schreiben wurde kein Mietverhältnis
  gefunden.“ Der Vermieter wählt das Mietverhältnis dort selbst (`von_hand`),
  lädt den Vertrag nach, archiviert es ohne Mietverhältnis oder entfernt die
  Datei. Von selbst ins Archiv kommt es nicht: ohne Vertrag im System ist
  nicht zu sagen, ob der Empfänger früher oder heute Mieter ist. Ein ähnlicher
  Name bleibt ein möglicher Treffer wie bisher.
- 2026-09-29: **Eine Datei mit zwei Schreiben** wird nicht vorbelegt, ihre
  Beträge stehen aber weiter gemischt da, bis der Vermieter sie aufteilt
  (ADR 0218).
- 2026-09-29: **Ein Name, der bis zur Unkenntlichkeit verlesen ist**, ergibt
  keinen Treffer, und auch sein Familienname nicht: das Schreiben bleibt im
  Eingang. Auf main stand es über die Lage oder als einziges Mietverhältnis
  eines Hauses zur Wahl. Wie oft das vorkommt, ist nicht gemessen. 2026-09-30:
  Mit ADR 0227 (gebaut in B2b) wählt der Vermieter das Mietverhältnis dann
  selbst, wenn die Anschrift oder die Zuordnung des Schreibens das Objekt
  nennt (`von_hand`).
- 2026-09-30: **Was der Name nicht trennen kann.** Gleicher Familienname und ein
  Vorname um einen Lesefehler („Anne“ gegen „Anna“), gleicher Vorname und ein
  Familienname um einen Lesefehler („Petra Maier“ gegen „Petra Meier“, „Anna
  Möller“ gegen „Anna Müller“), oder Vater und Sohn gleichen Namens, von denen
  nur einer einen Vertrag hat, und seit Festlegung 13 auch Eltern ohne
  Vornamen im Vertrag neben dem Sohn mit dem Vornamen des Vaters: ein
  Schreiben an den anderen passt genau und wird vorbelegt, wenn es sonst
  eindeutig ist. Die Sperre ist dann allein die
  Prüfung durch den Vermieter. Haben beide einen Vertrag im Haus, passt es bei
  beiden genau, und vorbelegt ist keines.
- 2026-09-30: ~~**Das Archiv für Schreiben ohne Wirkung** (Festlegung 16) ist
  nicht gebaut: wann genau ein Haus als bestätigt gilt, wie das Schreiben
  zugeordnet und mit welchem Grund es gezeigt wird, und ob es ohne Migration
  geht. Issue #495, eigene Einreichung.~~ **Entschieden am 2026-09-30** mit
  ADR 0227, gebaut wird in Einreichung B2b: das Archiv wird bei jedem Aufruf
  gegen den heutigen Stand berechnet, ohne Zeitpunkt, an dem ein Haus als
  bestätigt gilt. Am Dokument stehen Dokumentgruppe, gelesene Anschrift,
  Empfänger, Datum und ein Satz, dass die Software es eingeordnet und niemand
  es geprüft hat, mit dem Grund; zugeordnet wird nichts, auch das „Fertig“ der
  Vertragsprüfung schreibt nichts. Eine Migration braucht allein das
  Zurückholen, das für alles im Archiv gilt: eine Spalte, damit die Software
  ein zurückgeholtes Dokument nie wieder einordnet. Wo ein Name ins Archiv führt, muss er ohne Lesefehler
  gleich sein: „Was der Name nicht trennen kann“ (oben) legt so nichts still
  ins Archiv.
- 2026-09-30: **Ein Schreiben, das nach einem doppelten Fehler geprüft stehen
  blieb, sieht aus wie ein erledigtes.** Die Absage und der Vermerk
  `beleg.unvollstaendig_zurueckgenommen` sagen es; die Erhöhung daraus trägt
  der Vermieter von Hand ein, das Schreiben selbst wird nicht mehr zur Stufe.
  Ob es sich wieder öffnen lassen soll, und ob das Löschen eines Objekts, an
  dem noch Belege hängen, gesperrt oder nachgefragt werden soll
  (`loescheObjekt`), ist nicht entschieden. 2026-09-30: Das Wiederöffnen ist
  mit ADR 0227 entschieden, gebaut wird in B2b: ein solches Schreiben steht als
  „von Ihnen archiviert“ im Archiv und lässt sich zurückholen, der Vermerk
  „geprüft ohne Stufe“ wird zurückgenommen, und es ist wieder eine Aufgabe.
  Offen bleibt das Löschen eines Objekts.
- 2026-09-30: **Wo die Antwort zu einer bestätigten Mieterhöhung eingetragen
  wird**, ist in der Oberfläche nicht gebaut: sie ist kein offener Punkt, und
  eine Liste der Anpassungen je Mietverhältnis liefert der Server nicht. Der
  Server nimmt die Antwort über `POST /api/mietanpassungen/[id]/zustimmung`;
  die Kennung steht in der Antwort der Übernahme.
