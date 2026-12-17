---
id: 0040
titel: Welche Dokumentarten das Extraktionsschema kennen soll
status: ersetzt
datum: 2026-09-02
bereich: fachlogik
grundlage: []
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/rechnung-schema.json
  - lib/beleg/messdienst-schema.json
  - lib/beleg/pruefung.ts
verwandt: [0002, 0015, 0016, 0020, 0021, 0028, 0032, 0037, 0042, 0056]
ersetzt:
geprueft: entfaellt
---

## Kontext

`lib/beleg/rechnung-schema.json` fragt als erstes nach der Dokumentart und kennt
dafuer acht Werte: `rechnung`, `mahnung`, `lieferschein`, `kontoauszug`,
`angebot`, `mietvertrag`, `sonstiges`, `unlesbar`.

Diese Liste ist am Schreibtisch entstanden, fuer den Fall, den man sich
vorstellt: eine Handwerkerrechnung mit Lieferant, Nummer, Datum, Betrag und
Positionen.

Am 2026-09-01 sind 124 echte Aufnahmen aus dem Bestand des Gruenders durch die
Extraktion gelaufen und in einem Durchgang ausgewertet. Das Ergebnis steht in
`docs/fachwissen/belegarten.md`. Die Liste trifft die Wirklichkeit nicht:

- **28 Aufnahmen sind Leistungsnachweise ohne Betrag** — Arbeitsberichte,
  Wartungs- und Messprotokolle, Pruefbescheinigungen, Laborbefunde. Zweitgroesste
  Klasse, kein Fach, landen in `sonstiges` oder `unlesbar`.
- **10 Aufnahmen sind das Abrechnungspaket eines Messdienstes.** Auf ihm stehen
  52 Prozent der umlagefaehigen Jahreskosten. Kein Fach.
- **9 Aufnahmen sind eigene ausgehende Abrechnungen an Mieter.** Sie werden
  heute als eingehende Rechnung gelesen, mit der eigenen GbR als Lieferant, und
  enthalten Betraege, die zusaetzlich als Eingangsrechnung vorliegen.
- **6 Gebuehrenbescheide** einer Behoerde und **6 Versicherungsbeitraege** haben
  kein Fach und werden als `rechnung` gelesen, obwohl sie anderen Regeln folgen.
- `kontoauszug`, `angebot` und `mietvertrag` kommen **kein einziges Mal** vor.

Zugleich haengt die Vollstaendigkeitspruefung an dieser Liste: `pruefung.ts`
behandelt heute jedes Dokument wie eine Rechnung und meldet bei einem
Wartungsprotokoll einen Mangel, der keiner ist. Ohne die Arten kann sie nicht
wissen, was vollstaendig heisst.

## Entscheidung

Das Schema kennt **sechzehn Dokumentarten**. Sie stehen mit ihren Pflicht- und
Kannfeldern in `lib/beleg/feldverzeichnis.ts`, und das ist die einzige Liste;
`rechnung-schema.json` wird gegen sie geprueft.

Massgeblich ist nicht die Art, sondern ihre **Kategorie** — wie sie zum Geld
steht:

| Kategorie | Arten |
|---|---|
| `traegt_kosten` | `rechnung`, `abschlagsrechnung`, `gebuehrenbescheid`, `versicherungsbeitrag`, `mahnung`, `messdienstabrechnung` |
| `ohne_geld` | `leistungsnachweis`, `lieferschein`, `informationsblatt`, `eigene_notiz` |
| `sperrfach` | `eigene_abrechnung`, `mietvertrag`, `angebot`, `kontoauszug` |
| `unklar` | `sonstiges`, `unlesbar` |

**Die Vollstaendigkeitspruefung hat drei Ausgaenge und nicht zwei**:
vollstaendig, unvollstaendig mit der Angabe was fehlt, und **traegt nie Geld**.
Der dritte ist keine Beanstandung, sondern eine Einordnung. Jedes Pflichtfeld
traegt einen Satz, wofuer es gebraucht wird, und dieser Satz geht unveraendert
an den Nutzer.

**Die Messdienstabrechnung bekommt ein eigenes Ausgabeschema**,
`messdienst-schema.json`, und eine eigene Gegenrechnung. Mieternamen werden
darin ausdruecklich nicht abgefragt.

**Das Sperrfach heisst nicht "nicht lesen".** Namen, Verteilerschluessel und
Bezugsgroessen duerfen gelesen werden, eine Kostenzeile darf daraus nie
entstehen.

## Begruendung

**Warum die Kategorie und nicht die Art.** Jede Pruefung, die an einem einzelnen
Wert haengt, bricht beim naechsten Wert wieder. Bis zu dieser Entscheidung stand
in `pruefung.ts` "ist die Dokumentart nicht `rechnung`, wird nichts weiter
geprueft"; eine Abschlagsrechnung oder ein Gebuehrenbescheid waeren damit
ungeprueft durchgelaufen, obwohl sie Kosten tragen. Die Kategorie ist die
Aussage, auf die es ankommt, und sie ist stabil, wenn die Liste waechst.

**Warum sechzehn und nicht dreizehn.** `kontoauszug`, `angebot` und
`mietvertrag` sind in 124 echten Aufnahmen kein einziges Mal vorgekommen. Sie
bleiben trotzdem stehen, und zwar als Sperrfaecher: alle drei tragen Betraege
und sehen einer Rechnung aehnlich genug, um als eine gelesen zu werden. Ein
Angebot, das als Kosten gebucht wird, ist genau der Doppelbuchungsfall aus
`docs/fachwissen/belegarten.md`. Der Einwand aus der offenen Fassung — jeder
zusaetzliche Wert sei ein Versprechen — traegt hier nicht: das Versprechen eines
Sperrfachs ist billig, es muss nur nie eine Kostenzeile erzeugen.

Beim `mietvertrag` kommt hinzu: ihn beim Namen zu nennen heisst, ihn ablehnen zu
koennen. ADR 0016 Stufe A schliesst hochgeladene Vertraege aus, und als
`sonstiges` liefe er still durch.

**Warum das zweite Ausgabeschema.** Auf dem Abrechnungspaket eines Messdienstes
stehen 52 Prozent der umlagefaehigen Jahreskosten. Es traegt ueber
fuenfundzwanzig Groessen und keinen einzigen Endbetrag; sein Ergebnis sind
Betraege je Einheit. Ein Rechnungsschema fasst das nicht, und der Versuch
erzeugt Zeilen, die sich auf nichts addieren. Das Ziel im Datenmodell steht seit
ADR 0020 bereit: `kostenposition_einheit` mit dem Umlageschluessel
`externe_abrechnung`. Der Messdienst hat bereits verteilt, die HeizkostenV wird
nicht selbst gerechnet.

Die Gegenrechnung dieses Dokuments ist eine andere und die staerkste, die es
zulaesst: die Betraege je Einheit muessen sich je Kostenart auf die genannten
Gesamtkosten addieren. Sie faengt die **ausgelassene Wohnung** — der einzige
Fehler dieses Dokuments, der sonst niemandem auffiele, weil jede einzelne
Wohnung plausibel dasteht.

**Warum keine Mieternamen im Messdienstschema.** Zugeordnet wird ueber die
Einheit, nicht ueber die Person darin. Der Name kostet nichts an Nutzen und
alles an Schutzbedarf. Datensparsamkeit nach ADR 0016, und ein Test haelt es
fest, damit es niemand nachtraeglich dazuschreibt.

## Verworfene Alternativen

**Bei acht Werten bleiben.** Ausgefallen an der Messung: 28 Aufnahmen sind
Leistungsnachweise, 10 ein Abrechnungspaket, 9 eigene ausgehende Abrechnungen —
keines davon hatte ein Fach, und die Pruefung meldete bei allen einen Mangel,
der keiner ist.

**Nur die dreizehn belegten Werte.** Sauberer, weil jede Art aus den Daten
kommt. Ausgefallen, weil die drei nie vorgekommenen ausgerechnet die sind, die
als Rechnung missverstanden werden koennen.

**Die Messdienstabrechnung erst nur erkennen und das Schema spaeter bauen.** Der
kleinere Schritt, und er haette den bezahlten Lauf sauberer gehalten: so fallen
zwei Aenderungen in eine Messung. Ausgefallen auf ausdrueckliche Entscheidung
des Gruenders am 2026-09-02, weil 52 Prozent der Kosten daran haengen. Der
Einwand ist abgemildert und nicht weggeraeumt: `messe-extraktion.mjs` weist die
Verankerungsquote seither **je Dokumentart** aus, damit Rechnung und Messdienst
im Ergebnis auseinanderzuhalten bleiben.

**Die Dokumentart vom Nutzer waehlen lassen statt vom Modell.** Vermeidet jeden
Erkennungsfehler. Ausgefallen, weil es die Arbeit ist, die dem Vermieter
abgenommen werden soll, und weil die Art beim Ansehen des Blattes ohnehin
bestaetigt wird.

## Folgen

`pruefung.ts` prueft die **Kategorie** und nicht mehr den Wert `rechnung`. Damit
ist der Geltungsbereich von ADR 0037 gewachsen: dessen Entscheidung sagt "ist
die Dokumentart nicht `rechnung`, wird nichts weiter geprueft und nichts weiter
behauptet". Der Satz war richtig, solange nur dieser eine Wert Kosten tragen
konnte. Der Grundsatz dahinter — nur pruefen, was pruefbar ist, und sonst nichts
behaupten — ist unberuehrt und gilt jetzt fuer die Kategorie. ADR 0037 wird
deshalb **nicht** ersetzt. Wer beides liest, soll die Stelle kennen.

Ein Dokument der Kategorie `ohne_geld` oder `sperrfach` bekommt Konfidenz null.
Das heisst **keine Aussage** und nicht "schlecht". Wer eine Liste sortiert,
nimmt `ausgang` und nicht diese Zahl.

Ein richtig erkanntes Protokoll oder Sperrfach steht nicht mehr auf der Liste
"anzusehen". Vorher stand dort jedes Blatt, das keine Rechnung war — bei 124
Aufnahmen waren das 46 Fehlalarme.

Die Messdienstabrechnung braucht **zwei Modellaufrufe**: einen, der die Art
erkennt, und einen mit dem eigenen Schema. Das verdoppelt die Kosten fuer diese
Belege, im eigenen Bestand also fuer fuenf von sechzig.

`sonstiges` ist ab jetzt eine Messgroesse. Wird der Wert haeufig, fehlt ein
Fach.

2026-09-04: **Ein Treffer ohne Inhalt galt als gefuellt.** `leer()` in
`pruefung.ts` pruefte auf eine leere Zeichenkette und nichts weiter. "Objekt:"
ohne Wert dahinter, "keine Angabe", die Zeichenkette "null" — alles zaehlte als
Angabe, die Vollstaendigkeitspruefung meldete nichts, und niemand erfuhr, dass
dort nichts steht. Ein Treffer ohne Inhalt ist schlechter als kein Treffer: er
sieht aus wie Erfolg.

`nurBeschriftung()` in `feldverzeichnis.ts` faengt das jetzt, bewusst eng
gefasst: ein Doppelpunkt ohne etwas dahinter, ein Platzhalter aus einer kurzen
Liste, oder eine blosse Beschriftung aus einer kurzen Liste. Was nicht sicher
als Beschriftung erkennbar ist, bleibt ein Wert — "Hausmeister" ist eine
gueltige Positionsbezeichnung.

Gemessen: im aktuellen Lauf **null** betroffene Felder, im Lauf davor **sechs**
(alle `ust_satz` mit dem Wert "null"). Das Schema aus ADR 0042 hatte den Fall
also bereits weitgehend behoben; die Regel sichert ihn ab. In der
Bausteine-Auswertung derselben Belege waren dagegen **92 von 2.098 Fundstellen**
betroffen, 4 Prozent — dort hat die Regel die Zahlen spuerbar berichtigt, etwa
bei der Belegnummer von 40 auf 25 Prozent.

2026-09-04: **Der Empfaenger ist ins Schema aufgenommen worden.** Er stand auf
85 Prozent der Belege und hatte kein Feld. Er ist die einzige Angabe, an der
sich ein eingehender Beleg von einer eigenen ausgehenden Abrechnung
unterscheiden laesst — und genau diese Verwechslung ist im eigenen Bestand neun
Mal vorgekommen. Das Sperrfach aus dieser Entscheidung ruht bis dahin allein auf
dem Urteil des Modells ueber die Dokumentart; mit dem Empfaenger bekommt es
einen zweiten, unabhaengigen Anhaltspunkt.

Als **Kannfeld** und nicht als Pflichtfeld: wie oft er gelesen wird, ist nicht
gemessen, und ein neues Pflichtfeld wuerde bis dahin die halbe Ablage
unvollstaendig melden.

2026-09-08: **Die Dokumentart hat jetzt eine Spalte.** Sie stand seit dieser
Entscheidung in `lib/beleg/feldverzeichnis.ts` und wurde gelesen, hatte aber
kein Gegenstueck in `beleg` — sie lebte allein in `beleg_extraktion.vorschlag`,
also in einem JSON-Feld, ueber das sich nicht abfragen laesst, was hereinkam.
Mit dem Eingang (ADR 0065) wurde das zur Notwendigkeit: dort liegen
Mietvertraege, eigene Abrechnungen und Rechnungen nebeneinander, und nur sechs
der sechzehn Arten tragen Kosten. Migration 0019 legt `beleg.dokumentart` mit
einem Check auf die sechzehn Werte an — als Check und nicht als Enum, weil
diese Liste bereits einmal von acht auf sechzehn gewachsen ist.

## Offene Punkte

2026-09-02: **Das Sperrfach ist schaerfer zu fassen, als hier bisher stand.**

Anlass ist eine Ueberlegung zum Onboarding: beim Einrichten legt der Vermieter
den Mietvertrag und die Betriebskostenabrechnung des Vorjahrs hin, das Gelesene
wird ihm zur Bestaetigung vorgelegt, und was er bestaetigt hat, gilt danach als
gepruefte Tatsache. Die Vorjahresabrechnung ist eine `eigene_abrechnung` und
faellt damit unter genau dieses Fach.

Die bisherige Fassung "daraus darf nie eine Kostenzeile entstehen" ist richtig,
aber zu grob: sie liest sich wie "nicht lesen". Genauer:

> **Namen, Verteilerschluessel und Bezugsgroessen ja — eine Kostenzeile daraus
> niemals.**

Was dieses Dokument traegt und was gebraucht wird: Objektadresse,
Einheitenbezeichnungen, Mieternamen, Gesamtflaechen, Personenzahlen,
Abrechnungszeitraum, die tatsaechlich benutzte Kostenartenliste und vor allem
**welcher Verteilerschluessel fuer welche Kostenart benutzt wurde**. Was es
nicht traegt: Lieferantennamen. Dort stehen Kostenarten, also "Hausmeister" und
nicht der Firmenname des Hausmeisterdienstes. Ein Lieferantenverzeichnis faengt
also weiterhin bei null an und waechst aus bestaetigten Belegen.

Drei Punkte haengen daran und sind nicht mit dieser Entscheidung erledigt:

**Der Verteilerschluessel des Vorjahrs ist ein Beleg, keine Vorgabe.** Ein
geaenderter Schluessel ist ein rechtlich erheblicher Vorgang. Ihn still zu
uebernehmen hiesse, dass die Software eine Rechtsentscheidung trifft. Er gehoert
als Vorschlag mit dem Vorjahr als Beleg vorgelegt, mit Freigabe nach ADR 0002.
Beruehrt ADR 0028, die offen ist: die eigene Praxis des Vorjahrs ist ein
besserer Beleg als jede ausgedachte Voreinstellung.

**Eine falsche Bestaetigung beim Onboarding ist der einzige Fehler, den nichts
spaeter faengt.** Jeder andere laeuft irgendwann gegen die Gegenrechnung, gegen
die Verankerung aus ADR 0042 oder gegen einen Vorjahresvergleich. Das
Bestaetigte ist der Massstab selbst. Ist er schief, misst alles Weitere
zuverlaessig falsch, und zwar mit hoher Konfidenz. Daraus folgt, dass die
Bestaetigung beim Onboarding eine andere Handlung ist als eine Belegfreigabe:
der Wert gehoert neben seine Fundstelle gestellt, und die wenigen wichtigsten
Werte sind besser getippt als gelesen.

**Der Mietvertrag ist gesperrt und bleibt es vorerst.** ADR 0016 Stufe A
schliesst hochgeladene Vertraege ausdruecklich aus, und ADR 0036 fuehrt gerade
ihn als den Fall, fuer den nicht geklaert ist, ob vor der Uebertragung etwas
geschwaerzt wird. Er traegt Namen, Unterschrift und oft eine Bankverbindung.
Dazu kommt, dass er das Dokument ist, das dieses Modell am schlechtesten liest:
ADR 0036 nennt Anthropic ausdruecklich "die staerkere Wahl beim langen,
verwinkelten Dokument, also beim handschriftlich ausgefuellten Mietvertrag" und
laesst es an der Region ausscheiden, nicht an der Qualitaet. Das Onboarding ist
damit der Ausloeser fuer den AV-Vertrag und fuer ADR 0016 Stufe B und nicht ein
Weg daran vorbei.

2026-09-02: **Die Liste ist an denselben 124 Aufnahmen gemessen worden.**

`sonstiges` ist von 32 auf 10 Aufnahmen gefallen, `unlesbar` von 11 auf 6. Das
ist der Beleg dafuer, dass die Faecher die Wirklichkeit treffen: 22 Aufnahmen,
die vorher "nichts von alledem" waren, haben jetzt eine Art. Nach der
Entscheidung selbst ist genau das die Messgroesse — wird `sonstiges` haeufig,
fehlt ein Fach.

`eigene_abrechnung` traf **neun** Aufnahmen, genau die Zahl aus
`belegarten.md`. Fuenf davon wurden vorher als `rechnung` gelesen, mit der
eigenen GbR als Lieferant. Das Sperrfach hat damit an neun Belegen verhindert,
was es verhindern soll.

`messdienstabrechnung` traf fuenf. Die Liste "anzusehen" ist von 118 auf 82
gefallen.

Offen bleibt, ob die Zuordnungen die **richtigen** sind. Sechs Aufnahmen sind
von `rechnung` nach `sonstiges` gewandert; ob das Verluste oder Berichtigungen
sind, ist ohne von Hand notierte Sollwerte nicht zu sagen.

2026-09-11: **Eine siebzehnte Art, `mietanpassung`.** Ein Erhoehungsschreiben
wurde als Mietvertrag gelesen, mit der alten Miete als Kaltmiete und
Konfidenz 1. Es fehlte die Art, nicht das Lesen. ADR 0085 fuehrt sie als
Sperrfach mit eigenem Fragebogen ein; die Liste hier ist damit nicht mehr die
ganze.
