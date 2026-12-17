// Welche Mietverhaeltnisse eines Hauses aus einem Vertrag stammen, den noch
// kein Mensch bestaetigt hat. ADR 0398, Punkt 3, Issue #702 Punkt 4.
//
// Die Finanzen zaehlen ein solches Mietverhaeltnis mit und nennen es, statt es
// still mitzuzaehlen oder anzuhalten (ADR 0353, Punkt 4). Ungeprueft ist es
// nach derselben Regel wie in der Abrechnung (`ungepruefteMietverhaeltnisse`
// in lib/server/abrechnung.ts, ADR 0206, Punkt 7): das Blatt hinter
// `beleg_id` traegt den Vermerk der automatischen Uebernahme und keinen Haken.
// Welche Blaetter das sind, gibt der Aufrufer herein; hier wird nur gefiltert.
//
// Garagen zaehlen mit, anders als in der Abrechnung (`ohneGaragen`, ADR
// 0346): die Finanzen zaehlen die Miete einer Garage im Soll, und der
// Vermieter soll sehen, worauf die Zahl steht (ADR 0398, Punkt 3, Lasse am
// 2026-10-18, Frage 53). Bis dahin liess diese Funktion Garagen aus.
//
// Hier und nicht in lib/server/, weil der Nachbau der Oberflaeche
// (app/anbindung/mock.ts) dieselbe Regel braucht und von lib/server/ nichts
// holen darf (ADR 0045). Rein, ohne Uhr und ohne Datenbank.

import type { Objekt, UnbestaetigterVertrag } from './vertrag.ts';

/** Ein laufendes Mietverhaeltnis laeuft ueber jeden Zeitraum hinaus. */
const OFFEN = '9999-12-31';

/**
 * Die Mietverhaeltnisse des Hauses, die in den Zeitraum fallen und deren
 * Vertrag ungeprueft uebernommen ist. In der Reihenfolge der Einheiten und
 * Mietverhaeltnisse am Objekt, wie `fehlendeKaltmieten`.
 */
export function unbestaetigteVertraege(
  objekt: Pick<Objekt, 'einheiten'>,
  zeitraum: { von: string; bis: string },
  ungepruefteBlaetter: ReadonlySet<string>,
): UnbestaetigterVertrag[] {
  const raus: UnbestaetigterVertrag[] = [];
  for (const e of objekt.einheiten) {
    for (const mv of e.mietverhaeltnisse) {
      if (mv.beginn > zeitraum.bis || (mv.ende ?? OFFEN) < zeitraum.von) continue;
      if (mv.beleg_id === null || !ungepruefteBlaetter.has(mv.beleg_id)) continue;
      const name = [mv.hauptmieter?.vorname, mv.hauptmieter?.nachname]
        .map((t) => (t ?? '').trim()).filter((t) => t !== '').join(' ');
      raus.push({
        mietverhaeltnis_id: mv.id,
        einheit_id: e.id,
        einheit: e.bezeichnung,
        mieter: name === '' ? null : name,
        beginn: mv.beginn,
        ende: mv.ende ?? null,
        beleg_id: mv.beleg_id,
      });
    }
  }
  return raus;
}
