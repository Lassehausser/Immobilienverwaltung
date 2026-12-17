// Betriebs- und Heizkosten in einem Betrag: welcher Betrag gilt. ADR 0344.
//
// Lasse am 2026-10-09 (Frage O): "nicht zusammengelegt, da zaehlt das erste
// Feld -- Betriebskosten --, das andere verfaellt." Also: das
// Betriebskostenfeld, wenn es einen Betrag traegt, sonst das Heizkostenfeld;
// nichts wird zusammengezaehlt. Gewaehlt wird, nicht gerechnet.
//
// Die eine Regel fuer die Maske (beim Setzen des Kaestchens) und fuer den
// Server (beim Uebernehmen). Rein, ohne Abhaengigkeiten.

/** Was nach der Wahl gilt, und was dabei wegfaellt. */
export type GemeinsamerBetrag = {
  /** Der gemeinsame Betrag, als Vorauszahlung Betriebskosten. Null: keiner. */
  betriebskostenCent: number | null;
  /** Die Heizkosten tragen danach keinen eigenen Betrag. */
  heizkostenCent: null;
  /** Ein Betrag ueber 0, der dabei wegfaellt, mit seinem Feld. Null: keiner. */
  verfaellt: { feld: 'vorauszahlung_betriebskosten' | 'vorauszahlung_heizkosten'; cent: number } | null;
};

const betrag = (cent: number | null | undefined): number | null => (typeof cent === 'number' && cent > 0 ? cent : null);

/**
 * Der gemeinsame Betrag aus den beiden Feldern. ADR 0344, Punkt 1 und 2.
 *
 * - nur Betriebskosten: dieser Betrag;
 * - nur Heizkosten: dieser Betrag, als Betriebskosten;
 * - beide: die Betriebskosten, die Heizkosten verfallen;
 * - keines: keiner.
 *
 * Ein Feld mit 0 zaehlt wie ein leeres.
 */
export function gemeinsamerBetrag(
  betriebskostenCent: number | null | undefined,
  heizkostenCent: number | null | undefined,
): GemeinsamerBetrag {
  const bk = betrag(betriebskostenCent);
  const hk = betrag(heizkostenCent);
  if (bk !== null) {
    return { betriebskostenCent: bk, heizkostenCent: null, verfaellt: hk === null ? null : { feld: 'vorauszahlung_heizkosten', cent: hk } };
  }
  return { betriebskostenCent: hk, heizkostenCent: null, verfaellt: null };
}
