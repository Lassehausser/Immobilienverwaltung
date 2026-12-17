// Die Nachrechnung einer Hausgeldabrechnung: ist in jeder Zeile der Anteil
// uebernommen und nicht der Betrag des ganzen Hauses? ADR 0242, Issue #505.
//
// Eine Hausgeldabrechnung fuehrt je Zeile vier Zahlen nebeneinander, etwa
//
//   Hausmeisterkosten   Miteigentumsanteile   1.000,0000   207,0000   2.419,20   500,77
//
// Gesamtmenge, eigene Menge, Gesamtbetrag, Anteil. Das Modell liest sie, der
// Code rechnet: Gesamtbetrag mal eigene Menge geteilt durch Gesamtmenge, ueber
// `anteil()` (Regel 1, Regel 3). Die Gesamtmenge kommt von derselben Zeile und
// nie vom Objekt: ein Verwalter, der nur einen Teilbereich abrechnet, teilt
// durch eine andere Zahl als die Teilungserklaerung (ADR 0230).
//
// Ein Cent Spielraum: `anteil()` schneidet ab, der Verwalter rundet
// kaufmaennisch. Der Fehler, um den es geht, liegt um Groessenordnungen
// darueber.
//
// Reine Funktionen, kein Netz, keine Datenbank.

import { anteil } from '../abrechnung/geld.ts';
// Mit Euro-Zeichen gelesen wie ohne: "500,77 EUR" ist die Schreibweise des
// Blattes (Issue #586).
import { betragVomBlattZuCent } from '../geld-text.ts';

/** Was eine Zeile ueber sich sagt. */
export type Anteilsprobe =
  /** Gesamt, beide Mengen und Anteil stehen da, und der Anteil passt. */
  | { art: 'stimmt'; erwartetCent: number }
  /** Als Anteil steht der Gesamtbetrag, obwohl die eigene Menge kleiner ist. */
  | { art: 'gesamt_statt_anteil'; gesamtCent: number; erwartetCent: number }
  /** Der Anteil passt nicht zu Gesamt und Mengen. */
  | { art: 'weicht_ab'; anteilCent: number; erwartetCent: number }
  /** Es fehlt etwas zum Nachrechnen; die Zeile bleibt ohne Befund (ADR 0230). */
  | { art: 'nicht_pruefbar' };

/** Eine gelesene Zeile, so wie sie im Fragebogen der Rechnung steht. */
export type Hausgeldzeile = {
  betrag?: string | null;
  gesamtbetrag?: string | null;
  gesamtmenge?: string | null;
  eigene_menge?: string | null;
};

/**
 * Eine Menge vom Blatt als ganze Zahl samt ihrer Nachkommastellen.
 * "1.000,0000" wird 10000000 mit vier Stellen. Null: keine Menge.
 *
 * Deutsch geschrieben, Punkt als Tausendertrenner, Komma als Dezimalzeichen.
 * Ein Wert ohne Komma, aber mit genau einem Punkt und nicht drei Ziffern
 * dahinter ("23.55"), gilt als Dezimalpunkt.
 */
export function mengeAusText(text: string | null | undefined): { wert: number; stellen: number } | null {
  if (text == null) return null;
  let t = text.replace(/\s/g, '').replace(/[^\d.,-]/g, '');
  if (t === '' || t === '-') return null;
  if (!t.includes(',') && /^\d+\.\d{1,2}$/.test(t)) t = t.replace('.', ',');
  t = t.replace(/\./g, '');
  const [ganz, bruch = ''] = t.split(',');
  if (!/^-?\d+$/.test(ganz) || !/^\d*$/.test(bruch)) return null;
  const wert = Number(`${ganz}${bruch}`);
  if (!Number.isSafeInteger(wert) || wert < 0) return null;
  return { wert, stellen: bruch.length };
}

/** Zwei Mengen auf gleich viele Nachkommastellen, als ganze Zahlen. */
function gleichgestellt(a: { wert: number; stellen: number }, b: { wert: number; stellen: number }): [number, number] {
  const stellen = Math.max(a.stellen, b.stellen);
  return [a.wert * 10 ** (stellen - a.stellen), b.wert * 10 ** (stellen - b.stellen)];
}

/** Bis hierher gilt eine Abweichung als Rundung des Verwalters. */
export const SPIELRAUM_CENT = 1;

/** Prueft eine Zeile. Rein. */
export function pruefeAnteil(zeile: Hausgeldzeile): Anteilsprobe {
  const anteilCent = betragVomBlattZuCent(zeile.betrag);
  const gesamtCent = betragVomBlattZuCent(zeile.gesamtbetrag);
  const gesamt = mengeAusText(zeile.gesamtmenge);
  const eigen = mengeAusText(zeile.eigene_menge);
  if (anteilCent === null || gesamtCent === null || gesamt === null || eigen === null) return { art: 'nicht_pruefbar' };
  const [nenner, zaehler] = gleichgestellt(gesamt, eigen);
  if (nenner === 0 || zaehler > nenner) return { art: 'nicht_pruefbar' };

  const vorzeichen = gesamtCent < 0 ? -1 : 1;
  const erwartetCent = vorzeichen * anteil(Math.abs(gesamtCent), zaehler, nenner);

  if (Math.abs(anteilCent - erwartetCent) <= SPIELRAUM_CENT) return { art: 'stimmt', erwartetCent };
  if (anteilCent === gesamtCent && zaehler < nenner) return { art: 'gesamt_statt_anteil', gesamtCent, erwartetCent };
  return { art: 'weicht_ab', anteilCent, erwartetCent };
}

/**
 * Der Gesamtbetrag einer Zeile, wenn er sich vom Anteil unterscheidet. Fuer
 * die Absage beim Bestaetigen (ADR 0242, Punkt 6): eine Kostenzeile, die genau
 * diesen Betrag traegt, hat die falsche Spalte genommen.
 */
export function gesamtStattAnteil(zeile: Hausgeldzeile): { gesamtCent: number; anteilCent: number } | null {
  const gesamtCent = betragVomBlattZuCent(zeile.gesamtbetrag);
  const anteilCent = betragVomBlattZuCent(zeile.betrag);
  if (gesamtCent === null || anteilCent === null || gesamtCent === anteilCent) return null;
  return { gesamtCent, anteilCent };
}

/** Ein Centbetrag als "2.419,20 €". Nur fuer die Saetze unten. */
function euro(cent: number): string {
  const abs = Math.abs(cent);
  const ganz = String(Math.trunc(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cent < 0 ? '-' : ''}${ganz},${String(abs % 100).padStart(2, '0')} €`;
}

/**
 * Die Kostenzeilen einer Bestaetigung, die den Gesamtbetrag einer gelesenen
 * Zeile tragen statt ihres Anteils. Rein. ADR 0242, Punkt 6.
 *
 * Ein Betrag, der zugleich irgendwo als Anteil steht, gilt nicht als Fehler:
 * dann ist er ebenso gut der Anteil einer anderen Zeile, und eine Absage
 * waere geraten.
 */
export function gesamtStattAnteilMaengel(
  gelesen: readonly (Hausgeldzeile & { bezeichnung?: string | null })[],
  betraegeCent: readonly number[],
): string[] {
  const anteile = new Set(gelesen.map((z) => betragVomBlattZuCent(z.betrag)).filter((c): c is number => c !== null));
  const maengel: string[] = [];
  betraegeCent.forEach((betrag, i) => {
    if (anteile.has(betrag)) return;
    const zeile = gelesen.find((z) => gesamtStattAnteil(z)?.gesamtCent === betrag);
    if (!zeile) return;
    const { anteilCent } = gesamtStattAnteil(zeile)!;
    const name = zeile.bezeichnung?.trim() ? `„${zeile.bezeichnung.trim()}“` : 'eine Zeile';
    maengel.push(
      `Zeile ${i + 1}: ${euro(betrag)} ist bei ${name} der Betrag des ganzen Objekts. `
        + `Ihr Anteil laut Abrechnung ist ${euro(anteilCent)}.`,
    );
  });
  return maengel;
}
