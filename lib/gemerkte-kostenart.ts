// Einmal fragen, dann merken (ADR 0517, Issue #1745).
//
// Hat der Vermieter an einer Rechnung die Kostenart bestaetigt, gilt sie fuer
// die naechste Rechnung desselben Lieferanten und Vertrags als Vorschlag. Es
// gibt dafuer keine eigene Tabelle: gemerkt ist, was an den bestaetigten
// Rechnungen steht -- ihre Kostenposition, ihre gelesenen Zeilen und die
// Nummern in ihrem Text. Die letzte Wahl gilt, weil die juengste Rechnung
// zuerst gefragt wird.
//
// Der Schluessel ist nie der Lieferant allein (Lasse, 2026-11-17):
//
// - Gleiche Kunden-, Vertrags- oder Zaehlernummer und gleicher Wortlaut der
//   Zeile: die Kostenart gilt als klar.
// - Gleiche Nummer, anderer Wortlaut: Vorschlag mit „pruefen“.
// - Ohne Nummer an einer der beiden: nur im selben Haus und nur bei gleichem
//   Wortlaut, als Vorschlag mit „pruefen“.
// - Verschiedene Nummern: ein anderer Vertrag, nichts.
//
// Gemerkt wird nur eine Rechnung, deren Kostenpositionen eine einzige
// Kostenart tragen; welche Zeile zu welcher von mehreren gehoerte, steht
// nirgends. Die Umlegbarkeit wird nie gemerkt (ADR 0495).
//
// Rein. Verglichen wird Text, gerechnet wird nichts (Regel 3).

import { vergleichsform } from './beleg/zuordnung.ts';
import { suchform } from './suche.ts';

/** Eine bestaetigte Rechnung desselben Lieferanten, wie der Server sie liest. */
export type GemerkteRechnung = {
  beleg_id: string;
  rechnungsdatum: string | null;
  objekt_id: string | null;
  /** Die eine Kostenart ihrer Kostenpositionen. */
  kostenart_code: string;
  /** Kunden-, Vertrags-, Zaehlernummern und Kassenzeichen aus ihrem Text, in Vergleichsform (`nummernAus`). */
  nummern: readonly string[];
  /** Die Wortlaute ihrer gelesenen Zeilen, in Vergleichsform (`wortlautform`). */
  wortlaute: readonly string[];
};

/** Was zum Merken an der neuen Rechnung bekannt ist. */
export type Gemerktes = {
  /** Die Nummern der neuen Rechnung (`nummernAus`). */
  nummern: readonly string[];
  objekt_id: string | null;
  /** Bestaetigte Rechnungen desselben Lieferanten, die juengste zuerst. */
  rechnungen: readonly GemerkteRechnung[];
};

/** Der Treffer an einer Zeile. */
export type GemerkteWahl = { rechnung: GemerkteRechnung; klar: boolean };

// Mit Wort davor, wie in lib/beleg/gruppierung.ts: eine Nummer ohne
// Beschriftung ist nicht zu deuten.
const NUMMERN = [
  /\bkunden[-\s]?(?:nr|nummer)\.?[:\s]+([A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/gi,
  /\bvertrags?[-\s]?(?:kontonummer|konto|nummer|nr)\.?[:\s]+([A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/gi,
  /\bz(?:ä|ae|a)hler[-\s]?(?:nr|nummer)\.?[:\s]+([A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/gi,
  /\bkassenzeichen\.?[:\s]+([A-Za-z0-9][A-Za-z0-9\-\/.]{3,})/gi,
];

/** Die beschrifteten Nummern eines Textes, in Vergleichsform: klein, ohne Zeichen zwischen den Ziffern. */
export function nummernAus(...texte: ReadonlyArray<string | null | undefined>): string[] {
  const raus = new Set<string>();
  for (const t of texte) {
    if (typeof t !== 'string' || t === '') continue;
    for (const muster of NUMMERN) {
      for (const m of t.matchAll(muster)) {
        const n = m[1].replace(/[.\s]+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        // Nur mit mindestens einer Ziffer: „Kundennummer bitte angeben“ ist keine.
        if (n.length >= 4 && /\d/.test(n)) raus.add(n);
      }
    }
  }
  return [...raus];
}

/** Der Wortlaut einer Zeile zum Vergleichen: ohne Zahlen, die jedes Jahr anders sind („499 kWh“). */
export function wortlautform(text: string | null | undefined): string {
  return vergleichsform(text ?? '').split(' ').filter((w) => w !== '' && !/\d/.test(w)).join(' ');
}

/** Ob zwei Lieferanten derselbe sind, in Suchform wie bei ADR 0492, Punkt 1b. */
export function derselbeLieferant(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = suchform(a);
  return x !== '' && x === suchform(b);
}

/**
 * Die gemerkte Kostenart fuer eine Zeile, oder null. Die juengste passende
 * Rechnung gilt (die letzte Wahl).
 */
export function gemerkteWahl(wortlaut: string | null, g: Gemerktes): GemerkteWahl | null {
  const w = wortlautform(wortlaut);
  const eigene = new Set(g.nummern);
  for (const r of g.rechnungen) {
    const gleicherWortlaut = w !== '' && r.wortlaute.includes(w);
    if (eigene.size > 0 && r.nummern.length > 0) {
      if (!r.nummern.some((n) => eigene.has(n))) continue;
      return { rechnung: r, klar: gleicherWortlaut };
    }
    if (gleicherWortlaut && g.objekt_id !== null && r.objekt_id === g.objekt_id) return { rechnung: r, klar: false };
  }
  return null;
}
