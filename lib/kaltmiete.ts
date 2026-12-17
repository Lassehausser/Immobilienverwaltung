// Wann einem Mietverhaeltnis die Kaltmiete fehlt. ADR 0318, Punkt 6.
//
// "Fehlt" heisst: keine Stufe in `kaltmiete_zeitraum`. Eine Stufe mit 0 ist
// eine Angabe, keine Luecke (eine mietfreie Ueberlassung gibt es). Bis zum
// 2026-10-07 wussten die Finanzen nur, DASS eine fehlt (`mieteBekannt`), und
// nicht, welche; die Oberflaeche konnte deshalb nicht danach fragen.
//
// Hier und nicht in lib/server/, weil der Nachbau der Oberflaeche
// (app/anbindung/mock.ts) dieselbe Regel braucht und von lib/server/ nichts
// holen darf (ADR 0045). Rein, ohne Uhr: der Zeitraum kommt vom Aufrufer.

import type { FehlendeKaltmiete, Objekt } from './vertrag.ts';

/** Ein laufendes Mietverhaeltnis laeuft ueber jeden Zeitraum hinaus. */
const OFFEN = '9999-12-31';

/**
 * Ob ein Mietverhaeltnis eine Kaltmiete traegt. Dieselbe Lesart wie die
 * Finanzen (`alsRechenmietverhaeltnis` in lib/server/finanzen.ts): die Reihe,
 * und ohne Reihe der Einzelbetrag, wenn er ueber null liegt.
 */
export function traegtKaltmiete(mv: { kaltmieten?: readonly unknown[]; kaltmiete_cent: number }): boolean {
  return (mv.kaltmieten?.length ?? 0) > 0 || mv.kaltmiete_cent > 0;
}

/**
 * Die Mietverhaeltnisse eines Hauses, die in den Zeitraum fallen und keine
 * Kaltmiete tragen. In der Reihenfolge der Einheiten und Mietverhaeltnisse am
 * Objekt. Ein Mietverhaeltnis, das ganz ausserhalb liegt, zaehlt nicht: dort
 * fehlt nichts, was dieses Jahr braucht.
 */
export function fehlendeKaltmieten(
  objekt: Pick<Objekt, 'einheiten'>,
  zeitraum: { von: string; bis: string },
): FehlendeKaltmiete[] {
  const raus: FehlendeKaltmiete[] = [];
  for (const e of objekt.einheiten) {
    for (const mv of e.mietverhaeltnisse) {
      if (mv.beginn > zeitraum.bis || (mv.ende ?? OFFEN) < zeitraum.von) continue;
      if (traegtKaltmiete(mv)) continue;
      const name = [mv.hauptmieter?.vorname, mv.hauptmieter?.nachname]
        .map((t) => (t ?? '').trim()).filter((t) => t !== '').join(' ');
      raus.push({
        mietverhaeltnis_id: mv.id,
        einheit_id: e.id,
        einheit: e.bezeichnung,
        mieter: name === '' ? null : name,
        beginn: mv.beginn,
        ende: mv.ende ?? null,
      });
    }
  }
  return raus;
}
