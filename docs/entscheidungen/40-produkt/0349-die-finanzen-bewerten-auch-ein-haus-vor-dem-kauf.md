---
id: 0349
titel: Die Finanzen bewerten auch ein Objekt, das der Vermieter erst kaufen will
status: entschieden
datum: 2026-10-13
bereich: produkt
betrifft:
  - lib/finanzen/kaufbewertung.ts
  - lib/finanzen/kaufbewertung-vorgaben.ts
  - lib/server/kaufbewertung.ts
  - app/api/kaufbewertungen/
  - app/(anwendung)/finanzen/
  - components/kaufbewertung-formular.tsx
  - supabase/migrations/
grundlage:
  - "§ 7 Abs. 4 EStG (lineare Gebäudeabschreibung, Sätze nach Fertigstellung)"
  - "§ 11 GrEStG mit den Steuersätzen der Länder (Art. 105 Abs. 2a GG)"
  - "§ 21 EStG (Einkünfte aus Vermietung und Verpachtung)"
  - "§ 23 Abs. 1 Satz 1 Nr. 1 EStG (Veräußerung binnen zehn Jahren)"
verwandt: [0111, 0109, 0004]
ersetzt:
geprueft: nein
---

## Kontext

Die Finanzen zeigen nach ADR 0111, was ein Objekt gekostet hat, was es
einbringt, was an die Bank geht und was übrig bleibt. Gemeint sind Objekte,
die der Vermieter schon besitzt: die Zahlen kommen aus Mietverhältnissen,
Dokumenten und Darlehen, die im System stehen.

Am 2026-10-13 hat Nico gewünscht, auch ein Objekt zu bewerten, **bevor** es
gekauft ist. Vorlage war eine Excel-Objektkalkulation aus der Branche mit drei
Blättern: Eingaben und Kennzahlen, ein Cashflow über fünfzig Jahre, ein
monatlicher Tilgungsplan mit Abschreibung und Wertentwicklung.

Ein Kaufkandidat hat keine Mietverhältnisse, keine Dokumente und kein Darlehen
im System. Alles, was gerechnet wird, sind Annahmen des Vermieters. ADR 0111
verlangt für einen weiteren Bereich vorher eine Entscheidung.

Die Vorlage rechnet an sechs Stellen nicht, was sie beschriftet, oder mit einer
Annahme, die fast nie stimmt:

1. Das Mietausfallwagnis der sonstigen Flächen zeigt auf eine leere Zelle, das
   der Stellplätze nimmt den Satz der Wohnungen, und ab dem zweiten Jahr gilt
   der Wohnungssatz für die ganze Miete.
2. Die Instandhaltungsrücklage wird von der Steuer abgezogen. Die Vorlage sagt
   in einer Notiz selbst, das gelte nur, wenn sie jedes Jahr verbraucht wird.
3. Die Grunderwerbsteuer steht fest auf 5 %, obwohl jedes Land seinen eigenen
   Satz hat.
4. Ein Abschreibungssatz von genau 5 % schaltet nach sechs Jahren still auf
   3 % um, eine Sonderregel, die die Vorlage nicht benennt.
5. Der Sollzins gilt für die ganze Laufzeit. Banken binden ihn meist zehn oder
   fünfzehn Jahre, und dann ist ein großer Teil der Schuld noch offen.
6. Gerechnet wird ab dem ersten Januar nach dem Kauf; bis zu elf Monate Zins,
   Miete und Rate fehlen.

Bevor die Bewertung gebaut war, hat eine Durchsicht weitere Lücken genannt:
die Eingaben gingen beim Verlassen der Seite verloren, ein Ergebnis gab es erst
nach dem Speichern, ein Verkauf und eine Rendite über die ganze Haltedauer
fehlten, und eine Eigentumswohnung mit Hausgeld war nicht abzubilden. Lasse
hat in seiner Durchsicht von #1051 drei Steuerfragen gestellt, die unten unter
Offene Punkte stehen und in der Rechnung schon berücksichtigt sind, soweit sie
in die vorsichtige Richtung gehen.

## Entscheidung

**Die Bewertung eines Kaufkandidaten gehört zu den Finanzen** und ist kein
dritter Bereich. Sie steht dort als eigener Abschnitt neben dem Bestand.

Eine Bewertung wird **gespeichert**, je Konto und ohne Bezug zu einem Objekt.
Ein Kandidat legt weder Objekt noch Einheiten an. **Gespeichert werden nur die
Eingaben; das Ergebnis rechnet `lib/finanzen/` bei jedem Abruf neu**, nie die
Oberfläche. Lässt sich eine gespeicherte Bewertung nicht rechnen, kommt sie mit
ihren Eingaben und ohne Ergebnis, damit Ändern und Entfernen erreichbar
bleiben.

**Gefragt** wird in sechs Schritten: Objekt, Kauf, Kaltmiete, Kosten,
Finanzierung, Steuer und Verkauf.

- Zuerst, ohne Vorauswahl, ob eine **Eigentumswohnung** oder ein **ganzes
  Objekt** gekauft wird. Je Nutzungsart (Wohneinheiten, WG-Zimmer, Gewerbe-
  und Nutzflächen, Stellplätze) Anzahl, Fläche, Kaltmiete und Kosten; gefragt
  wird nur nach Nutzungsarten, die es gibt.
- **Leer und Pflicht** ist, was nur der Käufer weiß: Anschrift, Kaufdatum,
  Kaufpreis, Sollzins, Tilgung, Zinsbindung, Anschlusszins (bei einer
  Zinsbindung), Grenzsteuersatz und bei einer Eigentumswohnung das Hausgeld.
  Leer, aber freiwillig, sind alle übrigen Beträge und das Baujahr.
- **Vorbelegt** ist, was gesetzlich oder üblich festliegt: Notar 1 %,
  Grundbuch 0,5 %, Grunderwerbsteuer nach dem Land, Gebäudeanteil 75 %,
  Abschreibung 2 % und 10 %, Mietausfall 3 %, Kosten +2 %, Miete +1,5 %,
  Wert +2 % im Jahr, Verkauf nach zehn Jahren, Verkaufskosten 3,57 %. Eine
  Vorbelegung, die aus einer anderen Angabe folgt (Grunderwerbsteuer aus dem
  Land, Abschreibung aus dem Baujahr, Anschlusszins aus dem Sollzins), folgt
  ihr nur, solange der Vermieter sie nicht selbst geändert hat.
- Steigerungen sind höchstens 10 % im Jahr. Vor dem Speichern wird gerechnet;
  werden die Beträge über die Jahre zu groß, sagt das ein Mangel.

**Gerechnet** wird so, mit den sechs Stellen oben behoben:

- Gesamtinvestition ist Kaufpreis plus Kaufnebenkosten in Prozent, dazu die
  Renovierung als Betrag.
- Das Darlehen ist Gesamtinvestition minus Eigenkapital minus Förderung, als
  Annuitätendarlehen mit einer Monatsrate aus Zins und anfänglicher Tilgung,
  Monat für Monat getilgt. Nach der Zinsbindung gilt für die Restschuld der
  angenommene Anschlusszins; die Rate danach ist die höhere von bisheriger Rate
  und Restschuld mal Anschlusszins und anfänglicher Tilgung. **Sie sinkt nie.**
- Die Rechnung beginnt im Monat nach dem Kauf. Das Kaufjahr ist ein Teiljahr;
  Kennzahlen und Monatswerte kommen aus dem ersten vollen Jahr, Miete und
  Kosten steigen ab dem zweiten vollen.
- Bewirtschaftung sind Verwaltung, Instandhaltung, Rücklage, Kontoführung und
  Mietausfall, je Nutzungsart mit eigenem Satz auf eigene Miete. Bei einer
  Eigentumswohnung kommen Verwaltung und Rücklage aus dem Hausgeld: was weder
  umgelegt wird noch in die Rücklage geht, gilt als Verwaltung.
- Zu versteuern ist die Kaltmiete minus Mietausfall, Verwaltung,
  Instandhaltung, Kontoführung, Zinsen und Abschreibung. Die Rücklage mindert
  die Steuer nicht. Das Ergebnis mal Grenzsteuersatz ist die Steuer; ein
  negatives ist eine Erstattung.
- Die Abschreibung ist linear, ohne stille Sonderregel. Der Gebäudeanteil von
  Kaufpreis und Nebenkosten ohne Renovierung und Ausstattung, dazu die ganze
  Renovierung, wird mit dem Gebäudesatz abgeschrieben; ein Baujahr schlägt den
  Satz vor (vor 1925 2,5 %, bis 2022 2 %, ab 2023 3 %). Die Ausstattung
  (Einbauküche und Ähnliches) wird mit ihrem eigenen Satz bis zu ihrem Wert
  abgeschrieben; Sanitär gehört zum Gebäude.
- Die Vorschau reicht über fünfzig Jahre: Cashflow vor und nach Steuern,
  Gewinnschwelle, Wert und Restschuld, daraus das Nettovermögen.
- Mit einer Haltedauer wird am Jahresende verkauft: Wert minus Verkaufskosten,
  Ablösung der Restschuld und Steuer auf den Gewinn. Nach mehr als zehn Jahren
  zwischen Kauf und Verkauf ist der Gewinn steuerfrei, sonst gilt der
  Grenzsteuersatz auf Verkaufspreis minus Kosten minus Anschaffungskosten
  abzüglich Abschreibung; ein Verlust wird nicht gegengerechnet. Daraus folgen
  der Gewinn über die ganze Zeit und der interne Zinsfuß auf das Eigenkapital.

Beträge sind ganze Cent, Sätze Hundertstel Prozent, jede Division läuft über
`geld.ts` (ADR 0004), auch die Suche nach dem Zinsfuß. Jede Zahl, die aus der
Steuer folgt, trägt in der Oberfläche den Hinweis, dass sie steuerlich nicht
geprüft ist.

## Begründung

**Die Frage ist dieselbe, nur früher gestellt.** Die Finanzen beantworten „was
bringt mir dieses Objekt". Vor dem Kauf ist das die wichtigste Frage, die ein
Vermieter stellt. Wer die Finanzen öffnet, sucht dort auch die Bewertung, und
die Darstellung ist dieselbe: die Hauptzahl auf dem Verlauf, darunter der Weg
dorthin als Liste, die Diagramme der Finanzen.

**Geteilt wird Thema, Platz und Darstellung, nicht die Datenhaltung.** Die
Bewertung hat eine eigene Tabelle, eigene Zugänge, eigene Seiten und ein
eigenes Rechenmodul neben `kennzahlen.ts`; aus dem Rechenkern teilt sie nur
`geld.ts`. Das ist richtig so: die Kennzahlen des Bestands rechnen aus
erfassten Mietstufen, Dokumenten und einer Restschuld zum Stichtag, die
Bewertung aus Annahmen über fünfzig Jahre. Ein eigener Bereich in der
Navigation brächte dafür nichts, was die Finanzen nicht schon haben, und
trennte zwei Antworten auf dieselbe Frage.

**Speichern, weil man vergleicht.** Wer ein Objekt kaufen will, rechnet selten
nur eines.

**Eingaben speichern, nicht Ergebnisse.** Ein gespeichertes Ergebnis wäre nach
der nächsten Korrektur im Rechenweg falsch und sähe trotzdem richtig aus.

**Vorsichtig, wo es unsicher ist.** Bei Rücklage, Abschreibung, Anschlusszins
und Rate ist jeweils die Lesart gewählt, die das Objekt eher schlechter als
besser rechnet: lieber eine Steuerersparnis zu klein und eine Rate zu hoch
zeigen als eine Entlastung, die es nicht gibt. Die Rechnung einer Bank für die
Anschlussfinanzierung ergäbe auf der kleineren Restschuld oft eine niedrigere
Rate, und der Cashflow sähe nach einem Zinsanstieg besser aus als vorher.

**Leer, was nur der Käufer weiß.** Eine Vorbelegung für Zins, Tilgung oder
Steuersatz rechnete still mit fremden Annahmen weiter, wenn das Feld übersehen
wird.

## Verworfene Alternativen

**Ein dritter Bereich „Ankauf".** Wäre nach ADR 0111 zulässig gewesen.
Verworfen, weil die Frage und die Darstellung die der Finanzen sind; ein Punkt
mehr in der Navigation hätte nur getrennt, was zusammen gesucht wird.

**Die Bewertung nur rechnen und nicht speichern.** Ohne Tabelle und ohne
Migration, also billiger. Verworfen, weil Kandidaten aufbewahrt und verglichen
werden sollen.

**Den Kandidaten als Objekt anlegen, mit einem Merker „noch nicht gekauft".**
Verworfen, weil ein Objekt in der Abrechnung, in der Einrichtung und in den
Finanzen des Bestands auftaucht; jede dieser Stellen müsste den Merker kennen.

**Das Rechenmodul der Kennzahlen erweitern.** Verworfen, weil es aus erfassten
Daten eines Jahres rechnet und die Bewertung aus Annahmen über Jahrzehnte; ein
Modul für beides hätte zwei Eingabeformen und zwei Zeitbegriffe.

**Die Vorlage wörtlich nachbauen, mit ihren Fehlern.** Verworfen, weil eine
Übereinstimmung mit einer falschen Formel nichts beweist.

**Nach der Zinsbindung die Rate einer Bank übernehmen.** Verworfen, weil die
Rate dabei sinken kann, auch wenn der Zins steigt.

**Alle Angaben vorbelegen, wie die Vorlage.** Verworfen für die persönlichen
Angaben, aus dem Grund oben.

## Folgen

## Offene Punkte

- Ob die Grunderwerbsteuersätze der Länder und die Sätze der
  Gebäudeabschreibung nach Baujahr stimmen, hat niemand geprüft, der das darf.
- Steuerfrage aus Lasses Durchsicht: Gehören Bäder und Leitungen zum Gebäude,
  sodass sie nicht über zehn Jahre abgeschrieben werden dürfen? Gerechnet wird
  so; geprüft ist es nicht.
- Steuerfrage aus Lasses Durchsicht: Mindert ausfallende Miete die Steuer, weil
  sie nicht zufließt? Gerechnet wird so; geprüft ist es nicht.
- Steuerfrage aus Lasses Durchsicht: Wird eine Renovierung ganz dem Gebäude
  zugerechnet und mit ihm abgeschrieben, oder ist sie, unterhalb der Grenze für
  anschaffungsnahe Herstellungskosten, sofort abziehbar? Gerechnet wird sie
  ganz zum Gebäude und abgeschrieben.
- Ob die Spekulationsfrist von zehn Jahren wie gerechnet greift, ist nicht
  geprüft.
- Eine Vorfälligkeitsentschädigung bei einem Verkauf in der Zinsbindung ist
  nicht eingerechnet; die Übersicht sagt es nur.
- Ob aus einem gekauften Kandidaten das Objekt mit Kaufpreis und Darlehen
  vorbelegt werden soll, ist nicht entschieden.
