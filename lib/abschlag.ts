// Abschlagsrechnung und Mahnung tragen keine eigenen Kosten. ADR 0296.
//
// Ein Abschlag ist ein Teil der Schlussrechnung, eine Mahnung die Erinnerung
// an eine Rechnung. Zaehlten ihre Kostenzeilen mit, zaehlte dieselbe Leistung
// zweimal, und zwar in jedem Fall, in dem die Rechnung vorliegt (Issue #703).
// Sie zaehlen deshalb nie; es zaehlt die Rechnung, zu der sie gehoeren.
// Fehlt die, haelt die Abrechnung an -- das entscheidet der Aufrufer, hier
// steht nur, welche Rechnung gefunden wird.
//
// Rein: keine Datenbank, keine Uhr, kein Modell.

import { kernDerNummer, kernDesNamens } from './doppelerfassung.ts';

/** Die Arten, deren Kostenzeilen nie selbst in die Abrechnung eingehen. */
export const OHNE_EIGENE_KOSTEN: readonly string[] = ['abschlagsrechnung', 'mahnung'];

export function traegtKeineEigenenKosten(art: string | null | undefined): boolean {
  return typeof art === 'string' && OHNE_EIGENE_KOSTEN.includes(art);
}

/** Ein bestaetigter Beleg, soweit der Abgleich ihn braucht. */
export type Abgleichbeleg = {
  id: string;
  geltende_art: string | null;
  lieferant: string | null;
  rechnungsnummer?: string | null;
};

/** Eine bestaetigte Kostenzeile, soweit der Abgleich sie braucht. */
export type Abgleichzeile = {
  beleg_id: string;
  kostenart_id: string;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
};

/**
 * Die Rechnung, zu der ein Abschlag oder eine Mahnung gehoert, oder null.
 *
 * In dieser Reihenfolge (ADR 0296):
 *
 * 1. **Nach der Nummer.** Traegt der Beleg die Nummer einer Rechnung am selben
 *    Haus, gehoert er zu ihr. Auf einer Mahnung ist die angemahnte Rechnung
 *    meist ausgewiesen; bis die Lesung das Feld `bezugsrechnung` eigens
 *    liest, gilt die als Rechnungsnummer bestaetigte Nummer.
 * 2. **Nach Lieferant, Kostenart und Zeitraum.** Sonst eine Rechnung desselben
 *    Lieferanten, die zu **jeder** Kostenart des Belegs eine Zeile traegt,
 *    deren Leistungszeitraum sich mit seiner ueberschneidet. Ohne die
 *    Kostenart deckte die Wasserrechnung der Stadtwerke ihren Stromabschlag.
 *
 * Als Rechnung zaehlt jeder Beleg aus `belege`, der selbst weder Abschlag noch
 * Mahnung ist. `belege` und `zeilen` sind die bestaetigten **desselben
 * Hauses**; die Einschraenkung steht beim Aufrufer.
 */
export function zugehoerigeRechnung(
  teil: Abgleichbeleg,
  belege: readonly Abgleichbeleg[],
  zeilen: readonly Abgleichzeile[],
): string | null {
  const rechnungen = belege.filter((b) => b.id !== teil.id && !traegtKeineEigenenKosten(b.geltende_art));

  const nummer = kernDerNummer(teil.rechnungsnummer);
  if (nummer !== null) {
    const treffer = rechnungen.find((r) => kernDerNummer(r.rechnungsnummer) === nummer);
    if (treffer) return treffer.id;
  }

  const name = kernDesNamens(teil.lieferant);
  const eigene = zeilen.filter((z) => z.beleg_id === teil.id);
  if (name === null || eigene.length === 0) return null;

  for (const r of rechnungen) {
    if (kernDesNamens(r.lieferant) !== name) continue;
    const ihre = zeilen.filter((z) => z.beleg_id === r.id);
    const deckt = eigene.every((e) => ihre.some((z) => z.kostenart_id === e.kostenart_id
      && z.leistungszeitraum_von <= e.leistungszeitraum_bis
      && z.leistungszeitraum_bis >= e.leistungszeitraum_von));
    if (deckt) return r.id;
  }
  return null;
}
