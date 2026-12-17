// Ein ganz vermietetes Haus. ADR 0507, Issue #1717.
//
// Vermietet der Vertrag das ganze Haus und keine Wohnung darin, gibt es keine
// Lage im Haus, nach der zu fragen waere. Die eine Einheit heisst dann wie im
// Vertrag („Reihen-Mittel-Haus“), sonst „Ganzes Haus“.
//
// Erkannt wird das nur am Vertrag selbst (Lasse, 2026-11-16): am Hauswort im
// Mietgegenstand, das der Fragebogen in `mietgegenstand_haus` abfragt, mit
// seiner Stelle. Diese Datei prueft die Lesung gegen das Wort und gegen das
// Blatt, ohne Modell, und liest die Angabe des Vermieters. Wie viele
// Einheiten das Objekt schon hat, zaehlt nicht.
//
// Rein, ohne Abhaengigkeiten.

import type { Hinweisantworten } from './hinweisantworten.ts';

/** Der Name der Einheit, wenn das Blatt kein Hauswort traegt (ADR 0507, Punkt 3). */
export const GANZES_HAUS = 'Ganzes Haus';

/**
 * Der Schluessel der Angabe des Vermieters in `beleg.hinweis_antworten`
 * (ADR 0507, Punkt 4). Die Antwort ist `ja` oder `nein`.
 */
export const GANZES_HAUS_SCHLUESSEL = 'angabe_ganzes_haus';

/** Die Antwort auf die Frage nach der Lage, die als Angabe `ja` gilt (ADR 0507, Punkt 4). */
export const ANTWORT_GANZES_HAUS = 'ganzes_haus';

/**
 * Die Hauswoerter, ohne Bindestrich, klein und mit „ae“ fuer „ä“. Eine
 * Positivliste (ADR 0507, Punkt 2): Mehrfamilienhaus, Zweifamilienhaus,
 * Wohnhaus, Vorderhaus und Hinterhaus stehen nicht darin, weil dort meist eine
 * Wohnung im Haus vermietet ist.
 */
const HAUSWORT = /^(?:haus|reihen(?:mittel|end|eck)?haus|einfamilien(?:reihen)?haus|doppelhaus(?:haelfte)?)$/;

/** Was eine Bezeichnung als Wohnung im Haus ausweist, nicht als Haus. */
const WOHNUNGSWORT = /\b(?:EG|OG|DG|UG|KG|Wohnung|Whg|Gescho(?:ss|ß)|Etage|Stockwerk)\b/i;

/** Ein vorangestellter Artikel und „ganze“, die nicht zum Namen gehoeren. */
const VORSATZ = /^(?:(?:das|die|der|ein|eine|einen)\s+)?(?:(?:ganze|gesamte)[nsr]?\s+)?/i;

/** Ein Wort zum Vergleich: klein, ohne Bindestrich und Zwischenraum, Umlaute ausgeschrieben. */
function zumVergleich(text: string): string {
  return text.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z]/g, '');
}

/**
 * Das Hauswort einer Bezeichnung, wie es dasteht, oder null. Rein.
 * „das Reihen-Mittel-Haus“ ergibt „Reihen-Mittel-Haus“, „Einfamilienhaus mit
 * Garage“ ergibt „Einfamilienhaus“, „Wohnung im 1. OG“ und „Mehrfamilienhaus“
 * ergeben null.
 */
export function hauswort(bezeichnung: string | null | undefined): string | null {
  const text = (bezeichnung ?? '').trim();
  if (text === '' || WOHNUNGSWORT.test(text)) return null;
  const erstes = text.replace(VORSATZ, '').split(/\s+/)[0]?.replace(/[.,;:„“"()]+$/g, '').replace(/^[„“"(]+/, '') ?? '';
  return HAUSWORT.test(zumVergleich(erstes)) ? erstes : null;
}

/** Was die Lesung zum ganzen Haus sagt, wenn sie es sagt. */
export type GanzesHausGelesen = {
  /** Das Hauswort, wie es im Vertrag steht. */
  bezeichnung: string;
  /** Die Zeile wortlich, aus der es stammt. */
  ausschnitt: string;
};

/**
 * Ob der Vertrag nach der Lesung das ganze Haus vermietet (ADR 0507,
 * Punkt 2). Rein. Gilt nur, wenn das erste Wort von `mietgegenstand_haus` ein
 * Hauswort ist, es in der Fundstelle steht und, wo der Text der Seiten
 * vorliegt, auch auf einer Seite. Sonst null.
 */
export function ganzesHausGelesen(
  roh: { mietgegenstand_haus?: unknown; mietgegenstand_haus_fundstelle?: unknown },
  seitentexte: readonly string[] = [],
): GanzesHausGelesen | null {
  const wert = typeof roh.mietgegenstand_haus === 'string' ? roh.mietgegenstand_haus : null;
  const ausschnitt = typeof roh.mietgegenstand_haus_fundstelle === 'string' ? roh.mietgegenstand_haus_fundstelle.trim() : '';
  const wort = hauswort(wert);
  if (wort === null || ausschnitt === '') return null;
  const gesucht = zumVergleich(wort);
  if (!zumVergleich(ausschnitt).includes(gesucht)) return null;
  const texte = seitentexte.filter((t) => t.trim() !== '');
  if (texte.length > 0 && !texte.some((t) => zumVergleich(t).includes(gesucht))) return null;
  return { bezeichnung: wort, ausschnitt };
}

/** Die Angabe des Vermieters: true, false, oder null, wenn er keine gemacht hat. Rein. */
export function ganzesHausAngabe(antworten: Hinweisantworten): boolean | null {
  const a = antworten[GANZES_HAUS_SCHLUESSEL]?.antwort;
  return a === 'ja' ? true : a === 'nein' ? false : null;
}

/** Ob das Haus ganz vermietet gilt: die Angabe vor der Lesung (ADR 0507, Punkt 4). Rein. */
export function ganzesHausGilt(gelesen: GanzesHausGelesen | null, angabe: boolean | null): boolean {
  return angabe ?? gelesen !== null;
}

/** Der Name der einen Einheit, wenn das Haus ganz vermietet gilt (ADR 0507, Punkt 3). Rein. */
export function nameDerEinheit(gelesen: GanzesHausGelesen | null): string {
  // Das blosse „Haus“ ist kein Name: dann „Ganzes Haus“.
  if (gelesen === null || zumVergleich(gelesen.bezeichnung) === 'haus') return GANZES_HAUS;
  return gelesen.bezeichnung;
}
