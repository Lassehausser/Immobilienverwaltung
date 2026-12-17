# Anschriften lesen und vergleichen

Stand 2026-09-30, mit ADR 0228. Abschnitt 1 stand bis dahin als Abschnitt 1
in `wohnung-wiedererkennen.md` (Stand 2026-09-28, ADR 0213, fortgeschrieben
mit ADR 0223) und ist hierher gezogen, weil die Regel seit ADR 0228 für jede
Anschrift in der Anwendung gilt: Vertrag, Mieterhöhungsschreiben, Rechnung und
die Warnung beim Anlegen eines Objekts. Nichts hiervon ist anwaltlich geprüft,
und nichts hiervon ist Recht: die Datei beschreibt, wie Anschriften in
Mietverträgen, Schreiben und Rechnungen geschrieben und gelesen werden.

**Grundlage** jeder Zeile ist der verbreitete Sprachgebrauch in Mietverträgen
und Straßenverzeichnissen, **Prüfstatus** `ungeprueft`, **Datum** 2026-09-30.
Gemessen ist noch nichts: kein Straßenverzeichnis ausgezählt, kein Bestand an
Anschriften durchgesehen. Die Schwellen sind gesetzt (ADR 0213, Punkt 6, und
ADR 0228, Offene Punkte).

Die Entscheidung, **wie** das System diese Regeln benutzt, steht in ADR 0213
und ADR 0228. Der Code steht an einer Stelle, `lib/anschrift.ts`; der Abstand
und die Staffel der Lesefehler in `lib/lesefehler.ts`.

**Die wichtigste Regel steht vor allen Tabellen:** Was diese Datei nicht kennt,
führt zu keinem Treffer. Und umgekehrt: was sie nicht sicher trennt, ist nicht
fremd. Eine Lücke kostet einen verpassten Vorschlag oder eine Aufgabe, eine
falsche Gleichsetzung einen falschen Treffer, ein falsches „fremd“ ein still
abgelegtes Dokument.

---

## 1. Straßenname und Hausnummer

### 1.1 Zerlegung

Ein Straßenname besteht aus einem **Namensteil** und einer **Endung**:
„Brakonistraße", „Brakoni Straße" und „Brakoni-Straße" sind alle „brakoni" und
„strasse". Vor dem Zerlegen: Kleinbuchstaben, ä/ö/ü zu ae/oe/ue, ß zu ss,
Leerzeichen und Bindestriche im Namen entfernt.

**Zwei Vergleichsformen** (seit ADR 0364). Verglichen wird in der ersten;
was dort nicht gleich ist, in der zweiten noch einmal:

| Form | Umformung | „Löwenwiesen“ | „Loewenwiesen“ | „Lowenwiesen“ | Wofür |
|---|---|---|---|---|---|
| Grundform | klein, ä/ö/ü zu ae/oe/ue, ß zu ss, Leerzeichen und Bindestriche weg | loewenwiesen | loewenwiesen | lowenwiesen | Zerlegung, Endungen, die Sperre und die Unterscheidungsnummer beim Anlegen (ADR 0147, ADR 0177) |
| ohne Umlautpunkte | aus der Grundform ae zu a, oe zu o, ue zu u | lowenwiesen | lowenwiesen | lowenwiesen | ob zwei Namen gleich sind, und die Lesefehler im Namensteil und im Ort (1.5, 1.7) |

Zwei Namen, die in der zweiten Form gleich sind, gelten als buchstabengleich,
mit und ohne Endung, und das kostet keinen Lesefehler: die Punkte eines
Umlauts verliert ein Textmarker, ein schlechter Scan oder ein Textmodell
zuerst (Lasse, 2026-10-14). „Ungefähr“ ist der Vorschlag trotzdem, wie bei
jeder Abweichung vom Buchstaben (ADR 0364, Punkt 4), und der Satz sagt „Straße
bis auf die Punkte eines Umlauts gleich“. Ein „ue“, das kein Umlaut ist
(„Feuerweg“), wird auf beiden Seiten gleich verkürzt und bleibt gleich.

Abgetrennt wird **genau eine** Endung, **nur am Ende**, die längste passende
zuerst. Ein Name, der zufällig auf eine Endung ausgeht („Scharnhorst" auf
„horst"), wird auf beiden Seiten gleich zerlegt und ist damit harmlos.

Die Abkürzungen „Str." und „Pl." werden am Ende ausgeschrieben. **Vorn** nur,
wenn „des" oder „der" folgt („Str. des 17. Juni" ist „Straße des 17. Juni",
„Pl. der Republik" ist „Platz der Republik"); sonst wäre „Str" am Anfang ein
Namensteil.

### 1.2 Bekannte Endungen

**Häufig**, hier dürfen Lesefehler auf die Endung zurückgeführt werden
(ADR 0213, Punkt 1):

| Endung | Schreibweisen | Anmerkung |
|---|---|---|
| strasse | Straße, Strasse, Str., Str | **Nicht „St."**, das ist „Sankt" |
| weg | Weg | |
| gasse | Gasse | Gässchen, Gässle sind eigene Endungen |
| platz | Platz, Pl., Pl | **Nicht „Plz."**, das ist die Postleitzahl |
| allee | Allee | |
| ring | Ring | |
| damm | Damm | |
| ufer | Ufer | |
| chaussee | Chaussee, Chaussée | |
| pfad | Pfad | |
| steig | Steig | |
| steg | Steg | |
| stieg | Stieg | norddeutsch |
| markt | Markt | |
| hof | Hof | oft Namensteil (Bahnhof) |
| berg | Berg | oft Namensteil |
| graben | Graben | |
| kamp | Kamp | norddeutsch |
| twiete | Twiete | norddeutsch |
| wall | Wall | |
| promenade | Promenade, Prom. | |
| bruecke | Brücke, Bruecke | |
| gang | Gang | |
| winkel | Winkel | |

**Weitere**, bekannt und damit als richtig gelesen geltend, aber kein Ziel für
eine Rückführung: stiege, feld, garten, heide, hain, hang, hoehe, kai, koppel,
leite, park, redder, reihe, siedlung, stich, strang, terrasse, tor, trift,
weide, wiese, zeile, anger, aue, bogen, busch, eck, ecke, esplanade, grund,
halde, horst, kehre, kreuz, moor, rain, rampe, ried, schanze, schlag, tal,
wende, blick, deich, siel, fleet, loh, lohe, holz, boulevard, passage, treppe,
weiher.

### 1.3 Endungen, die sich ähnlich sehen

Diese Paare liegen höchstens zwei Buchstaben auseinander. Sie sind der Grund,
warum eine **bekannte** Endung als richtig gelesen gilt: „Fährweg" und
„Fährsteg" sind zwei Straßen.

Unter den häufigen: steg/stieg, steg/steig, steig/stieg (je 1); damm/kamp,
ring/gang, weg/berg, weg/steg (je 2).

Mit den weiteren kommen 48 Paare dazu, darunter eck/ecke, gang/hang,
hain/rain, heide/weide (je 1), markt/park, reihe/zeile, hof/tor (je 2).

Gerechnet mit dem Maß aus 1.5, über alle 77 Endungen.

### 1.4 Formen, die nicht zerlegt werden

Sie werden nur **buchstabengleich** verglichen, nach der Umformung aus 1.1:

| Form | Beispiele | Warum |
|---|---|---|
| Vorwort und Endungswort | Am Markt, Im Winkel, Auf dem Berg, Zum Steg | Der Namensteil wäre „am" oder „im". Zwei Fehler darin sind der ganze Teil |
| Vorwort und Name | An der Alster, Unter den Linden, Zur Mühle | Keine Endung |
| Endung vorn | Straße des 17. Juni, Platz der Republik | Keine Endung am Ende; „Str. des 17. Juni" wird vorn ausgeschrieben (1.1) |
| Zahl im Namen | Straße 12, Weg 3, P 7 | Eine Zahl ist nie ein Lesefehlerkandidat |
| Sankt | St.-Max-Straße | „St." gegen „Sankt" ist eine eigene Frage |
| abgekürzter Vorname | K.-Marx-Str. gegen Karl-Marx-Str. | Nicht gleich, und das ist richtig |

### 1.5 Wie Lesefehler gezählt werden

Je ein Fehler: ein Buchstabe zu viel, einer zu wenig, einer falsch, **zwei
benachbarte vertauscht**. Das letzte ist nicht beliebig: „brakoni" gegen
„barkomi" sind so gezählt zwei Fehler, ohne Vertauschung drei.

Gezählt wird in der zweiten Vergleichsform (1.1): ein fehlender Umlautpunkt
ist kein Fehler. „Kahlarweg“ gegen „Kählerweg“ ist ein Fehler („kahlar“ gegen
„kahler“), nicht zwei.

Erlaubt im Namensteil, gemessen am kürzeren der beiden:

| Länge | Fehler |
|---|---|
| bis 3 Buchstaben | keiner |
| 4 bis 6 | einer |
| ab 7 | zwei |

An 74 verbreiteten Namensteilen gerechnet: bei fester Schwelle zwei fallen 37
Paare zusammen, darunter ost/west. Mit der Staffel bleiben fünf: berg/burg,
bach/buch, eichen/eschen, heide/heine, kirchen/lerchen.

### 1.6 Hausnummer

Die Hausnummer muss **genau** gleich sein, nach dem Entfernen von Leerzeichen,
ohne Rücksicht auf Groß- und Kleinschreibung, jeder Strich als Bindestrich:
„14 a“ ist „14a“, „14–16“ ist „14-16“. 14 ist nicht 14a und nicht 41. Ein
Lesefehler in der Hausnummer ist kein Fehler im selben Haus, sondern ein
anderes Haus. Ein Bereich („12-14“) ist nicht „12“: die Anschrift ist dann
unklar, nicht passend (ADR 0228, Offene Punkte).

**Im freien Text einer Rechnung** (ADR 0065, 0228) hat eine Hausnummer
höchstens drei Ziffern, ein Bereich hat sie auf beiden Seiten: „14 - 70000“
ist die Nummer 14 und danach eine Postleitzahl, nicht ein Bereich, und
„2021-05“ ist keine Nummer. „14ab“ ist keine 14, „14a“ und „14 a“ sind 14a.

### 1.7 Ort

Der Ort wird wie der Namensteil verglichen: Umformung aus 1.1, beide
Vergleichsformen, dann die Staffel aus 1.5. „Stuttgrat“ ist Stuttgart, „Kiel“ ist nicht „Köln“.

Ein Ort mit Stadtteil („Stuttgart-Degerloch“ gegen „Stuttgart“) ist für die
Staffel zu weit. Seit ADR 0223 entschieden bei ihm Straße und Hausnummer
allein; seit ADR 0228 war er ein Fall von „abweichend“ (Abschnitt 2).
**Seit ADR 0390 (2026-10-16)** ist dieselbe Stadt mit oder ohne Stadtteil
bei gleicher oder fehlender Postleitzahl nicht abweichend, an jeder Stelle
und ohne Hinweis (`dieselbeStadt`: der Teil vor dem ersten Strich, Zeichen
für Zeichen gleich). Sie zählt aber nicht als „bestätigt“ und trennt zwei
gleichnamige Häuser nicht. Weicht die Postleitzahl ab, bleibt der Ort, wie er
ist. Jeder andere abweichende Ort bleibt „abweichend“. Eine Liste der
Stadtteile gibt es nicht.

---

## 2. Postleitzahl und Ort

**Straße und Hausnummer entscheiden, Postleitzahl und Ort bestätigen nur.**
Festgelegt von Lasse am 2026-09-30 (ADR 0228, Festlegung 3). Verglichen wird
nur, was beide Seiten tragen: die Postleitzahl genau, der Ort nach 1.7.

| Ausgang | Wann | Folge |
|---|---|---|
| bestätigt | mindestens eines verglichen und gleich, keines abweichend | passt, sonst nichts zu sagen |
| abweichend | genau eines abweichend, das andere gleich oder nicht da | passt; die Abweichung steht in `plz_abweichend` oder `ort_abweichend` und im Satz |
| anderer Ort | beide verglichen, beide abweichend | passt nicht |
| nicht gelesen | keines zu vergleichen | passt; Straße und Hausnummer entscheiden allein |

Zwei Objekte mit gleicher Straße und Hausnummer — dieselbe Hauptstraße 5 in
zwei Orten — trennen Postleitzahl und Ort: bleiben nach Straße und Hausnummer
mehrere, zählen nur die bestätigten. **Nur diese:** zwischen verschiedenen
Straßen entscheiden Postleitzahl und Ort nie, auch nicht im freien Text einer
Rechnung, wo mehrere Anschriften stehen (Empfänger, Absender, die Zeile mit
dem Objekt) und der Empfängerblock die Postleitzahl fast immer trägt. Passen
zwei verschiedene Anschriften, ist es kein Vorschlag, und ein genauer Treffer
sticht einen ungefähren. Vorderhaus und Hinterhaus an derselben Anschrift
(ADR 0147) trennt nichts davon; dort gibt es keinen Treffer.

**Eine fünfstellige Zahl im Rechnungstext** gilt nur als Postleitzahl dieser
Anschrift, wenn sie unmittelbar hinter der Hausnummer steht („Lindenstr. 14,
70000 Musterstadt“, auch mit einem Strich dazwischen), und dann folgt ein
Wort als Ort. Steht sie später („Kundennummer 12345 Rechnung“, „Auftrag Nr
44711 Wartung“), darf sie bestätigen, aber die Anschrift nicht verwerfen.

**„Ungefähr“** hat zwei Bedeutungen. An der Oberfläche, im Vorschlag für den
Vermieter, meint es nur die Straße: sie ist nicht buchstabengleich, sondern
bis auf Lesefehler erkannt (ADR 0213), und die Oberfläche sagt dazu „Die Straße
ist nur fast gleich“. Innen, für die Rangfolge unter mehreren Treffern, gilt
auch als ungefähr, wenn Postleitzahl oder Ort nicht Zeichen für Zeichen
stimmen. Was bei Postleitzahl und Ort abweicht, steht an der Oberfläche in
`plz_abweichend`, `ort_abweichend` und im Satz.

---

## 3. Drei Stufen

| Stufe | Wann | Was die Anwendung tut |
|---|---|---|
| **passt** | Straße gleich nach Abschnitt 1, Hausnummer genau, Postleitzahl und Ort nicht beide abweichend | Vorschlag, Vorbelegung oder Warnung; bei Lesefehlern in der Straße als ungefähr, eine Abweichung von Postleitzahl oder Ort nennt der Satz |
| **unklar** | weder passt noch fremd | eine Aufgabe für den Vermieter |
| **fremd** | der Straßenname passt auch mit doppelt so vielen Lesefehlern zu keiner Straße | „gehört zu keinem Ihrer Objekte“ |

**Fremd** nach ADR 0228, Festlegung 2: Hausnummer, Endung, Postleitzahl und
Ort zählen nicht. Gegenübergestellt werden die Namensteile ohne Endung; wo
keine Endung abtrennbar ist, die ganze Form und das, was nach dem Abschneiden
einer falsch gelesenen häufigen Endung bleibt. Erlaubt ist das Doppelte der
Staffel aus 1.5, **mindestens zwei Lesefehler**: bis drei Buchstaben erlaubt
die Staffel keinen, und „ost“ und „west“ liegen zwei auseinander (gesetzt am
2026-09-30, nicht von Lasse entschieden). Im Zweifel nicht fremd. Ohne
lesbare Straße, ohne Objekte oder neben einem Objekt ohne Straße ist nichts
fremd.

Im Zweifel heißt hier, dass jede dieser Lesarten zählt, auf beiden Seiten:

- **Eine Ziffer statt eines Buchstabens**, wie die Texterkennung sie
  verwechselt: „L1ndenstraße“, „5chulstraße“, „R0senweg“ (0, 1, 2, 5, 6 und 8
  als o, l, z, s, g und b).
- **Ein Zusatz im Straßenfeld**, mit Klammer, Komma oder Schrägstrich:
  „Lindenstraße (Vorderhaus)“, „Lindenstraße Hinterhaus“, „Lindenstraße,
  Musterstadt“, „Lindenstraße/Gartenweg“ — das erste und die ersten beiden
  Wörter des Feldes.
- **Die Hausnummer im Feld**, vor oder hinter der Straße: „14 Lindenstraße“,
  „Lindenstraße 14“.
- **Ein Bruchstück ohne Namensteil** ist unlesbar, und dann ist nichts
  fremd: eine bloße Endung („Str.“, „Weg“), eine Zahl („14“) oder weniger als
  fünf Buchstaben im Feld. Fünf ist gesetzt, nicht gemessen (ADR 0228,
  Offene Punkte).

Bleiben zwei Fälle fremd, obwohl ein Haus gemeint sein kann: „17.-Juni-Straße“
neben „Straße des 17. Juni“, und bei einem Eckhaus („Lindenstraße/Gartenweg“)
die zweite der beiden Straßen. Beide sind offen. Umgekehrt ist eine Straße mit
demselben ersten Wort nie fremd, nur unklar („Am Bahnhof“ neben „Am Markt“):
das erste Wort des Feldes zählt als Form.

| Länge des kürzeren Namens | passt | fremd erst ab |
|---|---|---|
| bis 3 Buchstaben | 0 Lesefehler | 3 |
| 4 bis 6 | 1 | 3 |
| ab 7 | 2 | 5 |

---

## 4. Beispiele

Erfunden (ADR 0018). Das Objekt ist jeweils „Lindenstraße 21, 70000
Musterstadt“, wo nichts anderes steht.

| Gelesen | Stufe | Warum |
|---|---|---|
| Lindenstr. 21 / Linden-Straße 21 / Lindenstrasse 21 | passt | dieselbe Schreibweise nach 1.1 |
| Lindnstraße 21 | passt, ungefähr | ein Lesefehler im Namensteil |
| Lindenstraße 21, 70009 Musterstadt | passt, mit Satz | die Postleitzahl weicht ab, der Ort stimmt; nicht „ungefähr“, die Straße ist gleich |
| Lindenstraße 21, Musterstadt-Nord | passt | dieselbe Stadt mit Stadtteil, keine Postleitzahl: nicht abweichend, nicht bestätigt, kein Hinweis (ADR 0390); nicht „ungefähr“ |
| Lindenstraße 21, ohne Postleitzahl und Ort | passt | Straße und Hausnummer entscheiden |
| Lindenstraße 21, 99999 Anderswo | unklar | ein anderer Ort |
| Lindenstraße 12 / 21a / 22 / 21-23 | unklar | die Hausnummer ist eine andere |
| Lindenweg 21 | unklar | eine andere Endung, derselbe Name |
| Grünlesweisen 21 neben Grünleswiesen 21 | unklar | ohne Endung nur buchstabengleich, aber nah |
| Oststraße 5 neben Weststraße 5 | unklar | zwei Lesefehler, die doppelte Staffel erlaubt zwei |
| L1ndenstraße 21 | unklar | eine Ziffer statt eines Buchstabens (ebenso „R0senweg“ neben „Rosenweg“) |
| Lindenstraße (Vorderhaus) 21 | unklar | ein Zusatz im Straßenfeld (ebenso am Objekt) |
| 14 Lindenstraße | unklar | die Hausnummer steht vor der Straße |
| Str. 21 | unklar | ein Bruchstück: nichts ist fremd |
| Bahnhofstraße 21 | fremd | ein anderer Name |

---

## 5. Die Anschrift, die ein Dokument für sein Objekt nennt

Stand 2026-10-07, Issue #794, **Prüfstatus** `ungeprueft`. Gesetzt beim Bau,
nicht gemessen.

Passt ein Dokument zu keinem Objekt, zeigt die Liste, welches Haus es nennt,
etwa als Überschrift für „Haus anlegen“. In ein neues Haus wird aus dieser
Anschrift nichts übernommen.

**Steht sie da, wird nur sie erkannt**, nach den Abschnitten 1 bis 3. Passt sie
zu keinem Objekt, passt das Dokument zu keinem, auch wenn anderswo im Text ein
eigenes Haus steht: eine Rechnung für ein fremdes Haus ist oft an den Vermieter
in einem seiner eigenen Häuser adressiert. Steht keine da, gilt der ganze Text
wie bisher, und findet sich darin nichts, ist nicht gesagt, dass das Dokument
ein fremdes Haus meint („unbekannt“, nicht „keines“).

Eine Rechnung trägt meist drei Anschriften: Absender, Empfänger und Objekt.
Welche das Objekt ist, sagt nur eine Beschriftung. Deshalb gilt, in dieser
Reihenfolge (`genannteObjektanschrift` in `lib/anschrift.ts`):

1. **Die Felder der Lesung**, wo der Fragebogen nach dem Objekt fragt:
   Straße, Hausnummer, Postleitzahl und Ort beim Mietvertrag, beim
   Mieterhöhungsschreiben und bei der eigenen Abrechnung, die Liegenschaft beim
   Messdienst. Der Fragebogen einer Rechnung fragt nicht danach.
2. **Hinter einer Beschriftung im Text**, auf derselben Zeile oder, wenn dort
   nichts mehr steht, auf der nächsten, aber nur, wenn diese mit Straße und
   Hausnummer beginnt (davor höchstens „WEG“); Postleitzahl und Ort dürfen eine
   Zeile tiefer stehen. Beschriftungen:
   Objekt, Objektanschrift, Mietobjekt, Verwaltungsobjekt, Liegenschaft,
   Verbrauchsstelle, Lieferstelle, Lieferanschrift, Abnahmestelle,
   Entnahmestelle, Versorgungsstelle, Leistungsort, Leistungsanschrift, Lage des
   Grundstücks, Grundstück, Grundbesitz, Wohnanlage, Gebäude,
   (Wohnungs-)Eigentümergemeinschaft und „WEG“ in Großbuchstaben.
3. **Sonst keine.** Eine Anschrift ohne Beschriftung kann der Absender sein.

Die Straße sind bis zu fünf Wörter vor einer Hausnummer mit höchstens drei
Ziffern. Davon zählt das kürzeste Ende mit bekannter Endung (1.2), „WEG
Musterweg 12“ ist also der Musterweg; sonst ein Name, der vorn ein Vorwort oder
die Endung trägt („Am Markt“, „Platz der Republik“); sonst alle Wörter, wenn
jedes groß beginnt oder ein Artikel ist („Grünleswiesen“). Nie eine Straße
sind Wörter wie Flur, Flurstück, Nummer, Wohnung, Einheit, Konto oder Zähler.

| Im Text | Gelesen |
|---|---|
| Verbrauchsstelle: Musterweg 12, 34119 Musterstadt | Musterweg 12, 34119 Musterstadt |
| WEG Musterweg 12a (Zeilenumbruch) 12345 Musterstadt | Musterweg 12a, 12345 Musterstadt |
| Verbrauchsstelle: Wohnung 3, Musterweg 12 | Musterweg 12 |
| Grundstück: Flur 3, Flurstück 120/4 | keine |
| Gebäude (Zeilenumbruch) Stadtwerke Hauptstraße 1 | keine |
| Hauptstraße 1, 12345 Musterstadt, ohne Beschriftung | keine |

---

## Dasselbe Haus beim Mietvertrag (ADR 0390, Frage 38)

Beim Mietvertrag gilt ein Haus nur dann ohne Frage als dasselbe, wenn die
Straße buchstabengleich ist: nach Abkürzung, Groß- und Kleinschreibung und
ohne die Punkte eines Umlauts (zweite Vergleichsform, ADR 0364). Liegt der
Name nur innerhalb der Staffel aus 1.5, kommt die kurze Frage „dasselbe
Objekt?“; weit darüber ist es ein anderes Haus ohne Frage. Lasse am
2026-10-16 (Frage 38, Antwort a). Die Abrechnung bleibt, wie sie ist.

| Vertrag | Objekt | Ergebnis |
|---|---|---|
| Hauptstr. 3 | Hauptstraße 3 | dasselbe Haus, ohne Frage |
| Kahlerweg 3 | Kählerweg 3 | dasselbe Haus, ohne Frage |
| Bergstraße 3 | Burgstraße 3 | Frage |
| Kirchenweg 3 | Lerchenweg 3 | Frage |

## Postleitzahl aus Dokumenten desselben Hauses (ADR 0390)

Nennt ein Mietvertrag bei der Anschrift des Objekts keine Postleitzahl,
schlägt der Server die vor, die ein anderer gelesener Vertrag derselben
Anschrift klar gelesen nennt (`plzAusDemselbenHaus`): Straße gleich nach
Abschnitt 1, Hausnummer Zeichen für Zeichen in ihrer Normalform („12/14“ ist
nicht „12“), und wo beide einen Ort nennen, derselbe Ort, auch mit Stadtteil.
Nennen zwei Dokumente zwei verschiedene, gibt es keinen Vorschlag. Eine
gelesene Postleitzahl wird nie überstimmt, und der Vorschlag ist nie der Wert.
