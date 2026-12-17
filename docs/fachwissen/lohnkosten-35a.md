# Lohnkosten nach § 35a EStG in der Betriebskostenabrechnung

Stand 2026-10-15, mit ADR 0381. **Gelesen, nicht anwaltlich geprüft.** Die
Stellen unten sind am Wortlaut gelesen, nicht aus dem Gedächtnis
eingetragen; geprüft im Sinne von AGENTS.md („Rechtliche Grundlagen“) ist
nichts davon.

**Quelle:** BMF-Schreiben vom 09.11.2016, IV C 8 – S 2296-b/07/10003 :008,
BStBl I S. 1213, unter Berücksichtigung der Änderungen durch BMF-Schreiben vom
01.09.2021, BStBl I S. 1494. Gelesen im Amtlichen Einkommensteuer-Handbuch
2025, Anhang 27b II, am 2026-10-15. Die Anlage 2 („Muster für eine
Bescheinigung (zu Rdnr. 26)“) gelesen in den gleichlautenden Fassungen der
Finanzverwaltungen Hessen und Thüringen.

- https://lsth.bundesfinanzministerium.de/esth/2025/B-Anhaenge/Anhang-27b/II/anhang-27b-II.html
- https://finanzen.hessen.de/sites/finanzen.hessen.de/files/2021-08/anlage_2_haushaltsnahe.pdf
- https://finanzamt.thueringen.de/fileadmin/user_upload/Anlage_2_BMF-Schreiben___35a_EstG.docx.pdf

Wie das System das umsetzt, steht in ADR 0381; der Code in `lib/lohnkosten.ts`
und auf der Seite im Brief (`lib/ausgang/betriebskostenabrechnung.ts`).

---

## 1. Mieter: die Abrechnung genügt, wenn sie die Angaben trägt

**Rdnr. 27** (Mieter/unentgeltliche Nutzer):

> „Auch der Mieter einer Wohnung kann die Steuerermäßigung nach § 35a EStG
> beanspruchen, wenn die von ihm zu zahlenden Nebenkosten Beträge umfassen,
> die für ein haushaltsnahes Beschäftigungsverhältnis, für haushaltsnahe
> Dienstleistungen oder für handwerkliche Tätigkeiten geschuldet werden und
> sein Anteil an den vom Vermieter unbar gezahlten Aufwendungen entweder aus
> der Jahresabrechnung hervorgeht oder durch eine Bescheinigung (vgl.
> Rdnr. 26 und Anlage 2) des Vermieters oder seines Verwalters nachgewiesen
> wird.“

**Rdnr. 26** (Wohnungseigentümergemeinschaften; über Rdnr. 27 der Maßstab
auch für Mieter) verlangt in der Jahresabrechnung:

> „die im Kalenderjahr unbar gezahlten Beträge nach den begünstigten
> haushaltsnahen Beschäftigungsverhältnissen, Dienstleistungen und
> Handwerkerleistungen jeweils gesondert aufgeführt […],
> der Anteil der steuerbegünstigten Kosten ausgewiesen ist (Arbeits‑ und
> Fahrtkosten, s. auch Rdnr. 39) und
> der Anteil des jeweiligen Wohnungseigentümers individuell errechnet wurde.“

Folge für den Brief: getrennt nach Art, Arbeitskosten ausgewiesen, Anteil je
Mieter, und dass der Vermieter unbar gezahlt hat.

## 2. Was zu den Lohnkosten zählt

**Rdnr. 39:** „Arbeitskosten sind die Aufwendungen für die Inanspruchnahme der
haushaltsnahen Tätigkeit selbst, für Pflege‑ und Betreuungsleistungen bzw. für
Handwerkerleistungen einschließlich der in Rechnung gestellten Maschinen‑ und
Fahrtkosten. […] Materialkosten oder sonstige im Zusammenhang mit der
Dienstleistung […] gelieferte Waren bleiben mit Ausnahme von Verbrauchsmitteln
außer Ansatz.“

**Rdnr. 40:** „Der Anteil der Arbeitskosten muss grundsätzlich anhand der
Angaben in der Rechnung gesondert ermittelt werden können. Auch eine
prozentuale Aufteilung des Rechnungsbetrages in Arbeitskosten und
Materialkosten durch den Rechnungsaussteller ist zulässig. Eine Schätzung des
Anteils der Arbeitskosten durch den Steuerpflichtigen ist nicht zulässig […].
Bei Wartungsverträgen ist es nicht zu beanstanden, wenn der Anteil der
Arbeitskosten, der sich auch pauschal aus einer Mischkalkulation ergeben kann,
aus einer Anlage zur Rechnung hervorgeht. […] Entsprechendes gilt für die
Nebenkostenabrechnung der Mieter. […] Ein gesonderter Ausweis der auf die
Arbeitskosten entfallenden Mehrwertsteuer ist nicht erforderlich.“

Folge: nur, was die Rechnung nennt; nie geschätzt (ADR 0379/0381, Punkt 1).
Fahrtkosten gehören dazu; das Lesen nimmt sie heute nur, wenn sie als
Lohnkosten dastehen (ADR 0381, Folgen).

## 3. Handwerk oder haushaltsnah

**Rdnr. 20:** „Die Erhebung des unter Umständen mangelfreien Istzustands,
z. B. die Prüfung der ordnungsgemäßen Funktion einer Anlage, ist ebenso eine
Handwerkerleistung wie die Beseitigung eines bereits eingetretenen Schadens
oder Maßnahmen zur vorbeugenden Schadensabwehr.“ — trägt die Wartung von
Rauchwarnmeldern als Handwerkerleistung.

Die beispielhafte Liste steht in **Anlage 1** des Schreibens; sie ist noch
nicht gelesen. Bis dahin ist die Zuordnung der übrigen Kostenarten in
`lib/lohnkosten.ts` (`HAUSHALTSNAH`) ungeprüft.

## 4. In welchem Jahr der Mieter ansetzt

**Rdnr. 47:** „Aufwendungen für regelmäßig wiederkehrende Dienstleistungen
(wie z. B. Reinigung des Treppenhauses, Gartenpflege, Hausmeister) werden
grundsätzlich anhand der geleisteten Vorauszahlungen im Jahr der
Vorauszahlungen berücksichtigt, einmalige Aufwendungen (wie z. B.
Handwerkerrechnungen) dagegen erst im Jahr der Genehmigung der
Jahresabrechnung. […] Wird eine Jahresabrechnung von einer
Verwaltungsgesellschaft mit abweichendem Wirtschaftsjahr erstellt, gilt
nichts anderes. Es ist aber auch nicht zu beanstanden, wenn
Wohnungseigentümer die gesamten Aufwendungen erst in dem Jahr geltend machen,
in dem die Jahresabrechnung […] genehmigt worden ist. Für die zeitliche
Berücksichtigung von Nebenkosten bei Mietern gelten die vorstehenden
Ausführungen entsprechend.“

**Rdnr. 48:** Die Wahl trifft jeder Eigentümer oder Mieter selbst; bei
abweichendem Wirtschaftsjahr und Ansatz im Jahr der Abrechnung sind „die
Aufwendungen des abweichenden Wirtschaftsjahres maßgebend. Eine davon
abweichende andere zeitanteilige Aufteilung der Aufwendungen ist nicht
möglich.“

Folge: der Brief nennt den Zeitraum der Abrechnung und teilt nicht nach
Kalenderjahren.

## 5. Nachweis und Zahlung

**Rdnr. 49:** Rechnung und Zahlung auf das Konto des Leistenden; „Bei
Wohnungseigentümern und Mietern müssen die sich aus Rdnr. 47 ergebenden
Nachweise vorhanden sein. Es ist ausreichend, wenn der Steuerpflichtige die
Nachweise auf Verlangen des Finanzamtes vorlegen kann.“

**Rdnr. 50:** Barzahlungen werden nicht anerkannt.

## 6. Das Muster (Anlage 2)

Kopf: Name und Anschrift des Verwalters/Vermieters und des
Eigentümers/Mieters; „Anlage zur Jahresabrechnung für das Jahr /
Wirtschaftsjahr …“; das Objekt mit Ort, Straße, Hausnummer und ggf. Lage der
Wohnung; „sind Ausgaben im Sinne des § 35a Einkommensteuergesetz (EStG)
enthalten, die wie folgt zu verteilen sind:“

- A) sozialversicherungspflichtige Beschäftigungen (§ 35a Absatz 2 Satz 1
  Alternative 1 EStG): Bezeichnung, Gesamtbetrag, Anteil.
- B) haushaltsnahe Dienstleistungen (§ 35a Absatz 2 Satz 1 Alternative 2 EStG)
  und C) Handwerkerleistungen (§ 35a Absatz 3 EStG): Bezeichnung,
  Gesamtbetrag, nicht zu berücksichtigende Materialkosten, Aufwendungen bzw.
  Arbeitskosten (Rdnrn. 39, 40), Anteil des Miteigentümers / des Mieters.

Unten Ort und Datum, Unterschrift des Verwalters oder Vermieters, und der
Hinweis: „Die Entscheidung darüber, welche Positionen im Rahmen der
Einkommensteuererklärung berücksichtigt werden können, obliegt ausschließlich
der zuständigen Finanzbehörde.“

## 7. Lohnkosten, die der Messdienst druckt (ADR 0403)

Promess druckt je Wohnung einen Block „Haushaltsnahe Dienstleistungen,
Leistungsart 3 §35a Abs 3 EStG“ mit Kostenposition, Betrag, Kosten Nutzer,
Anteil Nutzer %, Lohnanteil und Lohnanteil Nutzer. Minol druckt keine Angabe
zu § 35a.

- Der Lohnanteil des Nutzers steht unverändert auf der Lohnkostenseite, in
  der Gruppe seiner Art, mit dem Vermerk „aus der Abrechnung des
  Messdienstes“ (`lib/messdienstlohn.ts`, `lohnkostenseite` im Brief).
- Die Art folgt dem gedruckten Paragraphen (Abs. 2 haushaltsnah, Abs. 3
  Handwerk), nicht der Überschrift (`lohnartVomBlatt`). Vorschlag aus #1172,
  von Lasse nicht eigens entschieden (ADR 0403, Offene Punkte).
- Druckt der Messdienst nichts, verteilt das System nichts: der Satz zum
  Messdienst bleibt. Ob ein selbst errechneter Anteil der „individuell
  errechnete Anteil“ nach Rdnr. 26 wäre, ist ungeprüft.
- In der Summe nur einmal: eine eigene Rechnung, deren Kosten in einer
  Messdienstabrechnung stecken, bringt ihre Lohnkosten nicht noch einmal auf
  die Seite einer Wohnung, für die diese Messdienstabrechnung Lohnkosten
  druckt, auch wenn sie doch umgelegt ist (ADR 0372, Punkt 7; ADR 0376). Eine Auslegung von „nur einmal“, an
  keinem Objekt gemessen.
