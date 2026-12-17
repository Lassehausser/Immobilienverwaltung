// Lohnkosten nach § 35a EStG: wie sie von der gelesenen Rechnung an die
// Kostenzeilen kommen und welcher Art sie sind. ADR 0379.
//
// Rein: keine Datenbank, kein Client, keine Uhr. Gerechnet wird nur mit
// `verteileOhneRest` (Regel 1); der Anteil des Mieters entsteht im Rechenkern,
// nicht hier.
//
// **Nie geschaetzt** (Lasse, 2026-10-15): was das Blatt nicht nennt, gibt es
// nicht. Rechtlich ist hier nichts geprueft, weder ob eine Leistung
// haushaltsnah oder Handwerk ist, noch ob Lohnkosten netto oder brutto
// gemeint sind; gelesen wird der Betrag, wie er dasteht.

import { verteileOhneRest } from './abrechnung/geld.ts';

/** Die beiden Arten, die der Brief getrennt ausweist. */
export type Lohnart = 'haushaltsnah' | 'handwerk';

/**
 * Die Kostenarten, deren Lohnkosten haushaltsnahe Dienstleistungen sind (ADR
 * 0379, Punkt 4). Jede andere Kostenart mit Lohnkosten steht als
 * Handwerkerleistung da. Rechtlich ungeprueft.
 */
export const HAUSHALTSNAH: ReadonlySet<string> = new Set([
  'gebaeudereinigung',
  'gartenpflege',
  'hauswart',
  'strassenreinigung',
]);

/** Welcher Art die Lohnkosten einer Kostenart sind. */
export function lohnart(kostenartCode: string): Lohnart {
  return HAUSHALTSNAH.has(kostenartCode) ? 'haushaltsnah' : 'handwerk';
}

/** Wie die Art im Brief heisst. */
export const LOHNART_IM_DOKUMENT: Record<Lohnart, string> = {
  haushaltsnah: 'Haushaltsnahe Dienstleistungen',
  handwerk: 'Handwerkerleistungen',
};

/**
 * Die Fundstelle im Gesetz je Art, wie im Muster der Anlage 2 zum
 * BMF-Schreiben zu § 35a (ADR 0381; gelesen, nicht anwaltlich geprueft,
 * docs/fachwissen/lohnkosten-35a.md).
 */
export const LOHNART_FUNDSTELLE: Record<Lohnart, string> = {
  haushaltsnah: '§ 35a Abs. 2 Satz 1 Alt. 2 EStG',
  handwerk: '§ 35a Abs. 3 EStG',
};

/**
 * Die Lohnkosten je Position einer gelesenen Rechnung, in Cent oder null (ADR
 * 0379, Punkt 2). Rein.
 *
 * - Nennt das Blatt Lohnkosten an einer Zeile, gelten die Zeilen: jede mit
 *   ihrem Wert, eine ohne bleibt null. Eine Summe daneben zaehlt dann nicht,
 *   ausser die Zeilen ergeben sie nicht: dann gilt die Summe nach den Regeln
 *   unten, sofern sie sich zuordnen laesst (#1602, ADR 0498). Liegen die
 *   Zeilen hoechstens einen Cent je Zeile mit Lohnkosten neben der Summe,
 *   bleiben sie (#1710, ADR 0499). Gilt die Summe, geht sie nur auf die
 *   Zeilen mit Lohnkosten; eine ohne bleibt null (#1714, ADR 0500).
 * - Nennt es nur die Summe: bei einer Position bekommt sie diese. Bei
 *   mehreren nur, wenn alle Positionen mit positivem Betrag dieselbe
 *   Kostenart tragen; dann im Verhaeltnis ihrer Betraege ohne Rest. Sonst
 *   bleibt jede null -- welche Arbeit in welcher Zeile steckt, sagt das Blatt
 *   nicht.
 * - Eine Minuszeile (ein Rabatt, ADR 0402) traegt 0 Lohn, zaehlt beim
 *   Verteilen nicht mit und haelt es nicht auf; vom Lohn wird nichts
 *   abgezogen (Lasse, 2026-10-18, wie Frage 59 bei `lohnkostenDerRechnung`).
 * - Eine Position kann nie mehr Lohnkosten tragen als ihren Betrag; laege ein
 *   verteilter Wert darueber, gibt es keinen.
 */
export function lohnkostenJePosition(
  gelesen: ReadonlyArray<number | undefined>,
  summeCent: number | undefined,
  positionen: ReadonlyArray<{ kostenart_code: string | null; betrag_cent: number | null }>,
): Array<number | null> {
  const leer = positionen.map((): number | null => null);
  // Nennt das Dokument Lohnkosten in Hoehe der ganzen Summe der Positionen
  // (der Schornsteinfeger: „Der Lohnkostenanteil des Rechnungsbetrages
  // betraegt 100%“), ist jede Position ganz Lohn, auch wenn es je Zeile
  // einen Rundungscent anders druckt (ADR 0475, Testfall 45,13 statt 45,12).
  const betraegeAlle = positionen.map((p) => p.betrag_cent);
  if (summeCent !== undefined && summeCent > 0 && betraegeAlle.every((b) => b !== null && b >= 0)
    && (betraegeAlle as number[]).reduce((a, b) => a + b, 0) === summeCent) {
    return betraegeAlle as number[];
  }
  const zeilen = gelesen.filter((c): c is number => c !== undefined);
  const jeZeile = () => positionen.map((p, i) => {
    const c = gelesen[i];
    if (c === undefined) return null;
    return p.betrag_cent !== null && c > Math.abs(p.betrag_cent) ? null : c;
  });
  // Widersprechen die Zeilen der gelesenen Summe, gilt die Summe, wenn sie
  // sich nach den Regeln unten zuordnen laesst (#1602, Nachpruefung vom
  // 2026-11-14: am Durchlauferhitzer stand an der Monteurzeile der
  // Stundensatz 70,70, auf dem Blatt der Lohnanteil 156,54). Laesst sie sich
  // nicht zuordnen, bleiben die Zeilen.
  if (zeilen.length > 0) {
    // Ein Rundungscent je Zeile mit Lohnkosten ist kein Widerspruch: das Blatt
    // druckt ihn selbst (#1710, ADR 0499).
    const abstand = summeCent === undefined ? 0 : Math.abs(zeilen.reduce((a, b) => a + b, 0) - summeCent);
    const widerspricht = summeCent !== undefined && summeCent > 0 && abstand > zeilen.length;
    if (!widerspricht) return jeZeile();
    // Die Summe geht nur auf die Zeilen, an denen das Blatt Lohnkosten nennt;
    // eine ohne bekommt nichts, etwa das Material neben der Arbeit (#1714,
    // ADR 0500).
    const mitLohn = positionen.map((_, i) => i).filter((i) => gelesen[i] !== undefined);
    const teil = ausSumme(summeCent as number, mitLohn.map((i) => positionen[i]));
    if (!teil.some((c) => c !== null)) return jeZeile();
    const ausDerSumme = positionen.map((): number | null => null);
    mitLohn.forEach((i, k) => { ausDerSumme[i] = teil[k]; });
    return ausDerSumme;
  }
  if (summeCent === undefined || summeCent <= 0) return leer;
  return ausSumme(summeCent, positionen);
}

/** Die Summe der Lohnkosten auf die Positionen, oder je Position null (ADR 0379, Punkt 2). */
function ausSumme(
  summeCent: number,
  positionen: ReadonlyArray<{ kostenart_code: string | null; betrag_cent: number | null }>,
): Array<number | null> {
  const leer = positionen.map((): number | null => null);
  if (positionen.length === 0) return leer;
  if (positionen.length === 1) {
    const b = positionen[0].betrag_cent;
    return [b !== null && summeCent > Math.abs(b) ? null : summeCent];
  }
  const betraege = positionen.map((p) => p.betrag_cent);
  if (betraege.some((b) => b === null)) return leer;
  // Eine Minuszeile traegt keinen Lohn und zaehlt nicht mit (wie Frage 59).
  const gewichte = (betraege as number[]).map((b) => (b > 0 ? b : 0));
  const tragende = positionen.filter((_, i) => gewichte[i] > 0);
  if (tragende.length === 0) return leer;
  const art = tragende[0].kostenart_code;
  if (art === null || tragende.some((p) => p.kostenart_code !== art)) return leer;
  const summe = gewichte.reduce((a, b) => a + b, 0);
  if (summeCent > summe) return leer;
  return verteileOhneRest(summeCent, gewichte);
}

/**
 * Die Lohnkosten einer Position, wie sie in die Maske kommen: ganze Cent,
 * null fuer keine, `undefined`, wenn das Feld fehlt.
 */
type MitLohn = { kostenart_code: string | null; betrag_cent: number | null; lohnkosten_cent?: number | null };

/**
 * Die Summe der Lohnkosten aller Positionen, oder null, wenn keine welche
 * traegt. Damit belegt die Maske das Feld „Lohnkosten der Rechnung“ vor
 * (#1193); sie rechnet nicht selbst. Nur Addition.
 */
export function lohnkostenDerPositionen(positionen: ReadonlyArray<MitLohn>): number | null {
  const mit = positionen.filter((p) => p.lohnkosten_cent != null);
  return mit.length === 0 ? null : mit.reduce((s, p) => s + (p.lohnkosten_cent as number), 0);
}

/** Was aus den Lohnkosten der Rechnung wird (#1193). */
export type LohnkostenDerRechnung =
  /** Je Position der Wert, der gespeichert wird. */
  | { ok: true; jePosition: Array<number | null> }
  /**
   * - `kein_betrag`: keine ganze Zahl ab null.
   * - `ueber_summe`: hoeher als die Summe der Positionen mit positivem Betrag.
   * - `je_position`: verschiedene Kostenarten unter den Positionen mit
   *   positivem Betrag, eine Position ohne Betrag, oder keine mit positivem;
   *   dann verteilt das System nichts und fragt einmal.
   */
  | { ok: false; grund: 'kein_betrag' | 'ueber_summe' | 'je_position'; summeCent: number | null };

/**
 * Verteilt die Lohnkosten der ganzen Rechnung auf ihre Positionen (Lasse,
 * 2026-10-16, #1193; ADR 0381, Offene Punkte). Rein.
 *
 * - **Stimmen die Positionen schon**, weil jede ihr Feld traegt und die Summe
 *   dieselbe ist, bleibt jede, wie sie ist. So veraendert ein Speichern ohne
 *   Aenderung nichts, auch wenn das Blatt den Lohn je Zeile anders nennt als
 *   im Verhaeltnis der Betraege.
 * - **Null** heisst: keine Lohnkosten, an keiner Position.
 * - **Eine Minuszeile** (ein Rabatt, ADR 0402) bekommt null Lohnkosten und
 *   haelt die Verteilung nicht auf. Vom gedruckten Lohnbetrag wird nichts
 *   abgezogen: die Arbeit war dieselbe (Lasse, 2026-10-18, Frage 59). Ob ein
 *   Rabatt den nach § 35a EStG beguenstigten Lohnanteil mindert, ist
 *   rechtlich nicht geprueft.
 * - **Eine Position mit positivem Betrag** traegt die Summe, solange sie
 *   ihren Betrag nicht uebersteigt.
 * - **Mehrere derselben Kostenart** mit positivem Betrag: im Verhaeltnis der
 *   Betraege, ohne Rest, ueber `verteileOhneRest` (Regel 1). Die Summe der
 *   Positionen ist genau die der Rechnung.
 * - **Sonst** verteilt das System nichts; die Positionen tragen ihn einzeln.
 *
 * Geschaetzt wird nie (ADR 0379): was nicht eingetragen ist, gibt es nicht.
 */
export function lohnkostenDerRechnung(summeCent: unknown, positionen: ReadonlyArray<MitLohn>): LohnkostenDerRechnung {
  if (typeof summeCent !== 'number' || !Number.isSafeInteger(summeCent) || summeCent < 0) {
    return { ok: false, grund: 'kein_betrag', summeCent: null };
  }
  const nein = (grund: 'ueber_summe' | 'je_position') => ({ ok: false as const, grund, summeCent });

  const alleMitFeld = positionen.every((p) => p.lohnkosten_cent !== undefined);
  if (alleMitFeld && (lohnkostenDerPositionen(positionen) ?? 0) === summeCent) {
    return { ok: true, jePosition: positionen.map((p) => p.lohnkosten_cent ?? null) };
  }
  if (summeCent === 0) return { ok: true, jePosition: positionen.map(() => null) };
  if (positionen.length === 0) return nein('je_position');

  const betraege = positionen.map((p) => p.betrag_cent);
  if (betraege.some((b) => b === null || !Number.isSafeInteger(b))) return nein('je_position');
  // Eine Minuszeile (Rabatt) traegt keinen Lohn und zaehlt nicht mit (Frage 59).
  const gewichte = (betraege as number[]).map((b) => (b > 0 ? b : 0));
  const tragende = positionen.filter((_, i) => gewichte[i] > 0);
  if (tragende.length === 0) return nein('je_position');
  if (tragende.length === 1) {
    const i = gewichte.findIndex((g) => g > 0);
    return summeCent > gewichte[i] ? nein('ueber_summe') : { ok: true, jePosition: gewichte.map((g, k) => (k === i ? summeCent : 0)) };
  }
  const art = tragende[0].kostenart_code;
  if (art === null || art.trim() === '' || tragende.some((p) => p.kostenart_code !== art)) return nein('je_position');
  const summe = gewichte.reduce((a, b) => a + b, 0);
  if (summeCent > summe) return nein('ueber_summe');
  return { ok: true, jePosition: verteileOhneRest(summeCent, gewichte) };
}

/**
 * Ob die Lohnkosten der Rechnung genau ihrer Umsatzsteuer gleichen (Lasse,
 * 2026-10-16, #1193, Frage 5). Rein; nur Subtraktion.
 *
 * So geschehen im Testlauf vom 2026-10-15: beim Schornsteinfeger standen
 * 22,39 € als Lohn, und das war die Umsatzsteuer. Ein Hinweis, keine Sperre:
 * gespeichert wird trotzdem. Die Umsatzsteuer ist Brutto minus Netto; ohne
 * Nettobetrag gibt es nichts zu vergleichen.
 */
export function lohnkostenWieUmsatzsteuer(
  lohnCent: number | null | undefined,
  bruttoCent: number | null | undefined,
  nettoCent: number | null | undefined,
): boolean {
  if (lohnCent == null || bruttoCent == null || nettoCent == null) return false;
  if (![lohnCent, bruttoCent, nettoCent].every(Number.isSafeInteger)) return false;
  const steuer = bruttoCent - nettoCent;
  return lohnCent > 0 && steuer > 0 && lohnCent === steuer;
}
