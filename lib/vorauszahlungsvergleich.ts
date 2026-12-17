// Die Vorauszahlung einer eigenen Abrechnung als Vergleich neben der
// eingetragenen. ADR 0335, Punkt 3, Issue #919.
//
// Ein Vergleich und nie ein Wert: aus einer Jahressumme entsteht keine Stufe
// (ADR 0325). Verglichen werden Summen ueber denselben Zeitraum, nicht
// Monatsbetraege -- ein Durchschnitt verwischt eine Erhoehung im Jahr.
//
// Rein: kein Netz, keine Datenbank. Gerechnet wird mit `sollImZeitraum`,
// derselben Rechnung wie die Abrechnung.

import { sollImZeitraum, type Vorauszahlungsstufe } from './zahlungen.ts';

/** Eine eigene Abrechnung, so weit sie fuer den Vergleich zaehlt. */
export type AbrechnungFuerVergleich = {
  beleg_id: string;
  einheit_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
  vorauszahlung_cent: number | null;
};

export type Vorauszahlungsvergleich = {
  /** Die eigene Abrechnung, aus der die Summe stammt. */
  beleg_id: string;
  /** Der Nutzungszeitraum, ueber den verglichen wird. */
  von: string;
  bis: string;
  /** Was die Abrechnung an Vorauszahlungen nennt. */
  abrechnung_cent: number;
  /** Was die eingetragenen Stufen fuer denselben Zeitraum ergeben. */
  eingetragen_cent: number;
};

/**
 * Der Vergleich fuer ein Mietverhaeltnis, aus der juengsten eigenen Abrechnung
 * seiner Wohnung, deren Nutzungszeitraum ganz in seiner Mietzeit liegt. Null,
 * wenn es keine solche gibt, wenn sie keine Vorauszahlung nennt, wenn keine
 * Stufe eingetragen ist, oder wenn beide Summen gleich sind.
 */
export function vorauszahlungsvergleich(
  mietverhaeltnis: { einheit_id: string; beginn: string; ende: string | null },
  stufen: readonly Vorauszahlungsstufe[],
  abrechnungen: readonly AbrechnungFuerVergleich[],
): Vorauszahlungsvergleich | null {
  if (stufen.length === 0) return null;
  const passend = abrechnungen
    .filter((a) => a.einheit_id === mietverhaeltnis.einheit_id && a.vorauszahlung_cent !== null)
    .map((a) => ({ a, von: a.nutzung_von ?? a.zeitraum_von, bis: a.nutzung_bis ?? a.zeitraum_bis }))
    .filter(({ von, bis }) => von <= bis && mietverhaeltnis.beginn <= von
      && (mietverhaeltnis.ende === null || bis <= mietverhaeltnis.ende))
    .sort((x, y) => y.bis.localeCompare(x.bis));
  if (passend.length === 0) return null;
  const { a, von, bis } = passend[0];

  const eingetragen = sollImZeitraum(
    stufen,
    { von: mietverhaeltnis.beginn, bis: mietverhaeltnis.ende ?? bis },
    { von, bis },
  );
  if (eingetragen === a.vorauszahlung_cent) return null;
  return { beleg_id: a.beleg_id, von, bis, abrechnung_cent: a.vorauszahlung_cent!, eingetragen_cent: eingetragen };
}

// --- „Eingetragene behalten“, ADR 0488, Issue #1626 ---------------------------

/**
 * Der Schluessel der Antwort „Eingetragene behalten“: das Mietverhaeltnis und
 * die beiden verglichenen Betraege, so wie sie in `abrechnung_pruefung` mit
 * der Art `vorauszahlung_behalten` stehen. Rein.
 *
 * Gebildet am Server aus dem Vergleich, wie er gerade steht, nie vom Browser
 * geschickt. Aendert sich einer der beiden Betraege, passt der Schluessel
 * nicht mehr, und die Frage kommt wieder.
 */
export function behaltenSchluessel(
  mietverhaeltnisId: string,
  v: Pick<Vorauszahlungsvergleich, 'eingetragen_cent' | 'abrechnung_cent'>,
): string {
  return `${mietverhaeltnisId}|${v.eingetragen_cent}|${v.abrechnung_cent}`;
}

/** Ob ein gespeicherter Schluessel zu diesem Mietverhaeltnis gehoert, gleich mit welchen Betraegen. Rein. */
export function behaltenVon(schluessel: string, mietverhaeltnisId: string): boolean {
  return schluessel.startsWith(`${mietverhaeltnisId}|`);
}

/**
 * Der Vergleich nach den gespeicherten Antworten: null, wo der Vermieter die
 * eingetragene Vorauszahlung mit genau diesen beiden Betraegen behalten hat,
 * sonst der Vergleich, wie er ist. Rein.
 */
export function nachBehaltenen(
  mietverhaeltnisId: string,
  v: Vorauszahlungsvergleich | null,
  behalten: ReadonlySet<string>,
): Vorauszahlungsvergleich | null {
  return v !== null && behalten.has(behaltenSchluessel(mietverhaeltnisId, v)) ? null : v;
}
