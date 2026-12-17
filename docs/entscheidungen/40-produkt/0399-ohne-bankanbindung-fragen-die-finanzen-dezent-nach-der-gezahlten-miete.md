---
id: 0399
titel: Ohne Bankanbindung fragen die Finanzen dezent nach der gezahlten Miete, je Mietverhältnis und Abrechnungsjahr mit „vollständig gezahlt“ oder einem Betrag; die bestätigte Miete steht als Eingang gegen das Soll, und eine vollständig gezahlte Miete gilt auch für den Vorschuss im Schritt Kosten
status: ersetzt
datum: 2026-10-18
bereich: produkt
betrifft:
  - lib/server/finanzen.ts
  - lib/finanzen/kennzahlen.ts
  - lib/server/pruefung.ts
  - lib/zahlungen.ts
  - lib/vertrag.ts
  - app/api/
  - supabase/migrations/
  - tests/isolation.test.ts
grundlage: []
verwandt: [0077, 0109, 0111, 0157, 0171, 0303, 0318, 0353, 0393, 0398]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #702, Punkt 1 (Gesamtprüfung vom 2026-10-05): ein Haus mit 800 €
Kaltmiete und 200 € Vorauszahlung im Monat steht rot „9.600 € unter Soll“,
obwohl alles bezahlt ist. Am Code auf `origin/main` e6487840 nachgesehen:

- Das Soll ist Kaltmiete plus Vorauszahlung (`lib/finanzen/kennzahlen.ts:513-525`,
  `sollIm` an `:341`, je Monat `:543`).
- Eingegangen ist, was als Zahlung an einem Mietverhältnis steht
  (`lib/server/finanzen.ts`, Abschnitt „Eingegangen ist …“ nach der
  Kostenschleife). Ohne Bankanbindung sind das nur die Vorauszahlungen, die
  der Vermieter im Schritt Kosten der Abrechnung bestätigt hat
  (`setzeZahlung`, `lib/server/pruefung.ts:997`; Stand je Mietverhältnis
  `:866-973`; Spalte `zahlung.vorauszahlung_vollstaendig` aus
  `supabase/migrations/0094_vorauszahlung_vollstaendig.sql:24`).
- Die Vorrangregel „Einzelzahlungen schlagen die bestätigte Summe“ steht in
  `lib/zahlungen.ts:93-99` (`istImZeitraum`, ADR 0157, Punkt 3).

ADR 0303 hat für die Abrechnung festgelegt: als geleistet gilt, was der
Vermieter je Mietverhältnis und Zeitraum für die Vorauszahlung angibt,
„vollständig gezahlt“ oder ein Betrag; Mietzahlungen zählen dafür nie, und wie
eine Gesamtzahlung vom Konto aufzuteilen ist, wird mit dem Kontoimport
entschieden. Die Bankanbindung (#502) gibt es noch nicht.

Die Abweichung vom Soll rechnet nach ADR 0393 (Einreichung
`entscheidung-buendel-0`, am 2026-10-18 noch nicht auf `main`) nur über die
begonnenen Monate bis heute.

Lasse am 2026-10-18 (Antworten 18, 37 bis 39): ohne Bankanbindung fragt das
System dezent nach der gezahlten Miete, nicht nur nach dem Vorschuss; der Ort
sind die Finanzen. Die Einzelheiten unten sind seine Antworten.

## Entscheidung

**Ohne Bankanbindung fragen die Finanzen nach der gezahlten Miete, dezent und
ohne anzuhalten. Was der Vermieter dort bestätigt, steht als Eingang gegen das
Soll.**

1. **Der Ort ist die Finanzen, beim Haus.** Eine unaufdringliche Zeile
   „Miete <Abrechnungsjahr> noch nicht bestätigt“ mit einem Knopf. Kein
   Fenster, keine Sperre: die Finanzen halten nicht an (ADR 0353, Punkt 4).
2. **Bestätigt wird je Mietverhältnis und Abrechnungsjahr**, auf eine von zwei
   Weisen, wie die Vorauszahlung in ADR 0303:
   - **„Vollständig gezahlt“**: ein Klick. Er folgt dem vereinbarten Betrag aus
     Kaltmiete und Vorauszahlung; wird der Vertrag später berichtigt, gilt der
     berichtigte Betrag.
   - **Ein Betrag**: die Summe, die für die Miete eingegangen ist.
3. **Im laufenden Abrechnungsjahr heißt es „bis heute vollständig“** und gilt
   für das Soll der begonnenen Monate, wie die Abweichung nach ADR 0393.
4. **Was als Eingang gegen das Soll steht:**
   - ist die Miete bestätigt, die bestätigte Gesamtmiete gegen Kaltmiete plus
     Vorauszahlung;
   - ist nur die Vorauszahlung bestätigt (im Schritt Kosten), die bestätigte
     Vorauszahlung gegen die vereinbarte Vorauszahlung, und die Kaltmiete
     steht als „nicht erfasst“;
   - ist nichts bestätigt, ist das Eingegangene unbekannt und nicht null
     (ADR 0157, Punkt 4).
5. **„Vollständig gezahlt“ in den Finanzen gilt auch für den Vorschuss.** Im
   Schritt Kosten der Abrechnung steht die Vorauszahlung dieses
   Mietverhältnisses und Jahres danach schon als gezahlt da, sichtbar und ohne
   weitere Handlung. Umgekehrt gilt eine Bestätigung im Schritt Kosten nur für
   den Vorschuss, nie für die Kaltmiete.
6. **Einzelzahlungen gehen weiter vor.** Liefert die Bank Einzelzahlungen
   (#502), schlagen sie die bestätigte Summe, wie in `lib/zahlungen.ts`
   (ADR 0157, Punkt 3). Beide werden nie addiert.

## Begründung

**Nach der Miete fragen, nicht nur Vorschuss mit Vorschuss vergleichen.** Die
Finanzen sollen zeigen, was ein Haus einbringt (ADR 0109). Ein Vergleich nur
der Vorauszahlungen beseitigte das falsche Rot, ließe die Kaltmiete aber für
immer „nicht erfasst“, bis eine Bank angebunden ist — beim
selbstverwaltenden Kleinvermieter oft nie. Ein Klick je Mietverhältnis und
Jahr ist billig, und der Vermieter weiß die Antwort.

**In den Finanzen, dezent**, weil die Frage dort ihren Sinn hat und nichts an
ihr hängt. Eine Abfrage beim Erstellen der Abrechnung fragte im falschen
Augenblick nach einer Angabe, die die Abrechnung nicht braucht (ADR 0303:
Mietzahlungen zählen für sie nie).

**„Vollständig gezahlt“ gilt für den Vorschuss mit**, weil die vollständige
Miete die Vorauszahlung einschließt: wer alles bekommen hat, hat auch den
Vorschuss bekommen. Das ist keine Aufteilung einer Gesamtzahlung, die ADR 0303
dem Kontoimport vorbehält, sondern eine Angabe des Vermieters über beide
Teile. Umgekehrt sagt ein gezahlter Vorschuss nichts über die Kaltmiete.

**Dasselbe Muster wie die Vorauszahlung**, damit der Vermieter eine Bauart
kennt und der Server eine Vorrangregel. Gespeichert wird die unterste Stufe,
die vorliegt (ADR 0171), und Einzelzahlungen der Bank lösen die Bestätigung ab,
ohne dass er etwas umstellt.

## Verworfene Alternativen

**Nur Vorschuss mit Vorschuss vergleichen** und die Kaltmiete „nicht erfasst“
nennen, bis die Bank angebunden ist (Vorschlag in #702 und drei Zeilen vom
2026-10-18 vor Lasses Antwort). Siehe Begründung.

**Die Frage nur beim Erstellen der Abrechnung stellen.** Siehe Begründung.

**Ein Fenster oder eine Sperre in den Finanzen, bis die Miete bestätigt
ist.** Widerspricht ADR 0353, Punkt 4, und dem Wunsch nach einer dezenten
Frage.

**Zwölf Bestätigungen je Jahr.** ADR 0157, Punkt 5: eine Eingabe ist billiger
als zwölf, und für den Vergleich genügt die Summe.

## Folgen

- Eine Migration (Strang b, Migration 0140) gibt der bestätigten
  Zahlung einen Platz für „Miete vollständig“ neben
  `vorauszahlung_vollstaendig`, mit derselben Bedingung (nur bei
  `vermieter_bestaetigt`). Ob als neue Spalte oder als eigene Art, entscheidet
  der Bau; eine neue Tabelle hätte Regel und Isolationstest im selben Commit
  (Regel 6).
- Eine Route zum Bestätigen in den Finanzen (`app/api/`, vermutet neben der
  Route der Finanzen), gebaut wie `setzeZahlung`: entweder vollständig oder
  ein Betrag, nicht beides.
- `ladeFinanzuebersicht` und `rechneObjekt` unterscheiden die drei Fälle aus
  Punkt 4; die Antwort sagt je Haus, ob die Miete bestätigt ist, nur die
  Vorauszahlung oder nichts, und nennt die Mietverhältnisse ohne Bestätigung.
- Der Schritt Kosten (`lib/server/pruefung.ts`) liest eine vollständig
  bestätigte Miete als vollständig gezahlte Vorauszahlung. Die Oberfläche
  zeigt dort, woher die Angabe kommt (Nico).
- Die Zeile in den Finanzen und ihr Knopf sind Nicos; der Satz ist ein
  Platzhalter, bis Nico ihn schreibt.
- 2026-10-18: **Unter der Annahme „seit der letzten Bestätigung alles
  bezahlt“** (Issue #1234, Lasse, Fragen 38 und 55). Die Finanzen liefern
  dieselben Kennzahlen und Monate zusätzlich unter dieser Annahme, je Haus
  und in der Summe, mit dem Tag, ab dem angenommen ist, oder null, wenn es
  keinen Unterschied zum bestätigten Stand gibt. Je Mietverhältnis gilt der
  bestätigte Wert bis zum Stand seiner Bestätigung; für die begonnenen Monate
  danach bis heute gilt als eingegangen, was in ihnen fällig war (ADR 0393,
  Kaltmiete und Vorauszahlung); ohne jede Bestätigung das ganze Soll bis
  heute; bei nur bestätigter Vorauszahlung die Kaltmiete. Gerechnet im Kern
  (`lib/finanzen/kennzahlen.ts`, `unterAnnahme`), nicht in der Oberfläche.
  Festlegung nach Empfehlung, Lasse nicht eigens gefragt: bei
  Einzelzahlungen der Bank wird nichts angenommen. Kaltmiete, Cashflow und
  Renditen rechnen wie bisher mit dem Soll und ändern sich unter der Annahme
  nicht; anders ist das Eingegangene und die Abweichung vom Soll. Schalter und
  Kennzeichnung als Annahme sind Nicos.

## Offene Punkte

- 2026-10-18: Ein in den Finanzen eingetragener **Betrag** (nicht
  „vollständig“) gilt nach Punkt 5 nicht für den Vorschuss, weil er sich nicht
  ohne Aufteilung auf Kaltmiete und Vorauszahlung verteilen lässt (ADR 0303).
  Der Schritt Kosten fragt dann weiter. Nicht eigens von Lasse entschieden.
- 2026-10-18: Ob ein „bis heute vollständig“ aus dem laufenden Jahr nach dem
  Jahresende als „vollständig“ für die Abrechnung gilt, oder ob die Zeile für
  die übrigen Monate wiederkommt. Nicht entschieden.
- 2026-10-18: Ob die Zeile mit jedem neu begonnenen Monat wieder erscheint
  oder erst zum Ende des Abrechnungsjahres. Nicht entschieden.
- 2026-10-18: Wie eine Gesamtzahlung vom Konto auf Kaltmiete und
  Vorauszahlung aufgeteilt wird, bleibt bei ADR 0303 und #502.
