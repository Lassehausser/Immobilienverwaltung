/* Der Satz unter einer leeren Tabelle auf der Seite "Dokumente". Wird nicht
   gesucht und nicht gefiltert, gibt es schlicht noch nichts; der Satz "passt
   zum Filter" waere dann falsch (Gesamtpruefung 2026-10-19). */

export function leerSatz(art: "rechnung" | "dokument", gefiltert: boolean): string {
  if (art === "rechnung") return gefiltert ? "Keine Rechnung passt zum Filter." : "Noch keine Rechnung erfasst.";
  return gefiltert ? "Kein Dokument passt zum Filter." : "Noch kein Dokument abgelegt.";
}

/* Gefiltert ist, was die Liste einengt: ein Suchwort (ohne Leerraum am Rand),
   ein Objekt, und bei den Dokumenten ein anderer Schalter als "Alle". Bei den
   Rechnungen ist der Schalter "Rechnung" die Tabelle selbst, kein Filter. */
export function istGefiltert(o: { suche: string; objektFilter: string; schalter: string }, art: "rechnung" | "dokument"): boolean {
  return o.suche.trim() !== "" || o.objektFilter !== "" || (art === "dokument" && o.schalter !== "alle");
}
