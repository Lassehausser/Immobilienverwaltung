/* Der Weg zu „Darlehen erfassen“: die Finanzen des Objekts, Abschnitt
   Finanzierung, mit offenem Formular für ein neues Darlehen. Bis zum
   2026-10-24 führte „Darlehen erfassen“ bei mehreren Objekten nur zur Liste
   „Je Objekt“, und auf der Seite des Objekts musste der Vermieter selbst
   „Darlehen hinzufügen“ finden (Nico: „Ich kann es nicht öffnen“). */

/** Der Wert in der Adresse, der das Formular für ein neues Darlehen öffnet. */
export const DARLEHEN_NEU = "neu";

export function darlehenNeuHref(objektId: string): string {
  return `/finanzen/${encodeURIComponent(objektId)}?darlehen=${DARLEHEN_NEU}#finanzierung`;
}
