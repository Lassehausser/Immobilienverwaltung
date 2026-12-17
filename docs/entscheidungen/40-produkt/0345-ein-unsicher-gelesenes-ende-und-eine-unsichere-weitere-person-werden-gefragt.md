---
id: 0345
titel: Ein unsicher gelesenes Ende des Mietverhältnisses und eine unsicher gelesene weitere Person werden vor einer Übernahme ohne Blick gefragt, auch wenn sie keine Pflichtangaben sind; die Schwelle für „klar“ bleibt 0,9
status: entschieden
datum: 2026-10-10
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/lesezustand.ts
  - lib/server/vertragsvorschlag.ts
grundlage: []
verwandt: [0091, 0203, 0285, 0297, 0318, 0329]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ohne Blick übernommen wird ein Mietvertrag, wenn seine Pflichtfelder klar
gelesen sind (ADR 0203). Die gezielten Rückfragen fragen nur, was diese
Übernahme anhält, also nicht klar gelesene Pflichtfelder (ADR 0297). Halten
darf nur, was zum Speichern fehlt (ADR 0318). Seit ADR 0329 gilt ein ohne Blick
übernommener Vertrag mit der Übernahme als geprüft.

Gemessen an den 21 Verträgen aus Nicos Lauf vom 2026-10-08 (Issue #939):

- 247 Werte waren gelesen. 177 davon waren klar, 69 nicht klar und trotzdem
  unverändert übernommen.
- Von diesen 69 waren 65 richtig und 3 falsch. Die Schwelle 0,9 hat keinen der
  3 aufgehalten.
- Einer der falschen ist ein Ende des Mietverhältnisses, auf dem Papier ist
  das Mietverhältnis unbefristet. Der Wert hatte im Feld 0,997, in der Zeile
  0,591. Gefragt wurde nach Mietbeginn und Einheit, nach dem Ende nicht, weil
  es kein Pflichtfeld ist. Seitdem gilt das Mietverhältnis als beendet und
  fällt aus jeder Abrechnung nach diesem Datum.
- Eine Mitmieterin, die auf dem Papier gestrichen und ausgezogen ist, war mit
  0,953 als klar gelesen.

16 der 21 Verträge stammen aus einer einzigen Vorlage.

Lasse hat am 2026-10-10 entschieden:
- Die Schwelle 0,9 wird noch nicht geändert.
- Ein unsicher gelesener Wert, der den Bestand verändert, wird gefragt, und
  zwar das Ende und jede weitere Person.
- Nico soll die Rückfrage im Betrieb ansehen. Hält er sie für schlecht, suchen
  beide gemeinsam nach einer besseren Lösung. Lasse ist sich hier unsicher.

## Entscheidung

1. **Was zusätzlich gefragt wird.** Vor einer Übernahme ohne Blick wird auch
   nach diesen Angaben gefragt, wenn sie gelesen, aber nicht klar gelesen sind:
   - **das Ende des Mietverhältnisses**: Antworten „stimmt“, „anders“ mit dem
     richtigen Datum, oder „kein Ende“;
   - **jede weitere Person**, ab der zweiten: Antworten „stimmt“, „anders“ mit
     dem richtigen Namen, oder „gehört nicht dazu“.

   „Nicht klar“ heißt dasselbe wie überall (ADR 0091 mit ADR 0285), also mit
   dem Zeilenminimum.

2. **Sonst gelten die Regeln der Rückfragen.** Die Fragen zählen gegen die
   Grenze von drei. Darüber öffnet sich die Prüfseite (ADR 0297). Die Antwort
   gilt für die Übernahme. Auf der Prüfseite sind beide Angaben als „prüfen“
   markiert, sperren aber nichts (ADR 0318, Punkt 3).

3. **Die Schwelle bleibt 0,9.** Die Messung oben trägt Nico an ADR 0091 als
   Folge ein (Kommentar an Issue #939). Über die Zahl wird nach einem Lauf mit anderen Vorlagen
   entschieden.

## Begründung

**Gefragt wird, was den Bestand still verändert.** Ein falsches Ende beendet
ein Mietverhältnis. Eine falsche weitere Person wird Mieter. Beides fällt
danach an keiner Stelle auf, und seit ADR 0329 gilt es als geprüft. Ein
falscher Betrag oder eine falsche Zimmerzahl ist ärgerlich, aber sichtbar und
ändert nicht, wer wo wohnt.

**Nur diese zwei**, weil jede weitere Frage die gelbe Markierung entwertet,
die heute schon 65-mal von 69 richtig ist. Eine solche Markierung lehrt den
Vermieter, Gelb zu übergehen. Eine Frage, die selten kommt, wird gelesen.

**Die Schwelle nicht ändern**, weil eine einzige Vorlage sie nicht misst. Die
20 Werte, die nur durch das Zeilenminimum schwach wurden, sind ein Hinweis,
dass eher dort anzusetzen ist. Das gehört in dieselbe spätere Messung.

## Verworfene Alternativen

**Jedes unsicher gelesene Feld fragen.** Das wären im Lauf 69 Fragen statt
einer gewesen.

**Die Schwelle heben, etwa auf 0,99.** Das hätte das Ende gefangen (Zeile
0,591), aber auch die meisten der 65 richtigen Werte gelb gemacht. Die
Mitmieterin mit 0,953 hätte es nicht gefangen.

**Bei unsicherem Ende auf die Prüfseite statt zu fragen.** Eine Frage reicht
für einen Wert. Das ist der Gedanke aus ADR 0297.

## Folgen

- `lib/rueckfragen.ts` bekommt die beiden Fragen, im Stil der Frage nach dem
  Namen einer weiteren Person (Issue #752). Neue Sätze sind Platzhalter, ihr
  Wortlaut kommt aus der Meldungsdurchsicht.
- Die Übernahme nimmt die Antworten: „kein Ende“ speichert ein
  unbefristetes Mietverhältnis, „gehört nicht dazu“ legt die Person nicht an.
- ADR 0297, Punkt 2 und ADR 0318, Punkt 2 nennen für den Mietvertrag nur die
  Pflichtfelder. Für diese beiden Angaben gilt das nicht mehr. Die Folgen
  stehen dort.
- **Was das nicht fängt:** eine gestrichene Person, die sicher gelesen ist,
  wie die Mitmieterin oben. Streichungen kommen im Text der Erkennung nie an
  (Issue #982).
- 2026-10-26: Ein Ende, das nur in einem Satz über die frühestmögliche
  Kündigung steht, fällt vor der Rückfrage weg, ohne Hinweis (ADR 0421,
  Punkt 1, Issue #1317).

## Offene Punkte

- 2026-10-10: Nico sieht sich die Rückfrage im Betrieb an (Lasse, 2026-10-10).
  Hält er sie für schlecht, wird gemeinsam eine bessere Lösung gesucht.
- 2026-10-10: Die Schwelle 0,9 und das Zeilenminimum, gemessen an Verträgen
  aus anderen Vorlagen (ADR 0091, offener Punkt).
