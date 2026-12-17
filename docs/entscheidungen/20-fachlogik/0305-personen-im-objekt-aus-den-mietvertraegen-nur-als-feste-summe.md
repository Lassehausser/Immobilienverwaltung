---
id: 0305
titel: Die Personen im Objekt werden aus den geprüften Mietverträgen nur als Summe vorgeschlagen, die an jedem Tag des Zeitraums gilt
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/personen-im-objekt.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
  - components/abrechnungspruefung.tsx
grundlage: []
verwandt: [0098, 0206, 0228, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

Eine alte Betriebskostenabrechnung, die der Vermieter in der Einrichtung
hochlädt, nennt oft keine Zahl der Personen im Objekt. Im Testlauf vom
2026-10-05 (Notiz 3, Issue #731) blieb das Feld auf der Prüfseite leer,
obwohl der Mietvertrag der Wohnung schon eine Personenzahl trug.

Lasse hat am 2026-10-05 an #731 entschieden: Gefragt wird nur, wenn eine
Zeile der Abrechnung nach Personen verteilt wird. Dann gilt ein Vorschlag aus
den erfassten Mietverträgen, mit Herkunft und dem Zusatz, dass nur die
erfassten Einheiten zählen.

Offen blieb, welche Zahl vorgeschlagen wird, wenn sich die Personenzahlen im
Abrechnungszeitraum ändern, und welche Verträge zählen. Die Personenzahl
steht je Mietverhältnis in Stufen (`personenzahl_zeitraum`), und ein
Vertrag kann automatisch übernommen und noch nicht geprüft sein (ADR 0206).

## Entscheidung

Nennt die Abrechnung keine Personen im Objekt, schlägt der Server die Summe
der Personen aller **geprüften** Mietverhältnisse des Objekts vor, aber
**nur, wenn diese Summe an jedem Tag des Abrechnungszeitraums dieselbe ist**.

Im Einzelnen:

1. **Gezählt wird je Tag.** Für jeden Tag des Zeitraums die Summe der
   Personen aller Mietverhältnisse, die an diesem Tag laufen, gelesen wie
   beim Rechnen (jede Stufe gilt bis zum Tag vor der nächsten).
2. **Ist die Summe an jedem Tag gleich, ist sie der Vorschlag.** Folgt ein
   Mieter am nächsten Tag auf den anderen mit derselben Zahl, bleibt sie
   fest.
3. **Ändert sie sich im Zeitraum** (ein Auszug mit Leerstand, eine neue
   Stufe), gibt es keinen Vorschlag. Das Feld bleibt leer, und die Seite
   sagt, dass die Verträge wechselnde Personenzahlen nennen.
4. **Hat ein laufendes Mietverhältnis an einem Tag keine Stufe**, gibt es
   keinen Vorschlag, mit eigenem Satz.
5. **Mietverhältnisse mit ungeprüftem Vertrag** (automatisch übernommen und
   noch nicht abgehakt, ADR 0206) gehen nicht in die Summe ein. Der Vorschlag
   nennt sie, je Vertrag mit der Anschrift, die aus ihm gelesen ist (wie in
   `lib/server/vertragsordnung.ts`, ADR 0228), damit der Vermieter erkennt,
   welcher Vertrag gemeint ist.
6. **„Nur die erfassten Einheiten“** steht dabei, sobald eines gilt:
   - die Abrechnung nennt nicht genau so viele Einheiten, wie das Objekt im
     Bestand hat, auch wenn sie gar keine Zahl nennt;
   - eine Einheit des Objekts hat im Zeitraum keinen laufenden geprüften
     Vertrag;
   - eine Einheit wird nicht vermietet (`einheit.wird_vermietet = false`),
     etwa weil der Eigentümer selbst darin wohnt;
   - es liegt ein ungeprüfter Vertrag vor (Punkt 5).
7. **Nennt die Abrechnung selbst eine Zahl, gilt die.** Dann gibt es keinen
   Vorschlag.

Es wird nur addiert, nie geteilt.

## Begründung

Eine Summe, die das ganze Jahr gilt, ist eindeutig: Jede Abrechnung, die nach
Personen verteilt, meint in diesem Fall dieselbe Zahl. Sobald sich die Zahl
im Jahr ändert, verteilen Abrechnungen unterschiedlich, nach Personentagen,
nach einem Stichtag oder nach dem Stand bei Erstellung. Welche Zahl gemeint
war, weiß nur das Blatt. Ein Vorschlag, der dann trotzdem eine Zahl einträgt,
sieht aus wie eine Antwort und ist eine Vermutung (ADR 0065).

Ungeprüfte Verträge zählen nicht, weil die Abrechnung mit ihnen auch nicht
rechnet (ADR 0206). Ein Vorschlag „aus Ihren Mietverträgen“ darf sich nicht
auf Werte stützen, die der Vermieter noch nicht gesehen hat. Sie zu nennen,
statt sie still wegzulassen, sagt ihm, warum die Zahl kleiner sein kann.

Der Zusatz „nur die erfassten Einheiten“ schützt vor dem häufigsten Fehler:
eine Einheit ohne Vertrag oder eine selbst bewohnte. Dann wohnen im Haus mehr
Personen, als die Verträge nennen, und jeder Personenschlüssel rechnete mit
einer zu kleinen Summe. Wer nicht weiß, wie viele Einheiten das Haus hat,
kann auch nicht sagen, dass alle erfasst sind.

## Verworfene Alternativen

- **Der Stand am Ende des Zeitraums.** Einfach und immer eine ganze Zahl, aber
  bei einem Wechsel im Jahr eine Zahl, die die Abrechnung vielleicht nicht
  meint. Sie stünde vorbelegt da wie eine geprüfte.
- **Der Jahresdurchschnitt über Personentage.** Fachlich am genauesten, aber
  eine neue Rechenregel mit Teilung und Rundung, die eigens festgelegt und
  gegen Abrechnungen geprüft werden müsste. Für einen Vorschlag, den der
  Vermieter ohnehin bestätigt, zu viel.
- **Ungeprüfte Verträge mitzählen.** Der Vorschlag wäre vollständiger, stützte
  sich aber auf Werte, mit denen die Abrechnung selbst nicht rechnet.
- **Den Zusatz nur an der Zahl der Einheiten festmachen.** So war es zuerst
  gebaut (#765). Bei sechs Einheiten, von denen der Eigentümer eine selbst
  bewohnt, stimmte die Zahl, und der Vorschlag aus fünf Verträgen sah aus
  wie der des ganzen Hauses. Lasse, 2026-10-06, an #765.

## Folgen

- `lib/server/personen-im-objekt.ts`: die Zählung je Tag, rein, und das Laden
  von Einheiten, Mietverhältnissen, Stufen, ungeprüften Verträgen und deren
  gelesener Anschrift.
- `Abrechnungsvorschlag.personen_aus_vertraegen` in `lib/vertrag.ts` trägt
  Objekt, Art, Summe, Zahl der Verträge, den Zusatz und die ungeprüften
  Verträge.
- Die Prüfseite zeigt die Zeile nur bei einem Personenschlüssel, einer
  gelesenen Zahl oder einer Eingabe, belegt bei einer festen Summe vor (Ton
  „prüfen“, Herkunft daneben) und nennt die ungeprüften Verträge.
- Teurer wird: Ein Haus mit Mieterwechsel und Leerstand im Jahr bekommt nie
  einen Vorschlag. Das ist gewollt.
- 2026-10-06: **Die Prüfseite belegt die feste Summe nicht vor**, anders als
  im Punkt oben. Sie steht als Satz unter dem Feld, mit dem Knopf
  „… Personen übernehmen“; das Feld bleibt leer, bis der Vermieter ihn
  drückt (#800, `components/personen-aus-vertraegen.tsx`). Entscheidung Nico,
  2026-10-06: eine bewusste Handlung statt eines vorbelegten Werts. Dass die
  Zeile nur bei einem Personenschlüssel, einer gelesenen Zahl oder einer
  Eingabe steht und der Vorschlag nur für das gewählte Objekt gilt, kam
  danach in einer eigenen Einreichung.

## Offene Punkte

- Ob ein späterer Vorschlag aus früheren Abrechnungen (Issue #485) Vorrang vor
  den Verträgen bekommt, entscheidet #485.
- 2026-10-07: Entschieden in ADR 0323, für die Zahl der einzelnen Wohnung:
  eine ganze Zahl aus einer alten Abrechnung für ein ganzes Jahr wird still
  als Stufe eingetragen und gilt vor der Zahl aus dem Vertrag. Die Summe im
  Haus zählt sie mit wie jede andere Stufe.
