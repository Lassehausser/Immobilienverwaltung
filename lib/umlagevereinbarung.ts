// Was der Mietvertrag zur Umlage vereinbart, und welche Kostenarten einer
// Abrechnung er nicht vereinbart. ADR 0433. Rein: kein Netz, keine Datenbank.
//
// Zwei Schritte:
// - `deuteUmlagevereinbarung`: aus der gelesenen Liste des Vertrags die Art
//   und, bei einer Einzelliste, die Kostenarten des Katalogs.
// - `nichtVereinbart`: zu den Kostenarten einer Abrechnung, welche ein
//   Mietverhaeltnis nicht vereinbart und noch keine Antwort haben, und welche
//   der Vermieter auf „nicht umlegen“ gestellt hat.

import { deuteKostenart, sammelzeile } from './beleg/zuordnung.ts';
import { kostenart } from './katalog.ts';

/** Wie der Vertrag die Umlage vereinbart. null heisst unbekannt. */
export type Umlagevereinbarungsart = 'pauschal' | 'einzeln' | 'keine';
export const UMLAGEVEREINBARUNGSARTEN: readonly Umlagevereinbarungsart[] = ['pauschal', 'einzeln', 'keine'];

/**
 * Ein Verweis auf die Betriebskostenverordnung oder ihre Vorgaengerin, die
 * Anlage 3 zu § 27 der II. Berechnungsverordnung. Steht er in einem Eintrag,
 * der selbst keine Kostenart nennt, vereinbart der Vertrag pauschal, auch
 * wenn er danach Beispiele aufzaehlt.
 */
const VERORDNUNG = /betriebskostenverordnung|betrkv|berechnungsverordnung|\bii\.?\s*bv\b|anlage\s*3\b|§\s*2\b/i;

/**
 * Die Sprache der Vertraege, die die Wortliste der Belege nicht kennt: sie
 * zaehlen oft den Wortlaut des § 2 BetrKV auf („Kosten des Personen- oder
 * Lastenaufzugs“, „Kosten der Beleuchtung“). Gemessen am 2026-10-28 an den
 * zehn Einzellisten der Uebungsdatenbank. Ergaenzt `deuteKostenart`, ersetzt
 * sie nicht: was beide finden, zaehlt.
 */
const VERTRAGSWORTE: readonly [RegExp, readonly string[]][] = [
  [/aufzug/i, ['aufzug']],
  [/beleuchtung/i, ['allgemeinstrom']],
  [/antenne|breitband|kabelanschlu/i, ['gemeinschaftsantenne']],
  [/w(ä|ae)schepflege|wasch(kü|kue)che|waschmaschine/i, ['waschkueche']],
  [/schornstein/i, ['schornsteinfeger']],
  [/heizung/i, ['heizung']],
  [/warmwasser/i, ['warmwasser']],
  [/verbunden/i, ['heizung_warmwasser_verbunden']],
  // Seit ADR 0486 dazu die Sammelart, unter der neu gelesene Rechnungen stehen.
  [/versicherung/i, ['versicherung_umlegbar', 'versicherung_gebaeude', 'versicherung_feuer', 'versicherung_haftpflicht', 'versicherung_gesamt']],
  [/rauch(warn)?melder/i, ['rauchwarnmelder_wartung']],
];

export type Umlagedeutung = {
  art: Umlagevereinbarungsart | null;
  /** Nur bei `einzeln`: je Kostenart des Katalogs der erste Eintrag, der sie nennt. */
  kostenarten: { code: string; wortlaut: string }[];
  /** Nur bei `einzeln`: Eintraege, die keiner Kostenart zugeordnet werden konnten. */
  ohneKostenart: string[];
};

/**
 * Aus der gelesenen `umlagevereinbarung` des Mietvertrags die Art.
 *
 * Eine leere Liste ist **unbekannt**, nicht `keine` (ADR 0433, Punkt 2): im
 * Bestand ist sie eher ein Lesefehler als ein Vertrag ohne Umlage. `keine`
 * setzt nur der Vermieter.
 *
 * Bei einer Einzelliste geht jeder Eintrag ueber `deuteKostenart` und die
 * `VERTRAGSWORTE`; nennt er mehreres („Straßenreinigung und Müllabfuhr“) oder
 * ein Wort mit mehreren Lesarten („Versicherung“), zaehlen alle Kandidaten als
 * vereinbart. Ein Eintrag ohne jeden Treffer wird nicht geraten.
 */
export function deuteUmlagevereinbarung(eintraege: readonly { text: string | null }[] | null | undefined): Umlagedeutung {
  const texte = (eintraege ?? []).map((e) => (e.text ?? '').trim()).filter((t) => t !== '');
  if (texte.length === 0) return { art: null, kostenarten: [], ohneKostenart: [] };
  const codesVon = (text: string) => {
    const d = deuteKostenart(text);
    return [...new Set([
      ...(d.code !== null ? [d.code] : sammelzeile(text).length > 0 ? sammelzeile(text) : d.mehrdeutig),
      ...VERTRAGSWORTE.filter(([muster]) => muster.test(text)).flatMap(([, c]) => c),
    ])];
  };
  // Pauschal ist ein Verweis, der keine Kostenart nennt: „Wasserversorgung
  // (§ 2 Nr. 2 BetrKV)“ ist ein Eintrag einer Einzelliste, kein Verweis.
  if (texte.some((t) => VERORDNUNG.test(t) && codesVon(t).length === 0)) return { art: 'pauschal', kostenarten: [], ohneKostenart: [] };

  const kostenarten: { code: string; wortlaut: string }[] = [];
  const ohneKostenart: string[] = [];
  for (const text of texte) {
    const codes = codesVon(text);
    if (codes.length === 0) ohneKostenart.push(text);
    for (const code of codes) {
      if (!kostenarten.some((k) => k.code === code)) kostenarten.push({ code, wortlaut: text });
    }
  }
  return { art: 'einzeln', kostenarten, ohneKostenart };
}

/** Die Ziffer des § 2 BetrKV, unter der der Katalog eine Kostenart fuehrt. */
function ziffer(code: string): string | null {
  return kostenart(code)?.betrkvZiffer ?? null;
}

/**
 * Ob eine Einzelliste die Kostenart vereinbart. Sie vereinbart, was sie nennt,
 * und was der Katalog unter derselben Ziffer des § 2 BetrKV fuehrt: „Heizung“
 * deckt die Miete der Heizkostenverteiler, „Wasserversorgung“ den Messdienst
 * fuer das Wasser. Verbundene Heizung und Warmwasser (Nr. 6) deckt Nr. 4 und 5
 * und umgekehrt beide zusammen Nr. 6.
 *
 * Ausgenommen sind die sonstigen Betriebskosten (Nr. 17): dort gilt nur, was
 * genannt ist, denn jede muss einzeln vereinbart sein (Katalog,
 * `rauchwarnmelder_wartung`). Nicht anwaltlich geprueft.
 */
export function inEinzelliste(code: string, genannt: readonly string[]): boolean {
  if (genannt.includes(code)) return true;
  const z = ziffer(code);
  if (z === null || z === '§ 2 Nr. 17') return false;
  const ziffern = new Set(genannt.map(ziffer).filter((x): x is string => x !== null));
  if (ziffern.has(z)) return true;
  if (z === '§ 2 Nr. 4' || z === '§ 2 Nr. 5') return ziffern.has('§ 2 Nr. 6');
  if (z === '§ 2 Nr. 6') return ziffern.has('§ 2 Nr. 4') && ziffern.has('§ 2 Nr. 5');
  return false;
}

/**
 * Heizung und Warmwasser (§ 2 Nr. 4 bis 6 BetrKV) fragt `nichtVereinbart`
 * nicht. Viele Vertraege regeln sie in einem eigenen Absatz nach der
 * HeizkostenV und nicht in der Liste der Betriebskosten; in neun von zehn
 * Einzellisten der Uebungsdatenbank fehlte die Heizung (2026-10-28). Von
 * Claude getroffen, nicht anwaltlich geprueft (ADR 0433, Offene Punkte).
 */
const HEIZKOSTEN = new Set(['§ 2 Nr. 4', '§ 2 Nr. 5', '§ 2 Nr. 6']);

/** Eine Zeile aus `mietverhaeltnis_kostenart`. */
export type Vereinbarungszeile = { code: string; quelle: 'vertrag' | 'vermieter'; umlegen: boolean };

/**
 * Zu den Kostenarten, die in einer Abrechnung an ein Mietverhaeltnis gehen:
 * - `offen`: nicht vereinbart und ohne Antwort. Das ist das Hindernis
 *   `umlage_nicht_vereinbart`.
 * - `nichtUmlegen`: nicht vereinbart, und der Vermieter hat „nicht umlegen“
 *   gesagt. Diese traegt das Mietverhaeltnis nicht.
 *
 * Bei `pauschal` und bei unbekannt ist `offen` leer (ADR 0433, Punkt 5).
 * `nichtUmlegen` traegt dort, was der Vermieter an der Rechnung mit „nicht
 * umlegen“ beantwortet hat (ADR 0482, Punkt 6). Eine Kostenart, die nie
 * umlagefaehig ist, fragt ADR 0316 schon; hier nicht noch einmal. Die
 * Reihenfolge ist die der Eingabe, ohne Doppel.
 */
export function nichtVereinbart(
  art: Umlagevereinbarungsart | null,
  zeilen: readonly Vereinbarungszeile[],
  codes: readonly string[],
): { offen: string[]; nichtUmlegen: string[] } {
  const offen: string[] = [];
  const nichtUmlegen: string[] = [];
  if (art !== 'einzeln' && art !== 'keine') {
    for (const code of new Set(codes)) {
      if (zeilen.some((z) => z.quelle === 'vermieter' && z.code === code && !z.umlegen)) nichtUmlegen.push(code);
    }
    return { offen, nichtUmlegen };
  }
  const genannt = art === 'einzeln' ? zeilen.filter((z) => z.quelle === 'vertrag').map((z) => z.code) : [];
  for (const code of new Set(codes)) {
    if (kostenart(code)?.umlagefaehigkeit === 'nein') continue;
    if (HEIZKOSTEN.has(ziffer(code) ?? '')) continue;
    if (inEinzelliste(code, genannt)) continue;
    const antwort = zeilen.find((z) => z.quelle === 'vermieter' && z.code === code);
    if (!antwort) offen.push(code);
    else if (!antwort.umlegen) nichtUmlegen.push(code);
  }
  return { offen, nichtUmlegen };
}
