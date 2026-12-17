---
id: 0227
titel: Ein Mieterhöhungsschreiben ohne Wirkung ordnet die Software ins Archiv ein, berechnet gegen den heutigen Stand und ohne Zuordnung zu Mieter oder Mietverhältnis, mit dem Satz, dass niemand es geprüft hat — eines, zu dem kein Mietverhältnis gefunden wird, bleibt Aufgabe, alles im Archiv lässt sich zurückholen, und was der Vermieter zurückholt, ordnet sie nie wieder ein
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/server/archiv.ts
  - lib/server/mietanpassung.ts
  - lib/mietanpassung.ts
  - lib/anschrift.ts
  - lib/vertrag.ts
  - lib/server/protokoll.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsvorschlag.ts
  - app/api/mietanpassungen/einstufung/route.ts
  - app/api/mietanpassungen/archiv/route.ts
  - app/api/belege/[id]/anpassung/route.ts
  - app/api/belege/[id]/zurueckholen/route.ts
  - supabase/migrations/0060_zuordnungsabgleich_und_frueherer_vertrag.sql
  - supabase/migrations/0069_zurueckgeholt.sql
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0068, 0073, 0078, 0119, 0141, 0145, 0213, 0219, 0223, 0226, 0228, 0234]
ersetzt:
geprueft: nein
---

## Kontext

Mit ADR 0226 gehört ein Mieterhöhungsschreiben zu dem Vertrag, dessen Miete es
ändert, und wird mit ihm als Mietstufe bestätigt. Übrig bleiben Schreiben, die
für den Betrieb keine Wirkung mehr haben, und solche, zu denen kein
Mietverhältnis gefunden wird. Am 2026-09-29 waren das beim Durchlauf mit den
echten Unterlagen eines Hauses die Schreiben der Vormieterin im 1. OG von 2009
und 2019, deren Vertrag nie im System ankam. Sie standen als offene Aufgabe im
Eingang. Der einzige Weg hinaus war das Erledigen ohne Stufe (`ohne_stufe`),
und als Knopf „Ohne Stufe erledigen“ wäre das irreführend (ADR 0226,
Festlegung 16; Issue #495).

Lasse hat am 2026-09-30 festgelegt:

1. Schließt der Vermieter die Prüfung seiner Verträge mit „Fertig“ ab, legt
   der Server die Schreiben ohne Wirkung selbst ab, ohne Klick. Nach der
   Einrichtung wird ein neu gelesenes Schreiben ebenso geprüft.
2. Ohne Wirkung ist ein Schreiben, das vor dem Beginn des Mietverhältnisses
   gilt, zu dem es gehört; eines, dessen Miete an diesem Tag schon genau so
   erfasst ist; eines mit Beträgen in Mark; und eines an eine Person ohne
   Vertrag im System, das vor dem Stichtag aus ADR 0213 gilt, dem 1. Januar
   des Vorjahres. Nie abgelegt wird, was eine Wirkung haben könnte: eine
   Erhöhung, die in ein Mietverhältnis fällt und etwas ändert, ein Schreiben
   ohne Betrag in Euro, ein jüngeres ohne gefundenen Empfänger. Im Zweifel
   nicht ablegen.
3. Zugeordnet wird so gut es geht: das Haus über die Anschrift, das
   Mietverhältnis, wenn der Empfänger passt.
4. Ein abgelegtes Schreiben lässt sich zurückholen.
5. Die Antwort nach dem „Fertig“ nennt, was abgelegt ist und was offen bleibt;
   die Oberfläche zeigt daraus eine Meldung mit „Jetzt prüfen“ und „Später“.
6. Kein Knopf „Ohne Stufe erledigen“.
7. Möglichst ohne Migration.
8. Ablegen erzeugt nie eine Stufe und ändert keine Miete.

Beim Bauen fielen zwei Dinge auf:

- **Beim „Fertig“ der Vertragsprüfung ging kein Aufruf an den Server.** Die
  Fußzeile des Prüfbildschirms ist ein Verweis. `upload_abschluss` ist das
  Abschicken einer Station vor dem Lesen (ADR 0080); dort sind die Schreiben
  noch gar nicht gelesen.
- **Für einen gespeicherten Zustand gab es keinen Ort ohne Migration.**
  `vom_nutzer_geprueft` ist die Nutzerhandlung aus Regel 8 und verlangt ein
  Objekt. `frueherer_vertrag` heißt laut Migration 0060 „Mietvertrag, nicht
  übernommen“. Das Protokoll wird nach ADR 0068 nie gelesen, entscheidet
  nichts, und ein gescheiterter Vermerk geht still verloren. Vorgeschlagen war
  deshalb Migration 0064 mit einer Spalte für Zustand und Grund.

Lasse hat die Migration zuerst unter der Bedingung freigegeben, dass die Liste
der Gründe nicht in der Datenbank festgeschrieben wird, und dann gefragt, warum
die Gründe überhaupt gespeichert werden müssen und welche es gibt. Am selben
Tag hat er entschieden:

9. **Das Archiv wird berechnet, nicht gespeichert.** Bei jedem Laden werden die
   ungeprüften Mieterhöhungsschreiben gegen den heutigen Stand eingestuft:
   ohne Wirkung ins Archiv, mit dem Grund, der heute gilt, sonst Aufgabe. Es
   gibt keinen gespeicherten Zustand und kein „zurückgeholt“. Wer ein Schreiben
   im Archiv für falsch hält, öffnet es und wendet es an. Keine Migration.
10. **Die Anschrift ist der Anker.** Für das Archiv genügt die Zuordnung zum
    Haus. Einheit und Mietverhältnis nennt sie nur, wenn der Empfänger genau zu
    einem bestätigten Mieter passt (ADR 0226). Ohne lesbare Anschrift, aber mit
    dem genauen Namen eines Mieters, ergibt sich das Haus aus dem Mieter.
    Führen weder Anschrift noch Name zu einem Haus, kommt das Schreiben nie ins
    Archiv: es könnte die heutige Miete bestimmen. Alt allein ist kein Grund,
    denn eine Erhöhung von 2019 für einen heutigen Mieter bestimmt dessen
    heutige Miete.
11. Beim „Fertig“ darf der Server die Schreiben ihrem Haus zuordnen, soweit
    sicher, über die vorhandene Spalte `beleg.objekt_id`. Die Antwort nennt
    `abgelegt` und `offen`. Die Dokumentenliste liefert die Einstufung je
    ungeprüftem Schreiben, berechnet.
12. **Eine lesbare Anschrift, die zu keinem Haus des Vermieters gehört**, ist
    ein Grund ohne Wirkung: „Die Anschrift gehört zu keinem Ihrer Häuser.“ Das
    ist ungefährlich, weil berechnet wird: legt der Vermieter das Haus später
    an, stuft das nächste Laden das Schreiben neu ein.

**Die Probe.** Die Einstufung ist an den Lesungen vom 2026-09-29 nachgespielt
worden, ohne Namen in der Ausgabe. Echt sind der Bestand vom Mittag (vier
Mietverhältnisse mit ihren Stufen), die Lesungen der Datei mit den beiden
Schreiben des UG, von EG 2009, EG 2019, 2. OG 2009, 2. OG 2019 und die des
Vertrags des 2. OG. Nachgebaut sind wie in der Probe zu ADR 0226 der am 29.09.
entfernte EG-Vertrag, die beiden aufgeteilten Schreiben des UG und die beiden
Schreiben der Vormieterin: das von 2009 aus seinem echten Text, weil es mit dem
Fragebogen eines Vertrags gelesen war, das von 2019 nach der Tabelle in
ADR 0226, beide mit einem Platzhalter für den Namen.

Nach den Festlegungen 2 und 9 bis 12 kam ein Schreiben an eine Person ohne
Vertrag im System, vor dem Abrechnungszeitraum, von selbst ins Archiv
(`ohne_vertrag`). An den Daten, wie sie am Mittag standen — der EG-Vertrag
entfernt, der des 2. OG als Folgeseite eines anderen Dokuments —, hätte das die
vier Schreiben an EG und 2. OG ins Archiv gestellt: ihre Mieter waren nicht im
System. Die beiden von 2019 bestimmen aber die heutige Miete dieser Mieter.
Lasse hat daraufhin am 2026-09-30 entschieden:

13. **Kein Archiv von selbst für ein Schreiben ohne Vertrag.** Passt die
    Anschrift zu einem seiner Häuser, der Empfänger aber zu keinem Mieter —
    eine Vormieterin, oder ein heutiger Mieter, dessen Vertrag fehlt —, ist das
    Schreiben eine Aufgabe mit dem Satz „Zu diesem Schreiben wurde kein
    Mietverhältnis gefunden.“ Nur eine Anschrift, die zu keinem seiner Häuser
    gehört, steht von selbst im Archiv. Weder eine lesbare Anschrift noch ein
    passender Name: nicht zuzuordnen, Aufgabe.
14. **Die Wege an dieser Aufgabe.** Der Vermieter übernimmt es, indem er das
    Mietverhältnis selbst aus denen dieses Hauses wählt — der Server lässt
    dafür ein Mietverhältnis zu, das nicht vorgeschlagen ist, nur in diesem
    Fall, nur in diesem Haus und ausdrücklich gekennzeichnet; die Sperre aus
    ADR 0119 bleibt sonst. Er lädt den fehlenden Vertrag hoch, und die
    Einstufung ordnet das Schreiben danach von selbst zu. Er archiviert es —
    das ist seine Entscheidung und darf gespeichert sein, über den Weg
    `ohne_stufe`, auch ohne Mietverhältnis, sobald das Haus feststeht; im
    Archiv steht es als „von Ihnen archiviert“. Oder er entfernt die Datei.
15. **Die Belegliste bleibt, wie sie auf `main` ist.** Die Einstufung kommt
    aus einem eigenen Aufruf, der den Bestand einmal je Anfrage lädt. Die
    Oberfläche zeigt das Archiv erst nach dem „Fertig“ oder nach der
    Einrichtung.

**Die Durchsicht vom 2026-09-30.** Ein unabhängiger Prüfer hat den Bau gegen
diese Festlegungen gehalten, an Probeskripten, an einem Nachbau der Datenbank
im Speicher und an den echten Lesungen, ohne Namen in der Ausgabe. Gefunden hat
er, alle Namen und Anschriften hier erfunden:

- **Eine Anschrift, die um ein Zeichen abweicht, legte Schreiben ins Archiv,
  die die heutige Miete bestimmen** (`fremde_anschrift`). Die Hausnummer muss
  im Vergleich aus ADR 0226 genau gleich sein; unter ADR 0226 kostete eine
  Abweichung nur die Vorbelegung, hier entschied sie über das Archiv. Am
  Bestand vom Mittag standen mit einem angehängten Buchstaben an der
  Hausnummer, einer um eins versetzten Nummer oder der Anschrift des
  Absenders statt der des Empfängers vier von fünf Schreiben im Archiv,
  darunter die beiden, die die heutige Miete bestimmen. Ebenso bei „Frau
  Muster“ ohne Vornamen, bei „Grünlesweisen“ statt „Grünleswiesen“ und bei
  einem Objekt, dessen Hausnummer im Straßenfeld steht.
- **„Vor Beginn“ archivierte auch Schreiben aus der heutigen Mietzeit und an
  andere Menschen.** Die Regel sah nur den genauen Empfänger und das „gilt
  ab“: ein verlesenes „gilt ab“ (das Jahr, oder das Datum des Mietvertrags),
  die Garage desselben Mieters, deren Vertrag fehlt, Mutter und Tochter
  gleichen Namens und „Petra Maier“ neben „Petra Meier“ (nach ADR 0226 ein
  genauer Name) legten Erhöhungen ab, die eine heutige Miete bestimmen.
- **Das „Fertig“ schrieb ein Objekt, das nicht sicher war, und hielt das
  Schreiben danach dort fest.** Wohnte der genaue Empfänger in einem anderen
  Objekt als dem der Anschrift, verschwand nach dem „Fertig“ der richtige
  Vorschlag, und zur Wahl von Hand standen fremde Mieter. Gab es dieselbe
  Anschrift in zwei Orten und war nur das eine Objekt angelegt, fand die
  Einstufung das später angelegte nicht mehr, und von Hand ließ sich die
  Erhöhung einer fremden Mieterin an einem Mieter des ersten Objekts anwenden:
  dessen Kaltmiete ging ab 01.07.2019 von 500 € auf 610 €.
- **Nach dem „Fertig“ gingen die Schreiben mit ihrem Objekt, wenn es gelöscht
  wurde** (`beleg.objekt_id … on delete cascade`, Migration 0001), samt Lesung.
- **Zwei Wege trugen nicht:** ein Vertrag, der nachgereicht und als früherer
  abgelegt wird (ADR 0213), ordnete das Schreiben nicht zu, und an der Aufgabe
  „nach dem Ende“ bot die Belegseite weder einen Vorschlag noch die Wahl von
  Hand.

Daraufhin ist am 2026-09-30 festgelegt worden, als sichere Umsetzung der
Festlegungen 2, 10, 13 und 14:

16. **Eine Anschrift, die zu keinem Objekt gehört, legt vorerst nichts ins
    Archiv.** Lasse will eine Regel für das Auslesen und die Fehlertoleranz von
    Anschriften in der ganzen Anwendung, mit ADR 0213 und 0223 als
    Ausgangspunkt, und keine weitere Variante nur für das Archiv. Bis sie
    steht, ist ein solches Schreiben Aufgabe („nicht zuzuordnen“). Wo eine
    gelesene Anschrift einem Objekt zugeordnet wird, steht an einer Stelle, und
    dort wird die Regel eingesetzt, wenn sie kommt.
17. **Das „Fertig“ schreibt nichts.** Die Zuordnung zum Objekt ist berechnet
    wie das Archiv und steht an jeder Einstufung. Geschrieben wird allein bei
    einer Handlung des Vermieters: beim Anwenden und beim Archivieren. Passt der
    Empfänger genau zu einem Mieter in einem anderen Objekt, ist das ein
    Vorschlag nach ADR 0226 und keine Aufgabe „kein Mietverhältnis gefunden“ im
    Objekt der Anschrift. Die Wahl von Hand bleibt auf das Objekt beschränkt,
    das die Einstufung dem Schreiben zuordnet.
18. **„Vor Beginn“ nur, wenn es sicher ist:** der Empfänger ist genau der
    Mieter eines früheren Mietverhältnisses oder eines als früher abgelegten
    Vertrags im selben Objekt, und das Datum des Schreibens — nicht nur das
    „gilt ab“ — liegt vor dem Beginn des heutigen Mietverhältnisses dieser
    Einheit. Sonst Aufgabe. Für den abgelegten Vertrag gilt der eigene Grund
    aus Festlegung 19.
19. **Ein neuer Grund, „gehört zu einem früheren Vertrag“:** der Empfänger ist
    genau der Mieter eines Vertrags, der als früherer abgelegt ist (ADR 0213,
    `beleg.frueherer_vertrag`), im selben Objekt, und das Schreiben liegt in
    dessen Zeit, vor dem Beginn des Nachfolgers. So trägt „Vertrag hochladen“
    auch, wenn der Vertrag als früherer abgelegt wird.
20. **Die Aufgabe „nach dem Ende“ bekommt dieselben Wege** wie „kein
    Mietverhältnis gefunden“: das Mietverhältnis von Hand wählen, nur in diesem
    Objekt, und archivieren.

Mit diesen Regeln ergibt die Probe:

- **Nach der Einrichtung**, die Erhöhungen mit ihren Verträgen bestätigt,
  bleiben die beiden Schreiben der Vormieterin als Aufgabe
  (`kein_mietverhaeltnis`), dem Objekt zugeordnet. Sonst ist nichts
  einzustufen.
- **Ohne bestätigte Erhöhungen** sind die sechs Schreiben des UG, EG und 2. OG
  Aufgabe (`aendert_miete`), je an ihrem Mietverhältnis, und die der
  Vormieterin Aufgabe (`kein_mietverhaeltnis`).
- **Solange die Verträge des EG und des 2. OG gelesen, aber nicht übernommen
  sind**, sind deren Schreiben Aufgabe (`vertrag_offen`).
- **Wie die Daten am Mittag standen**, sind die vier Schreiben an EG und 2. OG
  Aufgabe (`kein_mietverhaeltnis`), dem Objekt zugeordnet, nicht Archiv. Die
  Datei mit den beiden Schreiben des UG ist Aufgabe (`aendert_miete`).
- **Am selben Bestand mit einer Anschrift, die um ein Zeichen abweicht** —
  angehängter Buchstabe, versetzte Nummer — **oder mit der Anschrift des
  Absenders** steht keines der fünf Schreiben im Archiv (vor der Durchsicht
  vier von fünf).
- **Die Bestätigung von 2025 im UG** steht im Archiv (`schon_erfasst`), wenn
  340 € seit 2019 und 95 € Vorauszahlung seit dem 28.10.2025 schon eingetragen
  sind, sonst ist sie Aufgabe.

**Die Regel für Anschriften steht seit ADR 0228**, am selben Tag auf `main`
gekommen, als eigene Einreichung vor dieser (dort Festlegung 4). Sie ist die
Regel, auf die Festlegung 16 wartet: zwei Stufen, „passt“ so streng wie beim
Vertrag, „fremd“ erst bei klar anderer Straße (`gehoertZuKeinemHaus`), alles
dazwischen eine Aufgabe. Den Weg „Nie wegen der Anschrift archivieren“ hat
Lasse dort abgewählt: eine Anschrift, die klar zu keinem Objekt gehört, ist ein
guter Grund, nur muss sie klar sein. Die Gegenprobe gegen die Anschrift des
Vermieters im Profil weist ADR 0228 dem Archiv zu.

**Nachgelesen am Code am Abend des 2026-09-30** (`main` bei `1724158`), wo ein
Schreiben ohne Wirkung heute hängen bleibt und was schon da ist:

- **An drei Stellen bleibt es hängen.** Auf dem Prüfbildschirm der Verträge
  ist nur erledigt, was `vom_nutzer_geprueft` oder `frueherer_vertrag` trägt
  (`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`); ein Schreiben
  ohne passenden Vertrag bleibt dort für immer offen, und der Kasten dazu sagt
  „Sonst wenden Sie es nach der Einrichtung unter „Belege“ an“
  (`components/pruefbildschirm.tsx`). In der Dokumentenliste steht es ohne
  Objekt als `im_eingang` (`status` in `lib/server/belege.ts`). Und die
  Belegseite (`components/anpassungspruefung.tsx`) bietet nur das Anwenden an;
  `ohne_stufe` zeigt sie absichtlich nicht (ADR 0226, Festlegung 16), und er
  braucht auf `main` ein angebotenes Mietverhältnis — ein Schreiben an eine
  Vormieterin ohne Vertrag hat keines und kommt nirgends hin.
- **`GET /api/mietanpassungen/offen` führt nicht die Schreiben**, sondern die
  Anpassungen, deren Zustimmung aussteht (`offeneZustimmungen`).
- **Der Abschluss der Einrichtung ist `POST /api/einrichtung/abschluss`**
  (`schliesseAbUndBestaetige` in `lib/server/abschluss.ts`). Die in #495
  genannte Route `/api/einrichtung/upload/abschluss` ist das Abschicken einer
  Station vor dem Lesen (ADR 0080), wie oben.
- **Anschrift, Empfänger und Datum liegen schon in der Lesung**, in der
  Rohfassung der jüngsten Lesung (`beleg_extraktion.gelesen`, ADR 0089):
  `objekt_strasse`, `objekt_hausnummer`, `objekt_plz`, `objekt_ort`, der
  Empfänger als `mieter` mit Vor- und Familienname und `schreiben_datum`,
  sonst `gilt_ab`, zusammengesetzt in `schreibenAusLesung`
  (`lib/server/mietanpassung.ts`). Beim Mietvertrag dieselben
  Anschriftfelder, die Mieter und `mietbeginn`; ein Datum des
  Vertragsschlusses fragt der Fragebogen nicht. `listeBelege` holt die
  Rohfassung für Verträge und Schreiben schon heute, für den Namen des
  Dokuments (#473).
- **`frueherer_vertrag` setzt nur der Vermieter**: mit „Als früheren Vertrag
  ablegen“ oder bei „Mieter ausgezogen“, über
  `POST /api/belege/[id]/frueherer-vertrag` (`legeAlsFruehererVertragAb`,
  `legeAusgezogenAb` in `lib/server/uebernahme.ts`); der Server rechnet dabei
  nur nach, dass der Stichtag greift. Die Dokumentenliste zeigt ihn als Stand
  „früherer Vertrag“.
- **Siebzehn Dokumentarten** (`Dokumentart` in `lib/vertrag.ts`, gleich der in
  `lib/beleg/feldverzeichnis.ts`), beschriftet in `DOKUMENTART_TEXT`. Das Wort
  **Kategorie** ist intern besetzt: `Kategorie` in
  `lib/beleg/feldverzeichnis.ts` sind `traegt_kosten`, `ohne_geld`,
  `sperrfach` und `unklar` (ADR 0040).
- **Die Wörter.** Der Belegstatus `abgelegt` und der Stand „abgelegt“ der
  Dokumentenliste heißen schon „hochgeladen, noch nicht gelesen“ (ADR 0079,
  ADR 0141). „Erledigt“ ist in ADR 0226 eine Handlung des Vermieters
  (`ohne_stufe`, `GEPRUEFT_OHNE_STUFE`). „Eingeordnet“ ist im Produkt die
  Arbeit der Software („noch nicht eingeordnet“, ADR 0073). „Archiv“ steht auf
  keinem Bildschirm; ADR 0141 nennt im Text die ganze Seite „Dokumente“ „das
  Archiv“.

**Lasse hat am Abend des 2026-09-30 präzisiert** (Kommentar in #495):

> Müssen wir es wirklich zuordnen? Reicht nicht, wenn wir es in die
> Überkategorien unterteilen: Mietvertrag, Rechnung, Betriebskostenabrechnung,
> Mietschreiben und Sonstiges, und dazu die Adresse, den Empfängernamen und das
> Datum, das wir ausgelesen haben?

> Ist ‚abgelegt mit Grund‘ die richtige Beschreibung? Das könnte man so auch
> lesen, als ob es der Mensch nach Durchsicht war.

Und zum Zurückholen: „ja, zurückholen passt“. Daraus, jeweils von ihm
bestätigt:

21. **Keine gespeicherte Zuordnung zu Mieter oder Mietverhältnis.** Am
    Dokument im Archiv stehen die Überkategorie, die gelesene Anschrift, der
    Empfängername und das Datum. Ein schon bekanntes Haus bleibt dran, neu
    zugeordnet wird nichts. Dazu ein Satz, warum es im Archiv liegt.
22. **Ein Archiv für alles ohne Wirkung.** Die früheren Verträge aus ADR 0213
    stehen in derselben Ansicht, unter Mietvertrag.
23. **Nicht „abgelegt“.** Was die Software einordnet, sagt, dass die Software
    es eingeordnet und niemand es geprüft hat, und warum.
24. **Zurückholen.** Was der Vermieter zurückholt, ordnet die Software nie
    wieder von selbst ein. Eine Migration dafür ist freigegeben.
25. Die Sicherung bleibt: ein Schreiben, das die heutige Miete berühren kann,
    wird nie von selbst eingeordnet.

Ein Entwurf vom selben Abend hat daraus eine gespeicherte Einordnung gemacht,
mit Spalten für Grund und Zeitpunkt, und den berechneten Weg dieser
Entscheidung verworfen. **Lasse hat am 2026-09-30 abends entschieden: „0227“.**
Es bleibt beim berechneten Weg; seine Wünsche vom Abend kommen hier hinein, der
Entwurf ist verworfen (Verworfene Alternativen).

Bei der Durchsicht dieser Fassung am selben Abend hat Lasse den Punkt
abgelehnt, dass nur zurückzuholen ist, was die Software eingeordnet hat:

26. **„alles sollte zurückholbar sein“.** Zurückholen lässt sich alles im
    Archiv: was die Software eingeordnet hat, was der Vermieter selbst
    archiviert hat, und der frühere Vertrag. In allen drei Fällen ordnet die
    Software das Dokument danach nie wieder von selbst ein.

Die übrigen Punkte der Durchsicht hat er nicht beanstandet (Entscheidung, am
Ende).

**Nachgelesen am Code, was das Ablegen und das Archivieren setzen** (`main`
bei `ed48840`):

- **Archivieren** (`ohne_stufe`, `vermerkeSchreiben` in
  `lib/server/mietanpassung.ts`) setzt am Kopf `vom_nutzer_geprueft` und
  `objekt_id`, sonst nichts: keine Anpassung, keine Stufe, keine Miete. Das
  Zurücknehmen einer Bestätigung (`DELETE /api/belege/[id]/bestaetigen`) sperrt
  bei einer freigegebenen Abrechnung (`bereits_freigegeben`), eine Wache für
  Kostenbelege; ein Schreiben ohne Stufe ist in keine Abrechnung eingegangen.
- **Als früherer Vertrag ablegen** (`legeAlsFruehererVertragAb`,
  `legeAusgezogenAb` in `lib/server/uebernahme.ts`) setzt `frueherer_vertrag`
  und, wenn gewählt, `objekt_id`, legt Messzeilen im `zuordnungsabgleich` an
  (ADR 0213, Punkt 6) und vermerkt `beleg.frueher_abgelegt` im Protokoll mit
  Nachfolger, Auszug und der Antwort zur Frage nach dem Auszug. Es entsteht
  kein Mietverhältnis, und **kein Ende wird gesetzt**, auch beim Auszug nicht:
  der Auszug steht nur in der Antwort und im Vermerk. Die Übernahme lehnt einen
  Kopf mit `frueherer_vertrag` ab (`ladeVertragskopf`) und rechnet den Stichtag
  bei jeder Übernahme selbst nach (Absage `frueherer_vertrag`).
- **Übernahme ohne Prüfbildschirm** (#390, ADR 0203): die Prüfseite übernimmt
  klar gelesene Verträge an ein vorgeschlagenes Objekt beim Öffnen von selbst
  (`vertragOhneBlick`, mit `angesehen: false`).

## Entscheidung

**Ein ungeprüftes Mieterhöhungsschreiben, das sicher keine Wirkung hat, ordnet
die Software ins Archiv ein. Das wird bei jedem Aufruf gegen den heutigen Stand
berechnet und nicht gespeichert. Am Dokument im Archiv stehen seine
Dokumentgruppe, die gelesene Anschrift, der gelesene Empfänger, das gelesene
Datum und ein Satz, dass die Software es eingeordnet und niemand es geprüft hat,
mit dem Grund — keine Zuordnung zu Mieter oder Mietverhältnis und kein Objekt,
das nicht schon daran stand. Sonst ist es eine offene Aufgabe. Wird zu einem
Schreiben kein Mietverhältnis gefunden, steht aber sein Objekt fest, ist es eine
Aufgabe, an der der Vermieter das Mietverhältnis selbst wählt, den Vertrag
nachreicht, das Schreiben archiviert oder die Datei entfernt. Alles im Archiv
lässt sich zurückholen, auch was der Vermieter selbst archiviert hat und der
frühere Vertrag; was er zurückholt, ordnet die Software nie wieder ein. Gespeichert wird
nur, was der Vermieter tut: Anwenden, Archivieren, Zurückholen. Keine Stufe
entsteht ohne seine Wahl, und keine Miete ändert sich von selbst.**

Im Einzelnen:

**1. Berechnet.** Eingestuft wird jeder Kopf der Art Mietanpassung — nach
ADR 0234 die geltende Art (`beleg.geltende_art`), also die bestätigte, sonst
die gelesene —, der nicht vom Vermieter
geprüft und nicht zu einer Stufe geworden ist, gegen die Mietverhältnisse im
Bestand mit ihren Stufen, die gelesenen, noch nicht übernommenen Verträge
(ADR 0226) und die als frühere abgelegten Verträge (ADR 0213). Kommt ein
Vertrag dazu, zu dem ein Schreiben passt, oder legt der Vermieter ein Objekt
an, ist es beim nächsten Aufruf anders eingestuft. Ein neuer Grund braucht nur
Code. Andere Dokumentarten kommen nicht von selbst ins Archiv; dafür bräuchte
es je eine eigene Entscheidung nach diesem Muster.

**2. Fünf Gründe, aus denen die Software ein Schreiben ins Archiv einordnet**,
jeder mit kurzen Worten und einem Satz mit den Daten des Schreibens. Bei
`vor_beginn` und `frueherer_vertrag` muss der Name in Vor- und Familienname
gleich sein, ohne Lesefehler (`gleicherEmpfaenger`, strenger als der genaue
Empfänger aus ADR 0226), und eine Lage, die das Schreiben nennt, muss lesbar
sein und zur Einheit passen.

- `vor_beginn` („gilt vor Beginn des heutigen Mietverhältnisses“): das
  Schreiben gilt vor dem Beginn jedes Mietverhältnisses seines genauen
  Empfängers, und das nächste davon ist ein früheres — in seiner Einheit
  folgte schon ein anderes —, liegt im Objekt des Schreibens, sein Mieter
  heißt gleich, und das Schreiben ist vor diesem Beginn geschrieben. Nur, wenn
  dieser Beginn spätestens am Stichtag aus ADR 0213 lag; sonst reicht der
  Vertrag davor in den Abrechnungszeitraum, und es bleibt Aufgabe.
- `frueherer_vertrag` („gehört zu einem früheren Vertrag“): der Empfänger
  heißt wie der Mieter eines Vertrags, der als früherer abgelegt ist, unter dem
  Objekt des Schreibens, und das Schreiben ist in dessen Zeit geschrieben und
  gilt dort: nach seinem Beginn, vor dem nächsten Beginn eines
  Mietverhältnisses im Objekt und nicht nach einem gelesenen Mietende. Ohne
  eine dieser Grenzen ist die Zeit nicht zu sagen, und es bleibt Aufgabe.
- `schon_erfasst` („Miete ist schon so erfasst“): es fällt in das
  Mietverhältnis, zu dem der Empfänger genau passt und dessen Objekt die
  Anschrift nennt. Bei einer reinen Bestätigung gleicht jeder gelesene Betrag
  dem, was dort an ihrem Tag gilt (`aendertNichts`, ADR 0226). Bei einer
  Erhöhung beginnt genau an ihrem Stichtag eine Stufe mit genau ihren
  Beträgen, und der Stichtag liegt vor heute.
- `in_mark` („Beträge in DM“): der Empfänger ist gefunden, die Beträge stehen
  in DM, keiner in Euro, und das Schreiben gilt vor dem 1. Januar 2002.
- `fremde_anschrift` („Die Anschrift gehört zu keinem Ihrer Objekte“): die
  Anschrift ist lesbar und gehört nach ADR 0228 zu keinem Objekt
  (`gehoertZuKeinemHaus`); sie ist nicht die Anschrift des Vermieters im
  Profil; sie passt zu keinem gelesenen, noch nicht übernommenen Vertrag; und
  der Empfänger heißt nicht genau wie ein Mieter im Bestand oder in einem
  offenen Vertrag. Legt der Vermieter das Objekt später an, ist das Schreiben
  beim nächsten Aufruf neu eingestuft.

Die Zuordnung, die diese Gründe prüfen, ist die aus ADR 0226 (`istTreffer`,
Namensvergleich) mit der Anschriftregel aus ADR 0228; sie wird gebildet und
wieder verworfen, gespeichert wird davon nichts (Punkt 6).

**Ein Schreiben an eine Person ohne Vertrag im System ist kein Grund**, wenn
die Anschrift zu einem Objekt passt oder der Empfänger zu einem Mieter führt,
gleich wie alt es ist. Ob die Empfängerin eine Vormieterin ist oder ein
heutiger Mieter, dessen Vertrag fehlt, lässt sich nicht unterscheiden. Am
2026-09-29 hätte dieser Grund die Erhöhungen von 2019 für EG und 2. OG ins
Archiv gestellt, weil ihre Verträge fehlten, und genau diese Schreiben bestimmen
die heutige Miete; der Vermieter hätte sie dort nie gesucht.

**3. Vom Vermieter archiviert** (`von_ihnen_archiviert`, „von Ihnen
archiviert“): ein Schreiben, das geprüft ist, ohne dass eine Stufe daraus
wurde. Es steht im selben Archiv und heißt so, wie es war: eine Handlung des
Vermieters, nicht der Software. Es lässt sich zurückholen (Punkt 10).

**4. Kein Mietverhältnis gefunden, und nach dem Ende.** Kein Treffer
(`istTreffer`, ADR 0226) unter den Mietverhältnissen — im Objekt des
Schreibens, wenn es eines hat, auch unter beendeten — und bei keinem offenen
Vertrag, und das Objekt steht fest: das am Schreiben oder das eine, zu dem die
Anschrift gehört. Dann ist es eine Aufgabe (`kein_mietverhaeltnis`) mit dem Satz
„Zu diesem Schreiben wurde kein Mietverhältnis gefunden.“, gleich wie alt, auch
ohne Betrag, ohne Stichtag oder in DM — außer es gehört zu einem früheren
Vertrag (Punkt 2). Dieselben Wege hat ein Schreiben, das nach dem Ende jedes
Mietverhältnisses seines genauen Empfängers gilt (`nach_ende`): die Belegseite
schlägt ein beendetes Mietverhältnis nicht vor. Die Wege:

- **Übernehmen**: Schlägt die Belegseite kein Mietverhältnis vor und passt kein
  offener Vertrag, nennt der Vorschlag in `von_hand` das Objekt, das die
  Einstufung dem Schreiben zuordnet, und seine Mietverhältnisse, mit Einheit,
  Mietern, Beginn, Ende und dem, was dort gilt. Wählt der Vermieter eines und
  schickt `von_hand: true`, wird angewendet wie sonst: „gilt ab“ und Beträge
  wie gelesen oder geändert, der Stichtag gegen Beginn und Ende, die Zustimmung
  wie auf der Belegseite. Nur in diesem Fall nimmt der Server ein
  Mietverhältnis, das nicht vorgeschlagen ist; sonst gilt die Sperre aus
  ADR 0119. Die Antwort und der Vermerk im Protokoll tragen `von_hand`.
- **Vertrag hochladen**: Die Einstufung ordnet das Schreiben danach von selbst
  zu — an den Vertrag, solange er nicht übernommen ist, an sein
  Mietverhältnis, sobald er es ist, und ins Archiv, wenn er als früherer
  abgelegt wird und das Schreiben in seine Zeit fällt.
- **Archivieren**: `ohne_stufe` ohne `mietverhaeltnis_id`. Das Schreiben ist
  dann geprüft, unter dem Objekt, das die Einstufung ihm zuordnet, ohne Stufe
  und ohne Mietverhältnis. Das geht auch an einem Schreiben mit Vorschlägen;
  steht kein Objekt fest, sagt die Absage, es zuerst zuzuordnen.
- **Löschen**: die Datei entfernen, wie jede andere.

**5. Nie von selbst im Archiv**, sondern Aufgabe mit dem Grund, warum: ein
Schreiben, das in ein Mietverhältnis fällt und dort etwas ändert oder ändern
kann (`aendert_miete`); eines, das zu einem noch nicht übernommenen Vertrag
gehört (`vertrag_offen`); eines, das zu mehr als einem Mietverhältnis passt,
zu einem Mieter mit der Anschrift eines anderen Objekts, oder dessen Empfänger
nur so ähnlich heißt wie ein Mieter (`mehrdeutig`); eines ohne Betrag in Euro
(`betrag_fehlt`) oder ohne Stichtag (`ohne_stichtag`), wo der Empfänger
gefunden ist; eines, das nach der Lesung keine Mietanpassung ist oder nicht mit
ihrem Fragebogen gelesen wurde (`keine_anpassung`); eines, zu dem weder
Anschrift noch Empfänger zu genau einem Objekt führen, auch eines mit einer
Anschrift, die nach ADR 0228 `unklar` ist, oder `fremd`, wo eine Gegenprobe aus
Punkt 2 anschlägt (`nicht_zuzuordnen`); eines vor dem Beginn eines Mietverhältnisses, das
nicht sicher aus einem früheren Vertrag stammt — das Mietverhältnis ist das
heutige seiner Einheit, der Name weicht ab, das Datum des Schreibens
widerspricht dem „gilt ab“, eine gelesene Lage passt nicht
(`vor_beginn_offen`) —, eines vor dem Beginn eines früheren, das erst im
Abrechnungszeitraum begann (`frueherer_vertrag_im_zeitraum`), und eines nach
dem Ende (`nach_ende`). Ein zweites Schreiben in derselben Datei, oder Seiten
ohne Text, halten jedes Schreiben aus dem Archiv (`zweites_schreiben`). Und
eines, das der Vermieter zurückgeholt hat (`zurueckgeholt`, Punkt 10), wo die
Einstufung es sonst ins Archiv stellte; sonst trägt es den Grund, den sie
ohnehin nennt.

**6. Die Zuordnung ist berechnet und dient nur der Prüfung.** Das Objekt ist
das am Schreiben, sonst das eine, zu dem die Anschrift gehört, und ohne lesbare
Anschrift das des Mieters, zu dem der Empfänger genau passt. Ist der Empfänger
genau Mieter in einem Mietverhältnis, das die Belegseite vorschlägt, aber nur
in anderen Objekten als dem der Anschrift, steht kein Objekt fest: eines von
beiden ist verlesen. Das Mietverhältnis steht nur da, wenn der Empfänger genau
passt und die Anschrift nicht widerspricht. Der Vertrag steht da, wenn das
Schreiben zu einem gehört, der noch nicht übernommen oder als früherer abgelegt
ist. Hat das Schreiben ein Objekt, weil der Vermieter es zugeordnet hat, zählen
nur dessen Mietverhältnisse, wie auf der Belegseite (ADR 0226, Punkt 7).
Welches Objekt eine gelesene Anschrift meint, entscheidet eine Stelle
(`zurAnschrift`), mit der Regel aus ADR 0228 (`lib/anschrift.ts`).

An einer **Aufgabe** trägt die Einstufung Objekt, Mietverhältnis und Vertrag,
soweit berechnet: sie führen zum Vorschlag der Belegseite und zur Wahl von Hand
(Punkt 4). An einem **Dokument im Archiv** trägt sie davon nichts, außer dem
Objekt, das schon am Beleg steht. Gespeichert wird keine Verknüpfung zu Mieter,
Einheit oder Mietverhältnis, auch keine vorgeschlagene.

**7. Was am Dokument im Archiv steht.**

- **Die Dokumentgruppe**, eine von fünf: Mietvertrag, Rechnung,
  Betriebskostenabrechnung, Mietschreiben, Sonstiges. Intern heißt sie
  `dokumentgruppe`, weil `Kategorie` besetzt ist. Abgeleitet aus der geltenden
  Art (ADR 0234) an **einer** Stelle im Code, als vollständige Zuordnung jeder
  der siebzehn Arten, neben `DOKUMENTART_TEXT` in `lib/vertrag.ts`. Keine
  Spalte: ändert sich die Art, folgt die Gruppe von selbst.

  | Dokumentgruppe | Dokumentarten |
  |---|---|
  | Mietvertrag | `mietvertrag` |
  | Mietschreiben | `mietanpassung` |
  | Betriebskostenabrechnung | `eigene_abrechnung` |
  | Rechnung | `rechnung`, `abschlagsrechnung`, `gebuehrenbescheid`, `versicherungsbeitrag`, `mahnung`, `messdienstabrechnung` |
  | Sonstiges | `leistungsnachweis`, `lieferschein`, `informationsblatt`, `eigene_notiz`, `angebot`, `kontoauszug`, `sonstiges`, `unlesbar` |

  „Rechnung“ sind damit genau die Arten mit `traegt_kosten`. Die
  Messdienstabrechnung steht unter Rechnung: sie ist die Abrechnung eines
  Dienstleisters und trägt Kosten; Betriebskostenabrechnung ist die eigene an
  den Mieter.
- **Die gelesene Anschrift, der Empfänger und das Datum**, wie gelesen, aus
  der Rohfassung der jüngsten Lesung; keine neuen Spalten. Beim Schreiben das
  Datum des Schreibens, sonst sein „gilt ab“; beim Vertrag der Mietbeginn.
- **Das Objekt nur, wenn es schon daran steht.** Das Einordnen setzt und
  ändert `beleg.objekt_id` nicht.
- **Ein Satz, warum es im Archiv steht**, und wer es eingeordnet hat
  (Punkt 9).

**8. Ein Archiv für alles ohne Wirkung.** Zum Archiv gehören die Schreiben,
die die Software eingeordnet hat (Punkt 2), die der Vermieter archiviert hat
(Punkt 3), und die früheren Verträge aus ADR 0213, unter der Dokumentgruppe
Mietvertrag. **`frueherer_vertrag` bleibt die Quelle für den früheren
Vertrag**: er ist immer eine Handlung des Vermieters, und der Satz „von der
Software eingeordnet“ wäre für ihn falsch. Was zum Archiv gehört, legt **eine**
Regel an einer Stelle im Server fest, und die Ansicht bekommt alle drei aus
einem Aufruf. Der Schlüssel für den früheren Vertrag in dieser Antwort darf
nicht mit dem Grund `frueherer_vertrag` aus Punkt 2 zusammenfallen, der ein
Schreiben meint. Alle drei lassen sich zurückholen (Punkt 10).

**9. Was gesagt werden muss.** Überall, wo ein Dokument aus dem Archiv
erscheint — Dokumentenliste, Archiv, Belegseite, Prüfbildschirm —, sagt ein
Satz, wer es eingeordnet hat und warum:

- **Von der Software eingeordnet**: dass die Software es eingeordnet hat, dass
  niemand es geprüft hat, und der Grund. Vorschlag: „Von der Software
  eingeordnet, nicht von Ihnen geprüft: {Grund}.“, etwa „…: gilt vor Beginn
  des heutigen Mietverhältnisses.“
- **Vom Vermieter archiviert**: „Von Ihnen archiviert.“
- **Früherer Vertrag**: dass der Vermieter ihn als früheren Vertrag markiert
  hat und er nicht übernommen ist.

Die Bildschirmtexte gehören der Oberfläche (Nico); festgelegt ist hier, was
gesagt werden muss. Nicht verwendet wird für das, was die Software tut,
„abgelegt“ — es liest sich wie eine Durchsicht durch den Vermieter und heißt im
Produkt schon „hochgeladen, noch nicht gelesen“ (ADR 0079, ADR 0141) —, und
ebenso wenig „erledigt“ oder „archiviert“, beides Handlungen des Vermieters.
„Eingeordnet“ ist im Produkt schon die Arbeit der Software. Die Ansicht heißt
„Archiv“; ADR 0141 nennt im Text die ganze Seite „Dokumente“ so, ab hier heißt
nur diese Ansicht so. Für die Gründe gilt die Wortliste aus ADR 0145: Objekt,
Einheit. Auch intern trägt kein Name eine Handlung, die keiner getan hat: die
Antwort des „Fertig“ heißt `eingeordnet`, nicht `abgelegt`.

**10. Zurückholen.** Alles im Archiv lässt sich zurückholen. Was es bewirkt,
hängt davon ab, wer das Dokument dorthin gebracht hat; gemeinsam ist allen
drei Fällen: das Dokument ist danach wieder offen, **die Software ordnet es
nie wieder von selbst ein**, gleich was sich am Bestand ändert, und keine Miete
und keine Stufe ändert sich.

- **Von der Software eingeordnet** (Punkt 2): gesetzt wird nur, dass
  zurückgeholt ist. Das Schreiben ist wieder eine offene Aufgabe
  (`zurueckgeholt`, Punkt 5). Geht nur, solange die Einstufung es im
  Augenblick des Aufrufs ins Archiv stellt.
- **Vom Vermieter archiviert** (Punkt 3): der Vermerk „geprüft ohne Stufe“
  wird zurückgenommen, `vom_nutzer_geprueft` geht auf nein, und das Schreiben
  ist wieder eine offene Aufgabe, die sich anwenden, von Hand übernehmen oder
  wieder archivieren lässt. Geht nur, wenn aus dem Schreiben keine Anpassung
  geworden ist. Das Objekt bleibt am Beleg: der Vermieter hat unter ihm
  archiviert, und ein schon bekanntes Objekt bleibt (Festlegung 21); ein
  anderes ordnet er über die Zuordnung zu (ADR 0065). Die Wache
  `bereits_freigegeben` gilt hier nicht, weil ein Schreiben ohne Stufe in keine
  Abrechnung eingegangen ist; das Zurückholen ist deshalb ein eigener Weg und
  nicht `DELETE /api/belege/[id]/bestaetigen`.
- **Früherer Vertrag** (ADR 0213): `frueherer_vertrag` wird zurückgenommen, und
  es ist wieder ein offener Vertrag auf dem Prüfbildschirm, der übernommen
  werden kann. Das Objekt bleibt, aus demselben Grund. Die Messzeilen im
  `zuordnungsabgleich` und der Vermerk vom Ablegen bleiben stehen: sie halten
  fest, was damals gewählt war, und eine spätere Übernahme legt eigene an. Ein
  Ende eines Mietverhältnisses ist beim Ablegen nie gesetzt worden, auch beim
  Auszug nicht; es gibt also nichts zurückzunehmen. **Der Auszug geht dabei
  nicht mit**, weil er nirgends am Beleg steht: die Antwort des Zurückholens
  sagt deshalb in einem Satz, dass ein beim Ablegen angegebener Auszug bei der
  Übernahme wieder anzugeben ist. Die Übernahme rechnet den Stichtag weiter
  selbst nach; begann der Nachfolger oder lag der Auszug vor dem Stichtag,
  antwortet sie wie bisher mit `frueherer_vertrag`, und der Vermieter kann ihn
  wieder als früheren ablegen. **Ein zurückgeholter Vertrag wird nie ohne
  Prüfbildschirm übernommen** (#390, ADR 0203): der Vermieter hat gesagt, dass
  er ihn ansehen will. Der Server lehnt für ihn `angesehen: false` ab, und der
  Vertragsvorschlag nennt, dass er zurückgeholt ist.

Gespeichert wird das in **genau einer Spalte** am Beleg, `zurueckgeholt_am
timestamptz`, leer, solange nicht zurückgeholt ist, gesetzt beim Zurückholen,
dazu ein Vermerk im Protokoll mit dem Fall (ADR 0068). Die Spalte reicht für
alle drei Fälle: welcher Fall es war, sagen die übrigen Spalten
(`vom_nutzer_geprueft`, `frueherer_vertrag`, die Art), und was sie verbietet,
ist in allen dreien dasselbe — ein Einordnen oder Übernehmen ohne den
Vermieter. Legt der Vermieter das Dokument danach selbst wieder ab, ist das
seine Handlung und geht; die Spalte bleibt gesetzt und hält nur die Software
fern. Keine neue Tabelle, die Zugriffsregeln von `beleg` gelten unverändert
(Regel 6); kein Grund und kein Zustand der Einordnung kommt in die Datenbank.
Die Migration hat Lasse freigegeben; gebaut wird sie mit dem Code. Wendet der
Vermieter ein Schreiben aus dem Archiv an, verlässt es das Archiv mit dem
Anwenden, auch ohne Zurückholen.

**11. Die Aufrufe.** `GET /api/mietanpassungen/einstufung` liefert die
Einstufung aller Mieterhöhungsschreiben, die zu keiner Stufe geworden sind, mit
`archiv`, `grund`, `grund_text` und `satz`, an einer Aufgabe dazu `objekt_id`,
`mietverhaeltnis_id` und `vertrag_id` wie berechnet, an einem Dokument im
Archiv stattdessen `dokumentgruppe`, Anschrift, Empfänger und Datum und
`objekt_id` nur vom Beleg — für Archiv, Aufgaben und Zähler. Der Bestand wird
einmal je Anfrage geladen, die Seiten nur für Schreiben, die sonst ins Archiv
kämen. Die Einstufung ändert nichts. `GET /api/belege` bleibt, wie es ist, und
`GET /api/mietanpassungen/offen` auch: es führt die Zustimmungen, nicht die
Schreiben. Das „Fertig“ der Vertragsprüfung ist
`POST /api/mietanpassungen/archiv`: es stuft ein und antwortet mit
`eingeordnet` und `offen`. Es schreibt nichts, weder Objekt noch Haken noch
Stufe; die Route vermerkt nur `mietanpassungen.eingeordnet` im Protokoll. Der
Abschluss der Einrichtung (`POST /api/einrichtung/abschluss`) braucht keinen
eigenen Schritt: berechnet steht das Archiv beim nächsten Aufruf da.

**12. Kein Knopf „Ohne Stufe erledigen“, keine Stufe, kein Modell.** Wer ein
Dokument im Archiv für falsch hält, holt es zurück oder, bei einem Schreiben,
öffnet es und wendet es an: an einem vorgeschlagenen Mietverhältnis oder, wo
die Belegseite keines vorschlägt, von Hand. Kein Modell entscheidet (Regel 3):
verglichen werden Zeichenketten, Daten und Beträge, über dieselbe Zuordnung wie
beim Vertrag. Das Einordnen setzt nie `vom_nutzer_geprueft`, und eine Stufe
entsteht nur aus der Wahl des Vermieters (Regel 8).

Festgelegt beim Festhalten, von Lasse am 2026-09-30 durchgesehen und nicht
beanstandet:

- **`fremde_anschrift` wird vergeben**, nach ADR 0228 und mit drei
  Gegenproben: nicht die Anschrift im Profil, kein offener Vertrag mit dieser
  Anschrift, kein Empfänger, der genau wie ein Mieter heißt. Festlegung 16
  wartete auf die Regel aus ADR 0228; dort hat Lasse „Nie wegen der Anschrift
  archivieren“ abgewählt.
- **Das Archivieren durch den Vermieter schreibt das Objekt**, das die
  Einstufung berechnet (Punkt 4, wie Festlegung 14): ein geprüfter Beleg muss
  eines tragen (`beleg_geprueft_hat_objekt`). Es ist die einzige Stelle, an der
  ein berechnetes Objekt gespeichert wird, und nur auf seine Handlung.
- **Die Zuordnung der siebzehn Arten** zu den fünf Gruppen, besonders die
  Messdienstabrechnung unter Rechnung.
- **Der Name `dokumentgruppe`**; das Wort auf dem Bildschirm wählt die
  Oberfläche.
- **Ohne Prüfbildschirm keine Meldung nach dem „Fertig“** (Offene Punkte).

Den Punkt, dass nur zurückzuholen ist, was die Software eingeordnet hat, hat
Lasse abgelehnt (Festlegung 26, Punkt 10).

Festgelegt beim Einarbeiten von Festlegung 26, zur Durchsicht durch Lasse:

- **Das Objekt bleibt beim Zurückholen**, beim selbst archivierten Schreiben
  wie beim früheren Vertrag.
- **Der Auszug eines früheren Vertrags geht beim Zurückholen nicht mit**, mit
  einem Hinweis in der Antwort; ein Ende ist nie gesetzt worden.
- **Ein zurückgeholter Vertrag geht nie ohne Prüfbildschirm durch.**
- **Messzeilen und Vermerke vom Ablegen bleiben stehen.**

## Begründung

**Warum berechnet.** Lasse hat gefragt, warum der Grund überhaupt gespeichert
werden müsse. Gespeichert wäre er für zwei Dinge gewesen: damit der Vermieter
im Archiv sieht, warum ein Schreiben dort liegt, und damit ein zurückgeholtes
nie wieder von selbst eingeordnet wird. Das Erste leistet die Berechnung
genauso, und sie nennt den Grund, der heute gilt, nicht den von damals. Das
Zweite braucht keinen gespeicherten Grund, sondern nur die eine Tatsache, dass
der Vermieter zurückgeholt hat; die ist seine Handlung und darf gespeichert
sein wie das Anwenden und das Archivieren. Für den Vermieter heißt berechnet:
bekommt ein Schreiben wieder Wirkung — ein Vertrag wird nachgereicht, ein
Objekt angelegt, ein Beginn berichtigt —, steht es beim nächsten Aufruf wieder
als Aufgabe da, ohne dass jemand daran denken muss. Das Archiv stimmt immer mit
dem heutigen Stand. Auf einen gespeicherten Zustand müsste jeder Weg achten,
der Bestand ändert, und einer wird vergessen. Die Gründe stehen im Code
(`ABLAGEGRUENDE`, `AUFGABENGRUENDE`) und sind ohne Migration zu erweitern. Das
war Lasses Bedingung schon an die erste Migration.

**Warum keine gespeicherte Zuordnung zu Mieter oder Mietverhältnis.** Die
Zuordnung aus ADR 0226 ist für die Vorbelegung gebaut, und dort bestätigt der
Vermieter sie. Im Archiv sieht er sie nie an. Eine Zuordnung, die danebenliegt,
ist dort schlimmer als keine: sie stünde als Tatsache am Mietverhältnis eines
fremden Mieters, und niemand hätte sie geprüft. Die gelesene Anschrift, der
Empfänger und das Datum sagen dasselbe, ohne etwas zu behaupten, und der
Vermieter findet das Schreiben über sie. Für die Prüfung, ob ein Schreiben
Wirkung hat, braucht es die Zuordnung trotzdem; dort wird sie gebildet und
wieder verworfen.

**Warum das Objekt nur bleibt und nicht gesetzt wird.** Ein Objekt, das schon
am Dokument steht, hat der Vermieter oder eine bestätigte Übernahme gesetzt.
Setzte das Einordnen eines, wäre es eine neue Zuordnung ohne Prüfung — genau
das, was Lasse am Abend abgewählt hat. Dazu kommt, was die Durchsicht gezeigt
hat: ein gesetztes Objekt aus einer verlesenen Anschrift hielt das Schreiben
fest, und das Löschen des Objekts nahm es mit.

**Warum eine Dokumentgruppe und nicht die Art.** Siebzehn Arten sind für ein
Archiv zu fein; der Vermieter sucht einen Vertrag, eine Rechnung, ein Schreiben
an den Mieter. Als Ableitung an einer Stelle kann die Gruppe der Art nicht
widersprechen, und eine bestätigte Art (ADR 0234) nimmt sie mit.

**Warum der frühere Vertrag im selben Archiv steht, aber in seiner Spalte
bleibt.** Für den Vermieter ist beides dasselbe: ein Dokument, das nichts mehr
bewirkt. Zwei Ablagen dafür hießen zwei Orte zum Suchen. Der Unterschied ist,
wer es dorthin gebracht hat: den früheren Vertrag immer der Vermieter, das
Schreiben meist die Software. Bliebe `frueherer_vertrag` nicht die Quelle,
stünde über dem Vertrag der falsche Satz. Eine Regel dafür, was zum Archiv
gehört, und je ein Satz, wer es eingeordnet hat, halten beide Aussagen richtig.

**Warum „eingeordnet“ und nicht „abgelegt“.** Lasses Einwand: „abgelegt mit
Grund“ liest sich, als hätte ein Mensch das Dokument durchgesehen. Dazu heißt
„abgelegt“ im Produkt schon „hochgeladen, noch nicht gelesen“, und
„archiviert“ und „erledigt“ beschreiben Handlungen des Vermieters.
„Eingeordnet“ ist im Produkt das Wort für einen Schluss der Software aus dem
Gelesenen, „geprüft“ der Stand, den nur der Vermieter setzt. Der Satz stellt
beide nebeneinander und lässt keinen Zweifel, wer was getan hat. Ein Vermieter,
der „von der Software eingeordnet, nicht von Ihnen geprüft“ liest, weiß, dass
er nachsehen darf und niemand es für ihn getan hat.

**Warum alles zurückholbar ist.** Lasse: „alles sollte zurückholbar sein“.
Für den Vermieter ist das Archiv ein Ort, und was dort liegt, soll er dort
auch wieder herausholen können, gleich wer es hingelegt hat. Ein Archiv, aus
dem nur ein Teil zurückkommt, müsste er verstehen, bevor er es benutzt. Auch
ein Irrtum des Vermieters selbst — ein Schreiben zu früh archiviert, ein
Vertrag, der doch nicht der frühere ist — braucht einen Weg zurück, und bis
dahin gab es für den selbst archivierten nur das Zurücknehmen der Bestätigung
mit einer Wache für Kostenbelege und für den früheren Vertrag gar keinen.

**Warum Zurückholen endgültig ist.** Wer ein Dokument zurückholt, sagt, dass
es nicht ins Archiv gehört, oder dass er es selbst ansehen will. Ordnete die
Software es beim nächsten Aufruf wieder ein, fiele derselbe Irrtum ein zweites
Mal, und diesmal still. Die Berechnung allein kann das nicht wissen, deshalb
die eine Spalte. Beim Vertrag heißt „nie wieder von selbst“ auch: keine
Übernahme ohne Prüfbildschirm, denn auch sie ist ein Schluss der Software, den
der Vermieter nicht ansieht.

**Warum beim früheren Vertrag nur die Markierung zurückgeht.** Das Ablegen hat
nichts anderes gesetzt, das wirkt: kein Mietverhältnis, kein Ende, keine Miete.
Das Objekt hat der Vermieter gewählt; die Messzeilen und der Vermerk sind
Geschichte und sollen es bleiben. Der Auszug wäre das Einzige, was verloren
geht, und er steht nur im Protokoll, das nach ADR 0068 nichts entscheidet.
Ihn aus dem Protokoll zurückzuholen, hieße, es doch entscheiden zu lassen;
still verschwinden darf er auch nicht. Deshalb der Hinweis.

**Warum ein Schreiben ohne Vertrag nicht von selbst ins Archiv kommt.** Die
Probe hat es gezeigt: ohne Vertrag im System ist nicht zu unterscheiden, ob der
Empfänger ein früherer Mieter ist oder ein heutiger, dessen Vertrag fehlt oder
dessen Name bis zur Unkenntlichkeit verlesen ist. Im zweiten Fall bestimmt eine
alte Erhöhung die heutige Miete — am 2026-09-29 die von 2019 für EG und 2. OG,
deren Verträge fehlten. Ein fehlender Vertrag darf sie nicht still ins Archiv
legen. Der Stichtag hilft dabei nicht: er sagt, ob ein Zeitraum noch
abgerechnet wird, nicht, ob eine Miete heute noch gilt.

**Warum die fremde Anschrift erst mit ADR 0228 ein Grund ist.** Der Vergleich,
der eine Anschrift einem Objekt zuordnete, vertrug in der Hausnummer keinen
Lesefehler. Solange er die Vorbelegung entschied, kostete ein Lesefehler einen
Klick, den der Vermieter sieht. Als Grund fürs Archiv entschied er, ob eine
Erhöhung, die die heutige Miete bestimmt, still verschwindet — am echten
Bestand bei vier von fünf Schreiben, sobald ein Zeichen abwich. ADR 0228 trennt
die beiden Richtungen: „fremd“ erst bei klar anderer Straße, Hausnummer und
Endung zählen dafür nicht. Die Gegenproben fangen, was die Straße allein nicht
sieht: die Anschrift des Absenders, die das Modell statt der des Empfängers
gelesen hat — bei einem Mieterhöhungsschreiben der Vermieter selbst —, und
einen Empfänger, der im System als Mieter steht. Berechnet ist der Grund
ungefährlich gegenüber einem später angelegten Objekt: das nächste Laden stuft
neu ein.

**Warum der Vermieter hier von Hand wählen darf.** ADR 0119 sperrt jedes
Mietverhältnis, das nicht vorgeschlagen ist, weil eine falsch zugeordnete
Erhöhung die Miete eines fremden Mieters ändert, ohne dass es auffällt. Ohne
Vorschlag gibt es aber nichts zu wählen, und der Vermieter, der weiß, dass das
Schreiben seinem Mieter gilt, dessen Vertrag fehlt oder dessen Name verlesen
ist, trüge die Stufe von Hand ein und verlöre das Schreiben dazu. Dasselbe gilt
nach dem Ende eines Mietverhältnisses: ein Ende im Bestand ist oft ein
gelesenes Datum und kein Auszug (#424), und die Belegseite schlägt das beendete
nicht vor. Die Wahl bleibt eng: nur wenn die Belegseite nichts vorschlägt, nur
im Objekt, das die Einstufung dem Schreiben zuordnet, und ausdrücklich
gekennzeichnet (`von_hand`), damit ein Aufruf ohne diese Absicht weiter an der
Sperre hängt.

**Warum das Archivieren gespeichert werden darf.** Es ist die Entscheidung des
Vermieters, keine Folgerung des Systems. Sie steht im Haken
(`vom_nutzer_geprueft`) und im Objekt, wie `ohne_stufe` an einem
Mietverhältnis seit ADR 0226. Ein Objekt braucht sie, weil ein geprüfter Beleg
eines tragen muss (`beleg_geprueft_hat_objekt`). Ein Mietverhältnis braucht sie
nicht und bekommt keines.

**Warum die Anschrift der Anker ist.** Die Anschrift sagt das Haus. Der Name
sagt ohne Anschrift auch das Haus, wenn er genau zu einem Mieter passt. Führt
keines von beiden zu einem Haus, ist offen, wessen Miete das Schreiben
betrifft. Widersprechen sie einander — der genaue Empfänger wohnt in einem
anderen Objekt —, ist eines von beiden verlesen, und das Objekt steht nicht
fest: sonst stünden an diesem Schreiben die fremden Mieter des Objekts der
Anschrift zur Wahl.

**Warum auch das „Fertig“ nichts schreibt.** Ein Laden darf nichts ändern, und
das „Fertig“ ist kein Urteil des Vermieters über ein einzelnes Schreiben. Was
es schrieb, machte aus der Berechnung einen gespeicherten Stand: ein Objekt aus
einer verlesenen Anschrift hielt das Schreiben dort fest, ein später
angelegtes Objekt fand die Einstufung nicht mehr, und das Löschen eines Objekts
nahm Schreiben und Lesung mit. Berechnet gilt beim nächsten Aufruf, was dann
stimmt.

**Warum „vor Beginn“ nur beim früheren Mieter.** Dass ein Schreiben vor dem
Beginn eines Mietverhältnisses gilt, sagt allein nicht, dass es aus einem
früheren Vertrag stammt: das „gilt ab“ kann verlesen sein, derselbe Mieter
kann eine Garage ohne Vertrag im System haben, und zwei Menschen können gleich
oder fast gleich heißen. Sicher ist es nur, wenn das System den Empfänger als
früheren Mieter kennt — sein Mietverhältnis ist in der Einheit schon abgelöst,
oder sein Vertrag ist als früherer abgelegt —, der Name ohne Lesefehler gleich
ist und auch das Datum des Schreibens davor liegt. Ein Rest bleibt: hat der
frühere Mieter ein zweites Mietverhältnis ohne Vertrag im System, und nennt das
Schreiben keine Lage, ist es nicht zu trennen.

**Warum der frühere Vertrag ein Grund ist.** Ein Vertrag wird als früherer
abgelegt, weil sein Nachfolger vor dem Stichtag begann oder sein Mieter vor dem
Stichtag auszog (ADR 0213, 0223); seine Zeit liegt vor dem
Abrechnungszeitraum. Ein Schreiben an seinen Mieter aus dieser Zeit ändert
nichts, das noch gilt. Die Einheit des Vertrags und sein Nachfolger sind nicht
gespeichert; als Grenze gilt deshalb der früheste Beginn im ganzen Objekt nach
seinem Beginn. Sie liegt nie nach dem Nachfolger, und damit endet die Zeit
eher zu früh als zu spät.

**Warum die Wächter über Lasses Liste hinaus.** Jeder ist „im Zweifel nicht
einordnen“ an einer Stelle, an der der Bau einen Zweifel gefunden hat:

- `vor_beginn` nur mit dem Beginn am Stichtag oder davor: das Schreiben kann
  bis zu diesem Beginn gegolten haben, und liegt der im Abrechnungszeitraum,
  dann auch dort.
- `schon_erfasst` bei einer Erhöhung nur mit einer Stufe genau an ihrem Tag:
  gilt derselbe Betrag seit einem anderen Tag, widersprechen Schreiben und
  Bestand einander. Und nur vor heute: eine künftige Erhöhung fragt beim
  Anwenden nach der Zustimmung (ADR 0119), und das wäre eine Wirkung.
- `in_mark` nur vor 2002: ein Schreiben in DM mit einem späteren Datum ist
  eher eines, an dem die Währung falsch erkannt ist.
- `fremde_anschrift` nur mit den drei Gegenproben (oben).
- Das zweite Schreiben in einer Datei: ihre Beträge können aus beiden stammen
  (ADR 0219). Ohne Text auf den Seiten lässt sich das nicht prüfen.
- Name ohne Lesefehler und eine passende Lage bei `vor_beginn` und
  `frueherer_vertrag`: der Vermieter sieht ein Schreiben im Archiv nicht, und
  eine Vorbelegung, die er sieht, darf mehr vertragen.

**Warum ein eigener Aufruf.** Die Belegliste wird beim Hochladen oft
abgefragt, und die Einstufung lädt den ganzen Bestand. Als Beigabe der Liste
käme diese Last auf jede Abfrage, auch dort, wo niemand das Archiv sieht.

## Verworfene Alternativen

**Einordnung speichern statt berechnen** (Entwurf vom Abend des 2026-09-30,
verworfen von Lasse). Der Entwurf hielt Grund und Zeitpunkt der Einordnung in
eigenen Spalten am Beleg und stufte an festen Anstößen neu ein — Übernahme,
Abschluss, Anlegen eines Objekts, Ändern eines Mietverhältnisses. Für den
Vermieter heißt gespeichert: ein Schreiben, das wieder Wirkung bekommt, kann
still im Archiv liegen bleiben, wenn ein Weg, der den Bestand ändert, den
Anstoß vergisst — und er sieht ein Schreiben im Archiv nicht an. Berechnet
stimmt das Archiv immer mit dem heutigen Stand. Was der Entwurf an Lasses
Wünschen vom Abend trug, steht hier in Festlegung 21 bis 25 und Punkt 7 bis 10.

**Gespeicherte Zuordnung zu Mieter oder Mietverhältnis**, so gut es geht, wie
in #495 am Morgen und in Festlegung 3. Von Lasse am Abend abgewählt: eine
Zuordnung, die niemand geprüft hat, stünde als Tatsache am Mietverhältnis eines
fremden Mieters (Begründung).

**„Abgelegt“ als Wort**, auch „abgelegt mit Grund“. Von Lasse am Abend
abgewählt: es liest sich wie eine Durchsicht durch den Vermieter, und
„abgelegt“ heißt im Produkt schon „hochgeladen, noch nicht gelesen“.
„Archiviert“ und „erledigt“ für das, was die Software tut, fallen aus demselben
Grund: beide beschreiben eine Handlung.

**Ein Schreiben ohne Vertrag vor dem Abrechnungszeitraum von selbst einordnen
(`ohne_vertrag`).** So gebaut nach Festlegung 2. Von Lasse nach der Probe am
2026-09-30 verworfen: ein fehlender Vertrag legte die Erhöhung, die die heutige
Miete bestimmt, still ins Archiv (Begründung).

**Eine Spalte `beleg.archiv` mit dem Grund, Migration 0064.** Vorgeschlagen,
als feststand, dass kein vorhandenes Feld den Zustand sauber trägt. Eine
Fassung trennte Zustand (`abgelegt`, `zurueckgeholt`, per `check`) und Grund
(ohne `check`). Von Lasse am 2026-09-30 verworfen zugunsten der Berechnung: ein
gespeicherter Grund veraltet, und eine Gegenprobe, die jeden Weg kennen muss,
der Bestand ändert, vergisst einen. Vom Zurückholen bleibt allein die Tatsache,
dass der Vermieter es getan hat (Punkt 10).

**Den Zustand des Archivs von selbst in `vom_nutzer_geprueft`,
`frueherer_vertrag` oder im Protokoll.** Der Haken ist die Nutzerhandlung aus
Regel 8, `frueherer_vertrag` heißt „Mietvertrag, nicht übernommen“, und das
Protokoll entscheidet nach ADR 0068 nichts. Für das, was der Vermieter selbst
archiviert, ist der Haken dagegen richtig.

**Kein Zurückholen, nur Anwenden aus dem Archiv** (Festlegung 9). So gebaut am
Mittag. Von Lasse am Abend zurückgenommen („ja, zurückholen passt“): wer ein
Schreiben im Archiv für falsch hält, aber nicht gleich anwenden will, hätte
keinen Weg, und die Software ordnete es beim nächsten Aufruf wieder ein.

**`frueherer_vertrag` in die Einordnung umziehen**, damit das Archiv eine
Quelle hat. Über dem früheren Vertrag stünde „von der Software eingeordnet“,
und das ist falsch; jede lesende Stelle wäre umzustellen.

**Die Dokumentgruppe als Spalte.** Sie folgt aus der Art und könnte ihr
widersprechen.

**Die Einstufung als Beigabe der Belegliste (`GET /api/belege`).** So gebaut
nach Festlegung 11. Verworfen mit Festlegung 15, wegen der Ladezeit.

**Beim „Fertig“ das Objekt an jedes Schreiben ohne Objekt schreiben.** So
gebaut nach Festlegung 11, nur wo das Feld leer und das Schreiben ungeprüft
war. Verworfen nach der Durchsicht (Festlegung 17): ein unsicheres Objekt hielt
das Schreiben fest, und das Löschen des Objekts nahm es mit. Auch die
Zwischenlösung der Durchsicht — nur schreiben, wenn Postleitzahl oder Ort
passen und kein genauer Empfänger anderswo wohnt — hätte einen gespeicherten
Stand gelassen, den kein späterer Aufruf mehr berichtigt.

**Eine fremde Anschrift mit einer eigenen, großzügigeren Ähnlichkeit
erkennen** — Straße ohne Hausnummer, ohne Endung, mit mehr Lesefehlern, dazu
der Briefkopf des Vermieters. Vorgeschlagen nach der Durchsicht. Verworfen mit
Festlegung 16: es wäre eine weitere Regel für Anschriften, und Lasse will eine
für die ganze Anwendung. Die gibt es seit ADR 0228.

**„Vor Beginn“ mit dem genauen Empfänger und dem „gilt ab“ allein.** So gebaut
nach Festlegung 2. Verworfen nach der Durchsicht (Festlegung 18): ein
verlesenes Datum, die Garage desselben Mieters oder ein fast gleicher Name
legten Erhöhungen ab, die eine heutige Miete bestimmen.

**Die Einheit eines früheren Vertrags über seine gelesene Lage bestimmen**, um
seinen Nachfolger zu kennen. Eine verlesene Lage schöbe die Grenze auf den
Nachfolger einer anderen Einheit, also womöglich zu spät. Der früheste Beginn
im Objekt ist grob, aber nie zu spät.

**Beim Wählen von Hand jedes Mietverhältnis zulassen**, auch wenn Vorschläge
da sind, oder in jedem Objekt. Hebelte die Sperre aus ADR 0119 dort aus, wo sie
gebraucht wird.

**Einordnen beim Abschicken der Station (`upload_abschluss`)** oder im Leseweg
nach dem Lesen. Dort ist noch nichts gelesen, und mit der Berechnung steht ein
neu gelesenes Schreiben beim nächsten Aufruf ohnehin eingestuft da.

**Eine eigene Tabelle für Einordnungen.** Braucht eine Zugriffsregel und einen
Isolationstest (Regel 6) für einen Wert, der am Beleg stehen kann; der Verlauf
steht im Protokoll.

**Weitere Gründe** (festgehalten am 2026-09-30, gebaut ist keiner):

- **Nach dem Ende des Mietverhältnisses desselben Mieters.** Ein Ende im
  Bestand ist oft ein gelesenes Datum und kein Auszug (#424). Ein Schreiben
  danach spricht eher dafür, dass das Mietverhältnis weiterlief. Sicher wäre
  es nur, wenn ab dem Tag danach ein anderer Mieter in derselben Einheit
  wohnt. Bis dahin Aufgabe (`nach_ende`).
- **Doppelt hochgeladen.** Die Doppelerfassung aus ADR 0130 ist ein Verdacht
  für Rechnungen und keine Feststellung, und eine Prüfsumme der Datei wird
  nicht gespeichert. Eine zweite Kopie eines angewendeten Schreibens steht
  trotzdem im Archiv: ihre Stufe beginnt an ihrem Tag mit ihren Beträgen
  (`schon_erfasst`).
- **Eine Ankündigung statt einer Erhöhung.** Der Fragebogen unterscheidet sie
  nicht, und aus einer Ankündigung wird oft doch eine Erhöhung. Dafür bräuchte
  es eine neue Frage beim Lesen.

## Folgen

- 2026-09-30: Diese Einreichung (A2) enthält nur die Entscheidung, keinen Code
  und keine Migration. Gebaut wird in Einreichung B2b, auf dem Bau vom Zweig
  `archiv` (Commit `dd6f090` und nicht committete Änderungen im Arbeitsbaum,
  beides nicht geschoben): `lib/server/archiv.ts` mit Einstufung und Gründen,
  `zurAnschrift`, `objektDesSchreibens` und `handwahlObjekt` in
  `lib/server/mietanpassung.ts`, `gleicherEmpfaenger` in
  `lib/mietanpassung.ts`, `von_hand` und `ohne_stufe` ohne Mietverhältnis an
  `POST /api/belege/[id]/anpassung`, die Routen
  `GET /api/mietanpassungen/einstufung` und `POST /api/mietanpassungen/archiv`.
  Neu gegenüber jenem Bau: die Spalte `zurueckgeholt_am` (Migration, Nummer
  vom Server beim Bau) und ein Aufruf zum Zurückholen mit Vermerk, für alle
  drei Fälle aus Punkt 10 (dazu in `lib/server/uebernahme.ts` die Absage für
  `angesehen: false` an einem zurückgeholten Vertrag); der Grund
  `zurueckgeholt`; die Dokumentgruppe in `lib/vertrag.ts`; an Dokumenten im
  Archiv Anschrift, Empfänger und Datum statt Mietverhältnis und berechnetem
  Objekt; die früheren Verträge in der Antwort für das Archiv; `eingeordnet`
  statt `abgelegt`; `fremde_anschrift` nach ADR 0228 mit den Gegenproben;
  `zurAnschrift` über `lib/anschrift.ts`.
- 2026-09-30: Die Nummer 0227 liegt auch auf `origin/archiv` (Commit
  `4da7305`), dort als ältere, vorläufige Fassung derselben Datei. Sie gilt
  nicht; maßgeblich ist diese.
- 2026-09-30: **Für die Oberfläche (Nico)**, nach B2b, nichts davon ist hier
  gebaut: die Ansicht „Archiv“ in der Dokumentenliste mit Dokumentgruppe,
  gelesener Anschrift, Empfänger, Datum und dem Satz aus Punkt 9, die
  früheren Verträge darin; der Knopf zum Zurückholen an allem im Archiv, beim
  früheren Vertrag mit dem Satz zum Auszug aus der Antwort; ein
  zurückgeholter Vertrag nie über `vertragOhneBlick`; das „Fertig“ der Vertragsprüfung ruft
  `POST /api/mietanpassungen/archiv` und baut daraus die Meldung, wie viele
  eingeordnet sind, je Schreiben mit Grund, und was offen bleibt, mit „Jetzt
  prüfen“ und „Später“; das Archiv erst nach dem „Fertig“ oder nach der
  Einrichtung zeigen. Auf dem Prüfbildschirm der Verträge zählt ein Schreiben
  im Archiv als erledigt wie ein früherer Vertrag, und der Kasten „Sonst wenden
  Sie es nach der Einrichtung unter „Belege“ an“ gilt nur noch für Aufgaben. Ob
  ein Schreiben Aufgabe ist, sagt die Einstufung, nicht `status`; ein Schreiben
  im Archiv steht nicht als „im Eingang“. An einer Aufgabe
  `kein_mietverhaeltnis` oder `nach_ende` die vier Wege: aus `von_hand` im
  Vorschlag das Mietverhältnis wählen lassen (Einheit und Mieter zeigen) und
  mit `von_hand: true` anwenden; den Vertrag hochladen; archivieren mit
  `ohne_stufe` ohne `mietverhaeltnis_id`; die Datei entfernen. Die neuen Typen
  in `app/anbindung/typen.ts` und im Nachbau; angebunden werden die Routen in
  `app/anbindung/http.ts`, dann `node scripts/angebunden.mjs`. Kein Knopf
  „Ohne Stufe erledigen“, und nirgends „abgelegt“ für das, was die Software
  tut.
- 2026-09-30: **Gebaut in B2b** (Zweig `archiv-bau`), auf dem Code vom Zweig
  `archiv`, auf den heutigen Stand von `main` gebracht (geltende Art nach
  ADR 0234, Anschriftregel nach ADR 0228). Migration **0069**,
  `beleg.zurueckgeholt_am` (0067 und 0068 halten Zweige, die noch nicht
  zusammengeführt sind). Die Aufrufe: `GET /api/mietanpassungen/einstufung`
  (`Einstufungsliste`), `POST /api/mietanpassungen/archiv`
  (`SchreibenEingeordnet` mit `eingeordnet` und `offen`) und neu
  `POST /api/belege/[id]/zurueckholen` (`Zurueckgeholt` mit `fall` —
  `eingeordnet`, `archiviert` oder `frueherer_vertrag` — und `hinweis`, dem
  Satz zum Auszug). Im Protokoll `beleg.zurueckgeholt` mit dem Fall. Die
  Typen stehen in `lib/vertrag.ts`: `Schreibaufgabe`, `Archiveintrag`,
  `Archiveinstufung`, `Dokumentgruppe` mit `DOKUMENTGRUPPE` und
  `dokumentgruppe()`.
- 2026-09-30: Festgelegt beim Bauen, zur Durchsicht durch Lasse:
  **Die Schlüssel.** Die Gründe im Archiv heißen `Archivgrund`, ihre kurzen
  Worte `ARCHIVGRUENDE` statt `ABLAGEGRUENDE` (Punkt 9: auch intern keine
  Handlung, die keiner getan hat); die der Software `Einordnungsgrund`. Der
  frühere Vertrag steht im Archiv mit dem Grund
  `von_ihnen_als_frueherer_vertrag`, der nicht mit `frueherer_vertrag`
  zusammenfällt (Punkt 8). Jeder Eintrag im Archiv trägt `eingeordnet_von`
  (`software` oder `vermieter`) und `archivsatz`, den fertigen Satz aus
  Punkt 9; die Dokumentgruppe hat nur Schlüssel, das Wort wählt die
  Oberfläche.
- 2026-09-30: Festgelegt beim Bauen, zur Durchsicht durch Lasse, jede im
  Zweifel gegen das Archiv: **„Keine Anpassung geworden“** (Punkte 3 und 10)
  heißt: keine Zeile in `mietanpassung`, gleich mit welchem Ausgang — ein
  Schreiben, dessen Stufe zurückgenommen oder ersetzt ist, steht nicht als
  „von Ihnen archiviert“ da und lässt sich nicht zurückholen; der Bau vom
  Vormittag zählte nur `gilt`. **`schon_erfasst` nur, wenn die Anschrift das
  Objekt nennt** (Punkt 2) oder der Vermieter das Schreiben diesem Objekt
  zugeordnet hat; ohne lesbare Anschrift ist es Aufgabe (`mehrdeutig`), der
  Bau vom Vormittag stellte es ins Archiv. **Die dritte Gegenprobe bei
  `fremde_anschrift`** schlägt auch bei einem nur ähnlichen Namen an (Punkt 5);
  die Anschrift im Profil ist die Rechnungsanschrift, ist das Profil nicht zu
  lesen, wird `fremde_anschrift` nicht vergeben; ein offener Vertrag hält das
  Schreiben auch mit einer Anschrift der Stufe `unklar` aus dem Archiv.
- 2026-09-30: Festgelegt beim Bauen: **`zurAnschrift` nach ADR 0228** nennt
  das eine Objekt über `sucheHaus` — bei derselben Straße und Hausnummer in
  zwei Orten entscheiden Postleitzahl und Ort —, und weichen beide ab, ist
  es kein Objekt der Anschrift. Ein zurückgeholter Vertrag, der ohne Blick
  übernommen werden soll, bekommt die Absage `nicht_klar_gelesen` mit leerem
  `unklar`, damit die Oberfläche wie bei jeder solchen Absage den
  Prüfbildschirm zeigt; der Vertragsvorschlag trägt `zurueckgeholt`. Die
  früheren Verträge stehen im Archiv auch ohne Lesung, mit leeren Angaben.
  Zurückholen an einer Folgeseite nimmt den Kopf. Die Einstufung lädt den
  Bestand auch, wenn kein Schreiben ungeprüft ist: die früheren Verträge
  kommen aus derselben Lage.
- 2026-10-09: Punkt 5 gilt in der Einrichtung nicht mehr: dort steht keine
  Meldung mit „Jetzt prüfen“ und „Später“, die Schreiben mit offener
  Entscheidung stehen nach der Einrichtung als Aufgabe auf der Startseite
  (ADR 0327, Lasse am 2026-10-09 zu Issue #906, „weg 1“). Außerhalb der
  Einrichtung gilt Punkt 5 weiter.
- 2026-10-16: Punkt 8 erweitert durch ADR 0391 und ADR 0389: ins Archiv gehört
  auch eine eigene Abrechnung, die nicht dem Vermieter gehört, auf seine
  Antwort, dass sie zu keinem seiner Häuser gehört (Prüfseite, Berichtigung
  oder „keines“ in der Rückfrage), oder weil ihr Absender als „jemand
  anderes“ bekannt ist (noch nicht angedockt); ebenso ein Mietvertrag, dessen
  Vermieter als „jemand anderes“ bekannt ist, ohne Mietverhältnis. Von selbst
  ordnet die Software beides nicht ein. Die Abrechnung steht mit einem Vermerk
  am Kopf im Archiv und kommt über das Zurückholen zurück; der Vertrag ist
  berechnet wie die Schreiben hier und kommt nur über die Liste bekannter
  Namen zurück, nicht über das Zurückholen.
- 2026-10-20: ADR 0407 aendert den Satz "keine Miete aendert sich von selbst"
  fuer klar gelesene Schreiben: die Software wendet sie im Hintergrund an. Dazu
  ein sechster Grund fuers Archiv, `ueberholt`.

## Offene Punkte

- 2026-09-30: ~~**„Von Ihnen archiviert“ lässt sich nicht wieder anwenden.**
  Das Schreiben ist geprüft, und `wendeAnpassungAn` antwortet
  `bereits_bestaetigt`. Zurück geht es nur über das Zurücknehmen der
  Bestätigung (`DELETE /api/belege/[id]/bestaetigen`), und das sperrt, sobald
  das Objekt eine freigegebene Abrechnung hat (`bereits_freigegeben`) — eine
  Wache, die für Kostenbelege gebaut ist.~~ **Entschieden am 2026-09-30** mit
  Festlegung 26: es lässt sich zurückholen, der Vermerk „geprüft ohne Stufe“
  wird zurückgenommen, und es ist wieder eine offene Aufgabe (Punkt 10).
  Gebaut wird in B2b.
- 2026-09-30: ~~**Zurückholen eines früheren Vertrags.** Einen Weg,
  `frueherer_vertrag` wieder aufzuheben, gibt es nicht (ADR 0213).~~
  **Entschieden am 2026-09-30** mit Festlegung 26: `frueherer_vertrag` wird
  zurückgenommen, und es ist wieder ein offener Vertrag, der übernommen werden
  kann, nie ohne Prüfbildschirm; ein beim Ablegen angegebener Auszug ist dann
  wieder anzugeben (Punkt 10). Gebaut wird in B2b.
- 2026-09-30: **Die Anschrift des Absenders, die nicht im Profil steht.** Die
  Gegenprobe gegen das Profil fängt den Briefkopf des Vermieters nur, wenn
  dort dieselbe Anschrift steht. Unterschreibt ein anderer als der, dessen
  Anschrift im Profil steht, oder steht dort eine Rechnungsanschrift, kann eine
  gelesene Absenderanschrift eine fremde Straße sein. Die übrigen Gegenproben
  fangen das, solange der Empfänger im System als Mieter steht; fehlt dessen
  Vertrag, nicht.
- 2026-09-30: **Ein Schreiben ohne Mietverhältnis in einem Objekt, das noch
  keines hat,** lässt sich nicht von Hand übernehmen: es gibt dort nichts zu
  wählen. Archivieren und Entfernen gehen.
- 2026-09-30: **„Von Ihnen archiviert“ unterscheidet nicht**, ob der Vermieter
  ein Schreiben ohne Stufe erledigt hat, ob eine Bestätigung mit ihrem Vertrag
  nichts änderte oder ob ein Schreiben nach einem doppelten Fehler so stehen
  blieb (ADR 0226, `GEPRUEFT_OHNE_STUFE`).
- 2026-09-30: **Der Nachfolger eines früheren Vertrags ist nicht gespeichert**
  (ADR 0213 legt nur das Objekt fest). Die Grenze ist deshalb der früheste
  Beginn im ganzen Objekt: in einem Objekt mit vielen Einheiten endet die Zeit
  des Vertrags oft früher als wirklich, und das Schreiben bleibt Aufgabe.
  Gespeichert wären Einheit und Nachfolger nur mit einer Migration.
- 2026-09-30: **Ein früherer Mieter mit einem zweiten Mietverhältnis ohne
  Vertrag im System** — eine Garage, eine zweite Einheit — ist ohne gelesene
  Lage nicht vom früheren zu trennen; ebenso Mutter und Tochter gleichen
  Namens, wenn das Mietverhältnis der einen abgelöst ist.
- 2026-09-30: **In Mark und trotzdem die heutige Miete.** Ein Schreiben in DM
  von vor 2002 steht im Archiv, auch wenn im Mietverhältnis danach keine Stufe
  mehr beginnt, es also die letzte Erhöhung war. Ob dann zusätzlich eine
  spätere Stufe verlangt wird, ist eine Frage an Lasse.
- 2026-09-30: **Weitere Gründe** — nach dem Ende, doppelt, Ankündigung — siehe
  Verworfene Alternativen, mit dem, was jeder bräuchte.
- 2026-09-30: **Die Dokumentgruppe außerhalb des Archivs**, etwa als Filter
  der ganzen Dokumentenliste statt der siebzehn Arten und dann auch in
  `GET /api/belege`, entscheidet die Oberfläche.
- 2026-09-30: **„Archiv“ in ADR 0141.** Dort heißt die ganze Seite „Dokumente“
  im Text „das Archiv“; ab dieser Entscheidung heißt so nur die Ansicht der
  Dokumente ohne Wirkung. ADR 0141 gehört der Oberfläche und wäre dort
  fortzuschreiben.
- 2026-09-30: **Der Aufwand des eigenen Aufrufs** ist nicht gemessen, es gibt
  hier keine Datenbank: einmal der Bestand (`ladeObjektbaeume`, zehn Abfragen
  nacheinander), parallel dazu die offenen und die früheren Verträge, die
  Schreiben und die Anpassungen, und je Schreiben, das ins Archiv käme, die
  Seiten seines Dokuments.
- 2026-09-30: **Ohne Prüfbildschirm kein „Fertig“.** Seit #390 (ADR 0203)
  werden klar gelesene Verträge an ein vorgeschlagenes Objekt ohne den
  Prüfbildschirm übernommen. Das Archiv steht trotzdem da, weil es berechnet
  ist; nur die Meldung nach dem „Fertig“ (Punkt 11) fehlt dann. Wo sie in
  diesem Fall erscheint, entscheidet die Oberfläche.
- 2026-09-30: **Die Antwort des Lesens** nennt die Einstufung nicht. Wer gleich
  nach dem Lesen zeigen will, wie ein Schreiben eingestuft ist, lädt die
  Einstufung neu.
- 2026-09-30: **Ein Schreiben, das nicht mit dem Fragebogen einer
  Mietanpassung gelesen ist**, bleibt Aufgabe (`keine_anpassung`), mit dem
  Satz, es neu zu lesen. Am 2026-09-29 wäre das das Schreiben der Vormieterin
  von 2009 gewesen: als Folgeseite eines Vertrags mit dessen Fragebogen
  gelesen, bis es aufgeteilt und neu gelesen ist.
- 2026-09-30: **Nicht nachgespielt** sind die Änderungen vom Abend:
  `fremde_anschrift` mit den Gegenproben nach ADR 0228, das Zurückholen in
  allen drei Fällen und
  die Angaben am Dokument im Archiv. Die Probe oben gilt für den Bau vom
  Mittag. Nachzuspielen mit B2b an den Lesungen vom 2026-09-29.
- 2026-09-30: **Ein Vertrag, der ohne Prüfbildschirm übernommen und noch
  nicht bestätigt ist** (ADR 0206), zählt in der Einstufung zugleich als
  offener Vertrag: `offeneVertraege` in `lib/server/mietanpassung.ts` fragt
  nur nach `vom_nutzer_geprueft` und `frueherer_vertrag`, nicht nach
  `automatisch_uebernommen_am`. Seine Schreiben sind bis zur Bestätigung
  Aufgabe („Vertrag noch nicht übernommen“, `vertrag_offen`) statt nach ihrem
  Mietverhältnis eingestuft, und die Belegseite aus ADR 0226 sieht ihn
  ebenso. Sicher, weil nichts ins Archiv kommt, aber ungenau. Beim Bau von B2b
  gefunden und nicht angefasst.
- 2026-09-30: **Rechtlich ungeprüft.** Der Stichtag in `vor_beginn` und
  `frueherer_vertrag` ist der aus ADR 0213, begründet dort mit § 556 Abs. 3
  BGB, nicht anwaltlich geprüft.
