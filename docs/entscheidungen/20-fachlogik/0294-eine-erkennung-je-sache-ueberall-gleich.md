---
id: 0294
titel: Haus, Wohnung, Mietverhältnis, Person und Vermieter werden an jeder Stelle nach derselben Regel erkannt, die Antwort ist sicher, nicht sicher oder mehrere, und nie wird still neu angelegt
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/anschrift.ts
  - lib/beleg/wiedererkennung.ts
  - lib/beleg/personen.ts
  - lib/server/wiedererkennung.ts
  - lib/server/belege.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/uebernahme.ts
  - lib/server/anschrift-berichtigen.ts
  - lib/server/vertragsvorschlag.ts
  - lib/beleg/objektzuordnung.ts
  - lib/server/abgeloest.ts
  - lib/eigene-abrechnung-zusammenfassung.ts
  - lib/mietanpassung.ts
  - lib/server/mietanpassung.ts
  - lib/belegvorbelegung.ts
  - lib/vertragsordnung.ts
grundlage: []
verwandt: [0065, 0206, 0213, 0223, 0228, 0256, 0279, 0285]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf der Einrichtung vom 2026-10-05 blieb die Prüfseite der eigenen
Betriebskostenabrechnung stehen (Issue #729). Das Haus war mit einer anderen
Postleitzahl und dem Ort mit Stadtteil angelegt, als die Abrechnung nennt, und
richtig ist die Postleitzahl der Abrechnung. Die Anschriftregel aus ADR 0228
hat das erkannt und den Satz mit beiden Werten sogar gebildet, dann aber
verworfen. Die Seite zeigte das Haus,
ohne es gewählt zu haben, die Wohnung blieb gesperrt, und warum, stand
nirgends.

Eine Suche im Code nach derselben Lücke an anderen Stellen fand mehr, und das
Teuerste davon blockiert nicht, sondern legt still doppelt an:

- Der Mietvertrag stellt bei nicht erkanntem Haus von selbst auf „Ein neues
  Objekt“, und das Haus entsteht ein zweites Mal. Ohne Prüfseite übernimmt er
  dagegen auch ein nur ungefähr erkanntes Haus. Die Abrechnung ist an
  derselben Stelle strenger (#729).
- Die Wohnung wird an mehreren Stellen nach verschiedenen Regeln erkannt. Der Mietvertrag
  stellt bei anderer Bezeichnung auf „Neu anlegen“, und die Wohnung gibt es
  danach zweimal (#740).
- Ein Mieterhöhungsschreiben, dessen Empfänger zu keinem Mietverhältnis passt,
  ist eine Sackgasse ohne Grund. Die Auswege des Servers haben keinen Knopf
  (#741).
- Den Absender der Abrechnung vergleicht der Server gröber als den Vermieter
  im Vertrag (#730).

Die Regel für Anschriften gibt es seit ADR 0228 an einer Stelle. Benutzt wird
sie nicht überall, und für die Wohnung, das Mietverhältnis und den Vermieter
gibt es keine entsprechende.

## Entscheidung

**Was die Anwendung in einem Dokument wiedererkennen muss, erkennt sie je Sache
nach genau einer Regel an genau einer Stelle im Code, und jede Seite und jeder
Weg ohne Prüfseite fragt dieselbe. Die Antwort ist immer eine von drei:
sicher, nicht sicher, mehrere. Still neu angelegt wird nie.** (Lasse,
2026-10-05: „können wir grundsätzlich eine Entscheidung treffen, dass sowas
wie die Erkennung der Wohnung an jeder Stelle gleich ist“; „lieber nachfragen
als still neu anlegen“.)

**1. Die Sachen.**

- **Haus.** Die Regel ist die aus ADR 0228. Neu ist nur, dass jede Stelle sie
  mit der Antwortform aus Punkt 2 benutzt.
- **Wohnung.** Eine Regel statt mehrerer, mit den Gleichsetzungen aus
  `docs/fachwissen/wohnung-wiedererkennen.md`. Die Lage ist in Verträgen oft
  sehr unterschiedlich ausgeschrieben (Lasse, 2026-10-05). Die Regel muss das
  tragen, und was sie nicht kennt, ist nicht sicher und nicht fremd.
- **Mietverhältnis.** Welcher Vertrag zu einem Schreiben, einer Abrechnung oder
  einem Zeitraum gehört. Erkannt wird es an Wohnung, Zeitraum und Name
  zusammen, nicht an der Person allein. Wie die drei gegeneinander zählen,
  legt die Regel fest (Offene Punkte). Dabei bleibt ADR 0223, Punkt 2: Mieter
  und Zeitraum bestätigen eine Wohnung, die die Lage zulässt, und wählen nie.
  Dass die Lage oft sehr unterschiedlich geschrieben ist, fangen die
  Gleichsetzungen der Wohnungsregel und die gemerkten Zuordnungen (Punkt 4)
  auf, nicht eine Lage, die weniger zählt.
- **Person.** Nur die Frage, ob es dieselbe Person wie in einem anderen
  Mietverhältnis ist, damit niemand doppelt angelegt wird. Die Regel ist die
  aus ADR 0223, Punkt 6.
- **Vermieter und Absender.** Gegen das Profil, an beiden Stellen mit
  derselben Regel. Beim Vertrag ist das heute `vergleicheVermieter`.

**2. Die Antwort.** Jede Regel antwortet mit einem von drei Fällen, und jeder
trägt seinen Grund:

- **sicher:** der Treffer und der Satz, woran er erkannt ist;
- **nicht sicher:** der nächstliegende Kandidat, welche Angabe abweicht, und
  beide Werte, der vom Blatt und der im Bestand;
- **mehrere:** die Kandidaten, und dass es mehrere sind.

**3. Was die Seite damit tut.**

- **Sicher:** vorbelegen, den Grund daneben, und eine Abweichung, wenn es eine
  gibt (Punkt 6). Ohne Prüfseite übernommen wird nur in diesem Fall, an jeder
  Stelle gleich streng, und nur ohne die Abweichungen, die nach ADR 0279
  anhalten.
- **Nicht sicher:** Das Feld bleibt leer. Die Seite nennt den Kandidaten und
  was abweicht, mit beiden Werten. Kann die Angabe im Bestand die falsche
  sein, bietet sie an, sie dort zu berichtigen. (Lasse, 2026-10-05, zur
  Postleitzahl: „bleibt das Feld leer, es wird gesagt wieso, und man kriegt
  die Möglichkeit, das anzupassen, wenn es falsch ist“.)
- **Mehrere:** zur Wahl, mit dem Hinweis, dass es mehrere sind.
- **Neu anlegen** ist eine ausdrückliche Wahl. Vorbelegt ist es nur, wenn es
  keinen Kandidaten gibt, etwa beim ersten Haus. Dann darf auch der Weg ohne
  Prüfseite neu anlegen (Punkt 6, ADR 0206).

**4. Was der Vermieter bestätigt, wird gemerkt, aber nur das, was keine Regel
wissen kann.** Dass „WE 7“ aus der Hausgeldabrechnung und „1. OG links“ aus
dem Vertrag dieselbe Wohnung sind oder dass eine Schreibvariante des Absenders
die eigene Gesellschaft ist (#730), weiß nur er. Einmal bestätigt, ist es
danach an jeder Stelle ein sicherer Treffer. Was eine Regel erkennen kann,
etwa „Musterstrasse“ und „Musterstraße“, muss er nie bestätigen (Lasse,
2026-10-05).

**5. Keine allgemeine Erkennungsmaschine.** Je Sache gibt es eine Funktion,
und alle haben dieselbe Antwortform. Kommt eine Sache dazu, etwa der
Lieferant einer Rechnung, bekommt sie ihre eigene Funktion in dieser Form.

**6. Was aus den älteren Entscheidungen bleibt.**

- **ADR 0228, das Haus.** Die Stufen bleiben, sie werden nur in die drei
  Antworten übersetzt:
  - *passt*, Postleitzahl und Ort bestätigt oder nicht gelesen: **sicher**.
  - *passt* mit genau einer Abweichung, also nur die Postleitzahl, nur der Ort
    (auch der Ort mit Stadtteil aus ADR 0223) oder eine nur fast gleiche
    Straße: **sicher**, vorbelegt wie bisher, die Abweichung steht deutlich
    daneben, und bei Postleitzahl und Ort mit „Am Objekt berichtigen“.
    (Lasse, 2026-10-05: „A wie bisher“.)
  - *anderer Ort*, also Postleitzahl und Ort beide abweichend, und *unklar*:
    **nicht sicher**, mit dem Haus, bei dem Straße und Hausnummer passen, als
    Kandidat. Das ist der Fall des Testlaufs.
  - *fremd*: kein Kandidat.
  - Mehrere Häuser nach Punkt 4 dort: **mehrere**.
- **ADR 0279, ohne Prüfseite.** Bleibt in der Sache: Eine abweichende
  Postleitzahl oder eine nur fast gleiche Straße hält an, ein abweichender Ort
  nicht. Neu ist, dass der Mietvertrag ohne Prüfseite dieselbe Grenze zieht.
- **ADR 0206, der Mietvertrag ohne Prüfseite.** Er legt ein Haus oder eine
  Wohnung weiter neu an, wenn es **keinen** Kandidaten gibt, etwa beim ersten
  Haus der Einrichtung. Gibt es einen, der nicht sicher ist, geht er über die
  Prüfseite.
- **ADR 0223, Punkt 2.** Mieter und Zeitraum bestätigen eine Wohnung, die die
  Lage zulässt, und wählen nie. Das gilt auch für das Mietverhältnis hier.
- **ADR 0256, Antworten auf Hinweise.** Sie bleiben am Dokument und gelten nur
  für den Widerspruch, auf den sie antworten. Eine gemerkte Zuordnung (Punkt 4)
  ist etwas anderes: Sie entsteht nur aus der ausdrücklichen Bestätigung
  „das ist dasselbe“ und gilt danach für den Bestand, an jeder Stelle. „Jemand
  schreibt für mich“ beim Absender (ADR 0279) ist keine solche Bestätigung.

Die Punkte 2, 3 und 5 sind als Entwurf vorgelegt worden, Lasse: „Dem Rest
stimme ich zu“ (2026-10-05). Die Übersetzung der Stufen in Punkt 6 folgt aus
ADR 0228 und Lasses Antwort „A wie bisher“.

## Begründung

**Eine Regel je Sache,** weil zwei Regeln für dieselbe Frage
auseinanderlaufen, und dann sagt dieselbe Wohnung an der einen Stelle ja und
an der anderen nein. Genau das ist bei der Wohnung geschehen: Die Abrechnung
fand sie für den Satz, aber nicht für die Doppelprüfung. Und eine Regel, die
an einer Stelle berichtigt wird, ist dann überall berichtigt.

**Drei Antworten mit Grund,** weil der Grund schon berechnet wird und nur
verloren geht. Der Vermieter, der nicht weiterkommt, braucht genau diesen
Satz. Ohne ihn sieht er ein leeres Feld oder, schlimmer, ein Feld, das
gewählt aussieht und es nicht ist.

**Nie still neu anlegen,** weil die beiden Fehler verschieden teuer sind. Eine
Rückfrage kostet einen Klick. Ein doppeltes Haus oder eine doppelte Wohnung
fällt erst bei der Abrechnung auf, und dann hängen Verträge, Belege und
Zahlungen schon an der falschen.

**Gleich streng mit und ohne Prüfseite,** weil der Weg ohne Prüfseite der ist,
auf dem niemand hinsieht. Strenger als dort darf die Prüfseite vorbelegen,
nachgiebiger nicht.

**Merken nur, was keine Regel kann,** weil eine Bestätigung, die die Regel
selbst hätte geben können, eine Frage ohne Anlass ist. Und weil ein gemerktes
Paar eine zweite Regel neben der eigentlichen wäre, wenn man es auch für
Schreibweisen anlegte.

**Mietverhältnis statt Person,** weil der Name allein trügt: Vater und Sohn
heißen gleich, nach einer Heirat ändert sich der Name, und dieselbe Person
kann nacheinander zwei Wohnungen mieten. Gefragt ist fast immer, zu welchem
Vertrag ein Dokument gehört.

## Verworfene Alternativen

**Jede Stelle behält ihre Regel, nur die Antwort bekommt einen Grund.** Damit
wäre die Postleitzahl erklärt, aber die Wohnung würde an drei Stellen weiter
verschieden erkannt. Der Widerspruch, der hier den Anlass gab, bliebe.

**Eine gemeinsame Erkennungsmaschine für alle Sachen,** mit Gewichten,
Schwellen und einer Konfiguration je Sache. Haus, Wohnung und Person werden
an verschiedenen Merkmalen erkannt, und eine gemeinsame Maschine wäre eine
Abstraktion für Fälle, die es noch nicht gibt (AGENTS.md: nicht bauen, aber
nicht verbauen). Die gemeinsame Antwortform hält den Weg dorthin offen.

**Bei Zweifel das nächstliegende vorbelegen und den Zweifel daneben
schreiben.** Das spart einen Klick, aber ein vorbelegtes Feld wird bestätigt
statt geprüft (ADR 0065). Bei der Postleitzahl hat Lasse ausdrücklich „leer“
entschieden.

**Jede Gleichsetzung vom Vermieter bestätigen lassen,** auch ß gegen ss. Das
macht die Regel überflüssig und den Vermieter zum Korrekturleser. Lasse:
„Dieses Beispiel sollte ich nicht bestätigen müssen.“

**Die Person als eigene Sache mit voller Erkennung, wie das Haus.** Siehe
Begründung. Das Mietverhältnis ist die Frage, die Person nur ein Merkmal
davon und die Grundlage gegen Doppelanlage.

## Folgen

- Der Bau geht über die Issues: #729 für das Haus bei Abrechnung, Vertrag und
  Rechnung, #740 für die Wohnung, #741 für das Mieterhöhungsschreiben und #730
  für den Vermieter. Jedes baut seine Sache in der Antwortform aus Punkt 2.
- `lib/anschrift.ts` gibt bei einem Nicht-Treffer den nächstliegenden Kandidaten
  mit Abweichung zurück, statt nur „kein Haus“.
- Der Mietvertrag ohne Prüfseite wird strenger: Bei nur fast gleicher Straße
  oder abweichender Postleitzahl geht er künftig über die Prüfseite, wie die
  Abrechnung nach ADR 0279. Mehr Verträge gehen dadurch über die Prüfseite.
- In ADR 0228 kommt unter Folgen eine datierte Zeile, die auf diese
  Entscheidung verweist.
- Diese Entscheidung kommt ohne Code als eigene Einreichung (`ABLAUF.md`). Der
  Code folgt in den Einreichungen zu den Issues oben.
- 2026-10-05: **Das Objekt ist gebaut** (Issue #729). Die Antwortform heißt
  `Erkennung` (`lib/vertrag.ts`): `antwort`, `kandidat`, `kandidaten`, `satz`,
  `abweichungen` mit Feld und beiden Werten, und `berichtigen`. Sie ist offen
  für die Merkmale anderer Sachen, damit die Einheit (#740) und das
  Mietverhältnis sie übernehmen. `sucheHaus` in `lib/anschrift.ts` liefert sie
  neben dem bisherigen Ergebnis (`erkennung`), mit dem nächstliegenden
  Kandidaten, wenn keines passt. Die Grenze für jeden Weg ohne Prüfseite
  steht in `hausOhnePruefseite`; der Mietvertrag ohne Prüfseite nimmt sie wie
  die Abrechnung und legt nur noch ohne Kandidaten neu an. Abrechnung,
  Mietvertrag und Rechnung schicken sie als `objekt_erkennung`.
- 2026-10-05: **Gesetzt beim Bau, nicht eigens entschieden:** „das
  nächstliegende“ heißt: Straße und Hausnummer gleich vor Hausnummer gleich
  bei nur ähnlicher Straße vor Straße gleich bei anderer Hausnummer (die
  letzte Stufe seit 2026-10-06 nur beim Zuordnen, siehe unten). Stimmt
  keines von beiden, gibt es keinen Kandidaten, ebenso ohne lesbare Straße.
  Liegen zwei Objekte gleich nah, ist die Antwort „mehrere“ mit beiden, nicht
  „nicht sicher ohne Kandidat“, das neu anlegen ließe. Vor dem Vergleich liest
  `sucheHaus` Lesarten einer Anschrift: die Hausnummer im Straßenfeld (auf
  beiden Seiten, wenn das Nummernfeld leer ist oder dieselbe trägt) und einen
  Zusatz in Klammern oder hinter Komma, Semikolon oder Schrägstrich (nur auf
  der Seite des Dokuments). Berichtigen wird nur angeboten,
  wenn allein Postleitzahl oder Ort abweichen, und bei der Rechnung nicht für
  den Ort, weil er aus dem freien Text nur in der Grundform dasteht (seit
  2026-10-06 bei der Rechnung gar nicht, siehe unten).
- 2026-10-06, Lasse, „wie empfohlen“: **Berichtigen über einen eigenen,
  schmalen Weg.** `POST /api/objekte/[id]/anschrift-berichtigen` mit nur der
  Kennung des Dokuments. Der Server rechnet die Erkennung für das Dokument neu
  und übernimmt Postleitzahl und Ort vom Dokument auf genau dieses Objekt, nur
  wenn sie für es `berichtigen` sagt; nie Straße oder Hausnummer, nie
  Einheiten, nie das ganze Objekt (`PUT /api/objekte/[id]` ersetzt das ganze
  Objekt und ist dafür nicht da). Vermerk `objekt.anschrift_berichtigt` mit
  Dokument und Feldern, ohne die Werte. Und **die Seite bietet immer zwei
  Wege**, gesagt vom Server (`Erkennung.sonst`): beim Mietvertrag, aus dem ein
  Objekt entstehen kann, „neu anlegen“; bei Abrechnung und Rechnung, aus denen
  nie eines entsteht, „ein anderes meiner Objekte wählen“. Gesetzt beim Bau:
  die Rechnung bietet das Berichtigen nicht an, weil ihr freier Text nach dem
  Lesen nicht verlässlich wieder da ist und der Weg die Erkennung neu rechnen
  muss.
- 2026-10-06, Lasse: **Andere Hausnummer bei gleicher Straße hängt am Zweck.**
  Beim Mietvertrag (Zweck „anlegen“) ist sie ein anderes Haus und kein
  Kandidat; ohne Prüfseite wird wie vor dem Umbau neu angelegt. Kandidaten
  bleiben dort Straße und Hausnummer gleich bei anderer Postleitzahl und
  anderem Ort, und Hausnummer gleich bei fast gleicher Straße. Bei Abrechnung
  und Rechnung (Zweck „zuordnen“) ist sie ein Hinweis: „nicht sicher“, nicht
  vorbelegt, der Satz fragt „Meinten Sie …?“, weil dort kein neues Objekt
  entstehen kann und eine andere Hausnummer meist ein Lesefehler oder ein
  Eckhaus ist. Die Erkennung nimmt den Zweck als Angabe (`Suchoptionen.zweck`).
- 2026-10-06, Lasse („einverstanden“): **Ein abweichender Ort hält ohne
  Prüfseite nur an, wenn es eine andere Stadt ist.** Dieselbe Stadt mit oder
  ohne Stadtteil („Berlin“, „Berlin-Mitte“) geht durch, ebenso ein anderer Ort
  bei bestätigter Postleitzahl, wie bisher nach ADR 0279. Eine andere Stadt
  ohne bestätigte Postleitzahl hält an, beim Mietvertrag und bei der
  Abrechnung (`hausOhnePruefseite`). Auf der Prüfseite bleibt der abweichende
  Ort „sicher“ mit Hinweis (ADR 0228), und Berichtigen bleibt auch bei einer
  ganz anderen Stadt angeboten; die alten Werte hält der Verlauf
  (`verlauf_haelt_fest`, ADR 0265). Gesetzt beim Bau: „dieselbe Stadt“ heißt
  der Teil vor dem ersten Strich, in der Grundform Zeichen für Zeichen gleich
  (`dieselbeStadt`); ein Lesefehler im Namen der Stadt hält im Zweifel an. Die
  Erkennung trägt dafür `bestaetigt`, was ohne Abweichung gleich ist.
- 2026-10-06, Durchsicht 2: Zwei Nummern im Straßenfeld („Musterstraße 12/14“,
  „12, 14“) bleiben eine Hausnummer wie „12-14“ und sind nicht das Objekt 12.
  Ein Zusatz hinter Komma, Semikolon oder Schrägstrich wird nur abgeschnitten,
  wenn er keine bloße Nummer ist.
- 2026-10-06: **Bekannte Grenze:** Bei der Rechnung kommt „Meinten Sie …?“
  praktisch nie. Der freie Text bildet nur dort Lesungen, wo die Hausnummer
  eines Objekts steht (`anschriftenImText`), eine andere Hausnummer derselben
  Straße wird also gar nicht erst gelesen. Nicht geändert.
- 2026-10-06: **Aus „nicht sicher“ und „mehrere“ wird eine gezielte Frage**
  statt der Prüfseite (ADR 0297, Issue #744), mit dem Kandidaten, den
  Abweichungen, allen eigenen Objekten zur Wahl und beim Mietvertrag „neu
  anlegen“ mit der Folgefrage zur Eigentümergemeinschaft. Nach einer Antwort
  sucht der Vertrag die Einheit im beantworteten Objekt (`einheitImObjekt`,
  aus `zuordnungAusBestand` herausgelöst). Die Grenze `hausOhnePruefseite`
  bleibt, wo nicht gefragt oder nicht geantwortet ist.
- 2026-10-07: **Die Wohnung ist gebaut** (Issue #740). Die eine Regel ist
  `erkenneWohnung` in `lib/beleg/wiedererkennung.ts`, die Antwort heißt
  `Wohnungserkennung` (`Erkennung` mit dem Merkmal `lage`, beide Werte als
  Bezeichnung und Etage in einer Zeile). Sie fragen der Mietvertrag
  (`wohnungImObjekt`, vorher `einheitImObjekt`), die eigene Abrechnung
  (`waehleEinheit`, damit Satz, Direktzuordnung, Anteil der Wohnung und
  Doppelprüfung), die Ablösung (`ladeAbgeloeste`, bis dahin nur die genau
  gleiche Bezeichnung; streng, siehe Durchsicht unten), die Ordnung der Verträge einer Station
  (`vertragsordnung`) und der Messdienst (`messdienstvorbelegungAus`,
  ADR 0301). Vertrags- und Abrechnungsvorschlag schicken sie als
  `einheit_erkennung` neben `einheit_vorschlag`; `sicher` genau dann, wenn
  dort eine Einheit steht. Nicht angeschlossen, weil sie eine andere Frage
  stellen: `lageVertraeglich` (`lib/server/archiv.ts`, ein Merkmal des
  Mietverhältnisses eines Schreibens) und `verschiedeneWohnungen`
  (`lib/beleg/zusammenfuegen.ts`, zwei Blätter gegeneinander, ohne Bestand).
- 2026-10-07: **Gesetzt beim Bau, nicht eigens entschieden** (Wohnung): Die
  Reihenfolge der Regel und was „das nächstliegende“ heißt, steht in
  `docs/fachwissen/wohnung-wiedererkennen.md`, Abschnitt 4. Der Zweck hängt
  wie beim Objekt am Dokument: `anlegen` beim Mietvertrag, `zuordnen` bei
  Abrechnung und Messdienst. Nur beim Zuordnen sicher sind die einzige
  Einheit, der die Lage nicht widerspricht (so galt es bei der Abrechnung
  schon seit dem 2026-10-05), und die Lage hinter einer Nutzernummer
  („5-DG rechts“, Issue #685). Beim Mietvertrag sind beide nur der Kandidat.
  Ist dieselbe Bezeichnung im Bestand, gilt sie auch beim Vertrag als sicher,
  auch neben einer genaueren Fassung derselben Lage; bis dahin galt das nur
  bei der Abrechnung.
- 2026-10-07: **Ohne Prüfseite legt der Vertrag eine Einheit nur noch neu
  an, wenn das Objekt keine hat** (Punkt 6, ADR 0206). Nennt die Erkennung
  eine nächstliegende oder mehrere, hält er an (`einheitHaeltAn`), und die
  Rückfragen (ADR 0297) schicken ihn auf die Prüfseite: eine Frage zur
  Einheit gibt es noch nicht. Die Abrechnung sucht dieselbe Abrechnung
  (`gleicheAbrechnungDa`) jetzt auch mit Karte, wenn keine Wohnung gewählt
  ist, und vergleicht die gelesenen Wohnungen zweier Blätter nach der Regel
  statt nach der Zeichenkette.
- 2026-10-07, Durchsicht zu #740: **Drei Stellen strenger als die Regel
  allein.** Die Ablösung nimmt die Wohnung nur aus der gelesenen Bezeichnung
  und streng (`waehleEinheitStreng`, Zweck `anlegen`): ohne Bezeichnung keine,
  auch nicht die einzige vermietete, sonst löst die Abrechnung eines Mieters
  die eines Vormieters in einer anderen Einheit ab, die nie vorgelegt wird.
  Der Messdienst lässt zwei Nutzer verschiedener Lage, die bei derselben
  Einheit landen, offen und sagt es (`dieselbeLageGelesen`); dieselbe Lage mit
  anderer Nutzernummer bleibt ein Mieterwechsel. Die Doppelprüfung der
  Abrechnung zählt eine Wohnung, die nur als einzige vermietete erkannt ist,
  nicht als dieselbe, und verlangt dann dasselbe Ergebnis. In der Regel
  selbst bleibt ein Trennzeichen zwischen Ziffern eine Grenze („2.1“ ist nicht
  „21“), und die Zeichen für Zeichen gleiche Bezeichnung geht vor.
- 2026-10-07, Lasse („ja, gute Alternative“): **Widerspricht die Lage
  eindeutig, ist die Wohnung beim Mietvertrag keine Kandidatin.** Anderes
  Geschoss, andere Seite, anderer Gebäudeteil oder eine andere Nummer
  derselben Art (`widersprechenEindeutig`): Vertrag „EG links“, im Objekt nur
  „DG“. Bleibt keine Kandidatin, ist die Antwort „nicht sicher“ ohne
  Kandidat, und „neu anlegen“ ist der Vorschlag wie im Objekt ohne Einheit;
  ohne Prüfseite legt der Vertrag dann neu an (ADR 0206). Gefragt wird nur,
  wo es offen ist: Nummer gegen Lage („Wohnung 3“ gegen „1. OG links“), eine
  Lage, die der Katalog nicht kennt, oder teilweise Übereinstimmung. Eine
  Frage, deren Antwort immer „neu“ ist, ist Lärm; still doppelt angelegt wird
  trotzdem nichts, weil bei allem Unklaren die Frage bleibt. Beim Zuordnen
  (Abrechnung, Messdienst, Ablösung) ändert sich nichts: eine widersprechende
  Lage war dort nie sicher.
- 2026-10-07: Gemerkte Paare für die Wohnung (Punkt 4) sind mit #740 nicht
  gebaut; sie brauchen eine Stelle im Bestand und damit eine Migration. Der
  offene Punkt bleibt offen.
- 2026-10-07, Issue #794, Lasse: **Die Liste der Dokumente fragt dieselbe
  Erkennung**, fuer jedes ungepruefte Dokument ohne Objekt, bei jedem Laden
  neu gegen den Bestand von heute, mit derselben Regel und demselben Text wie
  das Oeffnen der Rechnung (`objektfrageAus` in lib/server/belege.ts). Passt
  die Anschrift nicht, steht kein Vorschlag da, auch bei nur einem Objekt im
  Konto. Gesetzt beim Bau: Mietvertrag, Mieterhoehung und eigene Abrechnung
  bekommen dort nichts, weil sie ihr Haus auf ihrer Seite aus den Feldern
  erkennen und aus einem Mietvertrag das Haus erst entstehen kann; dazu ein
  Wort fuer den Fall (`objekt_fall`: sicher, nicht_sicher, mehrere, keines,
  unbekannt), damit „nicht sicher ohne Kandidat“ nicht jede Seite selbst
  deutet. **Die Anschrift, die ein Dokument fuer sein Objekt nennt**
  (`gelesene_anschrift`): aus den Feldern der Lesung, sonst nur hinter einer
  Beschriftung wie „Verbrauchsstelle:“, weil eine Anschrift ohne Beschriftung
  der Absender sein kann; die Regel steht in docs/fachwissen/anschrift.md,
  Abschnitt 5. **Steht sie da, wird nur sie erkannt** (Durchsicht): sonst waere
  das Dokument eines fremden Hauses `sicher` das eigene, sobald es an den
  Vermieter in einem seiner Haeuser adressiert ist. `keines` heisst: eine
  solche Anschrift ist gelesen und passt zu keinem Objekt. Findet sich keine,
  oder hat das Konto kein Objekt, ist es `unbekannt`, und die Seite fragt
  nicht nach einem anderen Haus. Der Fragebogen einer Rechnung fragt nicht
  nach dem Objekt; ohne Beschriftung bleibt ein fremdes Haus deshalb
  `unbekannt`.
- 2026-10-16: Punkt 4 und der erste offene Punkt, für Vermieter und Absender:
  gemerkt wird in einer Liste bekannter Namen je Konto mit Rolle, sichtbar und
  zurücknehmbar (ADR 0389). Für die Wohnung bleibt der Punkt offen.
- 2026-10-16: Punkt 3 geändert durch ADR 0390: eine eindeutig andere Wohnung
  und ein sicher anderes Haus entstehen beim Mietvertrag ohne Frage, auch auf
  der Prüfseite; „links“ ist nicht „Mitte links“, und verschiedene, sicher
  gelesene Wohnungsnummern derselben Art sind verschiedene Wohnungen. Ein Haus
  ohne Kandidat geht nicht mehr auf die Prüfseite, ohne Frage entsteht es nur
  bei sicher gelesener Straße und Hausnummer.
- 2026-10-16: Punkt 6 mit dem Zusatz vom 2026-10-06 geändert durch ADR 0390:
  dieselbe Stadt mit oder ohne Ortsteil ist bei gleicher oder fehlender
  Postleitzahl auch auf der Prüfseite kein Hinweis. Eine andere Stadt oder
  eine abweichende Postleitzahl bleibt einer.
- 2026-10-16: Die Liste der Dokumente (Folgen 2026-10-07, #794) nennt nach ADR
  0391 auch bei der eigenen Abrechnung das erkannte Haus, nur bei passender
  Anschrift.

## Offene Punkte

- [ ] Wo gemerkte Zuordnungen stehen (Punkt 4): je Sache an ihr selbst, etwa
      weitere Bezeichnungen einer Wohnung und Schreibweisen am Profil, oder an
      einer gemeinsamen Stelle. Das braucht wahrscheinlich eine Migration und
      wird mit #740 bzw. #730 entschieden.
- [ ] Wie Wohnung, Zeitraum und Name beim Mietverhältnis gegeneinander zählen,
      im Einzelnen (Punkt 1). Festgelegt ist nur, dass keines allein
      entscheidet.
- [ ] Ob ein gemerktes Paar zurückgenommen werden kann und wo der Vermieter
      es sieht.
- [ ] 2026-10-10: Für die Nummer des Messdienstes steht fest, wo sie liegt: an
      der Wohnung, je Firma (ADR 0340). Ob sie zuordnet, ist damit nicht
      entschieden.
