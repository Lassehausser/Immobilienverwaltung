---
id: 0266
titel: Der Vorwegabzug geht an die Einheit, die ihn verursacht, und der Rest nur an die übrigen
status: entschieden
datum: 2026-10-04
bereich: fachlogik
betrifft:
  - lib/abrechnung/abrechnung.ts
  - lib/server/abrechnung.ts
  - lib/server/vorwegabzug.ts
  - lib/vertrag.ts
  - lib/ausgang/betriebskostenabrechnung.ts
grundlage:
  - "§ 556a Abs. 1 BGB"
verwandt: [0025, 0148, 0180]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0148 hat entschieden, **wie hoch** ein Vorwegabzug ist: der Vermieter
trägt den Betrag je Kostenart ein und nennt seine Quelle. Offen blieb, **wer**
ihn danach trägt. Die Umsetzung hat die Frage still beantwortet, und zwar
zweimal anders als gemeint (Issue #626):

- Der abgezogene Betrag landet beim Vermieter, an derselben Stelle wie
  Leerstand und Rundungsdifferenz.
- Die Gewerbeeinheit bleibt beim Rest im Nenner und zahlt dort ihren
  Flächenanteil ein zweites Mal mit — nur eben am kleineren Topf.

Am Beispiel: 1.200 € Müll in einem Haus mit einem Laden und zwei gleich großen
Wohnungen, der Laden verursacht 600 €. Heute zahlen Laden und Wohnungen je
200 €, der Vermieter 600 €. Gemeint war: der Laden 600 €, die Wohnungen je
300 €, der Vermieter nichts.

ADR 0180 nimmt in ihrem Kontext an, „der Rest wird auf die Wohneinheiten
verteilt". Der Golden Test des Rechenkerns bestätigt das scheinbar, weil der
Laden dort keine Einheit ist. Mit dem Laden als Einheit fällt der Fehler auf.

Dazu der offene Punkt aus ADR 0148: was gilt, wenn ein Haus mehr als eine
gewerbliche Einheit hat.

Drei Wahlen des Projektinhabers vom 2026-10-04.

## Entscheidung

**Erstens: jeder Vorwegabzug nennt die Einheit, die ihn verursacht.** Zur Wahl
stehen die Einheiten des Hauses mit Nutzung `gewerbe` oder `gemischt`. Gibt es
genau eine, ist sie vorbelegt. Mehrere gewerbliche Einheiten bekommen damit je
Kostenart je einen eigenen Abzug.

**Zweitens: der Betrag geht in die Abrechnung dieser Einheit**, als ihr Anteil
an der Kostenart. Er folgt dort denselben Wegen wie jeder andere Anteil einer
Einheit: auf die Mietzeiten nach Tagen, und was auf eine Zeit ohne
Mietverhältnis fällt, trägt der Vermieter (ADR 0025).

**Ausnahme: „in Pauschalmiete inbegriffen".** Wählt der Vermieter das, trägt er
den Betrag selbst. Für den Fall, dass der Vertrag der Einheit die Nebenkosten
in der Miete abgilt.

**Drittens: der Rest dieser Kostenart geht nur an die übrigen Einheiten.** Die
Einheit mit dem Abzug fällt aus dem Nenner — auch dann, wenn ihr Betrag in der
Pauschalmiete steckt. Bei Kostenarten ohne Abzug bleibt sie dabei wie jede
andere Einheit.

## Begründung

**Warum die Einheit den Betrag trägt.** Der Vorwegabzug ist der Teil der
Kosten, den die Einheit verursacht hat. Ihn beim Vermieter abzulegen, heißt:
der Vermieter trägt einen Vorwegabzug ein, damit das Gewerbe zahlt, was es
verursacht — und zahlt es danach selbst. Das ist das Gegenteil dessen, wozu
die Eingabe da ist.

**Warum sie beim Rest nicht mehr mitzahlt.** Der Betrag ist der **ganze**
Anteil der Einheit an dieser Kostenart, nicht ein Aufschlag auf ihren
Flächenanteil. Wer ihn eingibt und die Einheit trotzdem im Nenner lässt,
rechnet ihr die Kostenart zweimal an. Dass die Wohnungen den Rest unter sich
teilen, ist der Sinn des Abzugs: sie sollen nicht für das Gewerbe mitzahlen.

**Warum auch bei der Pauschalmiete.** Ob der Mieter des Ladens seinen Anteil
zahlt oder der Vermieter ihn für ihn trägt, ändert nichts daran, was auf die
Wohnungen fällt. Sonst zahlten die Wohnungen einen Teil der Kosten des Ladens,
nur weil dessen Vertrag pauschal ist.

**Warum je Abzug eine Einheit und nicht ein Abzug für alles Gewerbe.** Bei zwei
Läden verursacht oft nur einer überproportional — der Imbiss, nicht das
Nagelstudio. Ein gemeinsamer Betrag müsste sonst wieder nach Fläche aufgeteilt
werden, und das ist der Maßstab, den ADR 0148 als den schwächsten ausweist.
Die Einheit dazuzuschreiben kostet eine Auswahl, die bei einem einzigen
Gewerbe gar nicht erscheint.

**Warum die Vorbelegung.** Ein Haus mit genau einem Laden ist der Normalfall.
Dort ist die Antwort eindeutig, und eine Frage, deren Antwort feststeht, wird
nach dem dritten Mal mechanisch beantwortet.

## Verworfene Alternativen

**Der Betrag bleibt beim Vermieter, wie heute.** Begründbar nur, wenn der Laden
seine Kosten direkt beim Versorger zahlt. Dann stehen sie aber gar nicht in der
Rechnung des Hauses, und es gibt nichts abzuziehen. Für jeden anderen Fall
falsch.

**Immer der Laden, ohne Ausweg.** Einfacher. Ausgefallen, weil Gewerbeverträge
mit Pauschal- oder Inklusivmiete vorkommen; der Vermieter müsste dann einen
Betrag in eine Abrechnung schreiben, die der Mieter nach seinem Vertrag gar
nicht schuldet.

**Die Einheit bleibt beim Rest im Nenner.** Das ist der heutige Zustand.
Ausgefallen, siehe Begründung: der Betrag ist schon ihr ganzer Anteil.

**Bei mehreren gewerblichen Einheiten hält die Abrechnung an.** Sicher, aber es
verschiebt die Frage nur. Ausgefallen, weil die Auswahl je Abzug sie
beantwortet und der Fall mit einem einzigen Laden davon nichts merkt.

**Die Einheit am Rechenkern über ihre Nutzungsart erkennen.** Ausgefallen nach
ADR 0148, Folgen: der Rechenkern bekommt keine Nutzungsart. Er bekommt die
Einheit, auf die der Betrag fällt, und erfährt nicht, warum.

## Folgen

Die Tabelle `vorwegabzug` bekommt die Einheit und das Merkmal „in Pauschalmiete
inbegriffen". Bestehende Zeilen bekommen die Einheit, wo das Haus genau eine
gewerbliche hat; sonst bleibt sie leer, und die Abrechnung hält mit einem
Hindernis an, bis der Vermieter sie gewählt hat.

Je Haus, Jahr und Kostenart kann es künftig mehr als einen Abzug geben, einen
je Einheit. Die Summe der Abzüge einer Kostenart darf ihren Betrag nicht
übersteigen, wie bisher der einzelne.

Der Rechenkern bekommt je Kostenzeile die Einheit des Abzugs und ob der
Vermieter ihn trägt. Fehlt die Einheit, rechnet er wie bisher; damit bleiben
die Golden Tests aus ADR 0148 gültig.

Die Abrechnung der Gewerbeeinheit weist den Betrag als vorweg zugeordnet aus,
nicht als Flächenanteil. Die Abrechnungen der übrigen Einheiten nennen als
Bezugsgröße die Fläche ohne die Gewerbeeinheit.

Die Oberfläche (Schritt Kosten, ADR 0180) fragt die Einheit, wenn es mehr als
eine gibt, und das Merkmal „in Pauschalmiete inbegriffen". Bis sie das tut,
belegt der Server die Einheit vor, wo sie eindeutig ist.

## Offene Punkte

Ob „in Pauschalmiete inbegriffen" eine Eigenschaft des Mietverhältnisses ist
und nicht des Abzugs. Heute fragt die Software es je Abzug, weil der Mietvertrag
eines Gewerbes nirgends gelesen wird, der das sagen könnte. Ändert sich das,
gehört die Angabe an den Vertrag.

Wie eine Gewerbeeinheit abgerechnet wird, deren Vertrag mehr umlegt, als die
Betriebskostenverordnung für Wohnraum erlaubt. Diese Entscheidung regelt nur,
was auf sie entfällt, nicht, was ihr Vertrag darüber hinaus zulässt.
