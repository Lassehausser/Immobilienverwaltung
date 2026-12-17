# Haus und Wohnung wiedererkennen

Stand 2026-09-28, fortgeschrieben am 2026-09-29 mit ADR 0223 (1.6, 2.1, 2.2
und Abschnitt 3, dort auch nach der zweiten Durchsicht) und am 2026-09-30 mit
ADR 0228 (Abschnitt 1 steht jetzt in `docs/fachwissen/anschrift.md`). Nichts hiervon ist anwaltlich geprüft, und nichts hiervon ist
Recht: die Datei beschreibt, wie Anschriften und Lagen in deutschen
Mietverträgen geschrieben werden.

**Grundlage** jeder Zeile ist der verbreitete Sprachgebrauch in Mietverträgen
und Straßenverzeichnissen, **Prüfstatus** `ungeprueft`, **Datum** 2026-09-28.
Gemessen ist noch nichts: kein Straßenverzeichnis ausgezählt, kein Bestand an
Verträgen durchgesehen. Das nachzuholen ist der Zweck der Messung aus ADR 0213,
Punkt 6.

Die Entscheidung, **wie** das System diese Liste benutzt, steht in ADR 0213.
Hier steht nur, **was** gleich ist und was nicht. Wird hier eine Zeile
berichtigt, ändert sich das Verhalten, ohne dass eine neue Entscheidung nötig
ist. Bei einer Gleichsetzung, die dort als „entschieden" markiert ist, braucht
die Berichtigung trotzdem Lasse.

Stufen in den Tabellen:

| Stufe | Bedeutung |
|---|---|
| sicher | dieselbe Bezeichnung, nur anders geschrieben: Abkürzung, Punkt, ß/ss, römische Ziffer, Zahlwort |
| entschieden | im Sprachgebrauch meist gleich, nicht immer; von Lasse am 2026-09-28 als gleich festgelegt |
| eigener Schlüssel | wird mit nichts anderem gleichgesetzt |

**Die wichtigste Regel steht vor allen Tabellen:** Was diese Datei nicht kennt,
führt zu keinem Vorschlag. Sie muss deshalb nicht vollständig sein. Eine Lücke
kostet einen verpassten Vorschlag, eine falsche Gleichsetzung ein falsches
Zusammenlegen.

---

## 1. Straßenname

Seit dem 2026-09-30 in `docs/fachwissen/anschrift.md`: Zerlegung, bekannte
Endungen, Endungen, die sich ähnlich sehen, Formen ohne Zerlegung, Lesefehler
und Staffel, Ort, und neu Postleitzahl und Ort als Bestätigung und die drei
Stufen passt, unklar und fremd. Mit ADR 0228 gilt die Regel für jede
Anschrift in der Anwendung, nicht nur für den Vertrag. Die Abschnitte 1.1
bis 1.5 tragen dort dieselben Nummern; die Hausnummer steht unter 1.6, der Ort,
bisher 1.6, unter 1.7.

---

## 2. Lage der Einheit

### 2.1 Aufbau

Eine Lage wird in unabhängige **Achsen** zerlegt und Achse für Achse
verglichen, nie als ganzer Text:

| Achse | Beispiel |
|---|---|
| Gebäudeteil | „Hinterhaus" |
| Geschoss | „1. OG", bei einer Maisonette eine Menge |
| Seite | „li.", als Menge: „links vorne" = „vorne links" |
| Wohnungsnummer | „Whg. 03" wird 3; „3a" ist nicht 3 |
| Bauform | Maisonette, Galerie |
| Rest | alles, was diese Datei nicht kennt |

**Ist der Rest nicht leer, gibt es keinen Vorschlag.** „EG, Laden" hat den
Rest „laden".

Die Lesung liefert zwei Felder, die Lage und das Geschoss allein. Beide werden
zerlegt und vereinigt. Nennen beide ein Geschoss und widersprechen sich, gibt
es keinen Vorschlag.

Kein Widerspruch ist ein „n. Geschoss“ im einen Feld neben dem n. OG oder dem
(n-1). OG im anderen, beim ersten Geschoss dem EG: das gezählte Geschoss sagt,
wie gezählt ist, und gilt. „1 Geschoss mitte“ mit der Etage „1. OG“ ist das
1. OG, Seite Mitte; „2. Geschoss“ mit „1. OG“ ist das 1. OG. Gesetzt am
2026-09-29 mit ADR 0223: die Einheit „1 Geschoss mitte“ war vorher nicht zu
zerlegen und konnte keinem Vertrag vorgeschlagen werden.

Im Bestand steht dasselbe Paar als Bezeichnung und Etage der Einheit. Die
Etage trägt dort oft nur eine Zahl: „2“ ist das 2. OG, wie „2. Etage“ (Stufe
entschieden). „0“ als Erdgeschoss und „-1“ als Untergeschoss sind eine Lesart
dieses Feldes, gesetzt am 2026-09-28 und nicht von Lasse entschieden. Andere
Zahlen sagen nichts.

### 2.2 Geschoss

| Schlüssel | Schreibweisen | Stufe |
|---|---|---|
| UG | UG, U.G., Untergeschoss, Untergeschoß | sicher |
| UG1, UG2 … | 1. UG, UG 1, I. UG, 1. Untergeschoss | sicher; UG ist nicht UG1 |
| EG | EG, E.G., Erdgeschoss, Erdgeschoß, Erdg. | sicher |
| EG | Parterre, Part. | sicher, Parterre heißt Erdgeschoss |
| OG1, OG2 … | 1. OG, 1.OG, 1OG, OG 1, I. OG, 1. Obergeschoss, erstes OG | sicher |
| OG1, OG2 … | 1. Stock, 1. Stockwerk, erster Stock | entschieden |
| OG1, OG2 … | 1. Etage, 1. Et., erste Etage | entschieden |
| DG | DG, D.G., Dachgeschoss, Dachgeschoß, DG-Wohnung, ausgebautes DG | sicher |
| DG | Dachwohnung | entschieden |
| DG1, DG2 … | 1. DG, DG 1 | sicher; DG ist nicht DG1 |
| DG, UG | 0. Dachgeschoss, 0. UG | entschieden 2026-10-05, ADR 0285: eine Null zählt kein Geschoss |
| EG | 0. OG, 0. Etage, 0. Geschoss | entschieden 2026-10-05, ADR 0285, wie die Zahl 0 im Feld Etage |
| (nichts) | „Geschoss“, „Etage“ direkt hinter einem Geschoss: „DG Geschoss-rechts“, „DG Etage“; „Etage“ mit Zahl bleibt ein Geschoss („EG Etage 1“ ist EG + 1. OG) | entschieden 2026-10-05, ADR 0285 |

**Eigene Schlüssel**, mit nichts anderem gleich:

| Bezeichnung | Warum nicht gleich |
|---|---|
| Souterrain | Meist das Untergeschoss, aber nicht immer: am Hang liegt es auf der Gartenseite ebenerdig und heißt dort auch EG oder Gartengeschoss, und ein Haus kann Souterrain und ein tieferes UG haben |
| Keller, KG, Kellerwohnung | Ein Kellergeschoss trägt meist Abteile, kein Wohnen |
| Tiefparterre | Heißt je nach Haus UG oder EG |
| Hochparterre | Heißt je nach Haus EG oder 1. OG, und die Zählung darüber verschiebt sich |
| Beletage | Regional das 1. OG oder das Hochparterre |
| Mezzanin, Zwischengeschoss | Liegt zwischen zwei gezählten Geschossen |
| Sockelgeschoss, Gartengeschoss, Hanggeschoss | Je nach Hang EG oder UG |
| 1. Geschoss, Ebene 1 | Manche zählen das EG als erstes Geschoss, manche nicht. Nennt das zweite Feld derselben Beschreibung das gezählte Geschoss, gilt es (2.1) |
| OG ohne Zahl | Im Zweifamilienhaus das 1. OG, im Mehrfamilienhaus nicht bestimmbar |
| Mansarde | Meist das DG, aber auch ein einzelnes Zimmer oder ein Geschoss unter einem weiteren DG |
| Spitzboden, Dachboden, Speicher | Andere Ebene, meist keine Wohnung |
| Staffelgeschoss, Attika, Penthouse | Kein Dachgeschoss, untereinander regional verschieden |
| unteres DG, oberes DG | Nicht auf DG1 und DG2 abbilden |

**Maisonette**: „EG/1. OG", „EG + 1. OG" und „EG und 1. OG" sind gleich. Gleich
ist nur dieselbe Menge; „Maisonette EG/1. OG" ist weder „EG" noch „1. OG".

### 2.3 Seite im Geschoss

| Wert | Schreibweisen |
|---|---|
| links | links, li., li, lks., l. |
| rechts | rechts, re., re, rts., r. |
| Mitte | Mitte, mittig, mittl., M. |
| vorne | vorne, vorn, v. |
| hinten | hinten, hint., h. |

Einbuchstabige Kürzel gelten nur direkt nach einem Geschoss. Straßenseite,
Hofseite und Gartenseite sind eigene Werte, **nicht** vorne oder hinten:
„vorne" kann vom Treppenhaus aus gemeint sein.

„links" und „rechts" hängen vom Standpunkt ab. Zwei verschiedene Wohnungen
können in zwei Verträgen beide „links" heißen. Das fängt keine Liste, nur die
Regel „dieselbe Lage zweimal im Haus, kein Vorschlag" und die Bestätigung.

### 2.4 Gebäudeteil

| Wert | Schreibweisen |
|---|---|
| Vorderhaus | Vorderhaus, Vorderhs., VH, Vordergebäude |
| Hinterhaus | Hinterhaus, Hinterhs., HH, Hintergebäude, Rückgebäude |
| Seitenflügel | Seitenflügel, Seitenfl., SF; „SF links" ist ein Wert |
| Quergebäude | Quergebäude, QG |
| Gartenhaus | Gartenhaus, GH |
| Anbau | Anbau, Nebengebäude, Remise |

Die sechs sind **untereinander nie gleich**: in Berlin heißt das Quergebäude
oft Gartenhaus, anderswo sind es zwei Gebäude. „Hinterhaus" ist nie „hinten",
„Vorderhaus" nie „vorne": das eine ist ein Gebäude, das andere eine Wohnung im
Geschoss. Ein Gebäudeteil kann nach ADR 0147 sogar ein eigenes Haus sein.

### 2.5 Wohnungsnummer

| Art | Schreibweisen |
|---|---|
| Wohnung | Whg. 3, Wohnung 3, Wohnung Nr. 3, Wohnungsnr. 3, W 3, App. 3, Appartement 3, Apt. 3, Top 3 |
| Wohneinheit | WE 3, WE-Nr. 3, Wohneinheit 3 |
| Nummer allein | Nr. 3, nur wenn die ganze Lage daraus besteht |

**Gleich nur innerhalb derselben Art.** „WE 3" ist nicht „Whg. 3": die
WE-Nummer stammt oft aus der Teilungserklärung, die Wohnungsnummer aus der
eigenen Zählung des Vermieters. Entschieden.

Eine Wohnungsnummer auf der einen und ein Geschoss auf der anderen Seite sind
nicht vergleichbar: kein Vorschlag.

### 2.6 Nur eine Seite nennt eine Achse

Jede Achse, die eine der beiden Lagen nennt, muss auch die andere nennen, mit
demselben Wert. Entschieden.

| A | B | Ergebnis |
|---|---|---|
| UG | Untergeschoss | gleich |
| 1. OG links | 1. OG li. | gleich |
| 2. Stock rechts | 2. OG re. | gleich |
| UG | UG links | kein Vorschlag |
| 1. OG links | 1. OG | kein Vorschlag |
| OG | 1. OG | kein Vorschlag |
| EG, Whg. 2 | EG | kein Vorschlag |
| UG | Souterrain | kein Vorschlag |

Die fehlende Angabe ist genau die, die zwei Wohnungen unterscheiden würde.
„UG" und „UG links" gleichzusetzen hieße anzunehmen, dass es im UG nur eine
Wohnung gibt, und das weiß das System nicht.

### 2.7 Umformung vor dem Nachschlagen

In dieser Reihenfolge:

1. Die vorhandene Bereinigung einer stehengebliebenen Vordruckauswahl
   („links – rechts") zuerst. Meldet sie einen Befund, ist die Seite
   unbekannt, und das zählt wie eine fehlende.
2. Kleinbuchstaben, ß zu ss, ä/ö/ü zu ae/oe/ue.
3. Trennstriche der Texterkennung schließen: „Erd- geschoss" wird „erdgeschoss".
4. Ein Punkt nach einer Zahl ist eine Ordnungszahl; andere Punkte fallen weg.
   „1.og", „1og", „og1" und „og 1" sind gleich.
5. Römische Ziffern I bis X nur unmittelbar an einem Geschosswort.
6. Zahlwörter „erste" bis „zehnte" nur vor einem Geschosswort.
7. Füllwörter fallen weg: im, in, der, die, das, gelegen, befindlich, Lage,
   „Wohnung" ohne folgende Nummer, „Geschoss" direkt nach einem
   Geschossschlüssel.
8. Komma, Semikolon und Gedankenstrich trennen Achsen. „/", „+" und „und"
   zwischen zwei Geschossen bilden eine Menge.
9. Nachschlagen, längste Wortfolge zuerst.
10. Bleibt ein Wort übrig, ist es Rest.

**Bewusst nicht umgeformt** werden Verwechslungen der Texterkennung wie 0/O
oder 1/l/I. „l. OG" kann „1. OG" sein, aber „l." ist auch „links". Das wäre
geraten; es landet im Rest.

---

## 3. Wenn die Lage nicht reicht

Seit ADR 0223 wird eine Wohnung auch über denselben Mieter oder über aneinander
anschließende Zeiträume erkannt, wenn die Lage allein nicht reicht. Die Lage
darf dann anders geschrieben sein, aber nicht **widersprechen**. Was einander
nicht widerspricht, steht hier; wann das zählt, steht in ADR 0223.

Verglichen wird Achse für Achse, und nur die Achsen, die **beide** Lagen nennen.
Eine Achse, die nur eine nennt, widerspricht nichts.

Die Seite wird seit ADR 0390 (2026-10-16) in drei Gruppen verglichen: von
links nach rechts (links, Mitte, rechts), von vorne nach hinten, und die Seite
des Hauses (Straße, Hof, Garten). Eine Gruppe zählt nur, wenn beide Lagen sie
nennen. Von links nach rechts ist „Mitte links“ eine eigene Stelle: „links“
und „Mitte links“ widersprechen sich, nur „Mitte“ allein liegt in „Mitte
links“. Anlass: ein Haus mit vier Wohnungen je Geschoss (Issue #936).

| A | B | Ergebnis | Warum |
|---|---|---|---|
| DG | DG mitte | kein Widerspruch | die Seite nennt nur B |
| links | links vorne | kein Widerspruch | vorne nennt nur B; unklar, also eine Frage (ADR 0390) |
| links | Mitte links | Widerspruch | von links nach rechts zwei Stellen (ADR 0390) |
| Mitte | Mitte links | kein Widerspruch | nur die Mitte allein liegt in der genaueren Angabe (ADR 0390) |
| links und rechts | links | kein Widerspruch | keine der vier Stellen; unklar, also eine Frage (ADR 0390, Durchsicht) |
| EG | Maisonette EG/1. OG | kein Widerspruch | ebenso, beim Geschoss |
| 1. Geschoss | 1. OG | kein Widerspruch | 2.2: das n. Geschoss kann das n. OG sein |
| 2. Geschoss | 1. OG | kein Widerspruch | oder das (n-1). OG |
| DG | 1. OG | Widerspruch | zwei Geschosse |
| EG links | EG rechts | Widerspruch | zwei Seiten |
| SF li. | SF re. | Widerspruch | zwei Gebäudeteile |
| WE 3 | Whg. 3 | Widerspruch | 2.5: zwei Arten der Nummer |
| 3. Geschoss | 1. OG | Widerspruch | weder das 3. noch das 2. OG |

Kein Widerspruch ist **kein Vorschlag**: „UG“ und „UG links“ bleiben nach 2.6
zwei Lagen. Erst ein zweites Zeichen — derselbe Mieter, ein Auszug am Tag vor
einem Einzug — macht aus ihnen einen Vorschlag, und nur, wenn **beide** Lagen
lesbar sind: eine Lage mit Rest (2.1) widerspricht vielleicht, und das lässt
sich nicht ausschließen.

Das Zeichen **bestätigt, es wählt nicht**. Es zählt nur, wenn genau eine
Einheit des Hauses mit der gelesenen Lage mindestens eine Achse teilt und
keine widerspricht, und wenn es auf genau diese zeigt. „Wohnung 2“ teilt mit
„DG“ keine Achse; „EG links“ und „EG rechts“ teilen beide eine mit „EG“. In
beiden Fällen ist die Lage nicht entschieden, und ein Mieter, der im Haus
umgezogen ist, zeigte auf die falsche Wohnung (zweite Durchsicht zu ADR 0223,
2026-09-29).

Derselbe Vergleich sagt, wann vor einer zweiten Einheit derselben Lage gewarnt
wird: beide Lagen nennen mindestens eine Achse, und keine widerspricht.

---

## 4. Die eine Regel (ADR 0294, Issue #740)

Stand 2026-10-07. Gesetzt beim Bau, nicht von Lasse eigens entschieden, bis
auf zwei Sätze: „Die Wohnung wird an jeder Stelle nach derselben Regel
erkannt“ und „lieber nachfragen als still neu anlegen“ (Lasse, 2026-10-05).

Jede Stelle, die wissen will, welche Einheit ein Dokument meint, fragt
`erkenneWohnung` (`lib/beleg/wiedererkennung.ts`). Die Antwort ist sicher,
nicht sicher oder mehrere, mit Grund (ADR 0294, Punkt 2). Der Zweck sagt,
ob aus dem Dokument eine Einheit entstehen kann: `anlegen` beim Mietvertrag,
`zuordnen` bei Abrechnung und Messdienst.

Der Reihe nach, der erste Fall, der greift:

| Fall | Antwort |
|---|---|
| Das Objekt hat keine Einheit | nicht sicher, ohne Kandidat: „neu anlegen“ vorwählen |
| Das Dokument nennt keine Lage | beim Zuordnen die einzige vermietete Einheit sicher; sonst die einzige Einheit als Kandidat, oder mehrere |
| Dieselbe Bezeichnung bis auf Groß- und Kleinschreibung, Leer- und Satzzeichen (ein Trennzeichen zwischen Ziffern bleibt eine Grenze: „2.1“ ist nicht „21“), und die Etage widerspricht nicht | genau eine: sicher; mehrere: mehrere, außer eine steht Zeichen für Zeichen so da, dann sie |
| Dieselbe Lage nach Abschnitt 2 (`schlageWohnungVor`) | sicher |
| Beim Zuordnen: die einzige Einheit, beide Lagen lesbar, eine Achse gemeinsam, keine widerspricht (Abschnitt 3) | sicher, mit der Lage als Abweichung |
| Beim Zuordnen: die Lage hinter einer Nutzernummer passt genau einer Einheit | sicher, mit der Lage als Abweichung |
| Sonst | die nächstliegende als Kandidat, oder mehrere gleich nahe |

**Das Nächstliegende**, von nah nach fern:

1. die Einheit, zu der die Lage hinter einer Nutzernummer passt (beim
   Mietvertrag; beim Zuordnen ist sie sicher);
2. Einheiten, deren Lage nicht widerspricht und eine Achse mit der gelesenen
   teilt („DG“ und „DG mitte“, „UG“ und „UG links“);
3. Einheiten, die sich nicht vergleichen lassen: keine gemeinsame Achse
   („Wohnung 3“ und „1. OG links“), oder eine der Lagen ist nicht lesbar;
4. Einheiten, deren Lage widerspricht („EG links“ und „DG“). Beim Zuordnen
   sind sie noch Kandidaten, und der Satz sagt, dass die Lagen sich
   widersprechen. **Beim Anlegen (Mietvertrag) nicht**, wenn der Widerspruch
   eindeutig ist: anderes Geschoss, andere Seite, anderer Gebäudeteil oder
   eine andere Wohnungsnummer derselben Art (`widersprechenEindeutig`).
   Bleibt dann keine Einheit, ist die Antwort nicht sicher ohne Kandidat, und
   „neu anlegen“ ist der Vorschlag, wie im Objekt ohne Einheit. Lasse,
   2026-10-07: „ja, gute Alternative“; eine Frage, deren Antwort immer „neu“
   ist, ist Lärm. Zwei Arten der Nummer („WE 3“ und „Whg. 3“) und eine Lage,
   die der Katalog nicht kennt, sind kein eindeutiger Widerspruch: dort wird
   gefragt.

Ist es auf der nächsten Stufe genau eine, ist sie der Kandidat; sonst ist die
Antwort „mehrere“ mit allen dieser Stufe. Der Satz nennt beide Werte: „Im
Vertrag steht „Wohnung 3“, im Bestand „1. OG links“. Ist das dieselbe
Einheit?“

**Die Nutzernummer.** Messdienste schreiben ihre Nutzernummer vor die Lage:
„5-DG rechts“ (Issue #685). Gelesen wird sie nur in der Form Zahl,
Bindestrich, Wort, und nur auf der Seite des Dokuments. Als Geschoss steht
„1. OG“, „1.OG“, „1OG“ oder „OG 1“ im Katalog (Abschnitt 2.2), „1-OG“ nicht.

**Zwei gelesene Wohnungen gegeneinander** (dieselbe Abrechnung als Scan und
als PDF, `dieselbeWohnungGelesen`): gleich nur bei derselben Bezeichnung oder
derselben Lage, nach dem strengen Zweck `anlegen`. Was nur nicht
widerspricht, zählt dort nicht.

**Wo die Regel streng gelesen wird.** Bei der Ablösung einer Abrechnung
(ADR 0271) zählt nur, was die gelesene Bezeichnung mit dem Zweck `anlegen`
sicher erkennen lässt; ohne Bezeichnung ist die Wohnung unbekannt. Beim
Messdienst sind zwei Nutzer verschiedener Lage bei derselben Einheit keiner
sicher („EG links“ und „EG rechts“ bei der einzigen Einheit „EG“); dieselbe
Lage hinter verschiedenen Nutzernummern ist ein Mieterwechsel.

---

## 5. Wohnungsnummer und Etage (ADR 0390)

**Die Wohnungsnummer des Vermieters** („Wohnung Nr: 19“, aus der Lage oder
aus Kopf und § 1 des Vertrags, `wohnungsnummerImText`) erkennt mit: zwei
verschiedene Nummern heißen sicher zwei Einheiten, auch bei gleicher Lage;
dieselbe Nummer heißt nie von selbst dieselbe Einheit, hält aber eine Einheit,
deren Lage widerspricht, als Frage offen. Führende Nullen zählen nicht („09“
ist „9“). Nennen Lage und Text zwei verschiedene, gilt keine. Eine
mehrstellige Nummer vor einem gezählten Geschoss („19 2.OG links“) ist kein
Geschoss.

**Die gelesene Etage** geht nicht mehr in die Einheit. Nennt die Lage selbst
kein Geschoss („links“, das Geschoss steht getrennt), kommt das der Etage in
die Bezeichnung: „2. OG links“.

**Nur eine klar gelesene Nummer** zählt als „sicher verschieden“ und kommt an
die Einheit: aus der Lage mit deren Lesesicherheit, aus dem Text mit der
seiner Wörter. Ohne Sicherheit gilt sie nicht.

**Unsicher gelesene Straße oder Hausnummer:** ein neues Objekt entsteht erst,
wenn sie beantwortet sind, und mit der Antwort wird das Objekt noch einmal
gesucht.

**Beim Mietvertrag ohne Frage neu**, wenn jede Einheit eindeutig widerspricht
(andere Lage oder andere Nummer). Gefragt wird nur, wo es dieselbe sein kann.
