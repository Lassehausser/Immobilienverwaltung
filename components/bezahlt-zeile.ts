/* Steht die Angabe "Bezahlt im Abrechnungsjahr" in der Rechnungsmaske?
   (#1034, ADR 0253)

   - Bei 0,00 € nie: es gibt nichts zu bezahlen, und die Maske schickt dann
     weder Jahr noch Datum.
   - Beim Leistungsprinzip nicht: Abrechnung und Finanzen lesen die Zahlung
     dann nicht.
   - Ausser, der Server bemaengelt gerade Jahr oder Datum. Eine gespeicherte
     Angabe geht beim Speichern weiter mit, und der Server prueft sie gegen
     das Wirtschaftsjahr des Objekts. Ohne die Zeile stuende der Mangel an
     einer Angabe, die nicht da ist, und das Speichern liesse sich nicht
     loesen. Die Zeile zeigt ihn an der Stelle, an der er zu beheben ist.

   Bei noch offenem Prinzip (`null`, ADR 0353) ist `leistung` falsch und die
   Zeile steht da: die Finanzen ordnen dann nach der Zahlung zu.

   Seit ADR 0355 (#1081) sagt auch der Server, ob gefragt wird
   (`zahlungsfrage.gestellt`). `gestellt` ist dessen Antwort, aber nur, wenn
   er fuer Objekt und Gesamtbetrag im Formular gerechnet hat (`gestelltVomServer`); sonst `null`, und
   es bleibt bei der Regel oben. Ein Mangel haelt die Zeile auch hier offen. */
export function bezahltZeileSichtbar(a: {
  leistung: boolean;
  bruttoCent: number | null;
  fehlerAmFeld: boolean;
  gestellt?: boolean | null;
}): boolean {
  if (a.bruttoCent === 0) return false;
  if (a.fehlerAmFeld) return true;
  if (a.gestellt === false) return false;
  return !a.leistung;
}
