// Die Zeitraeume je Mieter einer Wohnung, auf den Leistungszeitraum einer
// Rechnung beschnitten. ADR 0291, #668.
//
// Warum es das gibt. Hat eine Wohnung im Leistungszeitraum einer
// Messdienstzeile mehr als ein Mietverhaeltnis, laesst sich ihr Betrag je
// Mieter eintragen. Bis zum 2026-10-16 schnitt die Rechnungsmaske die
// Mietverhaeltnisse selbst auf den Zeitraum zu (components/rechnungsmaske.tsx);
// das ist die Abgrenzung aus lib/abrechnung/zeit.ts, nachgebaut (#1178,
// Punkt 5). Jetzt steht sie hier, gerechnet mit `zeitraumImRahmen`, und der
// Server liefert das Ergebnis mit `belegEntwurfLesen`. Aendert der Vermieter
// den Leistungszeitraum in der Maske, ruft sie dieselbe Funktion ueber
// lib/rechnen.ts, statt sie nachzubauen.
//
// Rein: keine Uhr, kein Netz.

import { zeitraumImRahmen } from './abrechnung/zeit.ts';

/** Ein Mietverhaeltnis, auf den Leistungszeitraum beschnitten. */
export type Mieterzeitraum = { mietverhaeltnis_id: string; von: string; bis: string };

/** Ein laufendes Mietverhaeltnis laeuft ueber jeden Zeitraum hinaus. */
const OFFEN = '9999-12-31';

const TAG = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Die Mietverhaeltnisse einer Wohnung, die den Leistungszeitraum beruehren,
 * je auf ihn beschnitten, nach Beginn. Ohne Ende des Leistungszeitraums gilt
 * sein Beginn als Ende (ein Stichtag), wie bisher in der Maske. Leer, wenn der
 * Leistungszeitraum fehlt, kein Tag ist oder vor seinem Beginn endet; ein
 * Mietverhaeltnis mit einem Tag, den es nicht gibt, faellt heraus.
 */
export function zeitraeumeJeMieter(
  mietverhaeltnisse: ReadonlyArray<{ id: string; beginn: string; ende: string | null }>,
  leistung: { von: string | null | undefined; bis: string | null | undefined },
): Mieterzeitraum[] {
  const von = leistung.von ?? '';
  const bis = leistung.bis || von;
  if (!TAG.test(von) || !TAG.test(bis) || bis < von) return [];
  const raus: Mieterzeitraum[] = [];
  for (const m of mietverhaeltnisse) {
    let teil: { von: string; bis: string } | null;
    try {
      teil = zeitraumImRahmen({ von: m.beginn, bis: m.ende ?? OFFEN }, { von, bis });
    } catch {
      continue;
    }
    if (teil !== null) raus.push({ mietverhaeltnis_id: m.id, von: teil.von, bis: teil.bis });
  }
  return raus.sort((a, b) => a.von.localeCompare(b.von));
}

/**
 * Dasselbe fuer jede Wohnung eines Objekts, nach Kennung der Einheit. Eine
 * Einheit ohne Mietverhaeltnis im Leistungszeitraum fehlt. Ob sich der Betrag
 * je Mieter eintragen laesst, entscheidet die Maske an der Zahl der Eintraege
 * (ab zwei).
 */
export function zeitraeumeJeMieterImObjekt(
  einheiten: ReadonlyArray<{ id: string; mietverhaeltnisse: ReadonlyArray<{ id: string; beginn: string; ende: string | null }> }>,
  leistung: { von: string | null | undefined; bis: string | null | undefined },
): Record<string, Mieterzeitraum[]> {
  const raus: Record<string, Mieterzeitraum[]> = {};
  for (const e of einheiten) {
    const z = zeitraeumeJeMieter(e.mietverhaeltnisse, leistung);
    if (z.length > 0) raus[e.id] = z;
  }
  return raus;
}
