---
id: 0167
titel: Einmal prüfen, und was auffällt wird gesagt
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/mietverhaeltnisse-erfassung.tsx
verwandt: [0117, 0126, 0132, 0160, 0165]
ersetzt:
grundlage:
  - "§ 551 Abs. 1 BGB"
geprueft: nein
---

## Kontext

Der Schritt „Mietverhältnisse" zeigt für jedes Mietverhältnis ein volles
Formular: Name des Hauptmieters, weitere Personen, Beginn und Ende, Kaution,
Mietstufen, Vorauszahlungen, Personenzahlen.

Fast alles davon hat der Vermieter zwei Schritte vorher schon gesehen. Der
Prüfbildschirm liest Name, Mietbeginn, Kaltmiete, Kaution und beide
Vorauszahlungen aus dem Mietvertrag, zeigt sie mit Fundstelle im Dokument, und
der Vermieter bestätigt sie mit „Übernehmen und anlegen". Hier stehen sie ein
zweites Mal, in voller Höhe, ohne dass sich etwas geändert hätte.

Gleichzeitig fällt nichts auf, was auffallen müsste. Zwei Fälle aus einem
Durchgang des Projektinhabers am 2026-09-22:

- **Kaltmiete 70 EUR bei 1.800 EUR Kaution.** Eine der beiden Zahlen ist falsch
  gelesen; welche, weiß die Maske nicht, aber dass sie nicht zusammenpassen,
  sieht sie.
- **„Gilt ab 11.09.2026" bei einem Vertrag von 1998.** Für die Zeit davor ist
  der Betrag damit unbekannt — die Abrechnung eines früheren Jahres rechnet
  ohne ihn.

Beides geht heute durch und fällt erst in einer Abrechnung auf, die schon beim
Mieter liegt.

## Entscheidung

**Ein Mietverhältnis, an dem nichts offen ist und nichts auffällt, wird
eingeklappt gezeigt.** Eine Zeile: Zeitraum, Kaltmiete, Zahl der Personen im
Vertrag. Daneben „Angaben ändern", das die Karte wieder aufmacht. Wer geändert
hat, bleibt offen.

**Ein Mietverhältnis, an dem etwas offen ist oder auffällt, steht wie bisher
offen da.** Es wird nichts versteckt, was Arbeit macht.

**Zwei Plausibilitätsprüfungen, als Hinweis und nicht als Sperre:**

- **Kaution über drei Kaltmieten.** Gemessen an der Grundmiete, die am
  Mietbeginn gilt, und nur bei Nutzungsart „Wohnen".
- **Die früheste Stufe beginnt nach dem Mietbeginn.** Für jede der drei Reihen
  einzeln: Miete, Vorauszahlung, Personenzahl.

## Begründung

**Bestätigt ist bestätigt.** Der Prüfbildschirm ist der Ort, an dem der
Vermieter die Angaben gegen das Dokument hält — dort steht die Fundstelle
daneben. Sie danach ein zweites Mal zu zeigen, ohne Dokument und ohne
Fundstelle, fügt nichts hinzu und sieht nach ungetaner Arbeit aus. Dasselbe
Muster wie ADR 0117 für die übernommene Vertragskarte.

**Einklappen ist keine Verkürzung, solange es an eine Bedingung hängt.** Die
Bedingung ist hier die Vollständigkeit plus die Abwesenheit eines Hinweises —
also genau das, was auch „Weiter" erlauben würde. Was zusammengefaltet wird,
hätte auf dem Bildschirm nichts mehr zu sagen gehabt.

**Gegen die Grundmiete, nicht gegen die Gesamtmiete.** ADR 0126 führt die
sonstige Miete neben der Grundmiete und nicht in ihr, ausdrücklich weil
Kappungsgrenze und Kautionsgrenze an der Grundmiete hängen. Die Prüfung nimmt
deshalb `s.a` und nicht `s.a + s.b`.

**Nur bei Wohnraum.** Die Grenze von drei Monatsmieten gehört zur
Wohnraummiete. Bei Gewerbe ist eine höhere Sicherheit üblich, und ein Hinweis
wäre dort schlicht falsch.

**Hinweis und nicht Sperre.** Beide Fälle kommen wirklich vor: eine Kaution
kann aus einem Altvertrag stammen, und eine Mietstufe kann berechtigt erst
später beginnen, wenn die frühere Miete unbekannt ist. Ein Vermieter mit dem
Vertrag vor sich weiß es besser als diese Maske. Wer aufgehalten wird, wo er im
Recht ist, lernt, Hinweise wegzuklicken.

## Verworfene Alternativen

**Die Felder aus dem Prüfbildschirm nehmen und nur hier fragen.** Dort stehen
sie neben der Fundstelle im Dokument — das ist der Ort, an dem sich prüfen
lässt, ob der gelesene Wert stimmt. Ihn aufzugeben, um eine Doppelung zu
beheben, gäbe das Bessere für das Schlechtere auf.

**Den Schritt „Mietverhältnisse" ganz streichen.** Er trägt Dinge, die kein
Mietvertrag hergibt: weitere Personen mit ihrer Rolle, spätere Mietstufen,
Änderungen der Personenzahl. Und er ist der einzige Weg für eine Einheit, zu
der kein Vertrag hochgeladen wurde.

**Die Kaution beim Überschreiten abweisen.** Sie geht in keine Abrechnung ein
(ADR 0132). Eine Sperre für einen Wert, der nichts beeinflusst, wäre reine
Strenge.

**Auf drei Monatsmieten zurückrechnen und den Wert vorschlagen.** Welche der
beiden Zahlen falsch gelesen ist, weiß die Maske nicht. Ein Vorschlag würde
raten und sähe aus wie Wissen.

## Folgen

- `components/mietverhaeltnisse-erfassung.tsx`: zwei reine Funktionen
  `grundmieteAmBeginn` und `plausibilitaet` sowie ein Zustand `aufgeklappt`.
  Gemerkt wird nur das Aufklappen — was Arbeit braucht, lässt sich nicht
  zuklappen.
- Die Prüfung auf die früheste Stufe spiegelt den Fall `luecke` aus
  `offenePunkteMietverhaeltnis` (`lib/modell.ts`). Dort fällt er nach dem
  Speichern auf, hier schon davor. Dieselbe Regel an zwei Stellen, mit Absicht:
  der Server bleibt die Wahrheit.

## Offene Punkte

- **2026-09-22:** Die Aussage „Bei Wohnraum sind höchstens drei Kaltmieten
  zulässig" steht als Satz in der Oberfläche. Ihre Grundlage ist
  § 551 Abs. 1 BGB, und sie ist **nicht anwaltlich geprüft** — wie jede
  Paragraphenangabe in diesem Repository. Sie hindert niemanden, aber sie
  behauptet etwas.
- **2026-09-22:** Eine Kaution in Raten ist nach derselben Vorschrift zulässig
  und wird hier nicht unterschieden. Wer die erste Rate einträgt, bekommt
  keinen Hinweis; wer die Gesamtsumme einträgt, bekommt ihn zu Recht.
