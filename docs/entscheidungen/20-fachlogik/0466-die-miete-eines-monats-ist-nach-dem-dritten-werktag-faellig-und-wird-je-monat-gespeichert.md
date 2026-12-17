---
id: 0466
titel: Die Miete eines Monats ist nach dem dritten Werktag fällig, wird je Mietverhältnis und Monat gespeichert, und die Jahresbestätigungen gelten als Monate weiter
status: entschieden
datum: 2026-11-04
bereich: fachlogik
betrifft:
  - lib/finanzen/mieteingang.ts
  - lib/finanzen/kennzahlen.ts
  - lib/server/mieteingang.ts
  - lib/server/finanzen.ts
  - lib/server/pruefung.ts
  - lib/server/abrechnung.ts
  - lib/zahlungen.ts
  - app/api/mieteingaenge/route.ts
  - app/anbindung/typen.ts
  - supabase/migrations/
  - tests/isolation.test.ts
grundlage:
  - "§ 556b Abs. 1 BGB"
verwandt: [0157, 0303, 0393, 0397, 0399, 0457, 0458]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0457 und ADR 0458 legen die Kachel „Mieteingang“ und das Fenster
„Mieteingänge“ fest: je Mietverhältnis und Monat, ob die Miete bezahlt ist.
Offen blieben dort: ab welchem Tag ein Monat fällig ist, welche Monate das
Fenster zeigt, was aus den Jahresbestätigungen nach ADR 0399 wird, und ob
„bezahlt“ künftig genau einen Monat meint. Issue #1539 beschreibt die
Serverhälfte und lässt den Speicher dem Bau.

Am 2026-11-04 hat der Projektinhaber die Fragen am Issue beantwortet
(Kommentare vom selben Tag, Fragen 1 bis 12). Wörtlich zu einzelnen Punkten:

- zur Fälligkeit: „ja“ auf „nach dem dritten Werktag, Samstage und
  bundesweite Feiertage zählen nicht als Werktag“;
- zum Beginn des Fensters: „ab Anfang des laufenden Abrechnungsjahres“;
- zu einem bestätigten Jahresbetrag: „es wird von unten aufgefüllt. Immer.
  aber es muss ein vielfaches der monatsmiete sein“;
- zur Vorauszahlung in der Abrechnung bei einem teilweise bezahlten Jahr:
  „sie fragt nach das kann aber weggeklickt werden“.

Am Stand von `main` 2c279728 nachgesehen: Die Anwendung schreibt in `zahlung`
nur bestätigte Summen (`art = 'vermieter_bestaetigt'`). Einzelzahlungen
eines Bankkontos kommen heute nirgends herein (#1509).

## Entscheidung

**Ob die Miete eines Monats bezahlt ist, steht je Mietverhältnis und Monat in
einer eigenen Tabelle. Fällig ist ein Monat nach seinem dritten Werktag. Die
Jahresbestätigungen bleiben stehen und gelten als bezahlte Monate, bis ein
Klick im Fenster etwas anderes sagt.**

1. **Fälligkeit.** Die Miete eines Monats ist ab dem Tag nach seinem dritten
   Werktag fällig. Werktage sind Montag bis Freitag ohne die bundesweiten
   Feiertage: Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt,
   Pfingstmontag, 3. Oktober, 25. und 26. Dezember. Landesfeiertage zählen
   als Werktag. Die Kachel gilt dem letzten fälligen Monat.
2. **Drei Zustände je Monat:** bezahlt, nicht bezahlt, unbekannt. Einen
   Betrag je Monat gibt es nicht, also auch keine Teil- und keine
   Überzahlung. Unbekannt ist ein Mietverhältnis, für das im betrachteten
   Zeitraum kein Monat bezahlt ist.
3. **Welche Monate das Fenster zeigt.** Je Mietverhältnis die Monate des
   laufenden Abrechnungszeitraums seines Objekts bis zu dessen Ende, frühestens
   ab dem Mietbeginn und höchstens bis zum Mietende. Kommende Monate lassen
   sich im Voraus bestätigen. Der vorige Abrechnungszeitraum bleibt dazu im
   Fenster, solange in ihm für dieses Mietverhältnis ein fälliger Monat nicht
   bezahlt ist. Laufend ist der Zeitraum, in dem der letzte fällige Monat
   beginnt. Ein voriger Zeitraum, der vor dem Start des Fensters am
   2026-11-04 endete, war nie im Fenster und kommt nicht dazu; sonst stünde
   beim Start jedes unbestätigte Vorjahr darin.
4. **Ein Klick gilt für genau ein Mietverhältnis und einen Monat.** Gespeichert
   wird er als Zeile mit `bezahlt` wahr oder falsch, eine je Mietverhältnis und
   Monat, mit dem Zeitpunkt des Klicks. Das Zurücknehmen schreibt `bezahlt =
   false` und löscht nicht: sonst lebte eine Jahresbestätigung darunter wieder
   auf.
5. **Die Jahresbestätigungen nach ADR 0399** bleiben in `zahlung` und werden
   beim Lesen in Monate übersetzt. Eine Zeile im Fenster geht ihnen immer vor.
   - „vollständig gezahlt“ gilt für jeden Monat des Zeitraums, der bis
     `miete_bestaetigt_bis` endet.
   - Ein Betrag wird vom ältesten Monat des Zeitraums an aufgefüllt, Monat für
     Monat mit der in diesem Monat geltenden Gesamtmiete aus Kaltmiete und
     Vorauszahlung. Verteilt wird nur, wenn der Betrag genau nach einem vollen
     Monat aufgeht; sonst gilt kein Monat aus diesem Betrag als bezahlt. Ein
     Monat ohne bekannte Kaltmiete beendet das Auffüllen ohne Ergebnis.
6. **„bestätigt am“ in der Kachel** ist der späteste Klick auf „bezahlt“ im
   Monat der Kachel, der noch gilt. Ohne Klick steht kein Datum da, auch wenn
   der Monat aus einer Jahresbestätigung bezahlt ist.
7. **Finanzen** lesen Monate. Je Mietverhältnis gilt als eingegangen die
   Gesamtmiete der bezahlten Monate bis zum Ende der begonnenen Monate (ADR
   0393), gegen das Soll derselben Spanne. Einzelzahlungen gehen weiter vor
   (ADR 0157). Die Annahme „seit der letzten Bestätigung alles bezahlt“ (#1234)
   nimmt jeden begonnenen Monat ohne Bezahlung als bezahlt an.
8. **Abrechnung.** Die Vorauszahlung gilt im Schritt Kosten nur dann aus der
   Miete als vollständig gezahlt, wenn jeder Monat des Mietverhältnisses im
   Abrechnungszeitraum bezahlt ist. Fehlt ein Monat, fragt der Schritt Kosten
   wie bisher nach der geleisteten Vorauszahlung, und der Vermieter beantwortet
   die Frage mit einem Klick.
9. **Bankkonto.** Eine Einzelzahlung der Art `miete` an einem Mietverhältnis
   im Monat erscheint als „überwiesen ‹Tag›“ mit dem frühesten Tag, und der
   Monat ist bezahlt. Bis eine Überweisung einem Mietverhältnis zugeordnet
   werden kann (#1509, #502), kommt das nicht vor.

## Begründung

**Der dritte Werktag**, weil die Kachel sonst an jedem Monatsersten in Ocker
„0 von n“ zeigte, obwohl jeder Mieter pünktlich zahlt. Die Vorschrift lässt
dem Mieter bis zum dritten Werktag Zeit. Die Liste der Feiertage ist die
bundesweite, weil Objekte in mehreren Ländern liegen können und das Haus kein
Land kennt; ein Landesfeiertag verschiebt die Kachel um höchstens einen Tag.

**Eine eigene Tabelle**, weil der eindeutige Index aus Migration 0140 eine
bestätigte Miete je Mietverhältnis und Zeitraumende hält. Zwölf Zeilen
`zahlung` je Jahr gingen nur mit einem neuen Index, und jeder bisherige Leser
müsste lernen, Monatszeilen von Summen zu unterscheiden.

**Jahresbestätigungen lesen statt umschreiben**, weil das Auffüllen eines
Betrags die Gesamtmiete je Monat braucht, und die rechnet der Kern, keine
Migration in SQL. Ein Umschreiben beim ersten Klick hätte in zwei Tabellen
geschrieben (ADR 0397). Mit `bezahlt = false` als eigener Zeile bleibt das
Lesen eindeutig: die Zeile im Fenster gilt, sonst die Jahresbestätigung.

**Der vorige Zeitraum bleibt**, solange dort etwas offen ist, weil die
Dezembermiete sonst am Tag nach dem Jahreswechsel aus dem Blick geriete,
bevor sie eingehen konnte.

**In der Abrechnung nur das ganze Jahr**, weil ein vergessener Klick im
Dezember sonst als Nachforderung gegen den Mieter im Brief stünde. Die Frage
im Schritt Kosten kostet einen Klick.

## Verworfene Alternativen

- **Fällig am Ersten des Monats**, wie die Abweichung vom Soll in ADR 0393.
  Siehe Begründung.
- **Eine Zeile `zahlung` je Monat.** Siehe Begründung.
- **Die Jahresbestätigungen einmal in Monate umschreiben.** Siehe Begründung.
- **Ein Betrag, der nicht aufgeht, füllt die vollen Monate** und lässt den Rest
  liegen. Verworfen vom Projektinhaber (Frage 8).
- **Fenster ab Mietbeginn.** Ein Vertrag von 2015 hätte rund 130 offene Monate
  gezeigt (Frage 3).
- **Die Abrechnung zählt die bezahlten Monate eines teilweise bezahlten Jahres
  als geleistete Vorauszahlung.** Siehe Begründung (Frage 11).

## Folgen

- Migration 0151 legt die Tabelle an, mit Zugriffsregel nach ADR 0192 und
  Isolationstest im selben Commit.
- Die Frage „Miete ‹Jahr› noch nicht bestätigt“ in den Finanzen entfällt, sobald
  das Fenster angebunden ist. Bis dahin schreibt sie weiter eine
  Jahresbestätigung, und Punkt 5 liest sie als Monate.

## Offene Punkte

- Ob die Fälligkeit nach § 556b Abs. 1 BGB so stimmt, und ob ein Samstag als
  Werktag zählt. Nicht anwaltlich geprüft.
- Landesfeiertage, sobald ein Objekt sein Bundesland kennt.
