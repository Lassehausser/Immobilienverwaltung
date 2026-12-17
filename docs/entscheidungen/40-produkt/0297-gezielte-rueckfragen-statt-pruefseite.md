---
id: 0297
titel: Bis zu drei offene Punkte eines gelesenen Mietvertrags oder einer eigenen Abrechnung fragt die Anwendung einzeln, und erst darüber öffnet sich die Prüfseite, dort nur mit Eingaben in den unsicheren oder leeren Feldern
status: entschieden
datum: 2026-10-06
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/beleg/hinweisantworten.ts
  - lib/server/rueckfragen.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/wiedererkennung.ts
  - lib/server/protokoll.ts
  - lib/server/station.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/rueckfrage/route.ts
  - app/api/belege/[id]/rueckfragen/route.ts
  - app/api/rueckfragen/route.ts
grundlage: []
verwandt: [0149, 0206, 0216, 0256, 0279, 0285, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach dem Lesen eines Mietvertrags oder einer eigenen Betriebskostenabrechnung
gab es zwei Wege. Entweder übernimmt die Anwendung alles selbst (ADR 0206,
ADR 0279), oder es öffnet sich die ganze Prüfseite mit allen Feldern, auch
wenn nur ein einziger Punkt unsicher ist. Mit #729 (ADR 0294) halten mehr
Dokumente an, etwa wenn auf dem Dokument eine andere Stadt steht als am Objekt.

Lasse in der Besprechung zu #729: „Wieso sollte sich da die Prüfseite öffnen?
Kann man bei so einem Punkt nicht gezielt nachfragen, ohne die ganze
Prüfseite öffnen zu müssen?“ Und: „Vielleicht sollten wir bis zu 3 gezielte
Fragen zulassen. Wenn sich doch der Prüfbildschirm öffnet, sollten nur
Eingaben in den Feldern notwendig werden, wo berichtigt werden muss, ergo low
Konfidenz ausgelesen.“

Am 2026-10-06 hat Lasse in Issue #744 sechs Punkte entschieden, alle „wie
empfohlen“:

1. Gefragt werden darf nach Objekt, Einheit, Mietverhältnis und Absender
   (die Sachen aus ADR 0294) und nach jedem einzelnen unsicher gelesenen Wert.
   Alles zählt zusammen gegen die Grenze.
2. Bis zu drei offene Punkte: gezielte Fragen, alles andere übernimmt die
   Anwendung. Mehr als drei: die Prüfseite, und Eingaben braucht es dort nur
   in den unsicheren oder leeren Feldern.
3. Solange nicht geantwortet ist, ist das Dokument „gelesen, wartet auf
   Antwort“ und nicht übernommen. Die Einrichtung lässt weitergehen, und die
   offenen Fragen stehen wie ein offener Punkt in der Liste.
4. Auf „Nein, ein anderes Objekt“ folgt eine kleine Auswahl der eigenen
   Objekte, beim Mietvertrag dazu „neu anlegen“. Keine Prüfseite.
5. Eine eigene Einreichung, direkt nach #729.
6. Aus #729 bleibt: steht auf dem Dokument eine ganz andere Stadt und keine
   Postleitzahl, hält die Übernahme an. Bis zu diesem Bau hieß das
   Prüfseite, danach eine gezielte Frage.

Beim Bau kamen drei Fragen dazu, die Lasse am selben Tag beantwortet hat:

- **Ein falscher Wert wird in der Frage berichtigt**: „Ja, stimmt“ oder
  „Nein, richtig ist: …“, nicht die Prüfseite.
- **Nach „neu anlegen“ beim Mietvertrag kommt eine Folgefrage**, ob das neue
  Objekt zu einer Eigentümergemeinschaft gehört. Diese Angabe steht in keinem
  Vertrag und wurde bisher nur auf der Prüfseite gefragt (ADR 0149). Lasse
  hat zuerst die Prüfseite gewählt und sich dann für die Folgefrage
  entschieden („nee doch anders … ja, die Folgefrage zum neuen Haus“).
- **Was kein unsicher gelesener Wert ist, führt vorerst immer auf die
  Prüfseite**: Mieterhöhungen am Vertrag, Beträge in Mark, eine
  Zusammenlegung, die ein Vertragsende verschiebt, ein aus dem Archiv
  zurückgeholter Vertrag, eine Abrechnung, deren Zahlen nicht aufgehen,
  dieselbe Datei oder Abrechnung zweimal. Lasse: „erstmal 1, aber 2 sollte
  langfristig das Ziel sein“, also langfristig auch diese als Fragen.

Nachgesehen vor dem Bau (Entscheidung 2): Beide Prüfseiten belegen schon
alles Gelesene vor, auch das Unsichere, markieren das Unsichere gelb und
fragen vor dem Übernehmen einmal gesammelt nach. Kein sicheres Feld muss
angefasst werden. Anhalten lassen sie nur, wenn eine Pflichtangabe fehlt.
Welche Felder eine Eingabe brauchen, rechnet aber jede Seite selbst aus, und
beim Mietvertrag entscheidet die Seite im Browser, ob sie überhaupt kommt
(`vertragOhneBlick`). Der Server prüft dort nur nach.

## Entscheidung

**Ein offener Punkt ist, was die Übernahme ohne Prüfseite heute anhält und
sich in einer Frage klären lässt: das Objekt, wenn die Erkennung es nicht
sicher sagt, und ein einzelner Wert, der unsicher oder gar nicht gelesen ist.
Sind es höchstens drei und hält sonst nichts an, fragt die Anwendung sie
einzeln und übernimmt nach der letzten Antwort wie ohne Prüfseite. Sonst
öffnet sich die Prüfseite, und der Server nennt ihr die Felder, die dort eine
Eingabe brauchen. Die Regel steht an einer Stelle, `lib/rueckfragen.ts`, und
der Server liefert für beide Dokumente dieselbe Antwort.**

1. **Die drei Wege.** Je gelesenem, nicht übernommenem Dokument antwortet
   der Server mit einem Stand: `ohne_pruefseite` (nichts offen), `fragen`
   (höchstens drei, mit den Fragen und wie viele noch offen sind) oder
   `pruefseite` (mit den Gründen und den Feldern, die eine Eingabe brauchen).
   Beim Mietvertrag steht er im Vorschlag, bei der eigenen Abrechnung in der
   Antwort des Lesens, und für beide unter `GET /api/belege/[id]/rueckfragen`.

2. **Was gefragt wird.**
   - **Das Objekt**, wenn die Erkennung aus ADR 0294 die Übernahme anhält
     (`hausOhnePruefseite`). Die Frage nennt den nächstliegenden Kandidaten,
     was abweicht, mit beiden Werten, und alle eigenen Objekte zur Wahl, die
     Kandidaten zuerst. Wo die Angabe am Objekt die falsche sein kann, bietet
     sie an, sie dort zu berichtigen (ADR 0294, Punkt 3, über
     `POST /api/objekte/[id]/anschrift-berichtigen`); danach stellt sich die
     Frage von selbst nicht mehr. Beim Mietvertrag gibt es dazu „neu anlegen“
     und danach die Folgefrage zur Eigentümergemeinschaft, die nicht gegen die
     Grenze zählt. Die Abrechnung legt kein Objekt an; dort heißt die zweite
     Antwort „keines davon“, und sie führt auf die Prüfseite.
   - **Ein einzelner Wert**: beim Mietvertrag jedes Pflichtfeld, das nicht
     klar gelesen ist (Mietbeginn, Vor- und Nachname, nach „neu anlegen“ die
     Anschrift, bei neuer Einheit ihre Bezeichnung), bei der eigenen
     Abrechnung der Abrechnungszeitraum und die drei Zahlen des Satzes aus
     ADR 0279 (Gesamtkosten, Vorauszahlungen, Ergebnis). Ist er gelesen, lauten
     die Antworten „stimmt“ oder „anders“ mit dem richtigen Wert, sonst nur
     der Wert. Eine unsichere Anschrift der Abrechnung ist keine eigene Frage,
     sie geht in der Frage zum Objekt auf.

3. **Was nicht gefragt wird, sondern auf die Prüfseite führt**, auch bei nur
   einem Punkt: die Fälle aus Lasses dritter Antwort oben, ein Vertrag, zu
   dessen Anschrift es kein Objekt gibt (ein neues Objekt legt die Prüfseite
   an, ADR 0149), ein Vertrag, für den nach „neu anlegen“ schon ein Objekt an
   derselben Anschrift steht (ADR 0147), eine Abrechnung ohne Kostenart, ohne
   eigenes Objekt oder ohne lesbaren Bestand, eine Abrechnung ohne Objekt am
   Dokument, die keine Anschrift oder keinen Kandidaten hat, und jeder Grund,
   den die Regel nicht kennt.

4. **Die Gegenproben entscheiden nach der Antwort.** Hängt die Rechenprobe
   oder die Probe der Gesamtkosten (ADR 0279) an einem Wert, nach dem gefragt
   wird, entscheidet sie erst mit dem Wert der Antwort. Ein unsicher
   gelesenes Ergebnis lässt die Probe oft gerade deshalb scheitern. Geht sie
   danach nicht auf, oder hängt sie an keinem gefragten Wert, kommt die
   Prüfseite.

5. **Die Grenze zählt alle Punkte, beantwortet oder nicht.** Eine Antwort
   macht den Punkt nicht ungeschehen. Nur „neu anlegen“ kann Punkte
   hinzufügen, die Anschrift des neuen Objekts; werden es dadurch mehr als
   drei, kommt die Prüfseite.

6. **Die Antworten liegen am Dokument**, in `beleg.hinweis_antworten` wie
   die Antworten auf Hinweise (ADR 0256), unter eigenen Arten
   (`rueckfrage_haus`, `rueckfrage_weg`, `rueckfrage_wert`) und mit dem
   gewählten Objekt oder dem richtigen Wert. Der Bezug nennt, was gelesen
   ist: wird anders gelesen, gilt die Antwort nicht mehr, und die Frage
   kommt neu. Gespeichert wird nur eine Antwort auf eine Frage, die der
   Server in diesem Augenblick stellt, und nur in der Form der Frage
   (`POST /api/belege/[id]/rueckfrage`).

7. **Anders als bei den Hinweisen bewirkt die Antwort etwas.** ADR 0256,
   Punkt 5 lässt das der Entscheidung zur jeweiligen Art. Hier gilt: das
   beantwortete Objekt und der beantwortete Wert gelten für die Übernahme,
   als hätte der Server sie sicher gelesen. Am Bestand ändert die Antwort
   nichts, und gemerkt wird nichts für andere Dokumente (das bleibt
   ADR 0294, Punkt 4).

8. **Nach der letzten Antwort wird übernommen, ungeprüft.** Die eigene
   Abrechnung übernimmt der Server gleich nach der Antwort, wie nach dem
   Lesen (ADR 0279). Den Mietvertrag übernimmt die Oberfläche wie bisher mit
   `angesehen: false`, mit den Werten aus den Antworten, und der Server nimmt
   ihn nur an, wenn die Anfrage genau diese Werte trägt. In beiden Fällen
   bleibt das Dokument ungeprüft, bis es am Abschluss oder in der Umlage
   bestätigt wird (ADR 0206). Gesehen hat der Vermieter nur den einen Punkt.

9. **Solange nicht geantwortet ist,** ist das Dokument gelesen und nicht
   übernommen. `GET /api/rueckfragen` listet die Dokumente, die auf eine
   Antwort warten, für die Liste nach dem Hochladen.

10. **Gefragt wird erst an der fertigen Fassung.** Solange die Station eines
    Dokuments noch liest oder zusammenfügt, gibt es keinen Stand. Eine Antwort
    ist ein Nutzerzustand am Kopf, und ein solcher Kopf wird nicht mehr
    zusammengefügt (`traegtNutzerzustand`).

**Gesetzt beim Bau, nicht eigens entschieden:**

- Gefragt wird nur, was die Übernahme ohne Prüfseite heute anhält. Ein
  unsicher gelesener Betrag des Vertrags, etwa die Kaltmiete, hält heute
  nicht an und wird deshalb nicht gefragt; auf der Prüfseite steht er unter
  den Feldern, die eine Eingabe brauchen.
- Ein leeres Pflichtfeld zählt wie ein unsicheres.
- Einheit, Mietverhältnis und Absender werden erst gefragt, wenn ihre
  Erkennung in der Form aus ADR 0294 die Übernahme anhält (#740, #730). Ein
  vom Profil abweichender Absender oder Vermieter hält heute nicht an, und
  daran ändert diese Entscheidung nichts.
- Steht das Objekt nach einer Antwort fest, wird die Einheit in diesem
  Objekt gesucht, nicht in dem, das die Anschrift erkannt hat.
- Der Einrichtungsstand rechnet die wartenden Fragen nicht mit, weil er bei
  jedem Seitenwechsel läuft und je Dokument den Vorschlag bauen müsste. Die
  Liste holt sie über `GET /api/rueckfragen`, und der Wiedereinstieg führt
  wie bisher zu den Verträgen und Abrechnungen, die nicht übernommen sind.
- Beim Mietvertrag ohne Prüfseite hält die Übernahme an, solange eine Frage
  offen ist. Braucht es die Prüfseite, gilt keine Antwort, und es bleibt bei
  den bisherigen Prüfungen; ein Vertrag ohne Kandidaten legt also weiter
  ohne Blick neu an, wenn die Oberfläche das schickt (ADR 0206, ADR 0294).
  Neu hält der Server dabei selbst an, was die Oberfläche nie ohne Blick
  schickt: Beträge in Mark und eine weitere Person ohne Namen, und dazu
  dieselbe Datei im Konto, die die Oberfläche bisher nicht prüfte.
- Nach der ersten Durchsicht (2026-10-06): Bei der Abrechnung gibt es ohne
  Kandidaten keine Frage, sondern die Prüfseite, und die Objektfrage hat
  „keines davon“. Eine Wahl aus allen Objekten ohne Ausweg verleitet dazu,
  irgendeines zu nehmen.
- Die Einheit und eine Zusammenlegung werden mit den beantworteten Werten
  gesucht, etwa einem berichtigten Mietbeginn, nicht mit den gelesenen.
- Ob dieselbe Abrechnung schon übernommen ist, prüft der Server an den Werten
  der Anfrage, also nach den Antworten.
- Nach Rückfragen beginnt die Zusammenfassung der Abrechnung nicht mit „Alle
  Angaben wurden zuverlässig gelesen“.
- Sind alle Fragen beantwortet und ist die Übernahme dennoch gescheitert, ist
  der Stand der Abrechnung die Prüfseite. Beim Mietvertrag weiß der Server
  vom gescheiterten Versuch der Oberfläche nichts; dort zeigt die Oberfläche
  nach der Absage die Prüfseite, wie bisher nach `nicht_klar_gelesen`.
- Auf der Prüfseite brauchen außer den gefragten Feldern die unsicher
  gelesenen eine Eingabe, und die Kaltmiete, wenn sie fehlt. Ein leeres Feld
  wie die Kaution kann richtig sein; eine fehlende Kaltmiete würde als 0
  gespeichert. Ein Feld ohne Aussage zur Sicherheit (etwa die abgeleitete
  Währung) zählt nicht als unsicher.
- Ob „neu anlegen“ angeboten wird, sagt die Erkennung (`Erkennung.sonst`).
  Dieselbe Antwort zum Objekt noch einmal lässt die Antwort zur
  Eigentümergemeinschaft stehen; eine andere räumt sie ab.
- Eine Antwort trägt höchstens so viele Zeichen, wie das Feld am Objekt
  erlaubt (`ANSCHRIFT_HOECHSTLAENGE`), und ein Datum liegt zwischen 1900 und
  2100.

## Begründung

**Eine Frage statt einer Seite,** weil der Vermieter bei einem einzigen
unsicheren Punkt genau diesen Punkt prüfen muss und sonst nichts. Die ganze
Seite lässt ihn suchen, was gemeint ist, und verleitet zum Durchklicken.

**Drei als Grenze,** weil Lasse sie gesetzt hat. Mehr Fragen nacheinander
sind länger als die Seite, auf der alles nebeneinandersteht.

**Nur fragen, was heute anhält,** weil die Fragen die Prüfseite ersetzen und
nicht neue Unterbrechungen erzeugen sollen. Wer mehr fragt als heute
anhält, hält mehr Dokumente an als bisher.

**Die Antwort gilt für die Übernahme, und der Server prüft sie nach,** weil
eine Antwort, die nichts bewirkt, nur eine Bestätigung wäre, die man
wegklicken kann. Dass der Server die Anfrage gegen die gespeicherten Antworten
hält, folgt aus ADR 0206, Punkt 4: ohne Blick nur, wenn der Server selbst zum
selben Schluss kommt.

**Ungeprüft nach der Antwort,** weil der Vermieter einen Punkt gesehen hat
und nicht das Dokument. Die Bestätigung am Abschluss oder in der Umlage
bleibt der Ort, an dem er es ganz sieht.

**Die Regel am Server,** weil beim Mietvertrag bisher die Seite im Browser
entschied, ob die Prüfseite kommt. Dieselbe Begründung wie in
`lib/lesezustand.ts`: entschiede der Browser allein, wäre die Zusicherung
eine Eigenschaft des Browsers.

## Verworfene Alternativen

**Die Prüfseite nur mit den offenen Feldern, ohne einzelne Fragen.** Kleiner
zu bauen, aber der Vermieter wechselt für einen Punkt weiter auf eine eigene
Seite. Lasse hat die Fragen gewollt und die schmale Prüfseite erst über drei
Punkten.

**Eine Antwort als Auskunft ohne Wirkung, wie bei den Hinweisen.** Dann
bliebe nach der Antwort nur die Prüfseite, und die Frage hätte nichts
gespart.

**Ein eigener Speicher für die Antworten.** Die Spalte aus ADR 0256 trägt
schon Antworten je Widerspruch am Kopf des Dokuments, mit derselben Regel,
dass eine Antwort nur für das gilt, was gelesen ist. Eine zweite Spalte wäre
dieselbe Auskunft an einem zweiten Ort und bräuchte eine Migration.

**Den Zustand „wartet auf Antwort“ speichern.** Er folgt aus Lesung,
Antworten und Bestand, und ein gespeicherter Zustand liefe bei jeder neuen
Lesung, jedem neuen Objekt und jeder berichtigten Anschrift dem abgeleiteten
hinterher.

**Auch unsicher gelesene Beträge des Vertrags fragen.** Das hielte Verträge
an, die heute ohne Prüfseite durchgehen. Ob das gewollt ist, ist eine eigene
Frage (Offene Punkte).

## Folgen

- `lib/rueckfragen.ts` ist die Regel, rein und getestet
  (`tests/rueckfragen.test.ts`). `lib/server/rueckfragen.ts` speichert und
  listet. Die Abrechnung fragt in `uebernimmNachDemLesen` und nimmt Antworten
  in `uebernimmAbrechnung` an, der Vertrag in `vertragsvorschlag` und
  `ohneBlickVertrag`.
- `liesAntworten` behält den Wert einer Antwort. Ohne das hätte jede Antwort
  auf einen Hinweis, die die Spalte zurückschreibt, den Wert einer Rückfrage
  gelöscht.
- Nach dem Lesen fragt der Server bei der Abrechnung jetzt auch dann nach
  derselben Datei im Konto, wenn schon etwas anderes anhält; ein Doppel
  führt auf die Prüfseite und darf hinter einer Frage nicht verschwinden.
- Der Vorschlag zum Mietvertrag nennt nach einer Antwort zum Objekt die
  Einheit in diesem Objekt (`einheit_vorschlag`). `objekt_vorschlag` bleibt,
  was die Anschrift erkannt hat.
- Die Oberfläche baut Nico (CODEOWNERS): die Frage in der Liste nach dem
  Hochladen, die Übernahme des Vertrags mit den Werten der Antworten, die
  Prüfseite mit Eingaben nur in den genannten Feldern, die Anbindung der drei
  Wege in `app/anbindung/`.
- Entscheidung und Code stehen in einer Einreichung. Das ist Lasses
  ausdrückliche Ausnahme von `ABLAUF.md` für diese Runde.
- Ein Protokollvermerk `beleg.rueckfrage_beantwortet` mit Art, Feld und
  Antwort, ohne den Wert und ohne den Schlüssel, weil beide einen Namen oder
  eine Anschrift tragen können.
- Die Prüfung der Station steht in `lib/server/station.ts` statt in
  `nachDemLesen`, weil der Vertrag sie jetzt auch braucht; ein Test, der die
  Stelle im Quelltext sucht, sucht sie dort.
- Bekannte Kosten: Die Prüfung der Station liest den Lesestand aller Belege.
  Sie läuft jetzt bei jedem Vorschlag zu einem nicht übernommenen Vertrag und
  in `GET /api/rueckfragen` je Dokument, höchstens zwanzigmal. Gemessen ist
  das nicht; wird es langsam, ist der Lesestand je Anfrage einmal zu holen.
- 2026-10-07: Sperren dürfen auf der Prüfseite nur die Speicher-Pflichtfelder
  (beim Mietvertrag Objekt, Einheit und `pflichtfelderVertrag`, bei der
  eigenen Abrechnung Objekt und Zeitraum); alle anderen in `felder`, auch die
  fehlende Kaltmiete und die drei Zahlen der Abrechnung, sind Hinweise. Der
  Server nennt sie mit der Einreichung zu ADR 0318 (#744) in `sperrend`
  neben `felder`; die Prüfseite hält sich daran, sobald sie umgestellt ist
  (Nico). Die Begründung oben, eine fehlende Kaltmiete würde als 0
  gespeichert, traf am Server nur auf eine Stufe ohne Betrag zu und auf den
  Feldabgleich; beides berichtigt dieselbe Einreichung. In der Einrichtung
  entsteht eine 0 weiter, wenn die Oberfläche sie schickt (ADR 0318, Offene
  Punkte). Die Fragen und die drei Wege bleiben. → ADR 0318
- 2026-10-07: Drei der Fälle aus Lasses dritter Antwort sind jetzt Fragen
  (Issue #752; Lasse am selben Tag: die drei einfachen Fälle als Frage, der
  Rest bleibt auf der Prüfseite): ein Mieterhöhungsschreiben zum Vertrag
  (`rueckfrage_erhoehung`, je Schreiben Ja oder Nein), dieselbe Datei im
  Konto bei Vertrag und eigener Abrechnung (`rueckfrage_doppel`, Ja oder
  Nein) und ein fehlender Vor- oder Nachname einer weiteren Person
  (`rueckfrage_wert`, Feld `mieter.2.vorname` wie im Feldabgleich, nur der
  Wert). Sie zählen gegen die Grenze von drei und sperren auf der Prüfseite
  nie (ADR 0318: keines ist zum Speichern nötig, das Doppel ist eine
  Entscheidung und keine Angabe). Ein Ja zu einem Schreiben bestätigt es wie
  der Haken auf der Prüfseite: die Übernahme ohne Blick muss genau die
  bejahten Schreiben tragen, mit Stichtag und Beträgen wie gelesen, und sie
  werden zur Mietstufe und als geprüft vermerkt (`vermerkeSchreiben`), auch
  wenn der Vertrag selbst ungeprüft übernommen wird. Ein Nein lässt das
  Schreiben ohne Zuordnung (ADR 0227). Gefragt wird nur ein Schreiben, bei dem
  auf der Prüfseite nichts einzutragen wäre (Stichtag nach dem Beginn und
  nicht nach dem Ende, ein Betrag in Euro, kein zweites Schreiben in derselben
  Datei, kein zweites zum selben Stichtag); die übrigen führen weiter auf die
  Prüfseite. Ein Nein zur Datei übernimmt nicht, und der Stand ist danach die
  Prüfseite: einen Zustand „gelesen, nicht übernehmen“ gibt es nicht, er
  bräuchte eine Migration, und entfernt wird nur über den vorhandenen Weg
  „Diese Kopie entfernen“ (`belegEntfernen`), den die Oberfläche nach dem
  Nein anbietet, weil eine Antwort nach Punkt 7 am Bestand nichts ändert.
  Mark, Archiv, nicht aufgehende Zahlen und die Zusammenlegung bleiben auf der
  Prüfseite (Offene Punkte, erster Punkt).
- 2026-10-09: Für den Mietvertrag gilt Punkt 8 nicht mehr, soweit er
  „ungeprüft“ sagt: nach der letzten Antwort wird übernommen und ist geprüft
  (ADR 0329). Für die eigene Abrechnung gilt Punkt 8 weiter.
- 2026-10-10: Die Folgefrage zur Eigentümergemeinschaft nach „neu
  anlegen“ entfällt (`rueckfrage_weg`); ein neues Haus entsteht mit „noch
  offen“ (ADR 0337, Issue #914).
- 2026-10-10: Ein Vormieter, dessen Ende ein bekannter Nachfolger bestimmt,
  führt bei sicher erkannter Wohnung nicht mehr auf die Prüfseite (ADR 0336,
  Issue #913). Andere Zusammenlegungen, die ein Vertragsende verschieben,
  bleiben dort.

- 2026-10-10: **Punkt 2 nennt beim Mietvertrag nicht mehr nur die
  Pflichtfelder.** Ein unsicher gelesenes Ende des Mietverhältnisses und eine
  unsicher gelesene weitere Person werden ebenfalls gefragt, mit den
  Antworten „kein Ende“ und „gehört nicht dazu“ (ADR 0345, Lasse am
  2026-10-10 zu Issue #939). Die übrigen Punkte gelten unverändert.

- 2026-10-13: **Eine Antwort gilt auch, wenn danach die Prüfseite kommt.** Der
  Satz „Braucht es die Prüfseite, gilt keine Antwort“ ist durch ADR 0351
  geändert: die Antwort steht dort als Vorbelegung, und trifft die Lage auf
  eine Wohnung mit einem anderen Vertrag, fragt die Kurzabfrage, ob es dieselbe
  Wohnung ist (Lasse, 2026-10-13, Issue #912). Damit ist auch der offene Punkt
  „Einheit als Frage“ für diesen Fall beantwortet.

- 2026-11-17: **Dieselbe Regel gilt für Kostendokumente** (ADR 0522, Issue
  #1742): Rechnungen, Bescheide, Versicherung und Hausgeld fragen bis zu drei
  offene Punkte einzeln, in „Rechnungen prüfen“ an der Stelle der Maske. Die
  Messdienstabrechnung bleibt bei der Maske. Eine fehlende Seite ist dort eine
  Frage (ADR 0523).

## Offene Punkte

- [ ] Die Fälle, die heute immer auf die Prüfseite führen (Entscheidung,
      Punkt 3), langfristig auch als Fragen (Lasse, 2026-10-06: „2 sollte
      langfristig das Ziel sein“). Issue #752.
- [ ] Ob unsicher gelesene Beträge des Vertrags gefragt werden sollen, die
      die Übernahme heute nicht anhalten.
- [ ] Einheit, Mietverhältnis und Absender als Fragen, wenn #740 und #730
      ihre Erkennung anhalten lassen.
