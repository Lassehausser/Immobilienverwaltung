// Welche Stufen einer Reihe im Nutzungsteil eines Zeitraums gelten.
//
// Eine Stufe ist "ab diesem Tag gilt dieser Wert": eine Vorauszahlung je
// Monat, eine Personenzahl. Wie im Rechenkern zaehlt nur ihr Beginn, und sie
// gilt bis zur naechsten (`betragImZeitraum`, `sollImZeitraum`).
//
// Bis zum 2026-10-14 zeigte der Schritt Pruefen die **aelteste** Stufe eines
// Mietverhaeltnisses ueberhaupt. Bei einem Mietverhaeltnis seit 2007 stand dort
// die Vorauszahlung von 2007, gerechnet wurde mit der von 2025 (Issue #1040,
// Ablauf D4).
//
// Rein und ohne Datenbank. Tage sind ISO-Zeichenketten und werden als solche
// verglichen, wie ueberall im Projekt; gerechnet wird mit ihnen nicht.

import type { Tag } from './abrechnung/zeit.ts';

/** Ab `ab` gilt `wert`. */
export type Zeitstufe = { ab: Tag; wert: number };

/**
 * Die Stufen, die zwischen `nutzung.von` und `nutzung.bis` gelten, in ihrer
 * Reihenfolge.
 *
 * `nutzung` ist der Teil des Mietverhaeltnisses, der im Abrechnungszeitraum
 * liegt: von max(Zeitraumbeginn, Mietbeginn) bis min(Zeitraumende, Mietende).
 *
 * - **Die erste** ist die letzte Stufe, die spaetestens am Nutzungsbeginn
 *   begonnen hat; ihr `ab` wird auf den Nutzungsbeginn geklemmt. Hat keine
 *   so frueh begonnen, ist es die erste, die im Nutzungsteil beginnt, mit
 *   ihrem eigenen Beginn. Die erste Stufe wird nicht rueckwaerts verlaengert;
 *   dieselbe Regel hat `sollImZeitraum`.
 * - **Danach** jede Stufe, die im Nutzungsteil beginnt.
 * - **Gleicher Wert hintereinander** ist eine Stufe: aendert sich nur die
 *   Aufteilung dahinter (Betriebs- und Heizkosten), aendert sich fuer diese
 *   Zahl nichts.
 * - **Zwei Stufen am selben Tag** verhindert die Datenbank. Kaeme trotzdem
 *   eine zweite, gilt die spaetere in der Reihe.
 *
 * Leer, wenn im Nutzungsteil keine Stufe gilt.
 */
export function stufenImZeitraum(
  stufen: readonly Zeitstufe[],
  nutzung: { von: Tag; bis: Tag },
): Zeitstufe[] {
  if (nutzung.von > nutzung.bis) return [];
  // Stabil sortiert: bei gleichem Beginn bleibt die Reihenfolge der Eingabe.
  const sortiert = [...stufen].sort((a, b) => (a.ab < b.ab ? -1 : a.ab > b.ab ? 1 : 0));

  let davor: Zeitstufe | null = null;
  const darin: Zeitstufe[] = [];
  for (const s of sortiert) {
    if (s.ab <= nutzung.von) davor = s;
    else if (s.ab <= nutzung.bis) darin.push(s);
  }

  const kandidaten = davor ? [{ ab: nutzung.von, wert: davor.wert }, ...darin] : darin;
  // Erst je Tag eine, dann gleiche Werte zusammen: in dieser Reihenfolge,
  // weil eine ersetzte Stufe danach den Wert ihrer Vorgaengerin tragen kann.
  const jeTag: Zeitstufe[] = [];
  for (const s of kandidaten) {
    if (jeTag.length > 0 && jeTag[jeTag.length - 1].ab === s.ab) jeTag[jeTag.length - 1] = s;
    else jeTag.push(s);
  }
  return jeTag.filter((s, i) => i === 0 || s.wert !== jeTag[i - 1].wert);
}

/** Der erste Tag eines Mietverhaeltnisses im Zeitraum: der Zeitraumbeginn oder der Mietbeginn, der spaetere. */
export function nutzungsbeginn(beginn: Tag, zeitraumVon: Tag): Tag {
  return beginn > zeitraumVon ? beginn : zeitraumVon;
}

/**
 * Ob am ersten Tag des Mietverhaeltnisses im Zeitraum eine Vorauszahlung
 * gilt: eine Stufe, die spaetestens an diesem Tag beginnt. Sonst fehlt sie
 * fuer diesen Zeitraum (Hindernis `keine_vorauszahlung`), auch wenn spaeter
 * eine beginnt.
 *
 * Seit ADR 0374 (Nachtrag vom 2026-10-15): eine Vorauszahlung, die ueber die
 * Liste in der Abrechnung eingetragen wird, gilt ab dem Beginn des
 * Abrechnungszeitraums, oder ab Mietbeginn, wenn der spaeter liegt. Ueber die
 * Zeit davor behauptet sie nichts; ein frueherer Zeitraum fragt deshalb
 * wieder. Bis dahin fehlte die Vorauszahlung nur, wenn es gar keine Stufe gab.
 */
export function vorauszahlungGiltAmNutzungsbeginn(
  stufen: readonly { ab: Tag }[],
  beginn: Tag,
  zeitraumVon: Tag,
): boolean {
  const ab = nutzungsbeginn(beginn, zeitraumVon);
  return stufen.some((s) => s.ab <= ab);
}

/**
 * Die Stufen fuer den Rechenkern, der eine Vorauszahlung ab Mietbeginn
 * verlangt (`vorauszahlungImZeitraum` in lib/abrechnung/abrechnung.ts).
 *
 * Beginnt die erste Stufe nach dem Mietbeginn, aber spaetestens am ersten Tag
 * im Zeitraum, rueckt ihr Beginn fuer den Kern auf den Mietbeginn. Im
 * Zeitraum aendert das nichts: dort gilt sie ohnehin vom ersten Tag an, und
 * der Kern rechnet nur im Zeitraum. Ohne diese Stelle hielte eine Stufe ab
 * Zeitraumbeginn (ADR 0374, Nachtrag) die Abrechnung mit einem Fehler des
 * Kerns an. Beginnt sie erst im Zeitraum, bleibt sie, wie sie ist: dann fehlt
 * fuer Tage im Zeitraum ein Betrag, und das sagt der Kern.
 */
export function vorauszahlungenFuerDenKern<T extends { abTag: Tag }>(
  stufen: readonly T[],
  beginn: Tag,
  zeitraumVon: Tag,
): T[] {
  const sortiert = [...stufen].sort((a, b) => (a.abTag < b.abTag ? -1 : a.abTag > b.abTag ? 1 : 0));
  const erste = sortiert[0];
  if (erste === undefined || erste.abTag <= beginn || erste.abTag > nutzungsbeginn(beginn, zeitraumVon)) return sortiert;
  return [{ ...erste, abTag: beginn }, ...sortiert.slice(1)];
}
