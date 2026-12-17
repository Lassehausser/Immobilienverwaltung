---
id: 0219
titel: Ein Wert gilt nur als gelesen, wenn er auf dem Blatt steht, und ein Hinweis sagt nur, was festgestellt ist
status: ersetzt
datum: 2026-09-29
bereich: fachlogik
betrifft:
  - lib/beleg/verankerung.ts
  - lib/beleg/bloecke.ts
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/schreiben.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/feldverzeichnis.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/mietanpassung.ts
grundlage: []
verwandt: [0042, 0083, 0084, 0088, 0114, 0125, 0145, 0155, 0181]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-29 hat Lasse sein Konto geleert und die Einrichtung mit den echten
Unterlagen eines Hauses mit fünf Wohnungen durchlaufen: sieben Mietverträge,
sieben Mieterhöhungen, ein Schreiben. Die Sitzung ist danach Seite für Seite
nachgebaut worden; daraus stammen die Issues #459 bis #474. Diese
Entscheidung betrifft #463, #464, #471, den Leseteil von #465 und ein Stück
aus #460. Die Fälle, ohne Personenbezug:

**Werte, die nicht dastanden.** Ein Vertrag nannte beim Objekt nur Straße,
Hausnummer und Ortsteil. Gelesen war trotzdem eine Postleitzahl, die auf
keiner der zehn Seiten stand. Die Verankerung zählte sie als gefunden, weil
sie nur den gemeinsamen Ausschnitt der Anschrift suchte und nicht den Wert,
und der Hinweis dazu behauptete, die Zahl stehe „an anderer Stelle —
vermutlich bei Vermieter oder Mieter“. Eine Personenzahl 2 stand in keinem
Vertrag; sie war aus den zwei Mietern gezählt, gegen den Fragebogen. Ein
Mietbeginn stand auf dem Papier als „1. 4. 1997“, im erkannten Text als
„14.1997“ und im Vorschlag als 14. Januar 1997. Die Anmerkung des Modells
vermutete einen Tippfehler; beim Vertrag wird die Anmerkung kein Befund, und
so erfuhr es niemand.

**Hinweise, die mehr sagten als festgestellt.** Die Lage „UG Geschoss links –
rechts“: nichts war gestrichen, der Hinweis sprach von einer Streichung. Beim
1. OG waren zwei von drei Seiten gestrichen, der Hinweis sagte „eine“.

**Beträge.** Auf einem Vordruck von 2012 stand die Betragsspalte im erkannten
Text als eigene Tabelle ohne Beschriftung, und eine leere Zeile fehlte.
„50,00“ wurde sonstige Miete **und** Betriebskostenvorauszahlung, beide mit
dem Ausschnitt „| 50,00 | EURO |“ und derselben Verankerung. Die Summenprobe
meldete „ergeben 400,00 Euro, als Gesamtmiete steht 350,00 Euro da“; auf dem
Bildschirm standen 300 und 50, woher die zweiten 50 kamen, war nicht zu sehen.
Auf einem Vertrag von 1997 stand die Gesamtmiete zugleich als Vorauszahlung.
Drei ältere Vordrucke fassten Heiz- und Betriebskosten mit einer
handschriftlichen Klammer zu einem Betrag zusammen; der erkannte Text zeigte
die Klammer einmal als „3“, zweimal gar nicht. Zwei Verträge im Vordruck von
10/2021 haben gar keine Zeile für Heizkosten, die Zentralheizung ist
angekreuzt, und die Betriebskosten zählen die zentrale Heizungsanlage mit
auf. Erkannt wurde „in einem Betrag“ in keinem der fünf Fälle.

**Mark.** Zwei Altverträge stehen in DM. Das Modell ließ die Währung am Wert
weg („1050,00“ zum Ausschnitt „1.050,- DM“), und der Vorschlag rechnete alles
als Euro, die Kaution als 2.100 Euro statt 1.073,71 Euro. „550,--DM“ war
überhaupt nicht als Betrag zu lesen.

**Befristung.** Alle vier übernommenen Verträge sind unbefristet: drei durch
ein Kreuz bei „auf unbestimmte Zeit“, einer durch eine gestrichene Befristung.
Der Fragebogen kannte nur das Mietende, und ein leeres Mietende hieß zweierlei:
unbefristet laut Vertrag, oder nicht gefunden.

**Rahmen.** Beim Vermieter reichte der Ausschnitt vom Namen bis zur
Anschrift darunter, und der Rahmen fiel auf die Anschrift, weil sie mehr
Zeichen deckte (37 gegen 31). E-Mail und Telefon liehen sich den Rahmen der
IBAN, Zimmer, Nutzung, Etage und Personenzahl den der Lage. Vier Blöcke
„(Vor- und Zuname)“ lagen alle auf demselben Vorkommen, und „50,00“ fand
seine Stelle auch in „350,00“.

**Zwei Schreiben in einer Datei.** Ein Vertrag trug als letzte Seite einen
eigenen Brief zu einem Umzug im Haus; die Etage des Vertrags kam von dort.
Eine Datei „Mieterhöhung“ enthielt eine Bestätigung von 2025 und eine
Erhöhung von 2019, gelesen als eine Mischung aus beiden.

Am selben Tag hat Lasse zwei Dinge festgelegt: ein Betrag in DM wird nie als
Euro übernommen, und Entscheidung und Code dieser Einreichung stehen
zusammen (siehe Folgen).

**Die Durchsicht.** Eine unabhängige Durchsicht des ersten Entwurfs fand am
selben Tag, mit nachgestellten Fällen: an Lesungen von vor dieser
Entscheidung ging eine Kaution in Mark weiter als Euro durch, wenn die Mark
nur in ihrem Ausschnitt stand, und jede Personenzahl gleich der Mieterzahl
fiel weg; zwei gleiche Beträge aus zwei Zeilen („| 80,00 | EURO |“ für Heiz-
und Betriebskosten) galten als dieselbe Stelle, mit Gewicht schwer; eine
umbrochene oder anders benannte Heizkostenzeile galt als fehlend; ein „DM“
des Modells konnte eine Miete leeren, die mit „EUR“ dastand, und „DEM“ als
Artikel im Satz zählte als Mark; eine Postleitzahl fand ihre Stütze in einer
Telefonnummer, die Hausnummer 1 in der 17; eine Hausordnung hinter dem
Vertrag und eine Zustimmung zu einer Mieterhöhung lösten den Hinweis auf ein
zweites Schreiben aus; im Briefkopf einer Mietanpassung galt eine richtig
gelesene Postleitzahl als nicht gefunden, wenn das Modell nur die
Straßenzeile nannte. Die Entscheidung unten ist die berichtigte Fassung.

## Entscheidung

**1. Ein Wert braucht eine Stütze auf dem Blatt.** Wo die Schreibweise sicher
zu vergleichen ist, gilt ein Wert nur als gelesen, wenn er in seinem eigenen
Ausschnitt steht: die Postleitzahl und die Hausnummer im gemeinsamen
Ausschnitt der Anschrift, IBAN und E-Mail ohne Leerraum und
Groß-/Kleinschreibung, das Telefon nach seinen Ziffern. Steht er nicht darin,
ist er gesucht und nicht gefunden: keine Sicherheit, kein Rahmen, und er wird
auch nicht anderswo auf der Seite gesucht. Die Postleitzahl bleibt im
Vorschlag leer, wie schon bisher.

Eine Zahl steht dabei nur **als ganze Zahl** da: keine Ziffer unmittelbar
davor oder dahinter, und keine zwei Ziffern über Leerraum hinweg verbunden.
„70 619“ ist damit keine Stütze für 70619 mehr; zwischen Ziffer und Buchstabe
(„12 a“) und um einen Strich („17 – 19“) darf Leerraum stehen.

Im **Briefkopf** einer Mietanpassung oder einer eigenen Abrechnung darf die
Stütze der Anschrift auch in der Zeile unmittelbar unter dem Ausschnitt
stehen — die Postleitzahl steht dort unter der Straße. Gesucht wird dabei nur
der Ausschnitt, nie der Wert allein, und der Bereich reicht dann bis zum Ende
dieser Zeile. Beim Mietvertrag nicht: er fragt die Anschrift am Stück.

**2. Datum und Betrag tragen diese Stütze nicht.** Ihre Schreibweisen sind zu
viele. Ein Mietbeginn oder Mietende, dessen Ausschnitt kein passendes Datum
enthält, wird zur Prüfung vorgelegt (leichter Befund) und weder verworfen noch
berichtigt.

**3. Ein Hinweis sagt nur, was festgestellt ist.** Die Postleitzahl „steht an
anderer Stelle“ nur, wenn sie als ganze Zahl im Text einer Seite steht; sonst
heißt es, dass bei der Anschrift des Objekts keine steht. Bei der Lage heißt
es, dass mehrere Angaben zur Auswahl stehen und nicht sicher zu erkennen war,
welche gilt, mit der Bitte, sie zu bestätigen — keine Streichung.

**4. Eine Personenzahl nur mit eigener Fundstelle.** Der Fragebogen fragt sie
ab. Eine Personenzahl ohne Fundstelle, die der Zahl der gelesenen Mieter
gleicht, gilt als gezählt und wird verworfen — **nur an einer Lesung, deren
Fragebogen nach der Fundstelle gefragt hat**. Eine Lesung von vor dieser
Entscheidung behält ihre Personenzahl.

**5. Die Anmerkung des Modells wird beim Vertrag ein leichter Befund**, wie
bei Rechnung und Mietanpassung. Sie ist eine Rohrpost nach ADR 0155 (ohne
Herkunft), entsteht beim Vorschlag und zählt nicht in die Konfidenz.

**6. Die Befristung ist eine eigene Angabe**: `unbefristet`, `befristet` oder
`unklar`, mit der Zeile des Kreuzes oder der Streichung als Fundstelle.
Entscheidend ist das Kreuz oder die Streichung, nicht was gedruckt dasteht.
Bei `unbefristet` bleibt das Mietende leer. Ein Mietende an einem als
unbefristet gelesenen Vertrag ist ein schwerer Befund (`werte_widersprechen`).

**7. Die Währung ist eine eigene Angabe**, `EUR` oder `DM`, mit Fundstelle,
und zwar die **Währung der Mietbeträge** — Kaltmiete, Vorauszahlungen,
sonstige Miete, Gesamtmiete. Die Kaution zählt nicht mit; der Fragebogen sagt
das ausdrücklich.

**Die Zeichen an den Mietbeträgen entscheiden, in beide Richtungen.** Trägt
ein Mietbetrag ein Markzeichen, am Wert oder in seinem Ausschnitt, steht der
Vertrag in Mark, auch gegen ein `EUR` des Fragebogens. Trägt ein Mietbetrag
ein Eurozeichen und keiner ein Markzeichen, steht er in Euro, auch gegen ein
`DM` des Fragebogens. **Nur ohne Zeichen an den Mietbeträgen gilt die Angabe
des Fragebogens.** Ein Zeichen zählt nur **an einer Zahl**, davor oder
dahinter, mit nichts dazwischen als Leerraum, Tabellenstrichen oder
Auszeichnung: „DEM“ als Artikel im Satz zählt nicht, ein Vordruck mit „DM/EUR“
zur Auswahl auch nicht, und ein Betrag mit beiden Zeichen sagt nichts.

Steht der Vertrag in Mark, werden Kaltmiete, Vorauszahlungen, sonstige Miete
und Gesamtmiete **nicht** in Cent umgerechnet und nicht übernommen, an ihnen
wird nichts nachgerechnet, und ein leichter Hinweis (`nur_auffaellig`) sagt:
„Die Beträge dieses Vertrags stehen in DM und werden nicht als Euro
übernommen. Die heutige Miete ergibt sich in der Regel aus späteren
Erhöhungen. Bitte selbst eintragen.“

**Die Kaution wird für sich beurteilt.** Steht an ihr oder in ihrem
Ausschnitt eine Mark — oder, ohne eigenes Zeichen, der ganze Vertrag in
Mark —, bekommt sie die Umrechnung als Vorschlag am leeren Feld (ADR 0084),
auch in der Schreibweise mit Strich („550,--“, „2.100,-- DM“, „1.050,-“),
auch wenn die Miete in Euro steht, und auch an einer Lesung von vor dieser
Entscheidung. Eine Kaution in Mark allein macht keinen Vertrag in Mark. Steht
aber nur an der Kaution eine Mark und an den Mietbeträgen **gar keine**
Währung, sagt ein zweiter leichter Hinweis (`vertrag_waehrung_offen`,
`nur_auffaellig`), dass auch die Miete in DM stehen kann, und bittet darum,
nachzusehen. Aus dem Datum wird nichts geschlossen.

**8. Beträge.** Tragen zwei Betragsfelder denselben Betrag aus derselben
Stelle, ist das ein schwerer Befund (`werte_widersprechen`), der beide Felder
nennt. **Dieselbe Stelle heißt: beide Ausschnitte stehen im Text des ganzen
Dokuments genau einmal, und dort an derselben Stelle** — maßgeblich ist die
Stelle des Betrags selbst, wo er wörtlich im Ausschnitt steht, sonst der ganze
Ausschnitt. Ein gleicher Wortlaut allein genügt nicht, gesucht wird nie nach
dem Wert allein, und ohne die Seiten gibt es keinen Befund. Ausgenommen ist
die Gesamtmiete, wenn sie der einzige andere Betrag ist. An einem Vertrag in
Mark entfällt die Probe; dort wird kein Betrag übernommen.

Die Summenprobe nennt jeden Summanden mit seinem Betrag, unter dem Namen
seiner Zeile am Prüfbildschirm.

„In einem Betrag“ gilt zusätzlich, wenn der Vordruck **keine** eigene Zeile
für die Heizkostenvorauszahlung hat und die Zentralheizung angekreuzt ist.
Ob eine solche Zeile dasteht, wird großzügig gesucht: im Fließtext der Seite,
über Zeilenumbrüche und Silbentrennung hinweg, unter den gängigen Namen
(Heizkostenvorauszahlung, Heizkosten-Vorauszahlung, Heizkostenvorschuss,
Abschlag oder Pauschale für die Heizung, Heizung/Warmwasser). Im Zweifel wird
nicht vorbelegt. Eine Klammer über zwei Zeilen ist kein Merkmal.

**9. Der Rahmen liegt am Wert.** Genommen wird der Block, der den Wert im
Ausschnitt enthält; die größte Überdeckung des ganzen Ausschnitts ist nur der
Rückfall. Ein Datum wird dafür in der Schreibweise des Blattes gesucht. Eine
Zahl findet sich nie mitten in einer anderen. Ein Block, dessen Text mehrfach
vorkommt, bekommt das Vorkommen, das seiner Stelle in der Lesereihenfolge
entspricht. E-Mail, Telefon, Zimmer, Nutzung und Personenzahl haben eigene
Fundstellen, die Etage keine: lieber kein Rahmen als ein geliehener. Jede
Fundstelle im Fragebogen ist auf die Zeile des Wertes begrenzt.

**10. Ein zweites Schreiben in einer Datei wird genannt, nicht getrennt.**
Beginnt innerhalb einer Datei eine Seite wie ein Brief (Anrede, davor ein
Datum im Briefkopf), nachdem das vorige Schreiben zu Ende war („Seite N von
N“ oder ein Gruß), sagt ein leichter Befund (`nur_auffaellig`), ab welcher
Seite — beim Vertrag im Vorschlag, bei der Mietanpassung ebenso. Kein
Hinweis kommt für eine **Anlage** des Schreibens davor (Hausordnung,
Übergabeprotokoll, Lastschriftmandat, „Anlage …“ im Kopf der Seite) und für
eine **Antwort** darauf: eine Zustimmung oder ein Einverständnis, das im Kopf
ein Datum der Seite davor nennt.

**11. Die neuen Proben tragen eine Kennung und eine Herkunft nach ADR 0155.**
Zehn Kennungen kommen dazu, und die zwei Gegenproben aus
`lib/beleg/vertragsangaben.ts`, die ADR 0155 als uneingestuft führte, sind
darunter:

| Kennung | Herkunft |
|---|---|
| `vertrag_plz_nicht_bei_anschrift` | `nicht_gelesen` |
| `vertrag_lage_auswahl` | `nicht_gelesen` |
| `vertrag_datum_ohne_stuetze` | `nicht_gelesen` |
| `vertrag_betrag_doppelt` | `werte_widersprechen` |
| `vertrag_befristung_widerspruch` | `werte_widersprechen` |
| `vertrag_waehrung_dm` | `nur_auffaellig` |
| `vertrag_waehrung_offen` | `nur_auffaellig` |
| `vertrag_zweites_schreiben` | `nur_auffaellig` |
| `anpassung_zweites_schreiben` | `nur_auffaellig` |
| `vertrag_modellanmerkung` | keine (Rohrpost) |

## Begründung

**Warum die Stütze nur dort.** Eine Postleitzahl, eine Hausnummer, eine IBAN
stehen so da, wie sie gelesen werden, bis auf Leerraum. Eine Straße nicht:
„Str.“ und „Straße“ sind dieselbe, ein weggelassener Ortsteil ist keine
Erfindung, ein Name kann vom Modell gegen die Texterkennung berichtigt sein.
Dort fände die Probe Fehler, die keine sind, und ein Wert ohne Rahmen sähe
schlechter aus als ein richtig gelesener. Bei Datum und Betrag gilt das erst
recht.

**Warum ein Wert ohne Stütze nicht anderswo gesucht wird.** Der Rückfall auf
den Wert findet ihn womöglich an der falschen Stelle — die Postleitzahl in der
Anschrift des Vermieters. Dann sähe ein erfundener oder fremder Wert gelesen
aus, mit Rahmen und Sicherheit. Das ist schlimmer als kein Rahmen. Aus
demselben Grund steht eine Zahl nur als ganze Zahl da: wer Ziffern über
Leerraum verbindet, findet eine Postleitzahl in einer Telefonnummer. Ein
„70 619“, das dafür nicht mehr zählt, fragt der Prüfbildschirm nach; eine
geliehene Stütze bemerkt niemand.

**Warum im Briefkopf die Zeile darunter.** Dort steht die Anschrift in zwei
Zeilen, und das Modell nennt oft nur die erste. Gesucht wird weiter der
Ausschnitt; die Zeile darunter gehört zu ihm, nicht zur Seite. Beim
Mietvertrag steht die Anschrift im Satz („des Hauses … in …“), und der
Fragebogen fragt sie am Stück.

**Warum eine ältere Lesung ihre Personenzahl behält.** Eine fehlende
Fundstelle ist nur ein Zeichen, wenn nach ihr gefragt war. Vorher fehlte sie
immer, und zwei Personen bei zwei Mietern ist der Normalfall.

**Warum ein Datum nur vorgelegt wird.** „14.1997“ lässt sich nicht
berichtigen, ohne zu raten, welcher Teil fehlt. Einen Mietbeginn zu leeren,
nur weil die Probe eine Schreibweise nicht kennt, wäre ein Pflichtfeld weniger
aus einem Fehler der Probe.

**Warum Mark nie als Euro und auch nicht umgerechnet.** Eine Mark als Euro ist
um fast die Hälfte falsch und fällt nirgends auf. Umgerechnet wäre sie richtig
als Zahl und falsch als Miete: ein Vertrag von 1997 nennt die Miete von 1997,
und was heute gilt, steht in einem späteren Schreiben. Ein umgerechneter
Vorschlag sähe plausibel aus und wäre es nicht. Die Kaution ist die Ausnahme,
weil sie sich seit Vertragsschluss meist nicht ändert (ADR 0084, Issue #315).

**Warum die Zeichen an den Mietbeträgen vor dem Fragebogen gehen.** Das
Zeichen steht auf dem Blatt, die Angabe des Fragebogens ist eine Deutung des
Modells, und die Kaution verführt sie: am 2026-09-29 stand die Kaution als
einzige Zahl in Mark. Zeigen die Mietbeträge selbst Euro, ist die Miete in
Euro, und sie zu leeren wäre ein Fehler, den der Vermieter mit Abtippen
bezahlt. Zeigen sie Mark, ist ein `EUR` des Modells der teure Fehler: wer
eine Mark als Euro übernimmt, rechnet jahrelang falsch.

**Warum die Kaution immer nachgesehen wird, und warum nur ein Hinweis zur
Miete.** Die Kaution ist oft die eine Zahl, die seit Vertragsschluss in Mark
steht (Issue #315); an ihr lässt sich die Mark erkennen, auch wenn der
Vertrag in Euro gelesen ist. Ob eine Miete ohne jedes Zeichen dann auch in
Mark steht, lässt sich nicht erkennen; es aus dem Jahr des Vertrags zu
schließen, wäre geraten. Der Hinweis lässt die Miete stehen und schickt den
Vermieter an die eine Stelle, an der er es sieht.

**Warum die doppelte Stelle ein Widerspruch ist.** Ein Betrag auf dem Blatt
gehört in eine Zeile. Stehen zwei Felder auf demselben Betrag an derselben
Stelle, ist eines davon falsch — welches, sagt die Probe nicht, und genau das
ist `werte_widersprechen`. Weil das Gewicht schwer ist, muss die Stelle
feststehen: ein Ausschnitt, der im Dokument mehrmals steht, oder ein Wert,
den erst die Suche nach ihm verortet, zeigt auf die erste passende Zeile und
nicht auf die gemeinte. Gleiche Beträge in zwei Zeilen sind häufig
(Betriebs- und Heizkosten, Garage und Vorauszahlung, Kaution und Miete).

**Warum die Summenprobe die Beträge nennt.** ADR 0125 verlangt, dass der Text
nennt, was addiert wurde. Die Arten allein genügen nicht, wenn eine davon
keine Zeile am Bildschirm hat: der Vermieter sucht dann an der falschen.

**Warum die gemeinsame Vorauszahlung nur am Vordruck ohne Heizkostenzeile.**
Ohne eigene Zeile gibt es keinen Heizkostenbetrag, den die Texterkennung
verloren haben könnte, und ein gesetztes Kästchen versteckt keinen. Mit
angekreuzter Zentralheizung sind die Heizkosten Teil der aufgezählten
Betriebskosten, für die der Betrag gezahlt wird. Die Klammer wäre das
bessere Merkmal, aber sie kommt im erkannten Text nicht an. Die Zeile wird
großzügig gesucht, weil die Fehler ungleich kosten: ein Kästchen zu wenig
lässt ein leeres Heizkostenfeld stehen, das der Vermieter sieht; ein Kästchen
zu viel blendet genau dieses Feld aus.

**Warum der Rahmen am Wert.** Ein Rahmen sagt „hier steht es“. Die größte
Überdeckung sagt nur, welcher Block am meisten vom Ausschnitt des Modells
trägt, und das Modell schneidet großzügig aus.

**Warum das zweite Schreiben nur genannt wird.** Wo ein Dokument endet,
entscheidet das Zusammenfügen der Blätter (ADR 0088), und dort ist eine Datei
immer ein Stück. Eine Trennung innerhalb einer Datei wäre eine Entscheidung
über Dokumentgrenzen und gehört dorthin. Der Hinweis hilft sofort und
entscheidet nichts. Anlage und Antwort gehören zum Schreiben davor; ein
Hinweis auf sie wäre falsch, und ein Hinweis, der oft falsch ist, wird
überlesen.

**Warum die Anmerkung beim Vorschlag.** So erreicht sie auch Verträge, die
schon gelesen sind, und sie bewegt die Konfidenz nicht, die nach ADR 0037 aus
den eigenen Proben entsteht. Eine Anmerkung ist keine Probe.

## Verworfene Alternativen

**Die Stütze für jedes Feld.** Siehe Begründung: Straße, Ort, Namen, Datum
und Betrag hätten Fehler gemeldet, die keine sind.

**Einen unvollständigen Mietbeginn berichtigen.** Aus „14.1997“ den 1. April
zu machen, wäre so geraten wie der 14. Januar.

**Markbeträge umrechnen und als Vorschlag anbieten, wie die Kaution.** Siehe
Begründung: die Zahl stimmte, die Miete nicht.

**Der Angabe des Fragebogens bei der Währung den Vorrang geben.** Am 2026-09-29
hat das Modell die Währung am Wert weggelassen; eine Angabe, die es ebenso
weglassen oder verwechseln kann, schützt nicht vor dem teuren Fehler.

**Die Währung der Miete aus dem Jahr des Vertrags schließen.** Ein Vertrag
von 1997 kann in Euro umgeschrieben sein, einer von 2003 eine Kaution in Mark
fortführen. Geraten ist geraten, auch wenn es meist stimmt.

**Ziffern über Leerraum hinweg verbinden.** So stand „70 619“ als Stütze da —
und ebenso die Postleitzahl 23456 in „Tel. … 823 456 78“.

**Dieselbe Stelle an der abgelegten Verankerung ablesen.** Sie sagt nicht, ob
sie den Ausschnitt fand oder nur den Wert, und bei gleichem Ausschnitt zeigt
sie für zwei Zeilen auf dieselbe.

**Die Postleitzahl im Briefkopf über ihren Wert suchen.** Sie stünde dann
auch in der Anschrift des Absenders, oft zwei Zeilen darüber.

**Die Klammer über zwei Zeilen erkennen.** Eine allein stehende „3“ zwischen
Beschriftungen und Summe ist kein belastbares Merkmal.

**Das zweite Schreiben abtrennen.** Siehe Begründung; es gehört zu den
Dokumentgrenzen aus Issue #460.

**Die ganze Verankerung beim Vorschlag neu bilden.** Sie ist beim Lesen
abgelegt (ADR 0083). Neu gebildet wird sie nur für Felder, die es beim Lesen
noch nicht gab, damit ein Feld mit eigenem Rahmen nicht „keine Aussage“
trägt.

**Die Anmerkung in der Gegenrechnung, wie bei Rechnung und Mietanpassung.**
Sie erreichte dann nur neue Lesungen und senkte die Konfidenz fast jedes
Vertrags, denn fast jede Lesung trägt eine Anmerkung.

## Folgen

- 2026-09-29: Entscheidung und Code stehen in derselben Einreichung, entgegen
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
  Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
  ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
  und braucht keine Freigabe.
- 2026-09-29: Der Fragebogen des Mietvertrags wächst von 41 auf 50 Angaben:
  `befristung`, `waehrung` und sieben Fundstellen. Ältere Lesungen tragen sie
  nicht; der Vorschlag kommt ohne sie aus.
- 2026-09-29: `lib/beleg/verankerung.ts` kennt je Kopffeld, wie der Wert auf
  dem Blatt steht (`form`), ob er eine Stütze braucht (`stuetze`) und ob sie
  auch in der Zeile darunter stehen darf (`folgezeile`), und prüft
  Zahlgrenzen. Das gilt für jeden Fragebogen: die Anschrift der Mietanpassung
  und der eigenen Abrechnung trägt dieselbe Stütze, mit der Folgezeile.
- 2026-09-29: Eine Postleitzahl, die bei der Anschrift nur mit Leerzeichen
  dazwischen steht („70 619“), gilt nicht mehr als gestützt und wird
  nachgefragt. Bis heute galt sie; der Test auf `main` dafür ist umgestellt.
- 2026-09-29: `pruefeMietvertrag` führt `waehrung` und `befristung`. Eine
  Lesung ohne `waehrung` ist eine von vor dieser Entscheidung; bei ihr
  bestimmt der Vorschlag die Währung selbst, nimmt Markbeträge zurück und
  sieht die Kaution nach. Ältere Lesungen behalten ihre Personenzahl.
- 2026-09-29: Die Gegenproben beim Vorschlag bekommen die Seiten des Dokuments
  (`baueVorschlag`, fünfter Parameter). Die Mietanpassung liefert im
  Vorschlag ein neues Feld `befunde`.
- 2026-09-29: Die Tabelle `HERKUNFT` hat 60 Einträge statt 50;
  `pruefung.test.ts` zählt sie ab.
- 2026-09-29: Die Messstrecke (`scripts/messe-extraktion.mjs` und die
  Vergleichsskripte) misst mit der Zahlgrenze. Ein Betrag, der vorher auch
  mitten in einer anderen Zahl gefunden wurde, zählt dort nicht mehr;
  Verankerungsquoten von vor diesem Tag sind nicht unmittelbar vergleichbar.
- 2026-09-29: **Für die Oberfläche (Nico)**, nichts davon ist hier gebaut:
  der neue Satz zur Lage kommt beim Vermieter nicht an —
  `components/pruefbildschirm.tsx` ersetzt jeden Befund zur Lage durch den
  Satz aus `app/texte/vertragsbefunde.ts`, der eine Streichung behauptet; das
  Kästchen „unbefristet“ entsteht aus `felder.befristung`, das Datum einer
  Befristung steht weiter in `felder.ende`; `felder.waehrung` und die
  Hinweise zur Mark stehen bereit; `Anpassungsvorschlag` in
  `app/anbindung/typen.ts` kennt das Feld `befunde` noch nicht, der Hinweis
  auf ein zweites Schreiben erreicht die Mietanpassung deshalb nicht; sonstige
  Miete und Gesamtmiete brauchen eine Zeile am Prüfbildschirm (Issue #463).
- 2026-09-29: Die als gezählt verworfene Personenzahl (Punkt 4) kommt mit
  ADR 0223 als Vorschlag zurück: das leere Feld trägt die Zahl der Mieter laut
  Vertrag in `rechnerisch`, gezählt vom Code und nie als gelesen. Punkt 4 gilt
  unverändert; gelesen ist die Zahl weiter nicht.
- 2026-10-05: **Ersetzt durch ADR 0281.** Geändert haben sich Punkt 2 und
  Punkt 8 für die Mietbeträge: ein Betrag, der nirgends auf dem Blatt steht,
  wird nicht vorbelegt; von zwei Zeilen auf derselben Stelle bleibt eine leer,
  festgestellt auch über den Wert, wenn er im Dokument genau einmal steht; und
  ein Betrag, der die Summe aus Kaltmiete und anderen ist, gilt als
  Gesamtmiete. Die übrigen Punkte gelten in ADR 0281 weiter (Issue #653).
- 2026-10-16: Für die Seitenwahl beantwortet ADR 0390, Punkt 8, den offenen
  Punkt „Streichungen und Kreuze in Auswahlzeilen“: lässt sich die Seite nicht
  sicher lesen, bleibt sie offen und wird kurz gefragt, nie vorgegeben. Für
  die Umlagepositionen bleibt der Punkt offen.
- 2026-10-18: Messung zu #982 an zehn Vertragsseiten, Lesemodell mit
  Annotation und Bildmodell, je zwei Läufe: das Lesemodell fand 4 von 14
  Streichungen und erfand ein Wort, das Bildmodell fand 2 von 14 und erfand
  bis zu 11; unterstrichene Handschrift wird als gestrichen gemeldet.
  Ergebnis: eine Modellfrage nach Streichungen wird nicht gebaut. Streichungen
  bleiben am Blatt zu prüfen, über die Rückfragen nach ADR 0345 und ADR 0390.
  Der Bericht liegt lokal im Laufordner `2026-10-18-messung-streichungen`,
  ohne Personenbezug.
- 2026-11-03: Der Wortlaut des Hinweises zur Mark aus der Entscheidung gilt
  nicht mehr. Seit ADR 0455 lautet er „Der Vertrag steht in DM. Die heutige
  Miete steht meist in einer späteren Mietanpassung.“ Eine Kaution, von der
  nur das Zeichen gelesen ist, nimmt ihre Zahl aus dem Ausschnitt (Issue #1525).

## Offene Punkte

- 2026-09-29: **Streichungen und Kreuze in Auswahlzeilen** werden nicht
  erkannt: welche Lage gestrichen ist, welche Umlageposition nicht angekreuzt.
  Das ist die Grenze der Texterkennung. Ob sie die Kästchen ☒ und ☐
  verlässlich liefert, ist nicht gemessen (am 2026-09-29 einmal ja, einmal
  nein).
- 2026-09-29: **Verrutschte Betragszeilen.** Die Betragsspalte der älteren
  Vordrucke kommt als Tabelle ohne Beschriftung und mit einer Zeile zu wenig.
  Der Formularkatalog aus ADR 0084 würde die Beträge nach Zeile zuordnen; er
  ist nicht gebaut.
- 2026-09-29: **Die sonstige Miete als mitvermietete Sache** (ADR 0181) steht
  hier nicht; Fragebogen und Maske dafür sind offen.
- 2026-09-29: **Eine Telefonnummer aus einer Randnotiz** wird nur im
  Fragebogen ausgeschlossen, nicht geprüft.
- 2026-09-29: **Ein Vertrag aus der Umstellungszeit**, der Mark und Euro
  nebeneinander nennt, ist nicht gemessen. Ein Betrag mit beiden Zeichen sagt
  nichts; trägt ein anderer Mietbetrag nur die Mark, gilt der Vertrag als in
  Mark.
- 2026-09-29: **Die Heizkostenzeile wird großzügig gesucht.** Ein Vordruck
  ohne eigene Zeile, der im Fließtext „Heizkosten … Vorauszahlung“ nennt,
  bekommt das Kästchen nicht. An den zwei Verträgen im Vordruck von 10/2021
  greift es weiter; weitere Vordrucke sind nicht gemessen.
- 2026-09-29: **Die Stütze für die übrigen Fragebögen** — Lieferant,
  Rechnungsnummer — ist nicht durchgesehen.
- 2026-10-10: **Gemessen, Streichungen und Kreuze.** An den gesicherten
  Lesungen der Läufe vom 2026-10-08 (45 Lesungen von Mietverträgen, 32
  Verträge, mistral-ocr-4-1): die Erkennung liefert Kreuze und leere Kästchen
  verlässlich, auf zehn Seiten gegen das Seitenbild 181 von 184 richtig, eines
  falsch, zwei leere fehlen. Die Marke steht im Text unmittelbar vor der Sache,
  in Tabellen in der Zelle davor; darauf baut ADR 0339. Falsch waren die
  Zuordnungen des Modells: 42 von 55 gelesenen Sachen ohne Preis. **Streichungen
  kommen in keiner Lesung an**, weder als Auszeichnung noch als fehlendes Wort;
  das ist ein eigener Wunsch (Issue #982). Lagen liefert die Erkennung nur je
  Block, nicht je Zahl; die verrutschten Betragszeilen lassen sich damit nicht
  zuordnen (ADR 0344).
