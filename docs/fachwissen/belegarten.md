# Was ein Vermieter tatsächlich fotografiert

Stand 2026-09-01. Grundlage: 124 Aufnahmen aus dem eigenen Bestand des
Gründers, gelesen von `mistral-ocr-4-1`, ausgewertet in einem Durchgang über
alle Antworten. Enthält keine Personendaten (ADR 0018): nur Lieferantennamen,
Beträge und Dokumentarten.

Diese Datei beschreibt einen Zustand der Welt, nicht eine Festlegung. Sie wird
**korrigiert**, nicht fortgeschrieben.

## Warum es sie gibt

Das Extraktionsschema war für den Fall gebaut, den man sich vorstellt: eine
Handwerkerrechnung mit Lieferant, Nummer, Datum, Betrag und Positionen. Der
erste Lauf gegen echte Aufnahmen hat gezeigt, daß dieser Fall die Wirklichkeit
nicht trifft.

## Was in dem Stapel steckt

124 Aufnahmen ergeben **etwa 60 Dokumente**: 36 mehrseitige Gruppen und 24
Einzelblätter. **Diese Zahl ist geschätzt, nicht gezählt.** Sie stammt aus einer
Durchsicht derselben Modellantworten und stützt sich auf Seitenangabe und
Belegnummer — dieselben zwei Merkmale, die `lib/beleg/gruppierung.ts` benutzt und
mit denen dieser 81 Gruppen findet. Zwei Schätzungen aus derselben Quelle sagen
nichts übereinander; welche näher dran ist, ist offen. → ADR 0058 Nach Richtung: 105 eingehend, 9 ausgehend, 4 eigene Notizen,
6 nicht zuordenbar. Nach Verwertbarkeit: **49 Kostenbelege, 24 Grundlagen ohne
Betrag, 51 ohne Belang für die Abrechnung.**

| Art | Aufnahmen | Dokumente | Bedeutung für die Abrechnung |
|---|---|---|---|
| Rechnung eines Handwerkers, Versorgers, Dienstleisters | 47 | 23 | 32 tragen Kosten, 15 sind Instandsetzung |
| Leistungsnachweis ohne Betrag | 28 | 11 | trägt nie Geld, belegt aber die Leistung |
| Abrechnungspaket des Messdienstes | 10 | 5 | **der wichtigste Block überhaupt** |
| Informations- und Hinweisblatt | 10 | 8 | fast nie Geld |
| Eigene ausgehende Abrechnung an den Mieter | 9 | 3 | **darf nie Kostenbeleg werden** |
| Gebührenbescheid einer Behörde | 6 | 3 | fünf von sechs tragen Kosten |
| Versicherungsbeitragsrechnung | 6 | 5 | alle tragen Kosten |
| Eigene Notiz (Zählerstand, Ölbestand, Merkzettel) | 4 | 4 | liefert Bezugsgrößen |
| Unlesbar oder nicht zuordenbar | 3 | 3 | — |
| Mahnung | 1 | 1 | Beitrag umlagefähig, Mahnkosten nicht |
| Lieferschein | 1 | 1 | belegt die Menge, nicht die Kosten |

**`kontoauszug`, `angebot` und `mietvertrag` kommen kein einziges Mal vor**,
obwohl das Schema sie führt. Sie sind am 2026-09-02 trotzdem stehengeblieben,
aber als Sperrfächer: alle drei tragen Beträge und sehen einer Rechnung ähnlich
genug, um als eine gelesen zu werden. → ADR 0040

## Die drei Befunde, die am meisten wiegen

### Über die Hälfte des Geldes hat kein Fach

In der Jahresabrechnung summieren sich alle vierzehn Kostenarten auf
**13.871,04 €**. Die Zeile „Heizung/Warm- und Kaltwasser" trägt davon
**7.264,35 €**, also **52 Prozent**. Diese Zahl entsteht nicht aus einer
Rechnung, sondern aus dem Abrechnungspaket des Messdienstes: zehn Aufnahmen,
fünf Dokumente, kein Fach im Schema.

Der Ausweg ist vorhanden und billig: der Messdienst hat bereits verteilt, es
gibt den Umlageschlüssel `externe_abrechnung`, und `kostenposition_einheit`
nimmt Beträge je Einheit auf. Was fehlt, ist der Weg vom Papier dorthin. Das
erspart es, die HeizkostenV selbst zu rechnen.

### Der auffälligste Betrag ist oft nicht der Kostenbetrag

Das Schema kennt genau ein Betragsfeld: den Endbetrag. Auf mindestens acht von
49 Kostenbelegen ist der größte Betrag etwas anderes.

| Beleg | Kostenbetrag | Was daneben steht |
|---|---|---|
| Schmutzwasser | 368,36 € | 38,36 € Zahlbetrag nach Vorauszahlung — **Faktor zehn** |
| Wasser | 767,87 € | 129,87 € Nachzahlung |
| Strom | 738,59 € | 40,59 € Nachzahlung |
| Fassade | 46.779,35 € | 7.091,91 € Restbetrag nach zwei Abschlägen |
| Fliesen | 17.000,01 € | 5.000,01 € Restbetrag |
| Kipptor | 1.523,15 € | 1.477,46 € nach Skonto |

Zwei Strombelege tragen überhaupt keinen Rechnungsbetrag, sondern nur die
Summe von zwölf Abschlägen.

### Nichts verhindert, daß dieselben Kosten zweimal gebucht werden

Fünf Muster in einem einzigen Jahrgang:

1. Die **eigene ausgehende Abrechnung** enthält 345,20 € Heizungswartung und
   382,03 € Gebäudeversicherung — beide liegen zusätzlich als
   Eingangsrechnung vor.
2. **Lieferschein neben Rechnung**: dieselben 5.000 Liter Heizöl.
3. **Der Messdienst hat Kosten schon eingerechnet**: Frischwasser 767,87 € und
   Schmutzwasser 368,36 € stehen in seiner Gesamtabrechnung *und* als
   Originalrechnung.
4. Der Vermieter warnt **handschriftlich auf dem Beleg** davor, daß die
   Legionellenprüfung über 353,61 € zusätzlich beim Messdienst auftaucht.
5. **Original und Kopie**: dieselbe Rechnung über 1.303,66 €, direkt
   nacheinander fotografiert, eine mit dem Vermerk „KOPIE".

## Was auf dem Papier steht und kein Feld hat

Objekt und Verbrauchsstelle · Kostenbetrag getrennt vom Zahlbetrag ·
Zahlungsdatum und Fälligkeit · Verbrauchsmenge mit Einheit · Zählernummer und
Zählerstände · CO2-Menge, CO2-Kostenanteil, Emissionsfaktor · Brennstoffmenge
und Bestände · **Lohnkostenanteil nach § 35a EStG** (neun Rechnungen weisen ihn
aus, von 23,74 € bis 15.951,24 €) · Versicherungsteuer als eigene Größe ·
Skonto und Nachlass · Stückzahl als Bezugsgröße · der vom Rechnungssteller
**vorgegebene** Umlageschlüssel · Rechnungsempfänger · Seitenangabe.

Dazu ein Widerspruch im Schema selbst: die Beschreibung von `ust_satz`
versprach, daß bei mehreren Sätzen „jede Position ihren eigenen trägt" — das
Feld an der Position gab es nicht. **Am 2026-09-02 behoben** (ADR 0056): die
Position trägt ihren Satz, und die Steuer steht am Beleg als Liste je Satz.

## Vier Steuerregime in einem Jahrgang

19 % bei Handwerkern, 7 % bei Wasser, **0 %** bei Grundsteuer, Abfall und
Schmutzwasser, und **Versicherungsteuer** bei fünf Belegen. Die heutige
Steuerprobe kennt nur eines davon.

## Das meiste Geld ist gar nicht umlagefähig

Vier Sanierungsrechnungen ergeben rund **88.900 €** — das Sechsfache der
gesamten umlagefähigen Jahreskosten. Eine Ablage, die nur Umlagefähiges
aufnimmt, wirft sechs von sieben Euro weg. ADR 0002 verlangt das Gegenteil: die
Belegablage ist gemeinsame Grundlage aller vier Bereiche, nur die Umlagelogik
ist einzweckgebunden.

## Grundlage und Prüfstatus

Diese Datei trägt keine Rechtsaussage. Die genannten Paragraphen (§ 35a EStG,
HeizkostenV, CO2KostAufG) sind **ungeprüft** und stehen hier nur als Hinweis,
wozu eine Angabe gebraucht wird.

Die vollständige Auswertung mit Belegnummern liegt unter
`testdaten/belege/_auswertung.md` und ist nicht eingecheckt, weil sie einzelne
Aufnahmen benennt.
