# Verteilerschlüssel

Welcher Umlagemaßstab ist für welche Kostenart rechtlich zulässig, welcher
zwingend und welcher ausgeschlossen.

Stand: 14. September 2026. Abschnitt 4 ergänzt und berichtigt am
19. September 2026, siehe die Anmerkung am Ende des Abschnitts. Abschnitte 3,
5.2 und 7 ergänzt und berichtigt am 11. November 2026 (ADR 0487).

**Anwaltlich geprüft: nein.** Kein Paragraphenverweis und kein Aktenzeichen in
dieser Datei ist anwaltlich geprüft. Der Prüfstatus je Zeile sagt allein, wie
diese Datei zu ihrer Aussage gekommen ist.

Diese Datei ist von Hand geschrieben und wird von keiner Prüfung überwacht.
Sie veraltet, sobald sich das Recht ändert, ohne dass jemand es merkt. Zwei
Änderungen der letzten Jahre haben genau das ausgelöst und sind unten
vermerkt.

---

## 1. Prüfstatus

`belegt`, `sekundaer`, `ungeprueft`. Was die drei Werte bedeuten, steht in
`docs/fachwissen/README.md` und gilt seit ADR 0105 für jede Datei hier. Diese
Tabelle stand bis dahin auch an dieser Stelle; eine Begriffsbestimmung an zwei
Orten geht auseinander, ohne dass jemand es merkt.

---

## 2. Normenhierarchie

Prüfreihenfolge im Rechenkern. Der erste Treffer gewinnt.

| Stufe | Norm | Wirkung | Prüfstatus |
|---|---|---|---|
| 1 | HeizkostenV §§ 6 bis 9 | zwingend, geht vertraglichen Regelungen vor (§ 2 HeizkostenV) | `belegt` |
| 2 | CO2KostAufG | zwingend, abweichende Vereinbarungen unwirksam (§ 6 Abs. 1) | `belegt` |
| 3 | § 556a Abs. 1 S. 2 BGB | erfasster Verbrauch oder erfasste Verursachung verdrängt jeden anderen Maßstab | `belegt` |
| 4 | Vereinbarung im Mietvertrag | ausdrücklich oder konkludent, AGB-Kontrolle nach § 307 BGB | `belegt` |
| 5 | § 556a Abs. 3 S. 1 BGB | bei vermietetem Wohnungseigentum: WEG-Maßstab | `belegt` |
| 6 | § 556a Abs. 1 S. 1 BGB | Auffangmaßstab Wohnfläche | `belegt` |

Grundlage darunter: § 535 Abs. 1 S. 3 BGB, der Vermieter trägt die Lasten der
Mietsache. Jede Umlage braucht eine Vereinbarung nach § 556 Abs. 1 BGB.
Abrechnungsfrist zwölf Monate nach § 556 Abs. 3 BGB.

**Wortlaut § 556a BGB, vier Absätze:**

1. Ohne abweichende Vereinbarung nach Wohnfläche. Erfasster Verbrauch oder
   erfasste Verursachung nach einem Maßstab, der dem Unterschied Rechnung
   trägt.
2. Einseitige Umstellung auf Verbrauch oder Verursachung durch Erklärung in
   Textform, nur vor Beginn eines Abrechnungszeitraums.
3. Bei vermietetem Wohnungseigentum ohne abweichende Vereinbarung der WEG-
   Maßstab. Widerspricht dieser billigem Ermessen, gilt Absatz 1.
4. Eine zum Nachteil des Mieters **von Absatz 2** abweichende Vereinbarung ist
   unwirksam. Die Unwirksamkeitsregel betrifft allein das Umstellungsrecht.

Prüfstatus `belegt`, Wortlaut am Gesetzestext gelesen.

---

## 3. Katalog nach § 2 BetrKV

Legende: **Z** zwingend, **E** erlaubt bei Vereinbarung, **U** unzulässig.
Der Regelfall ohne Vereinbarung ist in der Spalte Auffang genannt.

| Nr | Kostenart | Auffang | flaeche | einheiten | personen | verbrauch | Rechtsgrundlage | Prüfstatus |
|---|---|---|---|---|---|---|---|---|
| 1 | Laufende öffentliche Lasten, Grundsteuer | flaeche | E | E | E | U | § 2 Nr. 1 BetrKV, § 556a Abs. 1 S. 1 BGB | `ungeprueft` |
| 2 | Wasserversorgung | flaeche | E | U | E | **Z bei Erfassung** | § 2 Nr. 2 BetrKV, § 556a Abs. 1 S. 2 BGB | `belegt` |
| 3 | Entwässerung | flaeche | E | U | E | E | § 2 Nr. 3 BetrKV | `ungeprueft` |
| 4a-c | Heizung zentral, Brennstoffversorgung, Wärmelieferung | HeizkostenV | **Z Rest** | U | U | **Z 50 bis 70 %** | §§ 6, 7 HeizkostenV | `belegt` |
| 4d | Reinigung und Wartung Etagenheizung, Gaseinzelfeuerstätte | flaeche | E | E | U | U | § 2 Nr. 4d BetrKV | `ungeprueft` |
| 5a-b | Warmwasser zentral, Warmwasserlieferung | HeizkostenV | **Z Rest** | U | U | **Z 50 bis 70 %** | § 8 HeizkostenV | `belegt` |
| 5c | Reinigung und Wartung Warmwassergeräte | flaeche | E | E | U | U | § 2 Nr. 5c BetrKV | `ungeprueft` |
| 6 | Verbundene Heizungs- und Warmwasseranlage | HeizkostenV | **Z Rest** | U | U | **Z** | § 9 HeizkostenV | `belegt` |
| 7 | Aufzug | flaeche | E | E | E | U | § 2 Nr. 7 BetrKV | `belegt` |
| 8a | Straßenreinigung | flaeche | E | E | E | U | § 2 Nr. 8 BetrKV | `ungeprueft` |
| 8b | Müllbeseitigung | flaeche | E | E | E | **Z bei Erfassung** | § 2 Nr. 8 BetrKV, § 556a Abs. 1 S. 2 BGB | `belegt` |
| 9 | Gebäudereinigung, Ungezieferbekämpfung | flaeche | E | E | E | U | § 2 Nr. 9 BetrKV | `ungeprueft` |
| 10 | Gartenpflege | flaeche | E | E | E | U | § 2 Nr. 10 BetrKV | `belegt` |
| 11 | Beleuchtung | flaeche | E | E | E | U | § 2 Nr. 11 BetrKV | `ungeprueft` |
| 12 | Schornsteinreinigung (im Katalog seit ADR 0486 „Schornsteinfegerarbeiten“) | flaeche | E | E | U | U | § 2 Nr. 12 BetrKV | `ungeprueft` |
| 13 | Sach- und Haftpflichtversicherung (im Katalog seit ADR 0486 „Versicherung umlegbar“) | flaeche | E | E | U | U | § 2 Nr. 13 BetrKV | `ungeprueft` |
| 14 | Hauswart | flaeche | E | E | E | U | § 2 Nr. 14 BetrKV, § 1 Abs. 2 BetrKV | `ungeprueft` |
| 15 | Gemeinschaftsantenne, Verteilanlage, Glasfaser | einheiten | U | **Z** | U | U | § 2 Nr. 15 BetrKV, §§ 71, 72 TKG | `belegt` |
| 16 | Wäschepflege | einheiten | U | E | U | E (`verursachung`) | § 2 Nr. 16 BetrKV | `ungeprueft` |
| 17 | Sonstige Betriebskosten | flaeche | E | E | E | E | § 2 Nr. 17 BetrKV | `belegt` |

### Anmerkungen zu einzelnen Positionen

**Nr. 1 Grundsteuer.** Bei gemischt genutzten Objekten ist der Vorwegabzug zu
prüfen, weil der Gewerbeanteil regelmäßig eine höhere Grundsteuer trägt. Siehe
Abschnitt 8.

**Nr. 2 Wasserversorgung.** Sind alle Einheiten bezählert, ist der
Flächenmaßstab unzulässig. Fixkosten wie Grundgebühr und Zählermiete dürfen
mit über den Verbrauch verteilt werden. Grenze ist erheblicher Leerstand, der
zu einer unzumutbaren Mehrbelastung der verbleibenden Mieter mit Fixkosten
führt. Prüfstatus der Leerstandsgrenze: `sekundaer`.

**Nr. 3 Entwässerung.** Folgt in der Regel dem Frischwassermaßstab, weil die
Gebühr daran hängt. Ein Niederschlagswasseranteil wird nach Fläche verteilt.

**Nr. 4 und 5 Heizung und Warmwasser.** Siehe Abschnitt 4. Der Rest außerhalb
des Verbrauchsanteils geht nach Wohn- oder Nutzfläche oder nach umbautem Raum.

**Nr. 4d Wartung Etagenheizung, Gaseinzelfeuerstätte.** Ergänzt am
2026-11-11 (ADR 0487): Versorgt eine Therme nur eine Einheit, betrifft ihre
Wartung nur diese Einheit und wird ihr direkt zugeordnet, nicht nach Fläche über
das Haus verteilt. Haben mehrere Einheiten eigene Thermen mit einem gemeinsamen
Wartungsvertrag, wird unter diesen verteilt. Umlegbar, wenn der Vermieter sie
bezahlt und der Vertrag die Betriebskosten überträgt. Prüfstatus: `ungeprueft`.

**Nr. 7 Aufzug.** Die formularvertragliche Beteiligung des Erdgeschossmieters
an den Aufzugskosten ist auch ohne konkreten Nutzen wirksam. Ausnahme ist ein
Gebäude derselben Wirtschaftseinheit, das keinen Aufzug hat.

**Nr. 8b Müllbeseitigung.** Bei Müllschleuse oder Identchip ist der
Verursachungsmaßstab zwingend. Eine angemessene Mindestmenge darf
berücksichtigt werden. Eine rein fiktive Mindestschüttmenge, die die Umlage
überwiegend vom tatsächlichen Volumen löst, ist unzulässig.

**Nr. 10 Gartenpflege.** Auch Mieter ohne Gartenzugang zahlen mit, solange die
Fläche nicht ausschließlich dem Vermieter oder einem einzelnen Mieter
zugewiesen ist.

**Nr. 12 Schornsteinreinigung.** Ergänzt am 2026-11-11 (ADR 0487): § 2 Nr. 12
BetrKV nennt die Kehrgebühren, „soweit sie nicht bereits als Kosten nach
Nummer 4 Buchstabe a berücksichtigt sind“. Der Schornsteinfeger der
Zentralanlage gehört damit zu deren Kosten und geht nur auf die Einheiten an der
Anlage; der Abgasweg der eigenen Therme einer Einheit betrifft nur diese.
Enthält eine Rechnung beides, ist sie zu teilen. Ob die Feuerstättenschau
umlegbar ist, ist umstritten. Prüfstatus: `ungeprueft`.

**Nr. 14 Hauswart.** Verwaltungs- und Instandsetzungsanteile sind vorab
herauszurechnen, § 1 Abs. 2 BetrKV. Eine Schätzung ist zulässig. Eine
Aufschlüsselung in der Abrechnung selbst ist für die formelle Wirksamkeit
nicht erforderlich. Prüfstatus dazu: `sekundaer`.

**Nr. 15 Antenne, Kabel, Glasfaser.** Siehe Abschnitt 10, dort die
Rechtsänderung zum 01.07.2024.

**Nr. 16 Wäschepflege.** Umlage nur auf die Nutzer. Bei Münz- oder
Zählererfassung nach Nutzung.

**Nr. 17 Sonstige.** Nur umlagefähig, wenn die Position im Mietvertrag
konkret benannt ist. Eine Generalklausel genügt nicht. Beispiel aus der
Rechtsprechung: die Wartung von Rauchwarnmeldern wird von einer Vereinbarung
über Kosten des Betriebs von Brandschutz- und Brandmeldeanlagen erfasst.

---

## 4. Zwingendes Sonderrecht: Heizung und Warmwasser

| Fall | Vorgabe | Rechtsgrundlage | Prüfstatus |
|---|---|---|---|
| Regelfall Heizung | mindestens 50 und höchstens 70 Prozent nach erfasstem Wärmeverbrauch, Rest nach Wohn- oder Nutzfläche oder umbautem Raum | § 7 Abs. 1 S. 1 HeizkostenV | `belegt` |
| Regelfall Warmwasser, Spanne | mindestens 50 und höchstens 70 Prozent nach erfasstem Warmwasserverbrauch | § 8 Abs. 1 HeizkostenV | `belegt` |
| Regelfall Warmwasser, Rest | die übrigen Kosten nach der Wohn- oder Nutzfläche. Der umbaute Raum steht hier nicht zur Wahl, er kommt allein in § 7 vor | § 8 Abs. 1 HeizkostenV | `sekundaer` |
| Bezugsgröße der beiden Prozentsätze | Jeder Prozentsatz bezieht sich auf die Kosten seiner eigenen Anlage. 70 Prozent bei der Heizung und 70 Prozent beim Warmwasser sind nebeneinander zulässig. Die Verordnung begrenzt ihre Summe nicht | § 7 Abs. 1, § 8 Abs. 1, § 9 Abs. 4 HeizkostenV | `sekundaer` |
| Gebäude unterhalb WärmeschutzV 1994, Öl- oder Gasheizung, freiliegende Leitungen überwiegend gedämmt | 70 Prozent nach Verbrauch, zwingend | § 7 Abs. 1 S. 2 HeizkostenV | `belegt` |
| Warmwasser bei verbundener Anlage | Aufteilung der Wärmemenge auf Warmwasser, Wärmemengenzähler erforderlich | § 9 HeizkostenV | `sekundaer` |
| Ausnahmen von der Erfassungspflicht | unter anderem Zweifamilienhaus mit einer vom Vermieter bewohnten Wohnung, Passivhäuser, Räume ohne mögliche Erfassung | § 11 HeizkostenV | `sekundaer` |
| Geräteausfall | Ersatzverfahren, freie Schätzung genügt nicht | § 9a HeizkostenV | `sekundaer` |
| Verstoß gegen die verbrauchsabhängige Abrechnung | Kürzungsrecht des Mieters von 15 Prozent | § 12 Abs. 1 HeizkostenV | `belegt` |
| Fehlende monatliche Verbrauchsinformation bei fernablesbaren Geräten | Kürzungsrecht von 3 Prozent | § 6a, § 12 HeizkostenV | `sekundaer` |
| Änderung des Schlüssels innerhalb der Spanne | nur für künftige Abrechnungszeiträume, Erklärung vor deren Beginn | § 6 Abs. 4 HeizkostenV | `sekundaer` |

Unzulässig sind 100 Prozent Verbrauch, 100 Prozent Fläche und jeder Wert
außerhalb der Spanne, etwa 40 zu 60 oder 80 zu 20.

**Grenzwerte für den Golden Test:** 49, 50, 70, 71. Dazu die Pflicht zu 70 bei
Gebäuden unterhalb WärmeschutzV 1994.

### Zwei Töpfe, zwei Spannen

Beide Vorschriften nennen ihre Bezugsgröße im ersten Halbsatz. § 7 Abs. 1 S. 1
beginnt mit „Von den Kosten des Betriebs der zentralen Heizungsanlage“, § 8
Abs. 1 mit „Von den Kosten des Betriebs der zentralen
Warmwasserversorgungsanlage“. Das sind zwei Kostentöpfe, und in jedem gilt die
Spanne für sich.

Kommen beide Kostenarten aus einer Anlage, teilt § 9 HeizkostenV die
einheitlich entstandenen Kosten zuerst auf: die auf das Warmwasser entfallende
Wärmemenge wird gemessen und herausgerechnet. Erst auf die beiden Anteile
werden die Prozentsätze angewandt, der Wärmeanteil nach § 7 Abs. 1 und der
Warmwasseranteil nach § 8 Abs. 1. Nach der Teilung ist jeder Anteil für sich
die volle Bezugsgröße.

Daraus folgt: 70 Prozent Heizung neben 70 Prozent Warmwasser sind zulässig.
Ein Satz, der die beiden Werte zueinander in Beziehung setzt oder ihre Summe
begrenzt, steht nicht in der Verordnung. → ADR 0127

**Anmerkung zur Ergänzung vom 19.09.2026.** Die vier Zeilen zum Regelfall und
zur Bezugsgröße standen bis dahin als eine einzige Zeile mit beiden Paragraphen
und dem Zusatz „oder umbautem Raum“. Der umbaute Raum gilt für das Warmwasser
nicht. Die Berichtigung und die Zeile zur Bezugsgröße tragen `sekundaer`, weil
der Wortlaut an diesem Tag über Gesetzestextspiegel gelesen worden ist und
`gesetze-im-internet.de` aus der Arbeitsumgebung nicht erreichbar war. Zum
Heben auf `belegt` sind drei Stellen im Original nachzulesen: der erste
Halbsatz von § 7 Abs. 1 S. 1, der erste Halbsatz von § 8 Abs. 1 und § 9 Abs. 4.
Dieselbe zu weit gefasste Aussage steht im Kontext von ADR 0106, und dort
bleibt sie stehen, weil der Kontext einer Entscheidung unveränderlich ist.

---

## 5. Zwingendes Sonderrecht: CO2-Kosten

Rechtsgrundlage ist das Gesetz zur Aufteilung der Kohlendioxidkosten und zur
Aufteilung der Betriebskosten bei Einbau einer mit Gas, Heizöl oder Flüssiggas
beschickten Heizungsanlage, kurz weiterhin CO2KostAufG.

### 5.1 Bestand seit 01.01.2023

| Fall | Vorgabe | Prüfstatus |
|---|---|---|
| Wohngebäude | Zehnstufenmodell nach kg CO2 je m² Wohnfläche und Jahr. Mieteranteil von 100 Prozent unter 12 kg bis 5 Prozent ab 52 kg | `sekundaer` |
| Nichtwohngebäude | hälftige Teilung. Das im Gesetz angekündigte Stufenmodell für Nichtwohngebäude ist bis heute nicht eingeführt | `sekundaer` |
| Gemischte Nutzung | Wohnanteil nach Stufenmodell, Gewerbeanteil hälftig | `sekundaer` |
| Denkmalschutz, Milieuschutz, Anschlusszwang | Vermieteranteil halbiert oder entfällt, Nachweispflicht beim Vermieter, § 9 | `sekundaer` |
| Selbstversorgende Mieter | Erstattungsanspruch, Ausschlussfrist zwölf Monate, Textform, § 6 Abs. 2 | `belegt` |
| Fehlende oder falsche Aufteilung | Kürzungsrecht von 3 Prozent des Heizkostenanteils, § 7 Abs. 4 | `belegt` |

### 5.2 Änderung durch das Gebäudemodernisierungsgesetz

Das GModG vom 23.07.2026, BGBl. 2026 I Nr. 226, in Kraft seit 29.07.2026, hat
das CO2KostAufG um die §§ 5a bis 5d erweitert. **Alle Angaben in diesem
Abschnitt haben den Prüfstatus `sekundaer`**, weil die Primärquelle
automatisierten Zugriff sperrt. Vor jeder Umsetzung im Rechenkern am
Gesetzestext gegenlesen.

| Norm | Inhalt |
|---|---|
| § 5a | Bestandsgebäude mit einer Heizungsanlage nach § 43 GModG. Ab 01.01.2028 trägt der Vermieter die Hälfte der Gasnetzentgelte und die Hälfte der CO2-Kosten, letztere pauschal und abweichend vom Stufenmodell. Ab 01.01.2029 zusätzlich die Hälfte der Kosten für verpflichtend beizumischende klimaneutrale Brennstoffe, begrenzt auf höchstens 30 Prozent des Gesamtverbrauchs |
| § 5a Abs. 4 | Zwölf Monate Schonfrist bei irreparablem Heizungsausfall, wenn zum Zeitpunkt des Ausfalls noch keine Einbaupflicht bestand |
| § 5b | Entsprechende Anwendung auf Neubauten, die bis Ablauf des 31.12.2029 errichtet und erstmals genutzt werden, allerdings nur bei Bauantrag ab dem 13.05.2026 |
| § 5c | Evaluierung der Verteilungswirkung im Jahr 2036 |
| § 5d | Härtefall für Kleinvermieter, siehe unten |
| § 6 Abs. 1 | Umlageverbot erstreckt sich jetzt auch auf Netzentgelte und Pflichtbrennstoffe. Abweichende Vereinbarungen sind unwirksam |
| § 6 Abs. 2 | Erstattungsanspruch der Selbstversorger umfasst drei Kostenarten. Neue Informationspflicht des Vermieters in Textform, bei Abschluss des Mietvertrags und beim Einbau einer Heizungsanlage nach § 43 GModG. Eine Rechtsfolge bei fehlender Information nennt der Wortlaut nicht (berichtigt am 2026-11-11, siehe unten) |

**Berichtigung vom 2026-11-11.** Bis dahin stand in der Zeile zu § 6 Abs. 2:
„Ohne Information drohen rückwirkende Ansprüche.“ Das steht so nicht im
heutigen Gesetzestext. Satz 6 regelt die Hinweispflicht und nennt keine
Rechtsfolge; wie weit sie reicht, ist offen. Gelesen in der Recherche zu
Issue #1651 auf gesetze-im-internet.de (Laufordner des Testlaufs „Objekt
anlegen“, `befunde/recht-heizkosten-direkt.md`), nicht anwaltlich geprüft.
Prüfstatus der berichtigten Aussage: `ungeprueft`. Was die Software daraus
macht, steht in ADR 0487 (nur ein Hinweis an den Vermieter, keine Rechnung).

| Aussage | Prüfstatus |
|---|---|
| Versorgt sich der Mieter selbst mit Wärme oder mit Wärme und Warmwasser, erstattet ihm der Vermieter seinen Anteil an den CO2-Kosten. Der Mieter fordert ihn binnen zwölf Monaten nach der Abrechnung seines Versorgers in Textform an und ermittelt ihn selbst; ist eine Vorauszahlung auf Betriebskosten vereinbart, darf der Vermieter mit der nächsten Betriebskostenabrechnung verrechnen (§ 6 Abs. 2 Sätze 1, 3 und 4 CO2KostAufG) | `ungeprueft` |

**§ 5d Härtefall.** Fünf Bedingungen müssen gleichzeitig erfüllt sein, damit
der Vermieter auf das Stufenmodell zurückfällt:

1. Die Wohnung liegt nicht in einem Gebiet mit Mietpreisbremse oder
   Kappungsgrenzenverordnung
2. Die vereinbarte Miete liegt unter 85 Prozent der ortsüblichen
   Vergleichsmiete
3. Der Vermieter vermietet höchstens sechs Wohnungen
4. Das Gebäude ist in Energieeffizienzklasse G oder H eingestuft
5. Die hälftige Beteiligung wäre unter Würdigung der Mieterinteressen
   unzumutbar

In angespannten Wohnungsmärkten gilt die Regelung nur bei einer Miete unter
70 Prozent der ortsüblichen Vergleichsmiete. Ein selbstbewohntes
Zweifamilienhaus mit gemeinsamer Heizung fällt nach § 5d Abs. 3 ebenfalls
zurück, außer in angespannten Wohnungsmärkten. Wer den Härtefall geltend
machen will, muss den Mieter nach § 5d Abs. 4 in Textform informieren, bei
Vertragsabschluss oder bei erstmaliger Geltendmachung und erneut bei Änderung
der Umstände. Verspätete Information schließt den Härtefall für den laufenden
Abrechnungszeitraum aus.

Bedingung 3 trifft einen erheblichen Teil der Zielgruppe. Der Härtefall ist
damit eine Produktfunktion und keine Randnotiz.

**Stichtage für das Datenmodell:** 13.05.2026, 29.07.2026, 01.01.2028,
01.01.2029, 31.12.2029.

---

## 6. Vermietetes Wohnungseigentum

Seit 01.12.2020 gilt § 556a Abs. 3 BGB, eingefügt durch das
Wohnungseigentumsmodernisierungsgesetz vom 16.10.2020, BGBl. I S. 2187.
Prüfstatus `belegt`.

**Regel.** Ohne abweichende Vereinbarung gilt der für die Verteilung zwischen
den Wohnungseigentümern jeweils geltende Maßstab, in der Regel
Miteigentumsanteile. Der Maßstab ergibt sich aus einer Vereinbarung der
Wohnungseigentümer, einem wirksamen Beschluss oder aus § 16 WEG. Der Zusatz
"jeweils geltend" macht ihn dynamisch: ein späterer Beschluss der Gemeinschaft
wirkt auf das Mietverhältnis durch.

**Folge.** Der Auffangmaßstab bei einer vermieteten Eigentumswohnung ist nicht
Wohnfläche. Die früher übliche Umrechnung von Miteigentumsanteilen in
Quadratmeter ist seit dem 01.12.2020 der falsche Weg, wenn nach
Miteigentumsanteilen verteilt werden soll.

**Drei Bedingungen, die vor der Anwendung zu prüfen sind.**

| Bedingung | Inhalt | Prüfstatus |
|---|---|---|
| keine abweichende ausdrückliche Vereinbarung | Absatz 3 ist subsidiär wie Absatz 1 | `belegt` |
| keine konkludente Vereinbarung | Eine jahrelange einvernehmliche Abrechnung nach Wohnfläche, die der Mieter widerspruchslos bezahlt hat, kann eine stillschweigende Vereinbarung begründen und Absatz 3 sperren | `sekundaer` für § 556a Abs. 3, `belegt` für die Konstruktion als solche |
| billiges Ermessen | Widerspricht der WEG-Maßstab billigem Ermessen, gilt Absatz 1. Maßstab ist das Verhältnis von Vermieter und Mieter, nicht das Innenverhältnis der Eigentümer. Darlegungs- und Beweislast beim Mieter | `belegt` für den Wortlaut, `ungeprueft` für die Schwelle |

**Abgrenzung.** § 556a Abs. 3 gilt nur in der Wohnraummiete, nicht für
Gewerberaummietverträge.

**Offen.** Die Schwelle für billiges Ermessen ist höchstrichterlich nicht
geklärt. Die Praxis orientiert sich an einer Abweichung von zehn Prozent
zwischen MEA-Anteil und Flächenanteil. Das System darf daraus keine
automatische Umschaltung ableiten. Richtig ist eine Warnung an den Vermieter
ab einer parametrierbaren Abweichung.

**Weiterhin gilt.** Die Einzelabrechnung der WEG ist nicht die
Mieterabrechnung. Auch wenn der Maßstab derselbe ist, liegt dazwischen die
Prüfung der Umlagefähigkeit jeder Position nach BetrKV. § 556a Abs. 3
vereinfacht den Schlüssel, nicht die Übersetzung.

---

## 7. Leerstand

| Aussage | Prüfstatus |
|---|---|
| Im Anwendungsbereich des § 556a Abs. 1 S. 1 BGB rechnet der Vermieter alle Betriebskosten nach der Gesamtwohnfläche des Gebäudes ab. Ein Anspruch darauf, leerstehende Wohnungen aus der Umlegung auszuklammern, besteht grundsätzlich nicht | `belegt` |
| Das gilt auch für verbrauchsabhängige Betriebskosten, die mangels Erfassung nach der Wohnfläche abgerechnet werden | `belegt` |
| Eine Abänderung des vereinbarten Flächenschlüssels wegen Leerstands kommt nur unter den Voraussetzungen einer Störung der Geschäftsgrundlage nach § 313 BGB in Betracht | `belegt` |

**Rechenregel.** Der Nenner ist die Gesamtwohnfläche, auch bei Leerstand. Die
Differenz bleibt beim Vermieter und wird nicht auf die verbleibenden Mieter
verteilt. Eindeutiger Golden-Test-Fall.

**Ergänzung vom 2026-11-11: bei den Kosten der Zentralanlage ist der Nenner die
Fläche der versorgten Einheiten.** Die HeizkostenV verteilt auf die „Nutzer der
mit Wärme oder Warmwasser versorgten Räume“ (§ 1 Abs. 1, § 6 Abs. 1, § 9 Abs. 2
Satz 5 Nr. 2 HeizkostenV). Eine Einheit, die nicht an der Zentralheizung hängt,
zählt dort nicht mit, und die angeschlossenen tragen die Kosten allein. Eine
leere, aber angeschlossene Einheit bleibt im Nenner; ihren Anteil trägt der
Vermieter wie oben. Kommt das Warmwasser einer Einheit zentral und die Heizung
nicht, gibt es zwei Gesamtflächen. Der Satz „Der Nenner ist die
Gesamtwohnfläche“ gilt also für jede Kostenart außer denen der Zentralanlage.
Aus der Recherche vom 2026-11-11 zu Issue #1651 (Laufordner des Testlaufs
„Objekt anlegen“, `befunde/recht-heizkosten-teilanschluss.md`): der Wortlaut ist
dort gelesen, die Folgerung für diesen Fall ist eine Auslegung ohne Urteil.
Prüfstatus: `ungeprueft`. Umgesetzt in ADR 0487.

---

### Garagen als eigene Einheit

Keine Rechtsaussage, sondern eine Produktentscheidung (ADR 0346, 2026-10-12):
eine Einheit mit der Nutzung `garage` entsteht aus einem eigenen
Garagenvertrag und nimmt an **keiner** Verteilung teil, bei keinem Schlüssel.
Ihre Betriebskosten sind eine Pauschale ohne Abrechnung. Anders als eine leere
Wohnung ist sie also nicht Teil des Nenners. Ob und wann ein Garagenmieter an
den Kosten des Hauses zu beteiligen ist, ist nicht geprüft (Issue #992).

---

## 8. Vorwegabzug bei gemischt genutzten Objekten

| Aussage | Prüfstatus |
|---|---|
| Ein Vorwegabzug der auf Gewerbeflächen entfallenden Kosten ist nur erforderlich, wenn die gewerbliche Nutzung zu einer ins Gewicht fallenden Mehrbelastung der Wohnraummieter führt | `belegt` |
| Die Darlegungs- und Beweislast trägt der Mieter | `belegt` |
| Das gilt auch dann, wenn der gewerblich genutzte Flächenanteil überwiegt | `belegt` |
| Die Instanzgerichte setzen die Erheblichkeitsschwelle zwischen drei und fünfzehn Prozent an | `sekundaer` |
| Ein Vorwegabzug kommt nur bei flächenbezogenen Positionen in Betracht. Bei Verbrauchs- oder Verursachungsmaßstab bleiben die Mehrkosten schon durch den Schlüssel beim Verursacher | `sekundaer` |
| Ein unterlassener Vorwegabzug ist ein materieller Fehler und bleibt korrigierbar. Ein vorgenommener, aber in der Abrechnung nicht ausgewiesener Vorwegabzug ist ein formeller Fehler | `sekundaer` |

### Wie die Höhe ermittelt wird

Die Wege stehen **nicht** zur freien Wahl. Sie haben eine Rangfolge, und die
Aufteilung nach Fläche ist der Rückfall und nicht der Normalfall.

| Weg | Wann | Prüfstatus |
|---|---|---|
| Getrennte Erfassung — das Gewerbe hat eine eigene Rechnung | wo möglich, **vorrangig** | `sekundaer` |
| Zwischenzähler, Differenzmethode: der gemessene Verbrauch wird vom Hauptzähler abgezogen | bei verbrauchsabhängigen Kosten | `sekundaer` |
| Angabe eines Dritten, etwa die Aufteilung des Versicherers | wo der Dritte sie liefert | `sekundaer` |
| Aufteilung nach Fläche oder umbautem Raum | **nur wenn getrennte Erfassung unmöglich ist** | `sekundaer` |

| Aussage | Prüfstatus |
|---|---|
| In der Abrechnung genügt die Angabe des umlegbaren Kostenanteils; die Rechenschritte müssen nicht offengelegt werden | `sekundaer` |
| Der Mieter kann die Belege einsehen und Einzelheiten verlangen | `sekundaer` |

Recherchiert am 2026-09-21 für ADR 0148, **nicht anwaltlich geprüft**. Die
Rangfolge ist der Grund, aus dem die Software den Abzug nicht selbst nach
Fläche rechnet: sie böte damit als einzigen Weg den an, der zuletzt kommt.

---

## 9. Änderung des Schlüssels

| Fall | Zulässig | Rechtsgrundlage | Prüfstatus |
|---|---|---|---|
| von `flaeche` auf `verbrauch` oder `verursachung` | ja, einseitig, Textform, vor Beginn des Abrechnungszeitraums | § 556a Abs. 2 BGB | `belegt` |
| von `verbrauch` zurück auf `flaeche` | nein, nur einvernehmlich | § 556a Abs. 2 BGB | `sekundaer` |
| von `flaeche` auf `personen` | nein, Absatz 2 erfasst nur Verbrauch und Verursachung, und zwar erfasste | § 556a Abs. 2 BGB | `sekundaer` |
| innerhalb der HeizkostenV-Spanne | ja, für künftige Abrechnungszeiträume | § 6 Abs. 4 HeizkostenV | `sekundaer` |
| mitten im Abrechnungszeitraum | nein, in keinem Fall | § 556a Abs. 2 S. 2 BGB | `belegt` |
| wegen Leerstands | nein, außer unter § 313 BGB | § 313 BGB | `belegt` |

Ein vertraglicher Änderungsvorbehalt zugunsten des Vermieters unterliegt der
AGB-Kontrolle und verlangt einen sachlichen Grund. Prüfstatus `ungeprueft`.

---

## 10. Nicht umlagefähig, unabhängig vom Schlüssel

| Position | Grund | Prüfstatus |
|---|---|---|
| Verwaltungskosten, auch die Erstellung der Abrechnung durch den Verwalter | § 1 Abs. 2 Nr. 1 BetrKV | `belegt` |
| Instandhaltung und Instandsetzung, Reparaturen | § 1 Abs. 2 Nr. 2 BetrKV | `sekundaer` |
| Anschaffungs- und Erstausstattungskosten | keine laufenden Kosten | `sekundaer` |
| Miete für Rauchwarnmelder | den Erwerbskosten gleichzusetzen, abweichende Vereinbarungen unwirksam | `belegt` |
| Kosten leerstehender Einheiten | Vermietungsrisiko beim Vermieter | `belegt` |
| Kontoführung, Mietausfallwagnis, Rechtsverfolgung | keine Betriebskosten | `ungeprueft` |
| Laufende Kabelgebühren und Grundgebühren für Breitbandanschlüsse ab 01.07.2024 | Wegfall des Nebenkostenprivilegs | `belegt` |

### Zwei Abgrenzungen, die in der Belegverarbeitung greifen

**Rauchwarnmelder.** Die Wartung ist als sonstige Betriebskosten nach
§ 2 Nr. 17 BetrKV umlagefähig, sofern im Mietvertrag konkret benannt. Die
Miete der Geräte ist es nicht. Eine Belegposition "Miete und Wartung
Rauchmelder" als Summe ist ohne Aufteilung insgesamt nicht verwertbar und
gehört auf `klaerung_erforderlich`.

**Abrechnungsdienst.** Kosten des Messdienstleisters für Erfassung, Ablesung,
Eichung und Abrechnung der Heizkosten sind nach § 7 Abs. 2 HeizkostenV
umlagefähig. Kosten der WEG-Hausgeldabrechnung durch den Verwalter sind
Verwaltungskosten und nicht umlagefähig. Die beiden sehen auf Belegen ähnlich
aus und sind es rechtlich nicht.

### Antenne, Kabel, Glasfaser seit 01.07.2024

| Aussage | Prüfstatus |
|---|---|
| Nach § 2 Nr. 15a BetrKV sind seit 01.07.2024 nur noch die Kosten des Betriebsstroms und die Kosten der regelmäßigen Prüfung der Betriebsbereitschaft einschließlich Einstellung durch eine Fachkraft umlagefähig | `sekundaer` |
| Nutzungsentgelte für fremde Antennenanlagen und urheberrechtliche Kabelweitersendungsgebühren dürfen nicht mehr angesetzt werden | `sekundaer` |
| Für das Abrechnungsjahr 2024 war eine anteilige Umlage nur für den Zeitraum bis 30.06.2024 zulässig. Ab dem Abrechnungsjahr 2025 entfällt sie vollständig | `sekundaer` |
| § 2 Satz 1 Nr. 15c BetrKV eröffnet die Umlage eines Glasfaserbereitstellungsentgelts nach § 72 TKG. Voraussetzung ist eine Umlagevereinbarung | `sekundaer` |
| Das Entgelt kann für eine Glasfasernetzinfrastruktur erhoben werden, die vom 02.12.2021 bis 31.12.2027 errichtet wird | `sekundaer` |
| Obergrenze 60 Euro pro Jahr | `sekundaer` |
| Dauer der Umlage | **widersprüchlich belegt.** Eine Quelle nennt drei Jahre, andere fünf mit Verlängerungsmöglichkeit. An § 72 Abs. 2 und Abs. 7 TKG im Wortlaut zu klären |

**Maschinelle Regel.** Eine Kabelposition mit Leistungszeitraum nach dem
30.06.2024 ist nicht umlagefähig, unabhängig vom Mietvertrag. Das ist eine
reine Datumsprüfung und gehört in die Belegverarbeitung.

---

## 11. Entscheidungen

Alle in dieser Recherche an einer Rechtsprechungsdatenbank oder im Volltext
belegt, Stand 14.09.2026. Anwaltlich geprüft: nein.

| Datum | Aktenzeichen | Gegenstand |
|---|---|---|
| 26.05.2004 | VIII ZR 135/03 | Gartenpflege, generalisierender Maßstab |
| 08.03.2006 | VIII ZR 78/05 | Vorwegabzug nur bei ins Gewicht fallender Mehrbelastung |
| 31.05.2006 | VIII ZR 159/05 | Leerstandsrisiko beim Vermieter, Nenner bleibt Gesamtwohnfläche |
| 20.09.2006 | VIII ZR 103/06 | Aufzugskosten auch für Erdgeschossmieter |
| 25.10.2006 | VIII ZR 251/05 | Beweislast für den Vorwegabzug beim Mieter |
| 31.10.2007 | VIII ZR 261/06 | vereinbarte Wohnfläche bei Abweichung bis zehn Prozent, **aufgegeben** |
| 06.10.2010 | VIII ZR 183/09 | verursachungsunabhängige Kostenbestandteile in gewissem Umfang zulässig |
| 11.08.2010 | VIII ZR 45/10 | keine Beweislastumkehr bei überwiegendem Gewerbeanteil |
| 06.04.2016 | VIII ZR 78/15 | angemessene Mindestmenge bei der Müllbeseitigung zulässig |
| 30.05.2018 | VIII ZR 220/17 | tatsächliche Wohnfläche maßgeblich, Aufgabe von VIII ZR 261/06 |
| 11.05.2022 | VIII ZR 379/20 | Miete für Rauchwarnmelder nicht umlagefähig |
| 05.10.2022 | VIII ZR 117/21 | Wartung von Rauchwarnmeldern als sonstige Betriebskosten umlegbar |

Einfach belegt und noch zu prüfen: BGH 27.06.2007, VIII ZR 202/06, zur
Verteilung nach Zahl der Wohneinheiten bei Leistungen mit flächenunabhängigem
Nutzen. Fundstelle stammt aus einer Sekundärquelle.

---

## 12. Offene Punkte

| Punkt | Wer klärt |
|---|---|
| Schwelle für billiges Ermessen nach § 556a Abs. 3 S. 2 BGB | ungeklärt in der Rechtsprechung, im Produkt als parametrierbare Warnung abbilden |
| Wortlaut der §§ 5a bis 5d CO2KostAufG | am Gesetzestext gegenlesen, bevor Rechenregeln daraus werden |
| Dauer der Umlage des Glasfaserbereitstellungsentgelts | § 72 Abs. 2 und Abs. 7 TKG im Wortlaut |
| Alle Zeilen mit Prüfstatus `ungeprueft` | am Gesetzestext gegenlesen |
| Anwaltliche Prüfung sämtlicher Paragraphenverweise | Sperre vor echten Kundendaten, gemeinsam mit `umlage.md` und dem Katalog in der Datenbank |
| Zwei Maßstäbe dieser Datei fehlen im Schema: erfasste Verursachung und umbauter Raum | keine Rechtsfrage mehr: das Produkt bildet sie bewusst nicht ab, weil der Bestand keinen Fall enthält. ADR 0426, ersetzt ADR 0106 |
| Wortlaut von § 7 Abs. 1 S. 1, § 8 Abs. 1 und § 9 Abs. 4 HeizkostenV | im Original nachlesen, dann Abschnitt 4 von `sekundaer` auf `belegt` heben. → ADR 0127 |

Die Rundungsdifferenz stand hier bis zur Aufnahme als offener Punkt, mit
Verweis auf ADR 0011. Sie ist keiner: ADR 0011 ist seit ADR 0025 `ersetzt`,
und dort ist entschieden, dass der Vermieter sie trägt. `verteile()` ist
nicht blockiert.

---

## 13. Abgleich mit dem Katalog in der Datenbank

Diese Datei beschreibt Schlüssel, `umlage.md` beschreibt Umlagefähigkeit, der
Katalog in der Datenbank führt beides als Daten. Ein maschineller Abgleich
zwischen den drei Ständen existiert nicht. ADR 0015 benennt das Fehlen bereits
als Lücke. Mit dieser Datei wächst die Zahl der abzugleichenden Quellen von
zwei auf drei.
