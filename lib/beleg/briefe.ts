// Mehrere Schreiben in einer Lesung. ADR 0392, Issue #905.
//
// Warum es das gibt. Am 2026-10-08 standen in einer Datei eine Bestaetigung
// der Miethoehe von 2025 und eine Erhoehung von 2019. Gelesen wurde eines der
// beiden, und das andere ging verloren; zwei Briefe aus zwei Dateien legte das
// Zusammenfuegen zu einem Dokument, und die Lesung mischte den Stichtag des
// einen mit den Betraegen des anderen. Entschieden ist seitdem: je Brief eine
// Mietanpassung, und die Datei bleibt ganz.
//
// Der Fragebogen fragt deshalb weitere eigene Schreiben derselben Datei als
// Liste ab (`weitere_schreiben`), und eine Lesung aus mehreren Seiten mit
// verschiedenem Briefdatum fuehrt jedes Schreiben fuer sich
// (`verschmelzeSeiten`, lib/beleg/seiten.ts). Hier steht, wie aus einer
// solchen Lesung je Schreiben eine Rohfassung wird, in derselben Form wie die
// eines einzelnen Schreibens: die Gegenrechnung, die Zuordnung und die
// Verankerung laufen danach ueber jede, als waere sie allein gelesen.
//
// Rein, ohne Netz und ohne Modell (Regel 3): ausgewaehlt und verglichen wird
// nach dem gelesenen Datum, gerechnet wird nichts.

import { MERKMALE, SEITENWECHSEL } from './gruppierung.ts';
import { datumImText } from './verankerung.ts';

/**
 * Die Felder eines Schreibens: was zu genau einem Brief gehoert und in einem
 * Eintrag von `weitere_schreiben` steht. Empfaenger, Anschrift, Lage und
 * Absender stehen nur einmal, beim ersten Schreiben der Datei, und gelten fuer
 * jedes.
 */
export const BRIEFFELDER = [
  'schreiben_datum', 'schreiben_datum_fundstelle', 'anlass', 'gilt_ab', 'gilt_ab_fundstelle',
  'kaltmiete_alt', 'kaltmiete_alt_fundstelle', 'kaltmiete_neu', 'kaltmiete_neu_fundstelle',
  'vorauszahlung_betriebskosten_alt', 'vorauszahlung_betriebskosten_alt_fundstelle',
  'vorauszahlung_betriebskosten_neu', 'vorauszahlung_betriebskosten_neu_fundstelle',
  'vorauszahlung_heizkosten_alt', 'vorauszahlung_heizkosten_alt_fundstelle',
  'vorauszahlung_heizkosten_neu', 'vorauszahlung_heizkosten_neu_fundstelle',
  'gesamtmiete_alt', 'gesamtmiete_alt_fundstelle', 'gesamtmiete_neu', 'gesamtmiete_neu_fundstelle',
  'erhoehung_betrag', 'erhoehung_betrag_fundstelle', 'nur_bestaetigung',
  'zustimmung_erforderlich', 'zustimmung_datum', 'zustimmung_fundstelle',
] as const;

/** Wo die weiteren Schreiben in der Rohfassung stehen. */
export const WEITERE = 'weitere_schreiben';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Ein gelesenes Datum JJJJ-MM-TT, sonst null. */
export function briefdatumAus(wert: unknown): string | null {
  if (typeof wert !== 'string') return null;
  const t = wert.trim();
  return ISO.test(t) ? t : null;
}

const NEUE_BETRAEGE = ['kaltmiete_neu', 'vorauszahlung_betriebskosten_neu', 'vorauszahlung_heizkosten_neu', 'gesamtmiete_neu'] as const;

/** Die neuen Betraege eines Schreibens, nur ihre Ziffern: „340,00“ und „340.00 €“ sind dasselbe. */
function betragsabdruck(roh: Record<string, unknown>): string {
  return NEUE_BETRAEGE.map((f) => (typeof roh[f] === 'string' ? (roh[f] as string).replace(/\D/g, '') : '')).join('.');
}

/** Ob ein Schreiben eigene neue Betraege nennt. */
export function hatEigeneBetraege(roh: Record<string, unknown>): boolean {
  return betragsabdruck(roh).replace(/\./g, '') !== '';
}

/**
 * Woran ein Schreiben zu erkennen ist: Datum, Stichtag und neue Betraege
 * zusammen. Zwei Eintraege sind derselbe Brief nur, wenn alle drei gleich
 * sind; ein Brief ohne Datum bleibt ein Brief (Durchsicht vom 2026-10-16).
 */
export function briefschluessel(roh: Record<string, unknown>): string {
  return `${briefdatumAus(roh.schreiben_datum) ?? '9999-ohne-datum'}|${briefdatumAus(roh.gilt_ab) ?? '-'}|${betragsabdruck(roh)}`;
}

/** Die Seiten eines Blattes, wie das Zusammenfuegen sie trennt. */
function seitenDesTexts(text: string): string[] {
  return text.split(SEITENWECHSEL).map((s) => s.trim()).filter((s) => s !== '');
}

const BETREFF = /^[\s#>*_|-]*(?:betreff|betr\.)\s*:?/im;
// Die Antwort des Mieters, nicht die Bitte des Vermieters um Zustimmung.
const ANTWORT = /\b(?:ich|wir)\s+stimmen?\b[^.\n]{0,120}?\bzu\b|\bstimmen?\s+(?:ich|wir)\b[^.\n]{0,60}?\bzu\b|einverstanden|zustimmungserkl/i;

/** Ob die erste Seite eines Textes eine Zustimmungsseite ist (`istZustimmungsseite`, ADR 0218). */
export function istZustimmung(text: string): boolean {
  return MERKMALE.istZustimmungsseite(seitenDesTexts(text)[0] ?? '');
}

/**
 * Ob ein Blatt ein eigenes Schreiben beginnt, an seinem Text: oben auf der
 * ersten Seite eine Anrede oder ein Betreff, und es ist keine
 * Zustimmungsseite. Rein. ADR 0392.
 *
 * Eine zweite Seite oder eine Zustimmungsseite mit dem Datum der Unterschrift
 * ist kein neues Schreiben, auch wenn die Lesung dieses Datum als Briefdatum
 * nennt.
 */
export function beginntSchreiben(text: string): boolean {
  const erste = seitenDesTexts(text)[0] ?? '';
  if (MERKMALE.istZustimmungsseite(erste)) return false;
  const oben = erste.split('\n').slice(0, 25).join('\n');
  return MERKMALE.hatAnrede(oben) || BETREFF.test(oben);
}

/**
 * Ob ein Text auf ein Schreiben vom Datum `iso` antwortet: er spricht von
 * Zustimmung oder Einverstaendnis und nennt dieses Datum in der Schreibweise
 * des Blattes ("... Ihrem Schreiben vom 26.03.2019 stimmen wir zu"). Rein.
 * Dieselbe Ausnahme wie beim zweiten Schreiben in einer Datei
 * (lib/beleg/schreiben.ts).
 */
export function antwortetAuf(text: string, iso: string | null): boolean {
  return iso !== null && ANTWORT.test(text) && datumImText(text, iso) !== null;
}

/** Die Felder eines Schreibens aus einer Rohfassung, als Eintrag fuer `weitere_schreiben`. */
export function eintragAus(roh: Record<string, unknown>): Record<string, unknown> {
  const eintrag: Record<string, unknown> = {};
  for (const feld of BRIEFFELDER) eintrag[feld] = roh[feld] ?? null;
  return eintrag;
}

/**
 * Die weiteren Schreiben einer Lesung, bereinigt. Rein.
 *
 * Derselbe Brief zweimal ist ein Brief: gleich sind zwei Eintraege nur bei
 * gleichem Datum, gleichem Stichtag und gleichen neuen Betraegen
 * (`briefschluessel`). Ein Eintrag ohne Datum bleibt; fuer ihn gilt die Frage
 * nach dem Tag, nie ein geratenes Datum (ADR 0392, Punkt 7). Ein Eintrag
 * ohne jede Angabe ist keiner. Geordnet nach Datum, Stichtag und Betraegen,
 * damit das Ergebnis nicht an der Reihenfolge haengt, in der Seiten oder
 * Dateien kamen.
 */
export function weitereSchreiben(roh: Record<string, unknown>): Record<string, unknown>[] {
  const liste = Array.isArray(roh[WEITERE]) ? (roh[WEITERE] as unknown[]) : [];
  const gesehen = new Set<string>([briefschluessel(roh)]);
  const raus: { schluessel: string; eintrag: Record<string, unknown> }[] = [];
  for (const e of liste) {
    if (e === null || typeof e !== 'object' || Array.isArray(e)) continue;
    const eintrag = eintragAus(e as Record<string, unknown>);
    const leer = briefdatumAus(eintrag.schreiben_datum) === null && briefdatumAus(eintrag.gilt_ab) === null
      && !hatEigeneBetraege(eintrag);
    const schluessel = briefschluessel(eintrag);
    if (leer || gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    raus.push({ schluessel, eintrag });
  }
  return raus.sort((a, b) => a.schluessel.localeCompare(b.schluessel)).map((r) => r.eintrag);
}

/**
 * Ein weiteres Schreiben als eigene Rohfassung: die des ersten, ohne dessen
 * Briefangaben und ohne die Liste, mit den Feldern dieses Schreibens. Die
 * Anmerkung des Modells gehoert zum Ganzen und bleibt weg.
 */
export function briefAusEintrag(roh: Record<string, unknown>, eintrag: Record<string, unknown>): Record<string, unknown> {
  const brief: Record<string, unknown> = { ...roh };
  delete brief[WEITERE];
  brief.anmerkung = null;
  for (const feld of BRIEFFELDER) brief[feld] = eintrag[feld] ?? null;
  return brief;
}

/**
 * Jedes Schreiben einer Lesung als eigene Rohfassung, das erste zuerst. Rein.
 * Ohne weitere Schreiben eine Liste mit der Lesung selbst, ohne die Liste.
 */
export function briefeAus(roh: Record<string, unknown>): Record<string, unknown>[] {
  const erstes: Record<string, unknown> = { ...roh };
  delete erstes[WEITERE];
  return [erstes, ...weitereSchreiben(roh).map((e) => briefAusEintrag(roh, e))];
}
