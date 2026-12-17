// Antworten des Vermieters auf Hinweise. ADR 0256, Issue #589.
//
// Ein Hinweis, der eine Frage stellt, bekommt eine Antwort, die am Kopf des
// Dokuments liegt (`beleg.hinweis_antworten`). Diese Datei sagt an einer
// Stelle, welche Hinweise beantwortbar sind und mit welchen Antworten, und wie
// eine Antwort ihren Hinweis findet: ueber Art und Bezug. Der Bezug benennt
// den einen Widerspruch; aendert er sich, gilt die Antwort nicht mehr.
//
// Rein, ohne Abhaengigkeiten.

import type { Befund, Befundart } from './pruefung.ts';
import { istNamensrolle, type Namensrolle } from './bekannte-namen.ts';

/**
 * Die beantwortbaren Hinweise und ihre Antworten. Was eine Antwort bewirkt,
 * steht bei der Art:
 *
 * - `vertrag_anderer_vermieter` (ADR 0223): seit ADR 0389 die fuenf Rollen
 *   der Liste bekannter Namen (lib/beleg/bekannte-namen.ts), darunter
 *   `frueherer_eigentuemer` statt der zwei fast gleichen Antworten (#910).
 *   Sie liegen nicht am Dokument, sondern gelten fuer den Namen in allen
 *   Dokumenten des Accounts (#945).
 * - `vertrag_mieter_laeuft_schon` (ADR 0223): die Person hat wirklich beide
 *   Vertraege, etwa Einheit und Garage.
 * - `vertrag_lage_vorhanden` (ADR 0223): es ist eine andere Einheit. Ist es
 *   dieselbe, waehlt der Vermieter sie, und die Frage stellt sich nicht mehr.
 * - `vertrag_einmalzahlung`, `vertrag_einmalzahlung_frage` (ADR 0257): ob die
 *   Zeile zur monatlichen Miete gehoert. Nur `monatlich` aendert etwas: die
 *   Zeile zaehlt dann wieder als Miete.
 *
 * - `abrechnung_anderer_absender` (ADR 0279, Punkt 8; Issue #622): der
 *   Absender einer eigenen Abrechnung weicht vom Profil ab. Seit ADR 0389
 *   (#918, Notiz 37) dieselben Rollen wie beim Vermieter im Vertrag, je
 *   Absender in der Liste bekannter Namen gemerkt; bis dahin
 *   `schreibt_fuer_mich` und `bin_ich` am Dokument (ADR 0312).
 *
 * Bei `vertrag_mieter_laeuft_schon` und `vertrag_lage_vorhanden` ist die
 * Antwort ein Vermerk und aendert nichts. Eine Rolle aendert die Profildaten
 * nie; `fremd` legt das Dokument ins Archiv (ADR 0389).
 */
export const HINWEISANTWORTEN = {
  vertrag_anderer_vermieter: ['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd'],
  vertrag_mieter_laeuft_schon: ['beide_laufen'],
  vertrag_lage_vorhanden: ['andere_einheit'],
  vertrag_einmalzahlung: ['einmalig', 'monatlich'],
  vertrag_einmalzahlung_frage: ['einmalig', 'monatlich'],
  // Dieselben fuenf wie beim Vertrag (Durchsicht von C1, Befund 5): ohne
  // „frueherer Eigentuemer“ waehlte man fuer einen Voreigentuemer „jemand
  // anderes“ und legte damit alle seine Vertraege ins Archiv.
  abrechnung_anderer_absender: ['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd'],
} as const satisfies Partial<Record<Befundart, readonly string[]>>;

export type BeantwortbareArt = keyof typeof HINWEISANTWORTEN;

/** Die Arten, deren Frage „wer ist dieser Name?“ lautet. ADR 0389. */
export const NAMENSFRAGEN = ['vertrag_anderer_vermieter', 'abrechnung_anderer_absender'] as const;

/**
 * Ob eine Antwort nicht ans Dokument gehoert, sondern als Rolle in die Liste
 * bekannter Namen (ADR 0389): eine der Rollen auf eine Namensfrage.
 */
export function gehoertInDieListe(art: BeantwortbareArt, antwort: string): antwort is Namensrolle {
  return (NAMENSFRAGEN as readonly string[]).includes(art) && istNamensrolle(antwort);
}

/**
 * Antworten, die die Oberflaeche bis zu ADR 0389 schickte, und was sie
 * heute heissen. Nur fuer den Uebergang, bis die Oberflaeche die neuen
 * schickt (#910, Nicos Haelfte); gespeicherte Antworten werden nicht
 * umgeschrieben. `schreibt_fuer_mich` („Jemand, der fuer mich schreibt“) ist
 * am naechsten an „meine Hausverwaltung“.
 */
const UEBERGANG: Partial<Record<BeantwortbareArt, Readonly<Record<string, string>>>> = {
  vertrag_anderer_vermieter: {
    frueherer_eigentuemer_wohnt: 'frueherer_eigentuemer',
    frueherer_eigentuemer_ausgezogen: 'frueherer_eigentuemer',
  },
  abrechnung_anderer_absender: { schreibt_fuer_mich: 'hausverwaltung' },
};

/** Die Antwort in ihrer heutigen Form. */
export function heutigeAntwort(art: BeantwortbareArt, antwort: string): string {
  const alt = UEBERGANG[art];
  return alt && Object.hasOwn(alt, antwort) ? alt[antwort] : antwort;
}

/**
 * Eine gespeicherte Antwort: was, und wann. `wert` tragen nur die gezielten
 * Rueckfragen (ADR 0297, lib/rueckfragen.ts), die in derselben Spalte liegen:
 * das gewaehlte Objekt oder der richtige Wert.
 */
export type Hinweisantwort = { antwort: string; am: string; wert?: string | null };

/** Was in `beleg.hinweis_antworten` steht: Schluessel -> Antwort. */
export type Hinweisantworten = Record<string, Hinweisantwort>;

export function istBeantwortbar(art: string | undefined): art is BeantwortbareArt {
  return art !== undefined && Object.hasOwn(HINWEISANTWORTEN, art);
}

/**
 * Der Schluessel eines Hinweises: Art und Bezug. Null, wenn der Hinweis nicht
 * beantwortbar ist oder keinen Bezug traegt; dann gibt es nichts zu speichern.
 */
export function schluesselZu(befund: Pick<Befund, 'art' | 'bezug'>): string | null {
  if (!istBeantwortbar(befund.art) || !befund.bezug) return null;
  return `${befund.art}|${befund.bezug}`;
}

/** Ob eine Antwort zu einer Art zulaessig ist. */
export function antwortErlaubt(art: BeantwortbareArt, antwort: string): boolean {
  return (HINWEISANTWORTEN[art] as readonly string[]).includes(antwort);
}

/** Die Art aus einem Schluessel, oder null, wenn er keiner ist. */
export function artAusSchluessel(schluessel: string): BeantwortbareArt | null {
  const art = schluessel.split('|', 1)[0];
  return istBeantwortbar(art) && schluessel.length > art.length + 1 ? art : null;
}

/**
 * Was die Spalte traegt, geprueft: nur Eintraege mit Antwort und Zeitpunkt
 * als Zeichenketten. Alles andere wird ueberlesen, nicht geraten.
 */
export function liesAntworten(spalte: unknown): Hinweisantworten {
  if (spalte === null || typeof spalte !== 'object' || Array.isArray(spalte)) return {};
  const aus: Hinweisantworten = {};
  for (const [schluessel, eintrag] of Object.entries(spalte as Record<string, unknown>)) {
    const e = eintrag as Partial<Hinweisantwort> | null;
    if (e && typeof e.antwort === 'string' && typeof e.am === 'string') {
      // Der Wert einer Rueckfrage geht mit (ADR 0297). Ohne ihn verloere ihn
      // jede Antwort auf einen Hinweis, die die ganze Spalte zurueckschreibt.
      aus[schluessel] = typeof e.wert === 'string'
        ? { antwort: e.antwort, am: e.am, wert: e.wert }
        : { antwort: e.antwort, am: e.am };
    }
  }
  return aus;
}

/**
 * Die Rolle aus der Liste bekannter Namen als Antwort an der Namensfrage des
 * Dokuments (ADR 0389). So steht die Frage beantwortet da, in jedem Dokument
 * mit diesem Namen, wie eine Antwort am Dokument (ADR 0256, Punkt 4). Liegt
 * am Dokument selbst noch eine Antwort aus der Zeit davor, gilt sie.
 * Rein.
 */
export function mitNamensrolle<B extends { art?: string; antwort?: Hinweisantwort | null }>(
  befunde: readonly B[],
  eintrag: { rolle: string; geaendert_am: string } | null,
): B[] {
  if (!eintrag) return [...befunde];
  return befunde.map((b) => ((NAMENSFRAGEN as readonly (string | undefined)[]).includes(b.art) && 'antwort' in b && !b.antwort
    ? { ...b, antwort: { antwort: eintrag.rolle, am: eintrag.geaendert_am } }
    : b));
}
