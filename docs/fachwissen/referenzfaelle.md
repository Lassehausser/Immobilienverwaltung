# Referenzfälle

Manuell nachgerechnete Abrechnungen mit ihren Ist-Werten. Sie sind die
Eingangsgröße der Golden Tests nach AGENTS.md Regel 5: weicht ein Wert ab, ist
das ein Fachlogikfehler oder eine neue Entscheidung, nie eine Testanpassung.

Nach ADR 0018 enthält ein Referenzfall Beträge, Flächen, Zeiträume,
Umlageschlüssel und Kostenarten — und keine Namen, Anschriften, Kontodaten,
Aktenzeichen oder Objektbezeichnungen. Einheiten sind durchnummeriert. Die
Regel gilt unabhängig davon, ob das Repository privat oder öffentlich steht.

---

## Referenzfall 1: drei Wohnungen, Wirtschaftsjahr ab 1. August

| | |
|---|---|
| **Herkunft** | Rechnungen eines real verwalteten Objekts, dazu die von einem Dienstleister erstellte Abrechnung desselben Zeitraums als Gegenprobe |
| **Prüfstatus** | von Hand nachgerechnet, gegen die real erstellte Abrechnung gehalten |
| **Datum** | 2026-08-31 |
| **Golden Test** | `lib/abrechnung/__tests__/referenzfall-1.test.ts` |

### Ausgangslage

Abrechnungszeitraum **01.08.2024 bis 31.07.2025**, 365 Tage. Kein WEG-Objekt,
also keine Miteigentumsanteile. Alle drei Wohnungen sind über den gesamten
Zeitraum vermietet, es gibt keinen Leerstand und keinen Mieterwechsel.

| Einheit | Wohnfläche | Personen | Vorauszahlung im Jahr |
|---|---:|---|---:|
| 1 | 76,00 m² | 1 durchgehend | 2.760,00 € |
| 2 | 104,00 m² | 2 durchgehend | 3.570,00 € |
| 3 | 181,00 m² | 3 bis 28.02.2025, danach 2 | 6.200,00 € |

Gesamtfläche 361,00 m². Die Personenzahl der Einheit 3 wechselt unterjährig:
3 Personen an 212 Tagen, 2 Personen an 153 Tagen. Zeitgewichtet ergibt das
2,5808 Personen, die Gegenprobe weist 2,58 aus.

### Die elf Kostenzeilen

| # | Kostenart | Schlüssel | Betrag |
|---|---|---|---:|
| 1 | Heizung, Warm- und Kaltwasser | externe Abrechnung | 7.264,35 € |
| 2 | Allgemeinstrom | Personen | 738,59 € |
| 3 | Feuerversicherung | Wohnfläche | 1.252,07 € |
| 4 | Schornsteinfeger, Gebäudeanteil | Wohnfläche | 270,88 € |
| 5 | Schornsteinfeger, Kamin der Einheit 3 | Direktzuordnung | 16,80 € |
| 6 | Gebäudeversicherung | Wohnfläche | 382,03 € |
| 7 | Wartung der Heizungsanlage | Wohnfläche | 345,20 € |
| 8 | Grundsteuer | Wohnfläche | 1.461,88 € |
| 9 | Niederschlagswasser | Wohnfläche | 157,62 € |
| 10 | Müllbeseitigung | Personen | 671,40 € |
| 11 | Gebäudereinigung | Nutzeinheiten | 1.102,40 € |
| | **Summe aller Rechnungen** | | **13.663,22 €** |

Zeile 1 ist vom Messdienst bereits auf die Einheiten verteilt:
1.827,11 € / 2.217,54 € / 3.219,70 €.

### Erwartete Werte

Jeder Anteil ist abgeschnitten auf ganze Cent, der Rest bleibt beim Vermieter
(ADR 0025). Die Gewichte: Wohnfläche in Zehntel-Quadratmetern (760 / 1.040 /
1.810), Nutzeinheiten je 1, Personen in Hundertstel-Personentagen
(36.500 / 73.000 / 94.200).

| # | Kostenart | Einheit 1 | Einheit 2 | Einheit 3 | Rest |
|---|---|---:|---:|---:|---:|
| 1 | Heizung, Warm- und Kaltwasser | 1.827,11 | 2.217,54 | 3.219,70 | 0,00 |
| 2 | Allgemeinstrom | 132,34 | 264,68 | 341,55 | 0,02 |
| 3 | Feuerversicherung | 263,59 | 360,70 | 627,76 | 0,02 |
| 4 | Schornsteinfeger, Gebäudeanteil | 57,02 | 78,03 | 135,81 | 0,02 |
| 5 | Schornsteinfeger, Kamin Einheit 3 | 0,00 | 0,00 | 16,80 | 0,00 |
| 6 | Gebäudeversicherung | 80,42 | 110,05 | 191,54 | 0,02 |
| 7 | Wartung der Heizungsanlage | 72,67 | 99,44 | 173,07 | 0,02 |
| 8 | Grundsteuer | 307,76 | 421,15 | 732,96 | 0,01 |
| 9 | Niederschlagswasser | 33,18 | 45,40 | 79,02 | 0,02 |
| 10 | Müllbeseitigung | 120,30 | 240,60 | 310,48 | 0,02 |
| 11 | Gebäudereinigung | 367,46 | 367,46 | 367,46 | 0,02 |
| | **Summe der umgelegten Kosten** | **3.261,85** | **4.205,05** | **6.196,15** | **0,17** |

Kontrollrechnung: 3.261,85 + 4.205,05 + 6.196,15 + 0,17 = 13.663,22 €.

Nichts davon ist nicht umlagefähig; die 0,17 € beim Vermieter sind
ausschließlich Rundungsdifferenz.

Ergebnis gegen die Vorauszahlung, soweit die monatliche Staffel bekannt ist:

| Einheit | umgelegt | Vorauszahlung | Ergebnis |
|---|---:|---:|---|
| 1 | 3.261,85 | 2.760,00 (230,00 monatlich) | 501,85 Nachzahlung |
| 2 | 4.205,05 | 3.570,00 (297,50 monatlich) | 635,05 Nachzahlung |
| 3 | 6.196,15 | 6.200,00 im Jahr | offen, siehe unten |

### Abweichungen gegenüber der real erstellten Abrechnung

Die Gegenprobe wies 3.323,36 / 4.293,21 / 6.254,46 € aus. Die Differenz ist
vollständig auf drei Ursachen zurückgeführt:

**1. Drei Rechnungen fehlen, zusammen 207,82 €.** Die Belege waren nicht mehr
auffindbar. Der Referenzfall bildet deshalb bewusst nur ab, was belegt ist, und
enthält diese Positionen nicht:

| Kostenart | Schlüssel | Betrag | Einheit 1 | Einheit 2 | Einheit 3 |
|---|---|---:|---:|---:|---:|
| Haftpflichtversicherung | Wohnfläche | 132,88 € | 27,97 | 38,28 | 66,62 |
| Funktionsprüfung Rauchwarnmelder | Direktzuordnung | 23,17 € | 9,27 | 13,90 | 0,00 |
| Gerätemiete Rauchwarnmelder | Direktzuordnung | 51,77 € | 20,71 | 31,06 | 0,00 |

Die **Gerätemiete Rauchwarnmelder** würde dieser Katalog gar nicht umlegen:
`rauchwarnmelder_miete` steht auf nicht umlagefähig. Rechtsgrundlage ist ein
BGH-Urteil, dessen Aktenzeichen noch fehlt; der Eintrag ist ungeprüft. Siehe
`umlage.md`.

**2. Der Kamin gehört zu einer Wohnung.** Die Gegenprobe hat die vollen
287,68 € Schornsteinfegerkosten nach Fläche verteilt, obwohl 16,80 € allein auf
den Kamin der Einheit 3 entfallen. Hier sind die 16,80 € direkt zugeordnet.
Wirkung: Einheit 1 −3,54 €, Einheit 2 −4,85 €, Einheit 3 +8,37 €.

**3. Andere Rundungsregel.** Die Gegenprobe rundet kaufmännisch, hier wird
abgeschnitten und der Rest bleibt beim Vermieter (ADR 0025). Das trifft
höchstens einen Cent je Zeile und Einheit, immer zugunsten des Mieters.

Bereinigt um diese drei Ursachen stimmen beide Rechnungen überein. Insbesondere
behandeln beide die auf ein Kalenderjahr lautenden Bescheide gleich: der volle
Betrag fällt in das Wirtschaftsjahr, das er berührt, ohne anteilige Teilung
über die Jahresgrenze.

### Was dieser Fall nicht prüft

Er deckt weder Leerstand noch Mieterwechsel ab, keine Miteigentumsanteile und
keine WEG-Jahresabrechnung, keine Aufteilung nach HeizkostenV oder CO2KostAufG
(der Messdienst hatte bereits verteilt), keine unterjährige Änderung einer
Vorauszahlung und keine nicht umlagefähige Position.

Die monatliche Staffel der Vorauszahlung von Einheit 3 ist unbekannt: die
Jahressumme lautet 6.200,00 €, das sind 516,67 € im Monat und mal zwölf vier
Cent zu viel. Der Golden Test prüft für diese Einheit deshalb die umgelegten
Kosten, aber nicht das Ergebnis nach Vorauszahlung.

Die Kostenart der Zeile 1 ist in der Erfassung als Messdienst hinterlegt,
gemeint ist aber die Heizkostenabrechnung selbst. Auf die Verteilung wirkt das
nicht, weil der Schlüssel externe Abrechnung lautet und die Beträge je Einheit
vorgegeben sind. Für die HeizkostenV wird es später zählen.
