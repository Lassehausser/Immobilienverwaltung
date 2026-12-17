// Die Abrechnung eines fremden Hauses, und welches Haus eine Abrechnung meint.
// ADR 0391, Issues #942 und #918.
//
// **Der Fall.** Im Lauf vom 2026-10-08 wurde ein Buendel Mieterabrechnungen
// eines Hauses hochgeladen, das nicht im Konto steht. Die Pruefseite sagte
// richtig, die Anschrift passe zu keinem Objekt; uebernehmen liess sich das
// Blatt aber nur mit einem Objekt, also wurde eines gewaehlt, und dessen
// Umlagepraxis 2024 stammte danach aus dem fremden Haus (#942).
//
// Drei Regeln stehen deshalb hier, an einer Stelle:
//
// 1. **Welches Objekt eine Abrechnung meint, sagt nur ihre Anschrift**
//    (Nico, 2026-10-09): Strasse, Hausnummer, Ort bzw. Postleitzahl, nach der
//    Grenze aus ADR 0294 (`hausOhnePruefseite`). Nie Absender, Verwalter,
//    Kontoinhaber oder Mieternamen. Daraus `anschriftPasstZu` fuer die
//    Bestaetigung und `erkanntesObjekt` fuer die Liste (#918).
// 2. **Ein anderes Objekt braucht die ausdrueckliche Bestaetigung**
//    (`brauchtBestaetigung`). Ohne sie entsteht weder Abrechnungszeile noch
//    Umlagepraxis.
// 3. **Was zu keinem Objekt gehoert, liegt im Archiv**, ohne Abrechnungszeile
//    (`eigene_abrechnung.objekt_id` bleibt Pflicht, keine Migration). Der
//    Vermerk steht am Kopf des Dokuments in `beleg.hinweis_antworten`, der
//    Spalte fuer die Antworten des Vermieters (ADR 0256, ADR 0297): es ist
//    seine Antwort auf die Frage, zu welchem Objekt die Abrechnung gehoert.
//
// Dazu, wer eine Einheit im Zeitraum einer Abrechnung bewohnte
// (`einheitenImZeitraum`, #918 Notiz 42): nie der heutige Mieter.
//
// Rein: keine Datenbank, keine Uhr, kein Modell (Regel 3).

import { hausOhnePruefseite, type GeleseneAnschrift, type Hauserkennung } from './anschrift.ts';
import { liesAntworten, type Hinweisantworten } from './beleg/hinweisantworten.ts';
import { vollerName } from './beleg/personen.ts';
import type { GepruefteEigeneAbrechnung } from './beleg/pruefung.ts';
import { mietverhaeltnisImZeitraum, type MietverhaeltnisMitMietern, type NameVomBlatt } from './mietername.ts';
import type { EinheitImZeitraum } from './vertrag.ts';

// --- Welches Objekt die Anschrift meint ----------------------------------------

/**
 * Die gelesene Anschrift des Objekts einer eigenen Abrechnung. Null: keine
 * gelesen. Rein. Bis zum 2026-10-16 nur in lib/server/eigene-abrechnung.ts;
 * hier, weil die Liste und die Abloesung sie auch brauchen.
 */
export function anschriftDerAbrechnung(
  g: Pick<GepruefteEigeneAbrechnung, 'objektStrasse' | 'objektHausnummer' | 'objektPlz' | 'objektOrt'>,
): GeleseneAnschrift | null {
  const a = { strasse: g.objektStrasse, hausnummer: g.objektHausnummer, plz: g.objektPlz, ort: g.objektOrt };
  return Object.values(a).every((w) => (w ?? '').trim() === '') ? null : a;
}

/**
 * Zu welchen Objekten die gelesene Anschrift passt. Rein. ADR 0391.
 *
 * - **sicher** und ohne anhaltende Abweichung (`hausOhnePruefseite`: weder
 *   Postleitzahl noch Strasse weichen ab, ein anderer Ort nur als dieselbe
 *   Stadt): dieses eine.
 * - **mehrere**: jedes, auf das sie gleich gut passt.
 * - sonst keines: auch nicht das naechstliegende, wenn es nicht sicher ist.
 *
 * Null heisst: es ist nichts zu vergleichen, weil keine Anschrift gelesen ist
 * oder der Bestand nicht zu lesen war (`erkennung` null). Dann fragt niemand
 * nach einer Bestaetigung; eine Abweichung ist nicht festgestellt.
 */
export function anschriftPasstZu(
  anschrift: GeleseneAnschrift | null,
  erkennung: Hauserkennung | null,
): string[] | null {
  if (anschrift === null || erkennung === null) return null;
  if (erkennung.antwort === 'mehrere') return [...erkennung.kandidaten];
  if (erkennung.antwort !== 'sicher') return [];
  const grenze = hausOhnePruefseite(erkennung);
  return grenze.darf && grenze.objekt_id !== null ? [grenze.objekt_id] : [];
}

/**
 * Das eine Objekt, zu dem die Anschrift passt, fuer die Liste der
 * Abrechnungen (#918). Null, wenn es keines oder mehrere sind. Rein.
 */
export function erkanntesObjekt(anschrift: GeleseneAnschrift | null, erkennung: Hauserkennung | null): string | null {
  if (erkennung?.antwort !== 'sicher') return null;
  const passt = anschriftPasstZu(anschrift, erkennung);
  return passt !== null && passt.length === 1 ? passt[0] : null;
}

/**
 * Ob die Wahl dieses Objekts die ausdrueckliche Bestaetigung braucht: die
 * Anschrift ist gelesen und passt nicht dazu. Rein. ADR 0391.
 */
export function brauchtBestaetigung(passtZu: readonly string[] | null, objektId: string): boolean {
  return passtZu !== null && !passtZu.includes(objektId);
}

// --- Im Archiv -------------------------------------------------------------------

/** Der Schluessel des Vermerks in `beleg.hinweis_antworten`. ADR 0391. */
export const ARCHIVSCHLUESSEL = 'abrechnung_archiv';

/**
 * Warum eine eigene Abrechnung im Archiv liegt, beides Antworten des
 * Vermieters: sie gehoert zu keinem seiner Objekte (`kein_objekt`, #942), oder
 * ihr Absender ist nach der Liste bekannter Namen jemand anderes
 * (`absender_fremd`, ADR 0389, Punkt 7).
 */
export type Archivantwort = 'kein_objekt' | 'absender_fremd';

/** Der Grund des Vermerks, oder null ohne Vermerk. Rein. */
export function archivantwort(spalte: unknown): Archivantwort | null {
  const a = liesAntworten(spalte)[ARCHIVSCHLUESSEL]?.antwort;
  return a === 'kein_objekt' || a === 'absender_fremd' ? a : null;
}

/** Ob eine eigene Abrechnung im Archiv liegt, an der Spalte des Kopfes. Rein. */
export function imArchiv(spalte: unknown): boolean {
  return liesAntworten(spalte)[ARCHIVSCHLUESSEL] !== undefined;
}

/**
 * Die Spalte mit dem Vermerk. Alle anderen Antworten bleiben, wie sie sind,
 * auch die Rueckfragen mit ihrem Wert. Rein.
 */
export function mitArchivvermerk(spalte: unknown, antwort: Archivantwort, am: string): Hinweisantworten {
  return { ...liesAntworten(spalte), [ARCHIVSCHLUESSEL]: { antwort, am } };
}

/** Die Spalte ohne den Vermerk, fuer das Zurueckholen. Rein. */
export function ohneArchivvermerk(spalte: unknown): Hinweisantworten {
  const alle = liesAntworten(spalte);
  delete alle[ARCHIVSCHLUESSEL];
  return alle;
}

// --- Wer im Zeitraum wohnte ----------------------------------------------------

/** Ein Zeitraum aus der Abrechnung; eines der Enden kann fehlen. */
type Zeitraum = { von: string | null; bis: string | null };

/** Ob ein Mietverhaeltnis den Zeitraum beruehrt. Ein fehlendes Ende begrenzt nicht. */
function beruehrt(m: Pick<MietverhaeltnisMitMietern, 'beginn' | 'ende'>, z: Zeitraum): boolean {
  if (z.bis !== null && m.beginn > z.bis) return false;
  if (z.von !== null && m.ende !== null && m.ende < z.von) return false;
  return true;
}

/**
 * Je Einheit, wer sie im Zeitraum der Abrechnung bewohnte. Rein. ADR 0391,
 * Issue #918, Notiz 42.
 *
 * Der Zeitraum ist der Nutzungszeitraum des Blattes, sonst sein
 * Abrechnungszeitraum: in Haus A gibt es je Wohnung Vormieter, Leerstand und
 * Nachmieter im selben Jahr, und bei der Abrechnung des Vormieters darf nicht
 * der Name des Nachmieters stehen. Ohne beides steht kein Mieter da
 * (`ohne_zeitraum`), statt des heutigen.
 *
 * Laufen in einer Einheit mehrere Mietverhaeltnisse im Zeitraum und trifft der
 * Name vom Blatt genau eines (`mietverhaeltnisImZeitraum`, ADR 0324), steht nur
 * dessen Mieter da; sonst alle, nach Beginn.
 */
export function einheitenImZeitraum(
  einheiten: readonly { id: string; objekt_id: string; bezeichnung: string | null }[],
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[],
  zeitraum: Zeitraum,
  namen: readonly NameVomBlatt[] = [],
): EinheitImZeitraum[] {
  return einheiten.map((e) => {
    const basis = { einheit_id: e.id, objekt_id: e.objekt_id, lage: (e.bezeichnung ?? '').trim() };
    if (zeitraum.von === null && zeitraum.bis === null) return { ...basis, mieter: [], stand: 'ohne_zeitraum' as const };
    const hier = mietverhaeltnisse.filter((m) => m.einheit_id === e.id)
      .sort((a, b) => a.beginn.localeCompare(b.beginn));
    let laufend = hier.filter((m) => beruehrt(m, zeitraum));
    if (laufend.length > 1) {
      const eines = mietverhaeltnisImZeitraum(hier, e.id, zeitraum, namen);
      if (eines !== null) laufend = [eines];
    }
    if (laufend.length > 0) {
      const mieter = [...new Set(laufend.flatMap((m) => m.mieter.map((p) => vollerName(p)).filter((n) => n !== '')))];
      return { ...basis, mieter, stand: 'vermietet' as const };
    }
    const davor = zeitraum.von !== null && hier.some((m) => m.ende !== null && m.ende < zeitraum.von!);
    const danach = zeitraum.bis !== null && hier.some((m) => m.beginn > zeitraum.bis!);
    return { ...basis, mieter: [], stand: davor && danach ? 'leerstand' as const : 'ohne_mietverhaeltnis' as const };
  });
}
