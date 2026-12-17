---
id: 0097
titel: Vorbelegt wird aus der bestätigten Praxis des Hauses, aus dem Katalog nie
status: ersetzt
datum: 2026-09-14
bereich: produkt
betrifft:
  - app/(anwendung)/belege/[id]/page.tsx
  - app/erfassung.tsx
  - lib/beleg/objektzuordnung.ts
  - lib/rechnen.ts
grundlage: []
verwandt: [0002, 0015, 0019, 0020, 0028, 0040, 0059]
ersetzt: 0021
geprueft: nein
---

## Kontext

ADR 0021 verbot am 2026-08-21 die Vorbelegung des Verteilerschlüssels. Der
Anlass war gemessen und die Folge vom Nutzer selbst benannt: der Schlüssel war
aus dem Kostenartkatalog vorbelegt, und „da vergisst man drüberzuschauen". Für
den Fall, den ADR 0021 vor Augen hatte, gilt der Satz unverändert.

Seit dem 2026-09-14 liegt ein zweiter Fall vor, den ADR 0021 nicht kennen
konnte, weil es die Quelle dafür nicht gab. Der Vermieter lädt seine eigene
Betriebskostenabrechnung des Vorjahres hoch. Aus ihr geht hervor, nach welchem
Schlüssel er jede Kostenart tatsächlich umgelegt hat. Er sieht diese Angabe
neben ihrer Fundstelle auf dem Blatt, berichtigt sie, wo sie falsch gelesen
wurde, und bestätigt sie ausdrücklich. Beim nächsten Lauf soll sie gelten, ohne
dass er sie erneut eintippt.

Beide Fälle heißen im Code „Vorbelegung" und sind fachlich verschieden. Der
Katalogwert ist eine Vermutung des Systems über ein Haus, das niemand angesehen
hat. Die bestätigte Praxis ist die datierte Entscheidung des Vermieters über
dieses Haus und diese Kostenart. Der erste Wert sieht aus wie eine Antwort, der
zweite **ist** seine Antwort.

ADR 0021 trifft vier Festlegungen. Nur eine davon ändert sich. Weil eine ADR
entweder gilt oder ersetzt ist und es kein „teilweise ersetzt" gibt, führt diese
Entscheidung die drei unveränderten mit — sie ist danach die einzige geltende
Fassung, und wer ADR 0021 aufmacht, sieht am Status, dass er die alte liest.

## Entscheidung

**Stammdaten sind vollständig anzugeben.** Alle Angaben zu Objekt und Einheit
sind Pflicht. Ausgenommen sind nur solche, die für den vorliegenden Fall nicht
gelten können: Miteigentumsanteile ohne Eigentümergemeinschaft,
Verbrauchsanteile ohne gemeinsame Heizung, Vorauszahlungen bei einer nicht
vermieteten Einheit. Unverändert aus ADR 0021.

**Aus dem Katalog wird nie vorbelegt.** Der Standardschlüssel einer Kostenart
erscheint als sichtbarer Hinweis und muss ausdrücklich übernommen werden.
Unverändert aus ADR 0021, und der Kern des dortigen Anlasses.

**Aus der bestätigten Praxis des Hauses wird vorbelegt.** Liegt für Haus,
Kostenart und Jahr eine bestätigte Entscheidung des Vermieters vor, steht sie im
Feld. Sie trägt sichtbar ihre Herkunft, ihr Datum und einen Weg zu dem Beleg,
aus dem sie stammt. Sie ist jederzeit zu ändern, und jede Änderung ist selbst
wieder eine bestätigte Entscheidung mit Begründung.

> **Die Bedingung, unter der das gilt:** Eine solche Entscheidung entsteht
> **nie** durch das Auslesen eines Belegs, sondern ausschließlich durch eine
> Bestätigungshandlung des Vermieters. Fällt diese Bedingung, ist ADR 0021 nicht
> verengt, sondern still umgedreht — dann belegt eine Modelllesung das Feld vor,
> und das ist genau der Zustand, den ADR 0021 beendet hat.

**Ein Haken ist nur bei Auffälligkeit fällig, und die Fälle sind abzählbar.**
Wo eine vorbelegte Praxis unauffällig ist, gilt sie ohne weitere Handlung. Die
Liste der Auffälligkeiten steht als reine Funktion im Kern, nicht in der
Oberfläche, und eine Lage, die nicht darin steht, löst keinen Haken aus. Eine
Abweichung vom Katalogwert gehört ausdrücklich **nicht** dazu.

**Eine Rechnung zählt erst nach zwei getrennten Handlungen.** Ein
Ankreuzkästchen als Erklärung des Nutzers, dass er die Zahlen mit dem Papier
verglichen hat, und danach ein Knopf, der speichert. Beide sind gesperrt,
solange eine Pflichtangabe fehlt. Unverändert aus ADR 0021.

**Das Öffnen einer bestätigten Rechnung nimmt die Bestätigung zurück.**
Unverändert aus ADR 0021.

## Begründung

Der Unterschied zwischen den beiden Vorbelegungen ist nicht graduell, sondern
einer der Herkunft. Eine Vorbelegung aus dem Katalog **ersetzt** das Urteil des
Vermieters durch eine Vermutung. Eine Vorbelegung aus seiner bestätigten Praxis
**gibt sein eigenes Urteil wieder**. Im ersten Fall ist das Hinsehen die einzige
Kontrolle und wird übersprungen; im zweiten hat das Hinsehen bereits
stattgefunden, datiert und mit Beleg.

Damit verschiebt sich auch, was die Handlung des Vermieters wert ist. Jedes Jahr
jede Kostenart abzuhaken wäre bei fünfzehn Kostenarten fünfzehn Haken, und nach
dem zweiten Jahr wird mechanisch geklickt. Ein Haken, der in der Hälfte der
Fälle fällig ist, ist kein Haken mehr, sondern eine Formalie — genau das
Argument, mit dem ADR 0059 die allgemeine Freigabepflicht abgeschafft hat. Ein
Haken, der selten fällig ist, wird gelesen.

Deshalb löst die Abweichung vom Katalog keinen Haken aus, und das ist gemessen
und nicht gemutmaßt: der Katalog stellt `muellbeseitigung` auf Wohnfläche,
obwohl die Umlage nach Personen mindestens ebenso verbreitet ist, und
`wasserversorgung` auf Verbrauch, was in jedem Haus ohne Wohnungszähler
unmöglich ist. Bei einer vollkommen korrekten Praxis wäre in etwa der Hälfte der
Kostenarten ein Haken fällig. Der Katalogwert behält deshalb die Rolle, die
ADR 0021 ihm zugewiesen hat: sichtbarer Hinweis, keine Vorbelegung, kein Haken.

Die Herkunftsangabe am Feld ist keine Verzierung. Ohne sie wäre nicht mehr zu
erkennen, ob ein Wert aus einer Entscheidung oder aus einer Lesung stammt, und
eine Falschlesung von 2024 würde zur stillen Dauereinrichtung. Mit ihr ist der
Weg zum Blatt immer einen Klick weit.

Die drei unveränderten Festlegungen stehen aus dem Grund hier, den
`docs/entscheidungen/README.md` unter Append-only nennt: eine ADR, die weiter
`entschieden` heißt, während ein Satz in ihrem unveränderlichen Abschnitt nicht
mehr gilt, liest sich für jeden, der sie aufmacht, als geltendes Recht. Die
Alternative wäre gewesen, den Satz in ADR 0021 zu ändern — und damit die Warnung
von damals aus dem Bild verschwinden zu lassen.

## Verworfene Alternativen

**ADR 0021 stehen lassen und daneben eine neue Entscheidung führen.** Billiger,
und die Verknüpfung über `verwandt` wäre da. Aber im unveränderlichen Abschnitt
von ADR 0021 stünde dann weiterhin „Der Verteilerschlüssel startet leer", und
zwar absoluter, als es noch gilt. Wer die Datei aufmacht, hat keinen Anlass,
nach einer einschränkenden zweiten zu suchen.

**Jedes Jahr jede Kostenart einzeln abhaken.** Am nächsten an ADR 0021 und am
sichersten auf dem Papier. In der Sache das Gegenteil: die Prüfung wird so
häufig verlangt, dass sie aufhört, eine zu sein. Siehe oben.

**Die Praxis still anwenden, ohne Herkunft und ohne Weg zum Beleg.** Wäre die
einfachste Oberfläche und macht den Wert ununterscheidbar von einem geratenen.
Damit fiele der einzige Unterschied weg, der diese Entscheidung von der durch
ADR 0021 verbotenen trennt.

**Den Schlüssel aus den Kostenpositionen des Vorjahres ableiten**, statt ihn als
eigene Entscheidung zu führen. Naheliegend, weil `kostenposition.umlageschluessel`
bereits existiert. Zwei Gründe dagegen, und beide sind hart: dieselbe Kostenart
kann im Vorjahr mehrere Positionen mit **verschiedenen** Schlüsseln getragen
haben, und daraus ergibt sich keine eindeutige Praxis, sondern nur eine
Mehrdeutigkeit. Und beim ersten Lauf gibt es überhaupt keine Vorjahrespositionen
— gerade dann, wenn die hochgeladene alte Abrechnung die einzige Quelle ist.

**Die Auffälligkeit vom Modell beurteilen lassen.** Widerspricht Regel 3 und
hätte denselben Fehler wie die Katalogvorbelegung, nur schwerer zu durchschauen:
ein Urteil ohne nachvollziehbaren Grund, das aussieht wie eine Prüfung. Die
Liste ist abzählbar und gehört als reine Funktion in den Kern.

## Folgen

2026-09-14: ADR 0021 geht auf Status `ersetzt`. Seine drei unveränderten
Festlegungen gelten über diese Entscheidung weiter; seine Offenen Punkte bleiben
dort stehen, weil sie den Weg dorthin dokumentieren.

2026-09-14: Es wird ein Ort nötig, an dem die bestätigte Praxis je Haus,
Kostenart **und Jahr** lebt. Das Jahr ist Teil des Schlüssels und keine Zugabe:
ohne es ist jede Änderung ein Überschreiben, und dann ist die Tatsache, **dass**
der Schlüssel gewechselt hat, nicht mehr feststellbar. Genau diese Tatsache ist
die rechtlich erhebliche.

2026-09-14: Die Oberfläche muss an jedem vorbelegten Feld Herkunft, Datum und
einen Weg zum Beleg zeigen. Ohne diese Anzeige gilt die Entscheidung nicht — sie
ist die Bedingung und nicht die Ausschmückung.

2026-09-14: Der Katalog behält seine Rolle unverändert. `standardSchluessel` in
`lib/katalog.ts` bleibt Hinweis und wird nicht zur Vorbelegung befördert.

2026-10-02: **Ersetzt durch ADR 0254.** Geändert haben sich zwei Dinge: der
Verteilerschlüssel ist beim Bestätigen einer Rechnung keine Pflichtangabe mehr,
und die alte Abrechnung des Objekts belegt mit Herkunft vor, auch ohne
bestätigte Praxis, gilt aber erst nach der Durchsicht in der Abrechnung. Aus
dem Katalog weiterhin nie, jetzt mit einem Knopf „Unser Vorschlag“. Die übrigen
Festlegungen dieser Entscheidung, auch die Bedingung, dass eine Praxis nie
durch Lesen entsteht, stehen in ADR 0254 weiter; sie ist die geltende Fassung.

2026-10-16: Der Haken bei Auffälligkeit wird kein eigenes Kästchen mehr
(ADR 0384, Punkt 4). Eine auffällige Zeile trägt „prüfen“, und das Übernehmen
der Praxis ist die Bestätigungshandlung. Die Bedingung oben, dass eine Praxis
nie durch das Lesen allein entsteht, bleibt unverändert.

## Offene Punkte

2026-09-14: **Die Liste der Auffälligkeiten ist gesetzt und nicht gemessen.**
Sieben Fälle, hergeleitet aus dem Bestand und aus den vorhandenen
Entscheidungen, aber ohne Zahl darüber, wie oft jeder eintritt. Die Messgröße
steht fest: wird ein Haken häufig, ist die Liste zu weit; wird nie einer fällig,
ist sie zu eng.

2026-09-14: **Ob ein Schlüsselwechsel zu beanstanden ist, bleibt ungeprüft.**
`docs/fachwissen/umlage.md` führt dazu BGH VIII ZR 159/05, Prüfstatus
`ungeprüft`, und die Aussage dort ist enger als der Fall — sie betrifft die
Änderung **wegen Leerstands**. Bis die Grundlage geprüft ist, wird deshalb nicht
beanstandet, sondern gefragt: „Der Schlüssel hat sich gegenüber dem Vorjahr
geändert. Warum?" Eine Frage behauptet nichts und ist auch ohne geprüfte
Grundlage zulässig. Die Antwort wird als Begründung festgehalten.

2026-09-14: **Berührt ADR 0028, die offen ist.** Jene fragt, ob das System
mehrdeutige Kostenarten selbst entscheiden soll, statt den Nutzer zu fragen. Die
bestätigte Praxis ist dafür ein besserer Beleg als jede ausgedachte
Voreinstellung, beantwortet die Frage aber nicht: sie sagt nichts über eine
Kostenart, die zum ersten Mal auftritt.
