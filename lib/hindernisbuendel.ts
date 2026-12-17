// Dieselbe Frage der Abrechnung einmal stellen. ADR 0374, Issue #976.
//
// Die Hindernisse kommen je Rechnung, je Kostenzeile und je Mietverhaeltnis,
// und so bleiben sie: an ihnen haengt, ob gerechnet wird. Hier entsteht
// daraus je Art eine Frage mit der Liste der Faelle, beim Schluessel eine je
// Kostenart. Rein: kein Client, keine Datenbank. Was ueber die Hindernisse
// hinaus in einem Buendel steht (Betrag der Rechnung, Monate zur Wahl, das
// Angebot des Katalogs), gibt der Aufrufer mit.

import { hatRueckfrage } from './klaerung.ts';
import type { Hindernisbuendel, Serverhindernis, Umlageschluessel, Zahlungsmonat } from './vertrag.ts';

/** Was ein Buendel ueber die Hindernisse hinaus traegt. Fehlt es, steht null oder eine leere Liste da. */
export type Buendelzusatz = {
  /** Der Rechnungsbetrag in Cent je Beleg, wie er am Beleg steht. */
  betragJeBeleg?: ReadonlyMap<string, number | null>;
  /** Die Monate zur Wahl fuer eine Rechnung ohne jede Angabe (`zahlungsmonate` in lib/abfluss.ts). */
  monate?: readonly Zahlungsmonat[];
  /** Das Angebot des Katalogs je Kostenart (`katalogangebot` ueber `schluesselvorlage`, ADR 0368 Punkt 3). */
  angebotJeKostenart?: ReadonlyMap<string, Umlageschluessel | null>;
};

/**
 * Die Buendel zu den Hindernissen einer Abrechnung.
 *
 * In der Reihenfolge, in der die erste Instanz jeder Art unter den
 * Hindernissen steht; beim Schluessel je Kostenart ebenso. Jeder Fall einmal,
 * auch wenn ein Hindernis doppelt kaeme.
 */
export function buendeleHindernisse(
  hindernisse: readonly Serverhindernis[],
  zusatz: Buendelzusatz = {},
): Hindernisbuendel[] {
  const raus: Hindernisbuendel[] = [];
  let zahlung: Extract<Hindernisbuendel, { art: 'zahlungsmonate_fehlen' }> | null = null;
  let vorauszahlung: Extract<Hindernisbuendel, { art: 'vorauszahlungen_fehlen' }> | null = null;
  const schluessel = new Map<string, Extract<Hindernisbuendel, { art: 'schluessel_je_kostenart' }>>();

  for (const h of hindernisse) {
    if (h.art === 'zahlungsangabe_fehlt') {
      if (zahlung === null) {
        zahlung = { art: 'zahlungsmonate_fehlen', belege: [], monate: [...(zusatz.monate ?? [])] };
        raus.push(zahlung);
      }
      if (zahlung.belege.some((b) => b.beleg === h.beleg)) continue;
      zahlung.belege.push({ beleg: h.beleg, lieferant: h.lieferant, betrag_cent: zusatz.betragJeBeleg?.get(h.beleg) ?? null });
    } else if (h.art === 'keine_vorauszahlung') {
      if (vorauszahlung === null) {
        vorauszahlung = { art: 'vorauszahlungen_fehlen', mietverhaeltnisse: [] };
        raus.push(vorauszahlung);
      }
      if (!vorauszahlung.mietverhaeltnisse.includes(h.mietverhaeltnis)) vorauszahlung.mietverhaeltnisse.push(h.mietverhaeltnis);
    } else if (h.art === 'kein_schluessel') {
      let b = schluessel.get(h.kostenart_code);
      if (b === undefined) {
        b = {
          art: 'schluessel_je_kostenart',
          kostenart_code: h.kostenart_code,
          positionen: [],
          belege: [],
          rueckfrage: hatRueckfrage(h.kostenart_code),
          katalog_vorschlag: zusatz.angebotJeKostenart?.get(h.kostenart_code) ?? null,
        };
        schluessel.set(h.kostenart_code, b);
        raus.push(b);
      }
      if (!b.positionen.includes(h.position)) b.positionen.push(h.position);
      if (!b.belege.some((x) => x.beleg === h.beleg)) b.belege.push({ beleg: h.beleg, lieferant: h.lieferant });
    }
  }
  return raus;
}
