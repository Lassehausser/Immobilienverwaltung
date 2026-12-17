// Die Sätze zu den gebündelten Fragen der Abrechnung (ADR 0374, Issue #976).
//
// Der Server schickt je Art eine Frage mit der Liste der Fälle
// (`Pruefung.gebuendelt`), aber keinen Satz dazu: der Satz gehört der
// Oberfläche (ADR 0049). Die Einzelhindernisse derselben Art stehen dann
// nicht mehr je für sich da.
//
// ⚠️ **PLATZHALTER**, Wortlaut Nico. Kein „Bitte“ (ADR 0334, Punkt 4).

/** Der Satz über der Liste der Rechnungen ohne Monat der Zahlung. */
export const ZAHLUNGSMONATE_SATZ = "Bei diesen Rechnungen fehlt, in welchem Monat sie bezahlt wurden.";

/** Der Satz zu einer Kostenart ohne Verteilerschlüssel. */
export function schluesselSatz(kostenart: string, anzahlRechnungen: number): string {
  return anzahlRechnungen > 1
    ? `„${kostenart}“ hat in ${anzahlRechnungen} Rechnungen noch keinen Verteilerschlüssel. Er gilt dann für alle.`
    : `„${kostenart}“ hat noch keinen Verteilerschlüssel.`;
}

/** Die Pille neben der Kostenart: der Vorschlag aus dem Katalog, zum Uebernehmen. Null heißt „nicht umlagefähig“. */
export function vorschlagPille(schluessel: string | null): string {
  return schluessel === null ? "nicht umlagefähig übernehmen" : `nach ${schluessel} übernehmen`;
}

/** Wie in der Rechnungsmaske (#1039): nur, wenn für die Kostenart kein Schlüssel bekannt ist. Null heißt „nicht umlagefähig“. */
export function katalogvorschlagText(schluessel: string | null): string {
  return schluessel === null
    ? "Wenn nichts anderes vereinbart ist: nicht umlagefähig"
    : `Wenn nichts anderes vereinbart ist: nach ${schluessel}`;
}

/** Der Satz über der Liste der Mieter ohne Vorauszahlung. */
export const VORAUSZAHLUNGEN_SATZ =
  "Für diese Mieter ist keine monatliche Vorauszahlung eingetragen. Sie gilt ab Beginn des Abrechnungszeitraums, oder ab Einzug, wenn der später liegt.";

/** Der Satz über mehreren ungeprüften Rechnungen (ADR 0374: ein Punkt mit Weg in die Sammelprüfung). */
export const RECHNUNGEN_UNGEPRUEFT_SATZ = "Diese Rechnungen sind noch nicht geprüft.";

/** Ein getippter Betrag, der sich nicht lesen lässt. */
export function keinBetragSatz(text: string): string {
  return `„${text}“ ist kein Betrag. Beispiel: 150,00`;
}
