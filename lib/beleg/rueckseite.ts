// Eine Rueckseite haengt an dem Blatt, das direkt davor aufgenommen ist.
// ADR 0512, Issue #1722.
//
// Im Lauf vom 2026-11-15 lagen Vorderblatt, Rueckseite („Kundeninformation“)
// und Folgeblatt einer Jahresrechnung binnen zehn Sekunden im Stapel. Vorder-
// und Folgeblatt wurden zu einer Rechnung gebunden (ADR 0492, Punkt 8), die
// Rueckseite blieb allein und ohne Haus. Sie traegt keinen Betrag, kein Datum,
// keine Nummer und keinen Empfaenger, und genau daran ist sie zu erkennen.
//
// Hier rechnet kein Modell (Regel 3): das Modell hat die Art gelesen; ob das
// Blatt angehaengt wird, entscheiden die Felder, die Reihenfolge und die Uhr.

import { neuerTitelNachFortsetzung, seitenangabe } from './gruppierung.ts';
import { gleicherLieferant, lieferantMitNamen } from '../zweite-quelle.ts';

/** Bis zu so vielen Sekunden nach dem Blatt davor genuegt die Zeit allein (Lasse, 2026-11-16). */
export const RUECKSEITE_SEKUNDEN = 15;

/** Der Anschlussgrund eines so angehaengten Blattes, in `anschluss_grund`. */
export const RUECKSEITE = 'rueckseite';

/** Was von einem Blatt gebraucht wird. */
export type Rueckseitenblatt = {
  id: string;
  art: string | null;
  text: string;
  lieferant?: string | null;
  aufgenommen_am?: string | null;
};

const BETRAG = /betrag|brutto|netto|summe/;
const DATUM = new Set(['rechnungsdatum', 'schreiben_datum', 'datum', 'briefdatum', 'leistungsdatum', 'bescheiddatum']);
const NUMMER = new Set(['rechnungsnummer', 'belegnummer', 'aktenzeichen', 'bescheidnummer']);
const EMPFAENGER = new Set(['empfaenger', 'rechnungsempfaenger']);

const gefuellt = (w: unknown): boolean => {
  if (w === null || w === undefined) return false;
  if (typeof w === 'number') return w !== 0;
  if (typeof w === 'string') return w.trim() !== '';
  if (Array.isArray(w)) return w.length > 0;
  return true;
};

/**
 * Ob eine Lesung **keine eigenen Angaben** traegt: keinen Betrag, kein Datum,
 * keine Nummer, keinen Empfaenger und keine Positionen. Rein.
 */
export function ohneEigeneAngaben(gelesen: Record<string, unknown> | null | undefined): boolean {
  if (!gelesen) return true;
  return !Object.entries(gelesen).some(([feld, wert]) => {
    const f = feld.toLowerCase();
    if (f === 'positionen') return gefuellt(wert);
    if (BETRAG.test(f)) return gefuellt(wert);
    return (DATUM.has(f) || NUMMER.has(f) || EMPFAENGER.has(f)) && gefuellt(wert);
  });
}

/** Ob ein Blatt eine Rueckseite sein kann: ein Informationsblatt ohne eigene Angaben. Rein. */
export function kannRueckseiteSein(art: string | null, gelesen: Record<string, unknown> | null | undefined): boolean {
  return art === 'informationsblatt' && ohneEigeneAngaben(gelesen);
}

function sekunden(a: string | null | undefined, b: string | null | undefined): number | null {
  if (!a || !b) return null;
  const x = Date.parse(a);
  const y = Date.parse(b);
  return Number.isNaN(x) || Number.isNaN(y) ? null : Math.abs(y - x) / 1000;
}

/**
 * Ob die Rueckseite `r` zum Blatt `davor` gehoert. Lasse, 2026-11-16:
 *
 * - bis 15 Sekunden nach dem Blatt davor: ja;
 * - spaeter (oder ohne Aufnahmezeit, etwa bei Dateien) nur mit einem zweiten
 *   Hinweis: derselbe Absender, ein Verweis auf die Rechnung („umseitig“,
 *   „Rückseite“), oder die Seitenzahl wird fortgesetzt;
 * - sonst nein.
 *
 * Und nie, wo das Blatt davor oben „Fortsetzung“ traegt und dieses eine eigene
 * Ueberschrift (`neuerTitelNachFortsetzung`, ADR 0524): dann faengt hier ein
 * Dokument an. Am Stapel vom 2026-11-16 hing so fuenfmal die erste Seite einer
 * „Information zur Abrechnung“ als Rueckseite an der Fortsetzung der
 * Abrechnung davor, binnen 15 Sekunden fotografiert.
 */
export function gehoertZumBlattDavor(r: Rueckseitenblatt, davor: Rueckseitenblatt): boolean {
  if (neuerTitelNachFortsetzung(davor.text, r.text)) return false;
  const s = sekunden(davor.aufgenommen_am, r.aufgenommen_am);
  if (s !== null && s <= RUECKSEITE_SEKUNDEN) return true;
  const la = lieferantMitNamen(r.lieferant);
  const lb = lieferantMitNamen(davor.lieferant);
  if (la !== null && lb !== null && gleicherLieferant(la, lb)) return true;
  if (/umseitig|r(?:ü|ue)ckseit/i.test(r.text)) return true;
  const sr = seitenangabe(r.text);
  const sd = seitenangabe(davor.text);
  return sr !== null && sd !== null && sr.seite === sd.seite + 1;
}

/**
 * Haengt jede allein stehende Rueckseite an das Dokument des Blattes, das im
 * Stapel direkt davor liegt, gleich hinter dieses Blatt. Rein.
 *
 * `dokumente` sind die Dokumente nach dem Zusammenfuegen, je mit dem Kopf
 * zuerst; `reihenfolge` ist der Stapel in Aufnahmereihenfolge;
 * `rueckseiten` die Blaetter, die eine sein koennen (`kannRueckseiteSein`).
 * Eine Rueckseite, die schon mit anderen Blaettern zusammensteht, hat das
 * Zusammenfuegen schon untergebracht und bleibt, wo sie ist.
 */
export function haengeRueckseitenAn(
  dokumente: readonly (readonly string[])[],
  reihenfolge: readonly string[],
  blaetter: ReadonlyMap<string, Rueckseitenblatt>,
  rueckseiten: ReadonlySet<string>,
): { dokumente: string[][]; angehaengt: Set<string> } {
  const raus = dokumente.map((d) => [...d]);
  const angehaengt = new Set<string>();
  for (let i = 1; i < reihenfolge.length; i += 1) {
    const id = reihenfolge[i];
    if (!rueckseiten.has(id)) continue;
    const allein = raus.findIndex((d) => d.length === 1 && d[0] === id);
    if (allein < 0) continue;
    const davorId = reihenfolge[i - 1];
    const ziel = raus.findIndex((d) => d.includes(davorId));
    if (ziel < 0 || ziel === allein) continue;
    const r = blaetter.get(id);
    const davor = blaetter.get(davorId);
    if (r === undefined || davor === undefined || !gehoertZumBlattDavor(r, davor)) continue;
    const d = raus[ziel];
    d.splice(d.indexOf(davorId) + 1, 0, id);
    raus.splice(allein, 1);
    angehaengt.add(id);
  }
  return { dokumente: raus, angehaengt };
}
