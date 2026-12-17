---
id: 0279
titel: Eine sicher gelesene eigene Abrechnung übernimmt der Server gleich nach dem Lesen, ohne Prüfbildschirm und mit einer Zusammenfassung, und jede erkannte eigene Abrechnung führt auf ihren Weg
status: entschieden
datum: 2026-10-05
bereich: produkt
betrifft:
  - app/api/belege/[id]/auslesen/route.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/profil.ts
  - lib/server/ungelesen.ts
  - lib/server/hinweisantworten.ts
  - lib/server/bestaetigte-art.ts
  - lib/eigene-abrechnung-zusammenfassung.ts
  - lib/lesezustand.ts
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/hinweisantworten.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0098, 0204, 0206, 0216, 0234, 0256, 0268, 0271, 0272, 0273, 0274, 0280, 0285, 0286]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-04 hat Lasse die Einrichtung mit echten Unterlagen durchlaufen
(Issue #656). Seine Notiz: Er hatte keinen Prüfbildschirm, auf dem er die
Abrechnung bestätigen konnte. Er hat sie deshalb über „Dokument hochladen“
noch einmal hochgeladen, und dort wurde sie als Rechnung gezeigt.

Nachgebaut aus dem gesicherten Stand:

- Die Abrechnung 2024 wurde beide Male als eigene Abrechnung gelesen, mit
  Konfidenz 1 und allen Zahlen richtig. Das Lesen dauerte 55 Sekunden. Die
  Einrichtung wartete nicht und ging zu den Rechnungen weiter.
- Übernommen wurde sie nie, `eigene_abrechnung` blieb leer. Die Übernahme
  ohne Karte (ADR 0216) geschah nur beim Öffnen der Prüfseite der
  Einrichtung. Ob diese Seite kommt, entschied das Profil an Blättern, die
  schon gelesen sind. Beim Weitergehen war noch keines gelesen.
- „Dokument hochladen“ öffnet nach dem Lesen immer die Rechnungsseite.

Dazu zeigte die Messung an der echten Lesung: auch auf der Prüfseite wäre
dieses Blatt nicht ohne Karte übernommen worden. ADR 0216 verlangt „durchweg
klar“, und das scheiterte viermal:

1. **Das Haus.** Die Einrichtung legt Abrechnungen ohne Haus ab, und welches
   gemeint ist, liest der Server vom Blatt (ADR 0204). ADR 0216 verlangt das
   Haus am Blatt. Der Weg ohne Karte greift in der Einrichtung damit fast nie.
2. **Die Beträge der Zeilen.** Die Tabelle steht in einem Block, und dessen
   kleinste Wortsicherheit lag bei 0,62. Die Zeilen selbst lagen über 0,95.
3. **Die Schlüssel.** „Miteigent.“ und „Direktzuord.“ deutet die Wortliste
   nicht. Die Direktzuordnung deutet sie absichtlich nie (ADR 0254).
4. **Eine Sammelzeile** (Heizung und Wasser) hat zwei Kostenarten.

Kostenart und Schlüssel der Zeilen fragt seit ADR 0268 ohnehin die
Umlagepraxis. Die Beträge einer eigenen Abrechnung sind nie Rechengrundlage
(Migration 0039).

Lasse hat am 2026-10-04 entschieden und am 2026-10-05 präzisiert, zuletzt
nach der Rückfrage zur Messung oben („Fassung A“: am Kopf messen, nicht an
jeder Zeile):

- Die Einrichtung wartet, bis die Abrechnung gelesen ist.
- Ist sie sicher gelesen, wird sie ohne Prüfbildschirm übernommen. Dazu kommt
  ein kurzer Text mit allen drei Zahlen der ersten Seite, so wie sie auf dem
  Blatt stehen: „Alle Angaben wurden zuverlässig gelesen. Die
  Betriebskostenabrechnung 2024 für <Haus>, <Wohnung>, <Mieter>, summierte
  sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von
  1.403,44 €.“ Darunter „Gelesenes überprüfen“ und „Weiter“, „Weiter“
  hervorgehoben.
- Eine erkannte eigene Abrechnung führt immer auf ihren Weg, egal wo sie
  hochgeladen wurde.
- Die Gesamtkosten werden gelesen, nicht errechnet. Gerechnet wird nichts,
  auch nicht in der Oberfläche.

## Entscheidung

**Nach jedem Lesen übernimmt der Server eine sicher gelesene eigene
Abrechnung selbst, ohne Prüfbildschirm, und vermerkt sie als ungeprüft. Die
Antwort des Lesens sagt, dass es eine eigene Abrechnung ist, ob sie
übernommen ist und was auf ihr steht, als Zusammenfassung.**

1. **Wo.** Am Server, im Anschluss an das Lesen (`POST
   /api/belege/[id]/auslesen`), und nicht beim Öffnen einer Seite; ebenso nach
   dem neuen Lesen, wenn der Vermieter die Art eines Dokuments bestätigt
   (ADR 0234). Es gilt für jede Station und für Dokumente ohne Station. Wird
   zweimal angestoßen, wird einmal übernommen, und der zweite Anstoß meldet
   „schon übernommen“, nicht eine Absage. Ist sie schon übernommen, geschieht
   nichts. Ein Fehler nach dem Lesen kippt das Lesen nicht.
2. **Sicher gelesen** heißt, alles zusammen:
   - die Anschrift des Hauses und der Abrechnungszeitraum sind klar gelesen
     (`lib/lesezustand.ts`), und es steht mindestens eine Kostenart da;
   - das Haus steht fest: es ist das am Blatt, sofern die klar gelesene
     Anschrift nicht auf ein anderes Haus passt, oder der Server schlägt aus der
     gelesenen Anschrift genau eines vor, mit buchstabengleicher Straße und
     ohne abweichende Postleitzahl. Ein abweichender Ort hält nicht an, denn
     Straße und Hausnummer entscheiden und der Ort bestätigt nur (ADR 0228);
     der häufigste Fall ist der Ort mit Stadtteil (ADR 0223). Ohne festes Haus
     gibt es keine Übernahme, sondern die Karte;
   - dieselbe Datei liegt nicht schon als anderes Dokument im Konto
     (Issue #436). Über ein Doppel entscheidet der Vermieter;
   - dieselbe Abrechnung ist nicht schon übernommen, auch nicht als andere
     Datei: gleiches Haus, gleicher Zeitraum, sich überschneidende Nutzung, und
     entweder dieselbe Wohnung (wo die gelesene Bezeichnung eine eindeutig
     wählt) oder gleiche gelesene Bezeichnung und gleiches Ergebnis. Dann gibt
     es die Karte mit dem Hinweis aus ADR 0272, Punkt 4;
   - in derselben Station liegt kein Blatt mehr, das noch nicht gelesen ist.
     Es könnte eine weitere Seite dieser Abrechnung sein. Übernommen wird
     nach dem Lesen des letzten;
   - die Zahlen des Satzes (Punkt 4) sind klar gelesen: Gesamtkosten,
     Vorauszahlung und Ergebnis, soweit sie auf dem Blatt stehen. Ein Betrag,
     der dasteht, aber nicht klar gelesen ist, hält an. Wie sicher er gelesen
     ist, zählt je Zeile (ADR 0285);
   - die beiden Gegenproben schlagen nicht an: die Rechenprobe des Blattes
     (Summe der Zeilen minus Vorauszahlung ist das Ergebnis, sonst der schwere
     Befund `eigene_saldo`) und die Gesamtkosten (Gesamtkosten minus
     Vorauszahlung ist das Ergebnis, mit Vorzeichen). Sie fangen eine
     verlesene Zeile, ein Guthaben ohne Minus und vertauschte Beträge. Seit die
     Zeilen nicht mehr anhalten, sind sie die einzige Gegenprobe.

   Kostenart und Schlüssel einer Zeile werden gespeichert, wo sie eindeutig
   gedeutet sind; eine Sammelzeile mit erkannten Kostenarten ist es
   (ADR 0286), ein Schlüsselkürzel wie „Miteigent.“ auch (ADR 0280). Wo nicht,
   bleiben sie leer und werden in der Umlagepraxis beantwortet (ADR 0268). Die Beträge der Zeilen werden gespeichert, wie sie
   gelesen sind. **Das löst die Bedingung „durchweg klar“ aus ADR 0216 für
   diesen Weg ab.** Eine Wohnung wählt der Server nicht.
3. **Ungeprüft.** Die Übernahme trägt `automatisch_uebernommen_am` und einen
   Feldabgleich mit `angesehen` falsch (ADR 0206). Bestätigt wird sie mit der
   Umlage des Hauses (ADR 0216, ADR 0271). Was nicht sicher gelesen ist,
   bekommt wie bisher die Karte.
4. **Die Zusammenfassung** kommt vom Server, je Blatt eine. Sie nennt das
   Jahr, das Haus, die Wohnung, den Mieter, die Gesamtkosten, die
   Vorauszahlung und das Ergebnis: Nachzahlung, Guthaben oder nichts offen.
   - Die drei Beträge sind gelesen, keiner ist errechnet. Die Gesamtkosten
     sind dafür eine neue Angabe des Fragebogens, mit Fundstelle.
   - Ein Betrag steht nur im Satz, wenn er klar gelesen ist. Die Gesamtkosten
     stehen nur darin, wenn sie zu Vorauszahlung und Ergebnis passen, soweit
     diese gelesen sind.
   - Haus, Wohnung und Mieter kommen aus dem Bestand: das Haus, die eine
     Wohnung, auf deren Bezeichnung oder Lage die gelesene Bezeichnung passt,
     sonst die einzige Einheit des Hauses, wenn die gelesene Lage ihr nicht
     widerspricht, und deren Mieter im Abrechnungszeitraum. Die einzige
     vermietete gilt nur, wenn das Blatt keine Bezeichnung trägt; trägt es eine, die auf
     keine Wohnung passt, wird keine gewählt, denn das Blatt kann einer
     Wohnung gelten, die im Bestand fehlt. Ist das nicht eindeutig, fehlt die
     Angabe im Satz. Die Wohnung steht dann wörtlich vom Blatt, ohne Mieter. Den Namen des Mieters fragt der Fragebogen weiterhin nicht ab
     (ADR 0098).
   - Der Server liefert die Bausteine und einen fertigen Satz. Die Wortwahl
     der Anzeige liegt bei der Oberfläche.
   - Nach der Übernahme stammen Zeitraum, Vorauszahlung und Ergebnis aus dem
     Gespeicherten (Punkt 7). „Alle Angaben wurden zuverlässig gelesen“ steht
     nur, solange ohne Karte übernommen und nichts berichtigt ist.
5. **Der Weg.** Die Antwort des Lesens trägt bei einer eigenen Abrechnung
   ihren Zustand, die Zusammenfassung und, wenn es eine Karte braucht, die
   Gründe dafür. Übernimmt dasselbe Lesen weitere Blätter der Station (je
   Wohnung eines), trägt die Antwort den Stand jedes Blattes, eine Zeile je
   Blatt. Das gilt in jeder Station, auch bei „Dokument hochladen“.
   Die Oberfläche führt danach auf den Weg der eigenen Abrechnung und nie auf
   die Rechnungsseite.
6. **Die Einrichtung wartet.** Der Einrichtungsstand meldet, solange in der
   Station „Betriebskostenabrechnung“ ein Blatt hochgeladen und noch nicht
   gelesen ist, mit den Kennungen dieser Blätter. Das Warten gilt dem Lesen,
   nicht der Vollständigkeit (ADR 0273). Gewartet wird höchstens zehn Minuten
   nach dem Hochladen des Blattes oder dem letzten Leseversuch in der
   Station, was später ist: ein Blatt, das länger ungelesen liegt oder dessen
   Lesen gescheitert ist, meldet der Stand als offenen Punkt, und die
   Einrichtung wartet nicht darauf. Dieselbe Frist gilt für das Warten der
   Übernahme (Punkt 2). Lässt sich der Lesestand nicht ermitteln, ist nur er
   unbekannt; der übrige Einrichtungsstand gilt.
7. **Nach dem Übernehmen gilt das Gespeicherte** (Issue #621). Der Vorschlag
   eines übernommenen Blattes trägt zusätzlich die gespeicherten Werte: den
   Kopf, die Zeilen und deren Kostenarten. Die Anzeige zeigt diese und nicht
   wieder das Gelesene, wie beim Mietvertrag.
8. **Die Antwort zum abweichenden Absender liegt am Dokument** (Issue #622).
   Weicht der gelesene Absender vom Profil ab, stellt der Vorschlag einen
   beantwortbaren Hinweis nach ADR 0256 mit dem Absender als Bezug. Die
   Antwort „Jemand, der für mich schreibt“ ist ein Vermerk, und der Vorschlag
   meldet den Absender danach als geklärt. Ändert sich der gelesene Absender,
   kommt die Frage neu.

## Begründung

**Am Server, weil das Lesen dort endet.** Eine Übernahme, die an einer Seite
hängt, geschieht nur, wenn jemand die Seite öffnet. Im Testlauf öffnete sie
niemand. Das Lesen dagegen endet immer am Server, gleich welche Seite es
angestoßen hat. ADR 0206, Punkt 4 verlangt ohnehin, dass der Server selbst
feststellt, ob ohne Blick übernommen werden darf.

**Sicher gelesen statt durchweg klar.** ADR 0216 hat die Karte entfallen
lassen, wenn sie nichts fragt, was nicht klar ist. Seit ADR 0268 fragt die
Umlagepraxis Kostenart und Schlüssel jeder Zeile ohnehin, und dort lässt sich
jede Zeile berichtigen. Eine Karte, die sie vorher noch einmal fragt, ist die
doppelte Prüfung, die ADR 0216 abschaffen wollte. Was nur die Karte
beantworten kann, ist der Kopf: welches Haus, welcher Zeitraum, ob es
überhaupt eine Abrechnung ist. Deshalb misst die Bedingung dort. Die Beträge
der Zeilen gehen in keine Rechnung ein. Ein Tabellenblock mit einem
unsicheren Wort hält deshalb nicht mehr die ganze Abrechnung an.

**Das Haus ohne Blick nur bei genau einem Treffer.** Die Einrichtung legt die
Abrechnung ohne Haus ab, weil die Anschrift auf ihr steht (ADR 0204). Der
Vertrag ohne Blick geht an das Haus, das der Server selbst vorschlägt (ADR
0206, Folgen vom 2026-09-30). Hier ist die Regel enger: die Straße muss
buchstabengleich sein und die Postleitzahl stimmen. Nur der Ort darf
abweichen, weil er nach ADR 0228 nur bestätigt; im Testlauf stand am Objekt
der Ort mit Stadtteil und auf der Abrechnung nur die Stadt. Passen zwei
Häuser, ist die Straße nur fast gleich oder weicht die Postleitzahl ab,
entscheidet der Vermieter.

**Nicht bei einem Doppel und nicht vor dem letzten Blatt.** Ein zweites
Exemplar derselben Datei still zu übernehmen, ergäbe zwei Abrechnungen
desselben Jahres. Eine Abrechnung aus Fotos wächst Blatt für Blatt. Wer nach
dem ersten übernimmt, speichert eine halbe.

**Gelesen, nicht gerechnet.** Die Summe der Zeilen ist meist dieselbe Zahl wie
die Gesamtkosten auf der ersten Seite. Sie ist aber eine Rechnung, und auf dem
Blatt steht sie schon. Die Probe gegen Vorauszahlung und Ergebnis verhindert
den häufigsten Fehlgriff: die Gesamtkosten des Hauses statt der Wohnung.

**Mieter aus dem Bestand.** Der Fragebogen lässt den Namen absichtlich weg,
gebraucht wird die Wohnung (ADR 0098). Im Bestand steht er ohnehin, und der
Satz nennt, was der Vermieter dort selbst angelegt hat.

**Der Weg aus dem Lesen.** Was ein Dokument ist, weiß der Server nach dem
Lesen. Fragt die Oberfläche das selbst ab, braucht jede Seite, die hochlädt,
eine eigene Weiche, und eine davon fehlt, wie bei „Dokument hochladen“.

## Verworfene Alternativen

**Die Übernahme beim Öffnen der Prüfseite belassen und die Einrichtung nur
warten lassen.** Verworfen. Es hilft nur in der Einrichtung, und über
„Dokument hochladen“ bliebe die Abrechnung liegen.

**„Durchweg klar“ aus ADR 0216 unverändert lassen.** Dann bekäme die
Abrechnung aus dem Testlauf die Karte, aus vier Gründen, die alle die
Umlagepraxis wieder fragt. Das ist der Zustand, den Lasse abstellen wollte.

**Die Gesamtkosten aus den Zeilen addieren.** Verworfen durch Lasse: gelesen,
nicht errechnet.

**Den Mieternamen mitlesen.** Verworfen. Er stünde dann in jeder Lesung,
obwohl er im Bestand schon steht (ADR 0098).

**Den Weg als Seitenpfad liefern.** Verworfen. Welche Seite eine Abrechnung
zeigt, entscheidet die Oberfläche. Der Server sagt, was das Dokument ist und
in welchem Zustand.

## Folgen

- 2026-10-05: `lib/server/eigene-abrechnung.ts` übernimmt nach dem Lesen
  (`nachDemLesen`). Die Lese-Route ruft es, auch nach einem gescheiterten
  Lesen, und hängt das Ergebnis an ihre Antwort (`eigene_abrechnung` in
  `BelegGelesen`). Jede Übernahme steht im Protokoll als `beleg.uebernommen`
  mit `angesehen` falsch. Die Regel „sicher gelesen“ steht rein in
  `lib/lesezustand.ts` (`unsicheresDerAbrechnung`). Dieselbe Regel gilt für
  eine Übernahme mit `angesehen: false` über `POST …/abrechnung-uebernahme`.
- 2026-10-05: Ist das letzte ungelesene Blatt einer Station gelesen, versucht
  der Server auch die übrigen offenen eigenen Abrechnungen dieser Station, die
  jüngsten zehn. Was „ungelesen“ ist, sagt `lib/server/ungelesen.ts`: ein Kopf
  mit Datei ohne jede Lesung. Ein Fehlversuch zählt als gelesen.
- 2026-10-05: Der Fragebogen der eigenen Abrechnung fragt `gesamtkosten` und
  `gesamtkosten_fundstelle`. Ältere Lesungen haben das Feld nicht. Ihr Satz
  nennt dann keine Gesamtkosten.
- 2026-10-05: Der Einrichtungsstand trägt `abrechnung_wird_gelesen`. Den
  nächsten Schritt ändert es nicht.
- 2026-10-05: Der Abrechnungsvorschlag trägt `zusammenfassung` und nach der
  Übernahme `gespeichert`, dazu den Hinweis `abrechnung_anderer_absender` mit
  Antwort und `absender_geklaert`.
- 2026-10-05: ADR 0216 liegt in `60-oberflaeche/`. Die Bedingung „durchweg
  klar“ ist für diesen Weg hier abgelöst. Ob 0216 dafür einen Status oder
  eine Folge bekommt, entscheidet, wem der Ordner gehört.
- 2026-10-05: Was die Oberfläche anbinden muss: das Warten, den Satz mit den
  beiden Knöpfen, die Weiche nach dem Lesen, die gespeicherten Werte und die
  Antwort zum Absender. Es steht in der Einreichung unter „Für Nico“.
- 2026-10-05: Nach der ersten Durchsicht der Einreichung: die Gegenproben,
  das Haus am Blatt gegen die Anschrift, dieselbe Abrechnung als andere Datei,
  der Satz aus dem Gespeicherten, die Frist für das Warten, keine Wahl der
  Wohnung bei einer Bezeichnung, die auf keine passt, und das Lesen nach der
  Bestätigung der Art. Gründe der Karte dazu: `rechenprobe`,
  `gesamtkosten_unstimmig`, `objekt_weicht_ab`, `abrechnung_schon_da`.
- 2026-10-05: Mit ADR 0278 (Zusammenfügen) auf `main`: die Lese-Route fügt
  erst zusammen und übernimmt dann. In einer Station wird erst übernommen,
  wenn sie nach `ladeLesestand` fertig ist: alles gelesen, nichts gescheitert,
  zusammengefügt und nichts mehr nachzulesen; sonst nennt die Karte
  `station_nicht_fertig`, und das letzte Nachlesen stößt die Übernahme an.
  Die Frist aus Punkt 6 gilt für das Warten, nicht für das Zusammenfügen.
- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält
  keinen Code“). Lasse hat diese Ausnahme für Testlauf-Einreichungen
  festgelegt.
- 2026-10-05: Die Grenze aus Punkt 2 für das Objekt steht seit Issue #729 an
  einer Stelle für Abrechnung und Mietvertrag (`hausOhnePruefseite` in
  `lib/anschrift.ts`, ADR 0294). In der Sache unverändert: eine abweichende
  Postleitzahl oder eine nur fast gleiche Straße hält an, ein abweichender
  Ort nicht.
- 2026-10-05: **Gesetzt beim Bau, nicht von Lasse entschieden:** Gesucht wird
  das Objekt der Abrechnung an den gelesenen Feldern wie beim Vertrag
  (`hausOhneKarte`, `erkenneHaus`) statt über den freien Text einer Rechnung;
  die Regel ist dieselbe (`sucheHaus`, ADR 0228). Grund: Der freie Text kennt
  nur die Grundform, der Satz an den Vermieter nannte den Ort klein und mit
  ausgeschriebenen Umlauten, und als Wert zum Berichtigen am Objekt taugte er
  nicht (Issue #729). Was der freie Text daneben noch fand, eine Hausnummer
  oder einen Zusatz im Straßenfeld, liest `sucheHaus` seitdem selbst
  (`lesarten`), für jeden Weg.
- 2026-10-06, Lasse: Ein abweichender Ort hält ohne Karte an, wenn es eine
  andere Stadt ist und keine Postleitzahl bestätigt; dieselbe Stadt mit oder
  ohne Stadtteil geht weiter durch (ADR 0294, Folgen, `dieselbeStadt`).
- 2026-10-06: **Bis zu drei offene Punkte werden gefragt statt der Karte**
  (ADR 0297, Issue #744): das Objekt, der Abrechnungszeitraum und die drei
  Zahlen des Satzes. Nach der letzten Antwort übernimmt der Server wie nach
  dem Lesen, mit den Werten der Antworten. Die Gegenproben entscheiden mit dem
  Wert der Antwort, wenn sie an einem gefragten Wert hängen. Nach dem Lesen
  wird jetzt auch dann nach derselben Datei im Konto gesehen, wenn schon etwas
  anderes anhält.
- 2026-10-07: Auf der Prüfseite sperren nach ADR 0318 nur Objekt und
  Abrechnungszeitraum, Gesamtkosten, Vorauszahlungen und Ergebnis sind ein
  Hinweis. Der Server nennt das in `sperrend`; die Prüfseite hält sich
  daran, sobald sie umgestellt ist (Nico). Den Weg ohne Blick halten die drei
  Zahlen weiter an, wie hier entschieden; ob das bleibt, ist in ADR 0318 als
  offener Punkt vermerkt.
- 2026-10-07: Seit ADR 0324 liest der Fragebogen der eigenen Abrechnung den
  Namen des Mieters. Der Satz in Punkt 4, er frage ihn nicht ab, gilt damit
  nicht mehr. Wohnung und Mieter im Satz kommen weiter aus dem Bestand; der
  Name vom Blatt hilft nur, die Wohnung zu finden.

## Offene Punkte

- 2026-10-05: Die Frist von zehn Minuten (Punkt 6) ist gesetzt, nicht
  gemessen. Im Testlauf dauerte das Lesen 55 Sekunden.

- 2026-10-05: Ob eine Wohnung ohne Blick gewählt werden darf, wenn genau eine
  passt, ist nicht entschieden. Heute wählt der Server keine (ADR 0206,
  Folgen vom 2026-09-30).
