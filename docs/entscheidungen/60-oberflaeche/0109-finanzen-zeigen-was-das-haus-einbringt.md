---
id: 0109
titel: Der Bereich Finanzen zeigt, was ein Haus einbringt, und rechnet beim Lesen
status: entschieden
datum: 2026-09-15
bereich: oberflaeche
betrifft:
  - supabase/migrations/0040_anschaffung_und_darlehen.sql
  - lib/finanzen/kennzahlen.ts
  - lib/server/finanzen.ts
  - lib/vertrag.ts
  - app/api/finanzen/[jahr]/route.ts
  - app/api/objekte/[id]/finanzierung/route.ts
  - app/(anwendung)/finanzen/page.tsx
  - app/(anwendung)/finanzen/[id]/page.tsx
  - app/anbindung/typen.ts
  - components/kennzahl.tsx
  - components/diagramme.tsx
  - components/finanzkacheln.tsx
  - components/finanzierungsformular.tsx
  - components/hauptnavigation.tsx
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0002, 0045, 0047, 0063, 0077, 0082, 0093]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Anwendung erfasst seit der Einrichtung alles, was ein Vermieter über sein
Haus weiß: die Mietstufen je Vertrag (ADR 0075), die Vorauszahlungen, die
geprüften Rechnungen mit ihrem Verteilerschlüssel, die bestätigten
Zahlungseingänge (ADR 0077). Ausgewertet wird davon nur, was die
Betriebskostenabrechnung braucht.

Die Frage, die sich ein Vermieter mit zwei Häusern jedes Jahr stellt — was
bringt das Haus, was kostet es mich, was bleibt nach der Bank —, beantwortet
bis heute seine Tabellenkalkulation. Die Daten dafür liegen längst im System;
es fehlt nur der Ort, an dem sie zusammenkommen.

Zwei Angaben fehlen tatsächlich: was das Haus gekostet hat und womit es
bezahlt wurde. Ohne Kaufpreis gibt es keine Rendite, ohne Darlehen keinen
Cashflow nach Kapitaldienst.

Der Projektinhaber hat den Bereich am 2026-09-15 gewünscht, mit dem Maßstab
der Kennzahlen, die Renditerechner und Vermietertabellen üblicherweise führen.

## Entscheidung

Die Hauptnavigation trägt einen siebten Punkt **Finanzen**, nach den
Abrechnungen. Die Seite zeigt für ein Wirtschaftsjahr über alle Häuser und je
Haus: Kaltmiete und Vorauszahlungen laut Vertrag, eingegangene Zahlungen,
Leerstand, Vermieterkosten, Nettomietertrag, Kapitaldienst mit Zins und
Tilgung, Cashflow vor Steuern, Bruttomietrendite, Nettomietrendite,
Eigenkapitalrendite, Kaufpreisfaktor, Beleihung und Schuldendienstdeckung.
Kaufpreis, Erwerbsnebenkosten und Darlehen werden dort je Haus erfasst.

Kaufpreis, Erwerbsnebenkosten und Darlehen liegen in zwei eigenen Tabellen
(`anschaffung`, `darlehen`, Migration 0040), nicht als Spalten an `objekt`.
Gelesen werden sie über einen Zugang je Jahr für den ganzen Bestand,
geschrieben je Haus.

Gespeichert wird ausschließlich, was im Kaufvertrag und in der
Jahresmitteilung der Bank steht. **Keine Kennzahl wird festgehalten** — jede
entsteht beim Lesen, in einem reinen Modul neben und nicht in
`lib/abrechnung/`.

**Diese Entscheidung greift in das Datenmodell und damit über die Oberfläche
hinaus.** Sie steht trotzdem hier, weil der Bereich sie ausgelöst hat; die
Wahl der Tabellen bestätigt der Gründer in der Durchsicht der Einreichung.
Bestätigt er sie nicht, ersetzt eine Entscheidung unter `10-datenmodell/`
diesen Teil.

## Begründung

**Rechnen beim Lesen, nicht beim Schreiben.** Eine gespeicherte Rendite
veraltet mit der nächsten Mietstufe, ohne dass es jemand merkt — dieselbe
Überlegung, mit der ADR 0047 die Abrechnung rechnet, ohne zu schreiben. Die
Finanzen halten nichts fest; sie sind eine Sicht.

**Eigene Tabellen statt Spalten an `objekt`.** Das Objektformular ist Schritt 4
der Einrichtung und fragt, was die Abrechnung braucht; der Kaufpreis gehört
nicht dazu. Eine Tabelle je Sache hält die beiden Wege auseinander.

**Die Restschuld ist der einzige Wert, den der Vermieter jährlich nachtragen
muss.** Alles andere am Darlehen steht einmal im Vertrag.

**Die Restschuld zum Stichtag ist der Anker, nicht die Darlehenssumme.** Aus
Summe, Zins und Rate ließe sich die Restschuld hochrechnen, aber jede
Sondertilgung der Vergangenheit liefe daran vorbei. Die Bank nennt den wahren
Stand einmal im Jahr; von diesem Tag aus wird vorwärts und rückwärts
gerechnet. Ein neuer Stichtag jährlich ist die einzige Pflege.

**Kein Tilgungssatz als Eingabe.** Er beschreibt das erste Jahr und ändert
sich mit jeder Rate. Abgebucht wird die Rate; aus Rate und Zins folgt die
Tilgung.

**Die Rendite eines Bestands ist die Rendite seiner Summen**, nicht der
Durchschnitt der Renditen: zwei Häuser mit 5 und 15 Prozent ergeben zusammen
nicht 10 Prozent. Fehlt bei einem Haus der Kaufpreis, bleibt die Rendite des
Bestands offen — eine Summe mit einem geschätzten Glied ist keine.

**Unbekannt ist nicht null.** Ohne Kaufpreis steht ein Gedankenstrich, keine
Rendite von null Prozent. Ohne erfasste Zahlungen heißt es „nicht erfasst",
nicht „0,00 EUR eingegangen". Die Regel aus ADR 0077 für die Miete gilt hier
für jede Zahl.

**Ein Armaturenbrett, mit Absicht.** ADR 0082 verbietet Kacheln, Summen und
Diagramme auf der Startseite, weil dort Aufgaben stehen. Die Finanzen zeigen
Ergebnisse, und Ergebnisse sind Zahlen. Die Regel „keine Zahl zum zweiten Mal"
bleibt: die Startseite verweist nicht hierher und wiederholt nichts von hier.

**Die Erklärungen stehen hinter dem Info-Knopf.** Jede Kachel erklärt in einem
Satz, wie ihre Zahl zustande kommt — wer weiß, was eine Nettomietrendite ist,
soll den Satz nicht jeden Tag lesen. Das ist die Regel des Designsystems vom
2026-09-14, auf Kennzahlen angewandt.

**Diagramme aus dem eigenen Baum.** Eine Diagrammbibliothek wäre eine
Abhängigkeit (Regel 7, ADR 0005) und brächte Farben und Schriften mit, die
nicht die des Designsystems sind. Drei Formen reichen: Säulen je Monat, eine
Brücke von der Kaltmiete zum Cashflow, der Restschuldverlauf als Fläche.

## Verworfene Alternativen

**Die Kennzahlen als Spalten an `abrechnung` festhalten.** Die Abrechnung
friert einen Stand ein, weil er an Mieter geht (ADR 0054). Die Finanzen gehen
an niemanden; ein eingefrorener Cashflow wäre falsch, sobald eine Rechnung
nachgetragen wird, und niemand sähe es.

**Nur die Oberfläche bauen und den Kern als Issue bestellen**, wie beim
Prüfbildschirm (ADR 0091) und beim Einnahmenabgleich (ADR 0093). Vorbereitet
und vom Projektinhaber am 2026-09-15 verworfen: Kaufpreis und Darlehen hätten
bis zur Route im Browserspeicher gelegen und keinen Rechnerwechsel überlebt.
Der Preis ist eine Einreichung, die die Eigentumsgrenze überschreitet und
deshalb auf die Freigabe des Gründers wartet.

**Die Kennzahlen in ganzen Monaten rechnen**, wie `monatsweise()` es für die
Vorauszahlung tut. Dort steht die Zahl neben dem Ist und eine Ungenauigkeit
fällt auf. Hier hängt die ganze Kette daran: ein Einzug am 15. Juli würde
Soll-Kaltmiete, Nettomietertrag, Cashflow und alle vier Renditen verschieben,
und ein Mieterwechsel mitten im Monat ist der Normalfall. Statt dessen liegt
die Kalenderarithmetik des Kerns als Abschrift daneben.

**Eine Diagrammbibliothek.** Siehe oben, dazu die Negativliste in ADR 0005.

**Steuern und Abschreibung.** Ein eigener Bereich; ADR 0002 nennt die
Vorbereitung der steuerlichen Unterlagen als späteren Kandidaten. Der Cashflow
heißt deshalb ausdrücklich „vor Steuern".

## Folgen

- Die Hauptnavigation hat sieben Punkte. Das Designsystem nennt den Punkt an
  beiden Stellen und führt vier neue Bausteine: Kennzahl, Diagramme,
  Finanzkacheln, Finanzierungsformular.
- Migration 0040 legt `anschaffung` und `darlehen` an, mit Zugriffsregel und
  Isolationstest im selben Commit (Regel 6).
- Zwei Zugänge kommen in `ZUGANG`: `GET /api/finanzen/[jahr]` und
  `PUT /api/objekte/[id]/finanzierung`. Beide Namen stehen in `ANGEBUNDEN`;
  sie kommen gemeinsam herein, weil ein Kaufpreis aus dem Browserspeicher zu
  einer Miete vom Server eine Rendite aus zwei Beständen wäre. Dazu ein
  Protokollvermerk `finanzierung.gespeichert` (ADR 0068).
- `lib/finanzen/` ist ein zweites reines Rechenmodul neben `lib/abrechnung/`.
  Es nimmt die Kalenderarithmetik der Stufen von dort und hält Regel 1: ganze
  Cent, Prozentsätze in Hundertsteln, jede Division über `geld.ts`. Es ist
  nicht Teil des Rechenkerns im Sinne von Regel 2 und wird von
  `scripts/pruefe-harte-regeln.mjs` nicht als solcher geprüft; es hat heute
  trotzdem keine Abhängigkeit.
- Diese Einreichung überschreitet die Eigentumsgrenze aus `.github/CODEOWNERS`
  und wartet deshalb auf die Freigabe des Gründers. Der Lauf `zustaendigkeit`
  ist bis dahin rot; das ist nach ADR 0059 der vorgesehene Zustand und kein
  Fehler.
- Der Zinsanteil eines Jahres ist eine Näherung auf den Cent: gerechnet wird
  Monat für Monat mit Zins auf die Restschuld, nicht nach der Tageskonvention
  der jeweiligen Bank. Je näher der Stichtag der Restschuld am Zeitraum liegt,
  desto genauer.
- Der Leerstandsanteil an den umlagefähigen Kosten ist nach Tagen geschätzt,
  nicht nach dem Verteilerschlüssel jeder Zeile gerechnet. Für den Cashflow
  reicht das; die Abrechnung rechnet es genau.

## Offene Punkte

2026-09-15: **Die Migration ist auf der Übungsdatenbank nicht angewendet.**
`npx supabase db push` steht aus, und `lib/database.types.ts` ist für die zwei
Tabellen von Hand nachgetragen statt erzeugt (ADR 0012). Vor dem
Zusammenführen ist beides nachzuholen.

2026-09-15: **Die Wahl der Tabellen ist von der Oberfläche aus getroffen.**
Bestätigt der Gründer sie in der Durchsicht nicht, ersetzt eine Entscheidung
unter `10-datenmodell/` diesen Teil.

2026-09-15: **Das Ist kommt als Jahressumme.** Was eingegangen ist, weiß das
System nur aus dem, was der Vermieter im Schritt Kosten bestätigt hat, und das
ist eine Summe für den ganzen Zeitraum. Die Säulen je Monat zeigen deshalb bis
zur Bankanbindung (ADR 0061) nur das Soll; die Seite sagt das.

2026-09-15: **Instandhaltung ohne Rechnung fehlt im Cashflow.** Gezählt wird,
was als geprüfter Beleg vorliegt. Ob es eine Rücklage als Planwert je Jahr
geben soll, ist nicht entschieden.

2026-09-15: **Häuser mit verschiedenem Wirtschaftsjahr** stehen in der Summe
nebeneinander, obwohl ihre Zeiträume sich nur überlappen. Die Monate der
Summe sind nach Kalendermonat zusammengelegt.

2026-09-18: **Der Satz „vor dem Zusammenführen" oben ist überholt.** Die
Einreichung ist am 2026-09-17 zusammengeführt worden (PR #123), ohne dass eines
der beiden geschehen wäre. Der Gründer hat in seiner Freigabe beide erneut
benannt: „Offen bleibt: Migration 0040 auf die gehostete Datenbank, und
lib/database.types.ts erzeugen statt von Hand." Sie bleiben also offen — nur
nicht mehr als Bedingung für das Zusammenführen. Nachgehalten als Issue #131.
Dass es überhaupt so weit kam, hat einen nennbaren Grund: das Konto, das die
Oberfläche baut, darf das Supabase-Projekt nicht sehen (`supabase orgs list`
und `projects list` antworten leer). Geprüft ist die Migration deshalb allein
auf der wegwerfbaren Instanz aus `pruefe.yml`.

2026-09-18: **Die Wahl der Tabellen ist bestätigt. Erledigt.** Der offene Punkt
darüber stellte die Bedingung, dass eine Entscheidung unter `10-datenmodell/`
diesen Teil ersetzt, falls der Gründer die Tabellen in der Durchsicht nicht
bestätigt. Er hat PR #123 am 2026-09-17 freigegeben und selbst
zusammengeführt. Die Bedingung ist damit nicht eingetreten.

2026-09-18: **Zwei Erklärsätze auf den Finanzseiten sind gestrichen.** Mit
PR #121 kam `components/__tests__/erklaerungen.test.ts` nach `main` und prüft
maschinell, was `docs/oberflaeche/designsystem.md` seit dem 2026-09-14 als
Absprache führt: Erklärungen stehen hinter einem Knopf, nie offen auf der
Seite. Eine eigene Entscheidung trägt die Regel nicht. Sie schlug an zwei
Stellen dieser Einreichung an, im Leerzustand der Übersicht und im Kopf der
Finanzierung. Beide Sätze erklärten, was die Seite tut, statt einen Zustand
oder einen Weg zu nennen. Sie sind vor dem Zusammenführen entfallen.
