// Die IBAN des Vermieters, wie sie auf den Dokumenten an den Mieter steht.
// ADR 0243, Migration 0071.
//
// **Geprueft wird nur diese.** Die IBAN eines Mieters wird durchgereicht und
// nicht gedeutet (ADR 0142): sie ist von einem Blatt gelesen, und eine
// Pruefziffer, die anschlaegt, waere eine Behauptung ueber ein Papier, das der
// Vermieter vor sich hat. Diese hier tippt der Vermieter selbst, und sie steht
// auf jedem Dokument, das hinausgeht. Ein Tippfehler darin schickt jede
// Nachzahlung ins Leere -- deshalb die Pruefziffer.
//
// Reine Funktionen, ohne Abhaengigkeit.

/** Die Form, in der die IBAN gespeichert wird: ohne Leerzeichen, gross. */
export function normalisiereIban(eingabe: string): string {
  return eingabe.replace(/\s+/g, '').toUpperCase();
}

/** Zum Lesen und Drucken: in Vierergruppen. "DE02 1203 0000 0000 2020 51". */
export function ibanInGruppen(iban: string): string {
  return normalisiereIban(iban).replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Was an einer IBAN nicht stimmt, als Satz fuer den Vermieter -- oder null,
 * wenn sie stimmt.
 *
 * Geprueft werden Form und Pruefziffer nach ISO 13616 (Rest 1 bei Division
 * durch 97). Die Laenge je Land wird nur fuer Deutschland gehalten (22
 * Zeichen); fuer andere Laender genuegt die allgemeine Form. Eine falsche
 * Laenge faellt dort ohnehin meist an der Pruefziffer auf.
 */
export function ibanMangel(eingabe: string): string | null {
  const iban = normalisiereIban(eingabe);
  if (iban === '') return 'Die IBAN fehlt.';
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)) {
    return 'Die IBAN hat nicht die Form einer IBAN: zwei Buchstaben, zwei Ziffern, dann bis zu 30 Zeichen.';
  }
  if (iban.startsWith('DE') && iban.length !== 22) {
    return `Eine deutsche IBAN hat 22 Zeichen, diese hat ${iban.length}.`;
  }
  if (rest97(iban) !== 1) {
    return 'Die Prüfziffer der IBAN stimmt nicht. Wahrscheinlich ist eine Ziffer vertippt.';
  }
  return null;
}

/**
 * Der Rest bei Division durch 97, stellenweise, damit keine Zahl ueber die
 * Genauigkeit einer Gleitkommazahl hinauswaechst. Die ersten vier Zeichen
 * wandern ans Ende, jeder Buchstabe wird zu zwei Ziffern (A = 10, Z = 35).
 */
function rest97(iban: string): number {
  const umgestellt = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const zeichen of umgestellt) {
    const wert = zeichen >= 'A' ? String(zeichen.charCodeAt(0) - 55) : zeichen;
    for (const ziffer of wert) rest = (rest * 10 + Number(ziffer)) % 97;
  }
  return rest;
}
