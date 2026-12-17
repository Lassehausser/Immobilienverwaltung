// Erklaerungen, die an einem Feld haengen und an mehr als einer Stelle stehen.
//
// Ein Feld, das zweimal abgefragt wird, braucht zweimal denselben Satz. Steht
// er an beiden Stellen im Quelltext, laufen die beiden Fassungen auseinander -
// genau das ist bei den Verbrauchsanteilen passiert: `app/erfassung.tsx` trug
// einen Hilfetext, `components/objektformular.tsx` und
// `components/pruefbildschirm.tsx` trugen gar keinen (Issue #174).
//
// Hier steht nur, was der Vermieter liest. Die Oberflaeche gehoert ihr selbst
// (ADR 0049); der Kern kennt diese Datei nicht.
//
// **Kein Paragraph im Produkttext.** Der Wortlaut der HeizkostenV ist im
// Repository mit Pruefstatus `sekundaer` gefuehrt und nicht anwaltlich
// geprueft. Ein Paragraph in der Oberflaeche liest sich wie eine gepruefte
// Auskunft.
//
// **Die zwingenden 70 Prozent bleiben draussen.** Am 2026-09-19 so entschieden:
// das Produkt erhebt die drei Merkmale nicht, an denen die Pflicht haengt
// (Waermeschutzstandard, Brennstoff, Leitungsdaemmung), und kann sie deshalb
// nicht pruefen. Ein Hinweis, den der Vermieter mit den Mitteln des Produkts
// nicht nachpruefen kann, beunruhigt ihn, ohne ihm zu helfen. Bitte nicht
// nachtraeglich hinzufuegen. → ADR 0124, ADR 0128

/**
 * Was hinter dem Infoknopf am Feld "Heizungsart" steht.
 *
 * Der Text muss vor allem eines leisten: den Unterschied zwischen „Weiß ich
 * noch nicht" und „Keine gemeinsame Heizung" sichtbar machen. Beide sehen in
 * einer Liste gleich harmlos aus, und nur eines von beiden ist eine Aussage
 * ueber das Gebaeude. Wer das falsche waehlt, schaltet die Heizkosten seines
 * Hauses ab, ohne es zu merken.
 *
 * Am 2026-09-24 gekuerzt, Rueckmeldung des Projektinhabers: zu lang. Dabei
 * auch der Gedankenstrich heraus; Infotexte tragen keinen mehr
 * (components/__tests__/infotexte-ohne-striche.test.ts).
 *
 * **Kein Paragraph**, nach der Regel am Kopf dieser Datei. Dass § 1 Abs. 1
 * HeizkostenV an der zentralen Anlage haengt, steht in ADR 0149 und in
 * docs/fachwissen/heizkosten.md, nicht hier.
 */
export const INFO_HEIZUNGSART =
  "Womit das ganze Objekt beheizt wird. Die Angabe steht in keinem "
  + "Mietvertrag und darf offen bleiben. Laden Sie später die "
  + "Heizkostenabrechnung Ihres Messdienstes hoch, schlagen wir die "
  + "Heizungsart daraus vor. „Keine gemeinsame Heizung“ heißt: Für dieses "
  + "Objekt sind nie Heizkosten abzurechnen, etwa bei Etagenheizungen, die "
  + "jeder Mieter selbst bezahlt. Im Zweifel lassen Sie das Feld offen.";

/**
 * Was hinter dem Infoknopf am Feld "Verbrauchsanteil Heizung" steht.
 *
 * Fliesstext und keine Aufzaehlung. Seit dem 2026-10-14 zeigt `Infotext`
 * eine Leerzeile als Absatz (`whitespace-pre-line`, #1064); eine
 * Aufzaehlung mit Zeichen davor bleibt trotzdem keine Liste.
 *
 * Der Satz zum Offenlassen sagt bewusst **nicht**, die Abrechnung frage
 * spaeter danach. Sie tut es heute nicht: ADR 0128 haelt ausdruecklich fest,
 * dass die Abfrage beim Rechnen noch nicht gebaut ist, weil es keine
 * Kostenzeile gibt, deren Ergebnis von ihr abhinge.
 */
export const INFO_VERBRAUCHSANTEIL_HEIZUNG =
  "Der Anteil der Heizkosten, der nach gemessenem Verbrauch verteilt wird. "
  + "Der Rest geht nach Wohnfläche. Erlaubt sind 50 bis 70 Prozent. Den Wert "
  + "finden Sie auf Ihrer Heizkostenabrechnung, meist als Paar wie "
  + "„30 % Grundkosten, 70 % Verbrauch“. Hierher gehört der Verbrauchsteil, "
  + "im Beispiel also 70. Haben Sie schon einmal abgerechnet, bleibt es bei "
  + "dem, was dort steht: den Maßstab zwischen zwei Abrechnungen zu wechseln, "
  + "müssten Sie begründen. Steht nirgends etwas, sehen Sie im Mietvertrag "
  + "nach und raten Sie nicht. Das Feld darf offen bleiben; gebraucht wird der "
  + "Wert erst, wenn Heizkosten abgerechnet werden.";

/**
 * Was hinter dem Infoknopf am Feld "Verbrauchsanteil Warmwasser" steht.
 *
 * Der Satz "Beide Felder dürfen auf 70 stehen" ist der Grund, aus dem es
 * diesen Text gibt: im Testdurchlauf vom 2026-09-18 ist die Frage aufgekommen,
 * ob damit 140 Prozent von irgendetwas vergeben seien. Heizung und Warmwasser
 * haben je einen eigenen Kostentopf und je eine eigene Spanne, und die
 * Software prueft zu Recht keine Summe. → ADR 0124
 */
export const INFO_VERBRAUCHSANTEIL_WARMWASSER =
  "Dasselbe für das Warmwasser, aber mit einer eigenen Rechnung: der "
  + "Prozentsatz gilt allein für die Warmwasserkosten, die Heizkosten bleiben "
  + "unberührt. Erlaubt sind ebenfalls 50 bis 70 Prozent. Beide Felder dürfen "
  + "auf 70 stehen. Die Werte werden nicht zusammengezählt. Kommen Heizung "
  + "und Warmwasser aus derselben Anlage, trennt der Messdienst die Kosten "
  + "zuerst und wendet danach jeden Prozentsatz auf seinen Teil an. Auch "
  + "dieses Feld darf offen bleiben.";
