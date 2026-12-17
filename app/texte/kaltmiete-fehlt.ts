// Der Satz zu einer fehlenden Kaltmiete in den Finanzen (ADR 0318, Punkt 6).
//
// ⚠️ **PLATZHALTER.** Eingesetzt, damit der Weg vom Kern bis zur Anzeige
// geschlossen ist und nicht stumm bleibt. Ton, Länge und wohin der Knopf
// führt, sind nicht geprüft; das entscheidet Nico. Der Kern liefert je
// Mietverhältnis die Einheit, den Hauptmieter und die Laufzeit
// (`Objektfinanzen.kaltmiete_fehlt`), alles andere steht hier.
//
// **Eine Frage, keine Sperre.** Die Kaltmiete hält nichts an, weder beim
// Hochladen noch bei der Abrechnung. Fehlt sie, rechnen die Finanzen nicht mit
// 0: das Soll ist unvollständig, und die Renditen bleiben leer, bis sie
// eingetragen ist.

import type { FehlendeKaltmiete } from "@/app/anbindung";

/** Titel und Satz zu den Mietverhältnissen ohne Kaltmiete. Null, wenn keines fehlt. */
export function kaltmieteFehltText(liste: readonly FehlendeKaltmiete[]): { titel: string; satz: string } | null {
  if (liste.length === 0) return null;
  const wer = liste.map((l) => (l.mieter ? `${l.einheit} (${l.mieter})` : l.einheit));
  return {
    titel: liste.length === 1 ? "Eine Kaltmiete fehlt" : `${liste.length} Kaltmieten fehlen`,
    satz: `Für ${wer.join(", ")} ist keine Kaltmiete eingetragen. `
      + "Solange sie fehlt, ist das Soll unvollständig und die Rendite wird nicht berechnet.",
  };
}
