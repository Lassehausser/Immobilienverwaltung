---
id: 0344
titel: Bei Betriebs- und Heizkosten in einem Betrag gilt das Betriebskostenfeld, ist es leer, das Heizkostenfeld, und nichts wird zusammengezählt; ist eine Vorauszahlung als Summe geleert, gilt die andere als nicht klar gelesen
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/vertrag.ts
  - lib/beleg/vertragsangaben.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsanpassungen.ts
grundlage: []
verwandt: [0219, 0275, 0281, 0318]
ersetzt:
geprueft: entfaellt
---

## Kontext

Mancher Vertrag führt Betriebs- und Heizkosten in einem Betrag. Dafür gibt es
seit Issue #215 das Kästchen „Betriebs- und Heizkosten in einem Betrag“ auf
dem Prüfbildschirm. Gesetzt blendet es die Heizkostenzeile aus, und beim
Übernehmen gilt nur das Betriebskostenfeld.

Im Lauf vom 2026-10-08 (Issue #908, Notiz 11) war am Vertrag der
Finkelstraße das Betriebskostenfeld leer und das Heizkostenfeld trug 160 €.
Die Summenzeile 940 € war als Betriebskosten gelesen und nach ADR 0281,
Punkt 3 geleert worden. Lasse setzte das Kästchen, die Heizkostenzeile
verschwand, und beim Übernehmen wäre gar keine Vorauszahlung hinausgegangen.
Er hat es nur bemerkt, weil das Feld leer blieb. Sind beide Felder gefüllt,
fiel das zweite bisher still weg. Einen Test zu dem Kästchen gibt es nicht.

Die Zeilen a) bis e) dieses Vordrucks und seine Summenzeile kommen als ein
Block ohne Zeilen an. Gemessen am 2026-10-10: die Erkennung gibt Lagen nur je
Block, nicht je Zahl. Aus der Lage lässt sich die Zeile nur in einem von vier
Verträgen dieser Vordrucke bestimmen. Was sich bestimmen lässt, ist die Summe.

Lasse hat am 2026-10-09 entschieden (Frage O): „ja aber nicht zusammengelegt
da zählt das erste feld ich glaube es heißt betriebskosten das andere
verfällt“. Am 2026-10-10: die Auswahl schreibt Lasses Seite als Regel in
`lib/`, die Maske ruft sie auf. Die Lage der Zahl wird nur gebaut, wenn die
Messung trägt. Sie trägt nicht.

## Entscheidung

1. **Ein gemeinsamer Betrag.** Sind Betriebs- und Heizkosten als ein Betrag
   erklärt (gelesen oder vom Vermieter gesetzt), gilt:
   - das Betriebskostenfeld, wenn es einen Betrag trägt;
   - sonst das Heizkostenfeld;
   - das andere verfällt.

   Nichts wird zusammengezählt. Der gemeinsame Betrag steht als Vorauszahlung
   Betriebskosten im Konto, die Heizkosten ohne eigenen Betrag.

2. **Was verfällt, wird gesagt.** Fällt dabei ein Betrag über 0 weg, sagt ein
   Hinweis welcher. Trägt eines der beiden Felder einen Betrag, geht nie gar
   keine Vorauszahlung hinaus.

3. **Eine Regel an einer Stelle.** Die Auswahl ist eine reine Funktion in
   `lib/`. Die Maske ruft sie beim Setzen des Kästchens auf, und der Server
   wendet dieselbe Regel beim Übernehmen an. Gewählt wird, nicht gerechnet.

4. **Nach einer geleerten Summe ist die andere Vorauszahlung nicht klar.** Ist
   eine der beiden Vorauszahlungen nach ADR 0281, Punkt 3 als Summe geleert,
   hat das Modell die Zeilen dieses Blocks nachweislich falsch zugeordnet. Die
   andere Vorauszahlung bleibt mit ihrem Betrag stehen, gilt aber als nicht
   klar gelesen, mit einem leichten Hinweis, dass ihre Zeile unsicher ist.

## Begründung

**Das Betriebskostenfeld zuerst, weil der Server es schon so führt.**
ADR 0281, Punkt 2 legt einen Betrag, der in beiden Feldern steht, als
gemeinsamen in die Betriebskosten. Lasses Regel ist dieselbe Richtung, nur
auch für den Fall, dass bloß eines der beiden Felder gefüllt ist.

**Nicht zusammenzählen**, weil zwei gefüllte Felder fast immer bedeuten, dass
dieselbe Zahl doppelt oder die falsche Zeile gelesen ist. Eine Summe aus
beiden ergäbe eine Vorauszahlung, die nirgends steht (im Lauf 320 € oder
200 €).

**Nach einer geleerten Summe nicht mehr klar**, weil die Summe zeigt, dass
die Zuordnung der Zeilen falsch war. Im Lauf stand die Summe als
Betriebskosten und die echte Vorauszahlung als Heizkosten. Ohne Hinweis geht
sie mit Haken als Heizkosten durch. Die Zeile richtig zu bestimmen geht nicht
(siehe Kontext). Sie als unsicher zu zeigen geht.

## Verworfene Alternativen

**Beide Felder zusammenzählen.** So schlug es die Frage O für zwei gefüllte
Felder vor. Von Lasse verworfen.

**Die Zeile aus der Lage auf der Seite bestimmen**, wie in #787 erwogen.
Gemessen am 2026-10-10, siehe Kontext.

**Die übrig gebliebene Vorauszahlung in die Betriebskosten verschieben**,
wenn die andere als Summe geleert ist. Im Lauf wäre das richtig gewesen. An
einem Vordruck mit echter Heizkostenzeile wäre es falsch, und die Software
kann beides nicht unterscheiden.

**Die Auswahl allein in der Maske.** Dann rechnet die Oberfläche, und der
Server nimmt an, was sie schickt. Eine Regel an einer Stelle ist die Lehre aus
ADR 0297.

## Folgen

- Eine reine Funktion für die Auswahl in `lib/`, mit Tests: nur
  Betriebskosten, nur Heizkosten, beide, keines. Die Übernahme ruft sie, wenn
  der gemeinsame Betrag erklärt ist.
- Die Maske ruft dieselbe Funktion beim Setzen des Kästchens auf und zeigt den
  Hinweis zur verfallenen Zahl dort, wo der Betrag steht, nicht am Ende der
  Liste (Notiz 34). Das ist Nicos Hälfte. Neue Sätze sind Platzhalter, ihr
  Wortlaut kommt aus der Meldungsdurchsicht.
- Punkt 4 ist eine weitere Regel nach den drei aus ADR 0281. Die Folge steht
  dort.
- 2026-10-11: **Eine weitere Regel nach ADR 0281, Punkt 3** (Lasse am
  2026-10-11, Frage 22c): eine Vorauszahlung, die genau so gross ist wie
  die gelesene Gesamtmiete, und neben der noch ein weiterer Mietbetrag ueber
  null steht, ist die Gesamtmiete und bleibt leer. Sie greift nur, wenn keine
  Kaltmiete gelesen ist; dort greift Punkt 3 aus ADR 0281 nicht, weil er die
  Kaltmiete unter den Summanden verlangt. Ist eine Kaltmiete gelesen, sagt
  keine Regel, welche der beiden Zahlen falsch ist, und es bleibt beim Befund
  der Summenprobe. Eine Sache bleibt aussen vor, weil sie bei Gewerbe die
  ganze Miete sein kann (Durchsicht vom 2026-10-11). Anlass:
  ein Vertrag in Mark mit „1.230,- DM“ als Betriebskosten neben „180,- DM“,
  zusammen 1.230,- DM. Gilt fuer Euro und Mark; bei Mark rechnen die Proben
  in Pfennig und nehmen einem geleerten Betrag den Vorschlag „umrechnen“
  (ADR 0343).
- 2026-10-26: Ein gemeinsamer Betrag gilt auch bei „d + e“ in der
  Heizkostenzeile und bei einer Vorauszahlung für „sämtliche Betriebskosten“
  ohne Heizkostenzeile; die Anmerkung des Modells zählt nur mit ganzen Wörtern
  (ADR 0421, Punkt 9, Issue #1317).
- 2026-11-11: **Der gemeinsame Betrag gilt auch für jede Mieterhöhung, die
  mit dem Vertrag bestätigt wird** (Issue #1649, Notiz 8; Lasse am
  2026-11-10). Kommt bei der Übernahme `vorauszahlung_gemeinsam` mit, plant
  `planeAnpassungen` jede Stufe nach Punkt 1: der gemeinsame Betrag als
  Vorauszahlung Betriebskosten, die Heizkosten 0, wie am Vertrag
  (`neueBetraegeDerErhoehung` in `lib/server/vertragsanpassungen.ts`). Ein
  fehlender Heizkostenbetrag ist dann kein Mangel, weder in
  `bestaetigungsmaengel` noch sonst. Nennt die Erhöhung keine Vorauszahlung,
  bleibt die geltende stehen. Was nach Punkt 2 dabei verfällt, sagt die Maske
  an der Erhöhung, wie am Vertrag; das ist Nicos Hälfte.

## Offene Punkte

- 2026-10-10: Verrutschte Betragszeilen bleiben ohne Formularkatalog
  (ADR 0084, offener Punkt aus ADR 0219). Punkt 4 fängt nur den Fall, der sich
  an einer Summe zeigt.
