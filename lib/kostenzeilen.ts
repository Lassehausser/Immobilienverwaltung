// Wie aus einer Kostenposition eine Zeile der Abrechnung wird: zu welcher
// Gruppe sie gehoert, wie sie heisst und wo sie steht. ADR 0371, die ADR 0347
// ersetzt.
//
// Rein, ohne Datenbank. `lib/server/abrechnung.ts` liest, diese Datei
// benennt und ordnet, `lib/abrechnung/zusammenfassen.ts` fasst zusammen.
// Gerechnet wird hier nichts.
//
// **Der Lieferant kommt hier nicht mehr vor** (ADR 0371, Punkt 2 und 6): die
// Zeile heisst wie ihre Kostenart, zwei Lieferanten derselben Kostenart sind
// eine Gruppe, und geordnet wird ohne ihn. Gespeichert bleibt er am Beleg.

import { KATALOG, type Umlageschluessel } from './katalog.ts';

/** Die Bezeichnung einer Zeile der Abrechnung: die Kostenart, ohne Lieferant (ADR 0371, Punkt 6). */
export function zeilenbezeichnung(kostenart: string): string {
  return kostenart;
}

/**
 * Welche Zeilen vor dem Verteilen eine sind (ADR 0371, Punkt 2): dieselbe
 * Kostenart, gleich von welchem Lieferanten. Ob sie sich zusammen verteilen
 * lassen, also denselben Schluessel und dieselbe Bezugsgroesse haben, prueft
 * der Kern (`fasseKostenzeilenZusammen`).
 */
export function zeilengruppe(kostenartId: string): string {
  return JSON.stringify([kostenartId]);
}

/**
 * Die feste Folge der Schluessel, wenn zwei Zeilen dieselbe Kostenart tragen
 * (ADR 0371, Punkt 4). Dieselbe Folge wie die Gruppen im Dokument
 * (`GRUPPENFOLGE` in lib/ausgang/betriebskostenabrechnung.ts), dazu das, was
 * nicht umlagefaehig ist, zuletzt.
 */
export const SCHLUESSELFOLGE: readonly Umlageschluessel[] = [
  'wohnflaeche', 'miteigentumsanteile', 'personen', 'einheiten', 'verbrauch',
  'externe_abrechnung', 'direktzuordnung', 'nicht_umlagefaehig',
];

/** Wo eine Zeile steht: nach Katalog, Kostenart, Schluessel. Fuer `vergleicheZeilenrang`. */
export type Zeilenrang = {
  katalog: number;
  kostenart: string;
  schluessel: number;
};

const KATALOGSTELLE = new Map(KATALOG.map((k, i) => [k.code, i]));

/**
 * Der Rang einer Zeile (ADR 0371, Punkt 4): die Stelle ihrer Kostenart im
 * Katalog, eine eigene Kostenart des Vermieters danach; bei derselben
 * Kostenart die Stelle ihres Schluessels in `SCHLUESSELFOLGE`.
 */
export function zeilenrang(kostenartCode: string, kostenart: string, schluessel: Umlageschluessel): Zeilenrang {
  const stelle = SCHLUESSELFOLGE.indexOf(schluessel);
  return {
    katalog: KATALOGSTELLE.get(kostenartCode) ?? KATALOG.length,
    kostenart,
    schluessel: stelle < 0 ? SCHLUESSELFOLGE.length : stelle,
  };
}

/** Vergleicht zwei Raenge. Gleich ist gleich; den Rest entscheidet der Aufrufer. */
export function vergleicheZeilenrang(a: Zeilenrang, b: Zeilenrang): number {
  return a.katalog - b.katalog
    || a.kostenart.localeCompare(b.kostenart, 'de')
    || a.schluessel - b.schluessel;
}
