---
id: 0246
titel: Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, Brief und nach Schlüsseln gruppierte Aufteilung, ohne Belegeinsicht, und korrigiert wird über eine neue Fassung
status: entschieden
datum: 2026-10-01
bereich: produkt
betrifft:
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/server/schnappschuss.ts
  - lib/vertrag.ts
  - lib/abrechnung/abrechnung.ts
  - app/api/abrechnungen/
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - supabase/migrations/
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0002, 0017, 0027, 0066, 0111, 0145, 0148, 0205, 0231, 0244]
ersetzt: 0243
geprueft: nein
---

## Kontext

ADR 0243 hat am 2026-10-01 festgelegt, wie die Betriebskostenabrechnung zum
Dokument wird: ein PDF je Mietverhältnis, freigegeben am PDF, korrigiert über
neue Fassungen. Sie nennt den Hinweis auf die Belegeinsicht als festen Teil
des Dokuments und sagt über den Aufbau des Blattes nichts.

Am selben Tag hat Lasse drei Entwürfe des PDF gesehen. Am ersten hat er die
Erläuterung der Schlüssel und die Belegeinsicht gestrichen und eine Aufteilung
verlangt, die mathematisch nachvollziehbar ist, mit den Abrechnungen aus
Objego als Beispiel, „ähnlich machen, nicht kopieren“. Am zweiten hat er die
Formel im Tabellenkopf und einen Kasten mit den Angaben zur Wohnung als zu
nah am Vorbild verworfen und die Farben der Oberfläche vermisst. Den dritten
hat er abgenommen („gut so“).

Eine ADR gilt oder ist ersetzt (ADR 0097). Weil sich eine Festlegung aus
0243 geändert hat, ersetzt diese sie und führt alle übrigen unverändert mit,
wie ADR 0205 es für ADR 0054 getan hat. Der Kontext von 0243 gilt weiter und
steht dort.

## Entscheidung

**Ein Dokument je Mietverhältnis, Brief und Abrechnung in einem.** Das PDF
trägt Absender, Empfänger, Zeitraum, einen kurzen Text oben, die Aufschlüsselung
als Tabelle, einen kurzen Text unten und die Bankverbindung. Ein getrenntes
Anschreiben gibt es nicht (Lasse: „ein zusammenhängendes Dokument").

**Das ausgehende Dokument ist eine eigene Sache neben dem Rechenstand.** Der
Rechenstand (`abrechnung`) hält die Zahlen je Haus und Zeitraum. Das Dokument
hält je Mietverhältnis eine Fassung: Art, Fassungsnummer, Zustand, die
gespeicherte PDF-Datei, ihre Prüfsumme und den Verweis auf die Fassung, die
es ablöst. Die Art ist zunächst nur
`betriebskostenabrechnung`; spätere Arten kommen als weitere Werte hinzu.
Was nur die Abrechnung betrifft — Tabelle, Schlüssel, Saldo — bleibt in der
Abrechnung und gehört nicht zum gemeinsamen Teil.

**Freigegeben wird das PDF, nicht der Bildschirm.** Erst entsteht das PDF und
wird gespeichert, dann sieht der Vermieter genau diese Datei, dann setzt er den
Haken. Der Haken trägt die Prüfsumme der Datei, die er gesehen hat.
Herunterladen geht erst danach, und heruntergeladen wird dieselbe Datei — sie
wird nicht neu erzeugt.

**Ein Entwurf ist noch kein Dokument.** Solange nichts freigegeben ist, wird
das PDF bei jeder Änderung der Zahlen oder Texte neu erzeugt und ersetzt,
ohne Fassungsnummer. Die Fassung beginnt mit der Freigabe.

**Was freigegeben ist, wird nie geändert.** Ein Fehler darin führt zu einer
**neuen Fassung**. Die alte bleibt vollständig erhalten, als abgelöst
markiert und weiter einsehbar. Beliebig viele Korrekturen sind möglich, jede
verweist auf ihren unmittelbaren Vorgänger (Lasse: „so viele Korrekturen
erstellen können, wie man möchte").

**Eine Korrektur fragt nach keinem Grund.** Was sich geändert hat, zeigt der
Vergleich der beiden Fassungen, die beide erhalten bleiben (Lasse: „das ist
nur Friction für den User"). Ist die abgelöste Fassung schon versendet, trägt
die neue **einen Satz**, welche sie ersetzt, mit dem Datum und ohne Beträge:
„Diese Abrechnung ersetzt unsere Abrechnung vom 05.10.2026." Eine
Gegenüberstellung von altem und neuem Ergebnis steht nicht auf dem Blatt; für
den Mieter gilt das neueste Dokument, und Fragen klärt er mit dem Vermieter
(Lasse, 2026-10-01).

**Ob der Satz kommt, hängt daran, was der Mieter schon bekommen hat**, nicht
daran, wie viele Fassungen es gibt (Lasse: „wenn der Vermieter die alte noch
nicht rausgeschickt hat, hat er noch keine bekommen").
- War noch keine Fassung versendet, trägt die neue keinen Satz. Für den Mieter
  ist sie die erste Abrechnung.
- Sonst nennt der Satz die **zuletzt versendete** Fassung — nicht die
  unmittelbare Vorgängerin, wenn diese nie hinausging. Wer Fassung 1 verschickt,
  Fassung 2 freigibt, aber nicht verschickt, und dann Fassung 3 erzeugt, bekommt
  in Fassung 3 das Datum von Fassung 1.
- Eine abgelöste Fassung lässt sich nicht mehr als versendet eintragen und nicht
  mehr als gültige herunterladen; einsehbar bleibt sie, als abgelöst gekennzeichnet.
- Wurde die abgelöste Fassung heruntergeladen, aber nicht als versendet
  eingetragen, weiß die Software nicht, ob der Mieter sie hat. Dann fragt sie
  beim Korrigieren einmal: „Haben Sie die Abrechnung vom … schon verschickt?"
  Ein Ja trägt den Versand nach, mit dem Datum, das der Vermieter nennt.

**Zwei Arten von Fehler, zwei Wege.**
- Ein Fehler, der nur das Dokument betrifft (Name, Anschrift, Text), ergibt
  eine neue Fassung für dieses eine Mietverhältnis. Der Rechenstand bleibt.
- Ein Fehler in den Zahlen ergibt einen neuen Rechenstand. Neue Fassungen
  bekommen nur die Mietverhältnisse, deren Ergebnis sich geändert hat; die
  übrigen behalten ihr Dokument.

**Eine späte Korrektur warnt und sperrt nicht.** Liegt die Korrektur nach dem
Ende der Abrechnungsfrist und verlangt sie mehr, als der Mieter bisher in der
Hand hat — mehr als die zuletzt versendete Fassung, oder überhaupt eine
Nachzahlung, wenn noch keine versendet war —, sagt die
Software das mit Begründung: nach § 556 Abs. 3 BGB ist eine Nachforderung nach
Fristablauf in der Regel ausgeschlossen (anwaltlich ungeprüft). Der Vermieter
kann die Korrektur trotzdem freigeben (Lasse: „warnen ja, mit Begründung, aber
nicht blocken").

**Versendet wird vom Vermieter selbst.** Die Software verschickt nichts. Der
Vermieter lädt das PDF herunter, verschickt es auf seinem Weg und trägt Datum
und Weg ein (Post, E-Mail, persönlich übergeben). Erst diese Angabe macht die
Fassung `versendet`.

**Absender ist der Vermieter laut Profil, nicht die angemeldete Person.** Bei
einer Gesellschaft deren Name (Migration 0017). Lasse hat bestätigt, dass
Eigentümer, Profilinhaber und Unterzeichner verschiedene Personen sein können.

**Die Bankverbindung steht als Standard im Profil, jedes Haus kann eine eigene
haben.** Sie wird vollständig gespeichert, weil sie gedruckt wird. Fehlt sie
für ein Haus und im Profil, entsteht kein PDF, und die Software sagt, was
fehlt.

**Empfänger ist der Mieter unter der Anschrift der Wohnung — außer der
Vermieter hat erklärt, dass er ausgezogen ist.** Dann gilt die Anschrift nach
Auszug (`mieter.adresse_nach_auszug`, seit Migration 0001). Fehlt sie, wird
sie beim Erzeugen abgefragt und nie geraten (Lasse: „nur wenn der Vermieter
gesagt hat, dass sie ausgezogen sind").

**Die Texte oben und unten kommen aus einer Vorlage.** Die Software liefert
einen Standardtext, den der Vermieter je Haus anpassen kann. Pflichtteile —
Zahlungsaufforderung mit Zahlungsziel oder Guthaben, Bankverbindung — stehen
fest im Dokument und nicht im änderbaren Text. **Ein Hinweis auf die
Belegeinsicht steht nicht auf dem Blatt** (Lasse, 2026-10-01). Kein Modell schreibt oder ergänzt Text,
in dem eine Zahl steht.

**Der Aufbau des Dokuments** (neu gegenüber ADR 0243, von Lasse an drei
Entwürfen abgenommen):

- **Seite 1 ist der Brief**, nach DIN 5008 Form B: Briefkopf oben links,
  Anschriftfeld für den Fensterumschlag, rechts daneben Datum, Objekt,
  Wohnung, Zeitraum und Nutzungszeitraum. Darunter der Titel, die Anrede, der
  Text oben, dann **„Auf einen Blick“** — Kosten, Vorauszahlungen, Ergebnis —,
  dann die Zahlungsaufforderung mit dem Konto, der Text unten und der Gruß.
- **Danach die Aufteilung, nach Schlüssel gruppiert.** Jede Gruppe nennt
  einmal, wonach verteilt wird und welcher Teil auf die Wohnung fällt —
  „Nach Wohnfläche: Ihre Wohnung 120,0 m² von 480,0 m²“, bei kürzerer Nutzung
  mit „davon Ihre 184 von 365 Tagen“. Darunter je Kostenart Gesamtkosten und
  Anteil, am Ende die Summe aus dem Rechenkern. Ein Vorwegabzug steht unter
  seiner Kostenart (ADR 0148).
- **Keine Formel im Tabellenkopf, kein Betrag je Einheit, keine
  Zwischensumme je Gruppe.** Die beiden letzten wären Rechnungen, die der
  Rechenkern nicht macht.
- **Nicht umlagefähige Kosten stehen nicht im Dokument** an den Mieter; sie
  trägt der Vermieter.
- **Die Bezugsgrößen** — Fläche, Personen, Wohnungen, Anteile, Verbrauch des
  Hauses und der Wohnung — **liefert der Rechenkern mit**, so wie er mit ihnen
  verteilt hat. Das Dokument formatiert sie nur.
- **Die Farben sind die des hellen Modus der Oberfläche**: Marineblau für
  Schrift und Linien, der blaugraue Lichthof als Fläche.

## Begründung

**Der Haken gilt dem, was hinausgeht.** Regel 8 verlangt, dass der Übergang
nach `geprueft` eine Handlung des Vermieters ist. Gilt der Haken einem
Bildschirm, gilt er einer Darstellung, die mit dem PDF übereinstimmen soll,
aber nicht muss: ein Seitenumbruch, eine abgeschnittene Zeile, ein Text, der
nur im PDF steht. Mit der Prüfsumme ist beweisbar, welche Datei freigegeben
wurde, und der Download liefert genau diese.

**Die Regeln der Rechnungsschreibung, auf die Abrechnung übertragen.** Lasse
hat auf die gängige Praxis aus Buchhaltungs- und Rechnungssoftware verwiesen.
Dort gilt: ein ausgestelltes Dokument wird nie geändert, eine Korrektur ist ein
neues Dokument mit Verweis auf das alte, die Kette ist lückenlos, und bis zur
Ausstellung ist ein Entwurf frei änderbar. Diese Entscheidung übernimmt diese
Punkte. Ausgestellt heißt hier freigegeben, weil ab dort der Vermieter für den
Inhalt einsteht.

**Kein Grund und keine Gegenüberstellung, aber ein Satz.** Rechnungssoftware
verlangt oft einen Korrekturgrund. Hier wäre er eine Pflichtangabe, die der
Vermieter bei jeder Korrektur tippt, obwohl die erhaltene alte Fassung dasselbe
zeigt. Eine Gegenüberstellung auf dem Blatt macht das Dokument für den Mieter
schwerer zu lesen, nicht leichter. Ganz ohne Hinweis aber hielte der Mieter zwei
gültig aussehende Abrechnungen für dasselbe Jahr mit verschiedenen Beträgen in
der Hand und könnte die falsche oder beide zahlen; im Streit stünde auf keinem
Blatt, welche gilt. Der eine Satz sagt genau das und nichts darüber hinaus.

**Kein Storno-Dokument.** Rechnungssoftware storniert, weil eine
Umsatzsteuerrechnung erst durch eine Gegenbuchung aufgehoben ist. Eine
Abrechnung an einen Wohnraummieter weist keine Umsatzsteuer aus (Migration
0017). Die neue Fassung, die in einem Satz sagt, welche sie ersetzt, leistet
für den Mieter dasselbe mit einem Blatt weniger. Das Board hat
für den Abschluss bereits so entschieden („Kein Storno-Dokument").

**Fassungen je Mietverhältnis, nicht je Haus.** Ein Tippfehler im Namen eines
Mieters ist kein Grund, vier anderen eine zweite Abrechnung zu schicken. Der
Mieter erhält Post, wenn sich für ihn etwas geändert hat, und nur dann.

**Das Dokument neben dem Rechenstand, nicht in ihm.** Ein Rechenstand gilt
einem Haus, ein Dokument einem Mieter. Sie altern verschieden: der Rechenstand
ändert sich mit den Zahlen, das Dokument auch mit einem Komma im Text. Und
nach ADR 0111 ist das Freigabemuster gemeinsame Grundlage aller Bereiche — an
`abrechnung` gebaut, wäre es abrechnungsspezifisch.

**Selbst versenden.** Den Zugang muss der Vermieter beweisen können, und das
geht mit einem Einwurf-Einschreiben besser als mit einer E-Mail. Ein eigener
Versand bräuchte einen Maildienst, die E-Mail-Adresse jedes Mieters und einen
Zugangsnachweis — drei Dinge für einen Weg, der den schwächeren Beweis liefert.

**Warnen statt sperren.** Ob eine Nachforderung nach Fristablauf ausnahmsweise
zulässig ist, hängt davon ab, ob der Vermieter die Verspätung zu vertreten hat.
Das weiß die Software nicht. Sie sagt, was sie sieht, und die Entscheidung
bleibt bei dem, der sie verantwortet.

**Die Bankverbindung je Haus.** Bei Lasse gehört der Bestand einer GbR; ein
weiteres Haus kann einer anderen Partei mit anderem Konto gehören. Ein
einziges Feld im Profil reicht dann nicht, eines je Haus ohne Standard wäre
Tipparbeit für den Normalfall.

**Nachrechnen, ohne nachzuahmen.** Lasse wollte eine Aufteilung, die sich
mathematisch nachvollziehen lässt, und hat die Abrechnungen aus Objego als
Beispiel gezeigt, mit dem Auftrag, ähnlich zu werden und nicht zu kopieren.
Die Gruppe nennt den Bruch, „120,0 m² von 480,0 m²“, und wer will, rechnet
jede Zeile damit nach. Eine Formel im Kopf jeder Spalte sagt dasselbe, sieht
aber aus wie das Vorbild; Lasse hat sie am zweiten Entwurf verworfen.

**Die Belegeinsicht ist ein Recht des Mieters, keine Angabe der
Abrechnung.** Sie besteht, ob der Satz auf dem Blatt steht oder nicht; Lasse
will das Blatt kürzer.

## Verworfene Alternativen

**Das PDF überschreiben, wenn ein Fehler auffällt.** Einfacher, aber dann
lässt sich nicht mehr sagen, was der Mieter in der Hand hält. Lasse hat es
selbst ausgeschlossen.

**Den Haken an der Bildschirmvorschau lassen und das PDF beim Herunterladen
erzeugen.** So ist es heute angelegt. Freigegeben wäre eine Darstellung, und
jeder Download wäre eine neue Erzeugung, die von der vorigen abweichen kann,
sobald sich Vorlage oder Bibliothek ändern.

**Fassungen je Haus.** Eine Korrektur für einen Mieter erzeugte neue
Dokumente für alle. Siehe Begründung.

**Ein Storno-Dokument und eine neue Abrechnung.** Siehe Begründung.

**Die Software verschickt per E-Mail.** Von Lasse am 2026-10-01 zugunsten des
eigenen Versands abgewählt. Bleibt als späterer Schritt möglich; der Zustand
`versendet` trägt den Weg schon.

**Jede späte Korrektur sperren.** Siehe Begründung. Von Lasse ausdrücklich
abgewählt.

**Die Anschrift nach Auszug immer abfragen** oder aus dem Ende des
Mietverhältnisses schließen, ohne dass der Vermieter den Auszug erklärt hat.
Ein eingetragenes Vertragsende ist keine Aussage darüber, wo der Mieter heute
wohnt.

**Ein Grund je Korrektur, in einem Satz des Vermieters.** Stand im ersten
Entwurf dieser Entscheidung. Von Lasse am 2026-10-01 gestrichen: Reibung für
den Vermieter, und der Vergleich der Fassungen zeigt, was sich geändert hat.

**Altes und neues Ergebnis auf dem Blatt gegenüberstellen.** Stand ebenfalls
im ersten Entwurf. Von Lasse gestrichen: es macht das Dokument für den Mieter
undurchsichtig.

**Gar kein Hinweis auf die ersetzte Fassung.** Von Lasse erwogen und nach dem
Einwand zugunsten des einen Satzes abgewählt; siehe Begründung.

**Text je Schreiben frei.** Bei jeder Abrechnung Arbeit für jeden Mieter, und
der Pflichtteil wäre nicht mehr sicher im Dokument. Je Haus änderbar ist der
Mittelweg, den Lasse gewählt hat.

**Ein Modell formuliert den Text.** Regel 3 verbietet das Rechnen, nicht das
Schreiben. Aber ein Text mit Zahlen, den ein Modell geschrieben hat, ist eine
Zahl, die niemand nachgerechnet hat. Die Vorlage hat Platzhalter, und die
Zahlen kommen vom Server.

**Die Belegeinsicht als Pflichtsatz.** Stand in ADR 0243. Von Lasse am
2026-10-01 gestrichen, zusammen mit einer Liste, die jeden Schlüssel in
einem Satz erläuterte.

**Eine Tabelle mit Rechenzeichen im Kopf** — Gesamtkosten ÷ Gesamt × Ihre
Wohnung = Ihr Anteil. Zweiter Entwurf, von Lasse verworfen: zu nah an Objego.

**Ein Betrag je Einheit**, etwa 2,50 € je m². Er wäre eine Division, die der
Rechenkern nicht macht, und stünde gerundet auf dem Blatt.

**Ein Kasten mit Wohnung, Zeitraum und Nutzung.** Zweiter Entwurf, von Lasse
verworfen; die Angaben stehen wieder im Informationsblock neben der Anschrift.

## Folgen

2026-10-01: ADR 0243 steht auf `ersetzt`. Entschieden und teilweise gebaut:
das Zahlungskonto im Profil und je Haus und der Satz des PDF liegen auf
eigenen Zweigen und kommen als eigene Einreichungen. Es folgen die Bezugsgrößen aus dem Rechenkern, die
Tabelle für die Fassungen samt Isolationstest und Ablage, der Abschluss mit
Haken am PDF, Herunterladen und „versendet“, und das Korrigieren über eine
neue Fassung samt Migration gegen den Eindeutigkeitsschlüssel aus 0001.

2026-10-01: **Gebaut: das Zahlungskonto** (Migration 0071). `bank_iban` und
`bank_kontoinhaber` an `profil` und an `objekt`; gelesen mit dem Profil und mit
dem Objekt (Feld `zahlungskonto`), geschrieben über je einen eigenen Weg,
`PUT /api/profil/zahlungskonto` und `PUT /api/objekte/[id]/zahlungskonto`,
mit `null` zum Entfernen. Der eigene Weg, weil `speichereProfil` alle Spalten
des Formulars schreibt und ein Formular, das die IBAN nicht kennt, sie sonst
leerte. Welches Konto gilt, sagt `geltendesZahlungskonto` in
`lib/server/zahlungskonto.ts`: das des Hauses vor dem des Profils, und ohne
eigenen Kontoinhaber wird der Absender gedruckt. **Die Prüfziffer der IBAN
wird geprüft** (`lib/iban.ts`), anders als bei der IBAN eines Mieters nach
ADR 0142: diese tippt der Vermieter selbst, sie ist nicht von einem Blatt
gelesen, und ein Tippfehler stünde auf jedem Dokument. Der Protokollvermerk
nennt nur, ob eine gesetzt ist, nie die IBAN (ADR 0061, B6). Getestet in
`tests/zahlungskonto.test.ts`. Im Code heißt die Sache **Zahlungskonto**, nicht
Bankverbindung: das Wort führt die Oberfläche schon für die angebundenen
Konten (Einstellungen > Bankverbindungen, ADR 0061), und ADR 0145 verlangt ein
Wort je Sache. Auf dem Dokument steht weiter „Bankverbindung“. Die Oberfläche fehlt;
die Felder gehören in Einstellungen > Konto und an das Objekt, Issue #549 an Nico.

2026-10-01: **Die Anschrift nach Auszug kommt mit dem Abschluss**, nicht mit
der Bankverbindung. Die Spalte `mieter.adresse_nach_auszug` steht seit 0001,
gefragt wird erst beim Erzeugen des Dokuments, und erst dort steht fest, für
welches Mietverhältnis der Auszug erklärt ist.

2026-10-01: **Gebaut: die Fassungen und der Entwurf** (Migration 0072).
Tabelle `ausgangsfassung` je Mietverhältnis, Art und Zeitraum, mit Datei,
Prüfsumme (SHA-256) und den Daten, aus denen gesetzt wurde; höchstens ein
Entwurf je Reihe, ohne Nummer, jede Nummer je Reihe einmal. Ein Auslöser
lässt eine Fassung nur als Entwurf entstehen, hält freigegebene Fassungen
unveränderlich und unlöschbar, ausgenommen das Löschen des ganzen Kontos und
der Dienstschlüssel, wie bei der Abrechnung (Migration 0058), und lässt den
Versand nur beim Übergang zu „versendet“ eintragen. Die Datei liegt im Ordner
ihres Mandanten. Miteigentumsanteile druckt das Blatt aus den Stammdaten nur,
solange sie im Verhältnis des Standes stehen, sonst dessen Gewichte. Die PDFs liegen
im Bucket `ausgang`; gelöscht werden dürfen nur Dateien von Entwürfen.
`erzeugeEntwurf` in `lib/server/ausgang.ts` setzt aus dem festgehaltenen Stand
und den Stammdaten das Dokument (`lib/ausgang/angaben.ts` für Empfänger und
Bezugsgrößen) und ersetzt einen vorhandenen Entwurf samt Datei; fehlt etwas
— Profil, Zahlungskonto, Anschrift nach Auszug, ein druckbares Zeichen —,
nennt die Antwort alle Mängel. Routen: `POST /api/abrechnungen/[id]/dokumente/
[mietverhaeltnisId]` (mit Fingerabdruck auch an `objekt:jahr`, ADR 0231) und
`GET /api/ausgang/[id]`. Fällt ein Mietverhältnis weg, gehen seine Entwürfe
mit; eine freigegebene Fassung hält es fest, und die Wache in
`lib/server/stammdaten.ts` nennt sie. Das Zurücksetzen des Kontos leert beide
Buckets. Getestet in `tests/ausgang-angaben.test.ts`, `tests/ausgang.test.ts`
(nur in der CI) und im Isolationstest. Freigabe, Versand und Korrektur folgen;
die Oberfläche fehlt.

2026-10-01: **Gebaut: Freigabe, Versand, Anschrift nach Auszug** (Serverteil).
`gibFassungFrei` gibt einen Entwurf nur mit der Prüfsumme der gesehenen Datei
frei, verlangt, dass der Stand noch gilt, gibt die nächste Nummer der Reihe,
verweist auf die jüngste freigegebene Fassung und löst sie ab. `traegeVersandEin`
setzt Tag und Weg nur aus „geprüft“, nicht in der Zukunft, nicht vor der
Freigabe. `setzeAnschriftNachAuszug` in `lib/server/mieter.ts` setzt sie für
alle Mieter des Mietverhältnisses. `listeFassungen` liefert je Mietverhältnis
Entwurf und Fassungen. Der Fristhinweis (`fristhinweis` in
`lib/ausgang/angaben.ts`) kommt mit dem Entwurf und mit der Freigabe und sperrt
nichts. Der Entwurf nennt eine freigegebene, nicht als versendet eingetragene
Fassung (`offen_ob_versendet`), damit die Oberfläche einmal nachfragt; ob sie
heruntergeladen wurde, hält die Software nicht fest. Die Oberfläche fehlt.

2026-10-13: **Je Kostenart, wie hier entschieden, war je Kostenzeile gebaut**
(Testlauf vom 2026-10-12, Issue #1033): eine Zeile je Kostenposition, also je
Zeile der Rechnung. ADR 0347 fasst seither Positionen derselben Kostenart und
desselben Lieferanten vor dem Verteilen zusammen, beim Messdienst auch Grund-
und Verbrauchskosten, stellt die Gruppen in feste Folge der Schluessel und
haelt den Kopf einer Gruppe mit ihrer ersten Zeile auf einer Seite. Der
Lieferant steht ohne gelesenen Zusatz „(über …)“ da.

2026-10-28: „Heruntergeladen wird dieselbe Datei, sie wird nicht neu erzeugt“
gilt seit ADR 0431 so: Der Entwurf trägt das Wort ENTWURF, und freigegeben wird
die Fassung ohne Vermerk, die im selben Schritt aus denselben Angaben entstand.
Neu erzeugt wird weiter nichts.

2026-11-11: „trägt Datum und Weg ein“ gilt so nicht mehr: das Datum ist
Pflicht, der Weg freiwillig, und ohne Weg gilt die Fassung mit dem Datum als
verschickt (Issue #1571, Lasse). Ersetzt diese Entscheidung in diesem Satz;
sie bleibt sonst `entschieden`. → ADR 0494

## Offene Punkte

2026-10-01: **Das Wort für das ausgehende Dokument.** „Dokument" heißt nach
ADR 0145 das hochgeladene, und „Archiv" führt ADR 0227 für eingegangene
Schreiben. Die Oberfläche spricht deshalb von der Abrechnung und ihren
Fassungen; ein Oberbegriff für alle ausgehenden Arten ist nicht entschieden.

2026-10-01: **Der Unterzeichner.** Das Profil kennt keinen Verwalter, der für
den Eigentümer unterschreibt. Ob das Dokument eine Unterschriftszeile trägt
und wessen Namen, ist nicht entschieden.

2026-10-01: **Wie der Haken am PDF und der Haken an der Position zueinander
stehen.** Heute trägt `abrechnung_position.freigegeben_am` die Freigabe, und
ein Auslöser hebt die Abrechnung nach `geprueft`, wenn keine offen ist
(ADR 0066). Ob die Freigabe der Fassung diesen Zeitstempel setzt oder ihn
ablöst, klärt die Einreichung, die die Fassungen baut.

2026-10-01: **Das Schreiben zur Anpassung der Vorauszahlungen** gehört zur
Abrechnung und kann dieselbe Grundlage nutzen. Mieterhöhung, Mietvertrag und
Kündigung sind nach ADR 0111 ein neuer Bereich und brauchen vorher eine eigene
Entscheidung.

2026-10-01: **Mehrere Mieter, verschiedene Anschriften nach Auszug.** Ein
Dokument geht je Mietverhältnis hinaus. Sind zwei Mieter desselben
Mietverhältnisses an verschiedene Anschriften gezogen, ist offen, ob ein
Dokument an beide Anschriften geht oder je Anschrift eines. Zu klären mit dem
Abschluss.

2026-10-01: **Erledigt: der Haken am PDF und der Haken an der Position.** Die
Freigabe der Fassung setzt den Haken an der Position ihres Standes, solange
dieser ein Entwurf ist (`gibErgebnisFrei`, ADR 0066). Der Haken am PDF ersetzt
den im Abschluss, statt neben ihm zu stehen; der Übergang der ganzen Abrechnung
nach „geprüft“ bleibt, wie er ist.
