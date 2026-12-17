// Die Garage als eigene Einheit, ADR 0346. Rein.
//
// Eine Einheit mit der Nutzung `garage` traegt ein eigenes Mietverhaeltnis,
// nimmt aber an keiner Verteilung der Betriebskosten teil: nicht nach
// Einheiten, nicht nach Flaeche, nicht nach Personen, nicht nach Verbrauch und
// nicht nach Miteigentumsanteilen. Sie bekommt keine Betriebskostenabrechnung,
// und nach Personenzahl, Vorauszahlung oder Verbrauch wird fuer sie nicht
// gefragt. Ihre Miete zaehlt bei den Einnahmen mit.

import { GARAGENPAUSCHALE } from './katalog.ts';
import type { Namensteile } from './mietanpassung.ts';
import { nameTrifft } from './mietername.ts';

/** Ob eine Einheit eine Garage ist. */
export function istGarage(e: { nutzungsart?: string | null }): boolean {
  return e.nutzungsart === 'garage';
}

/**
 * Die Einheiten ohne die Garagen: die, die an der Abrechnung teilnehmen.
 * Jede Stelle, die Einheiten eines Hauses fuer eine Verteilung, eine
 * Abrechnung oder eine Nachfrage dazu laedt, geht hier durch.
 */
export function ohneGaragen<T extends { nutzungsart?: string | null }>(einheiten: readonly T[]): T[] {
  return einheiten.filter((e) => !istGarage(e));
}

// --- Der Garagenvertrag, ADR 0346, Punkte 1, 3, 4 und 5 ------------------------

/** Ein Mietverhaeltnis im Haus, so viel, wie die Verbindung braucht. */
export type MietverhaeltnisFuerGarage = {
  id: string;
  beginn: string;
  ende: string | null;
  mieter: readonly Namensteile[];
};

/** Eine Einheit im Haus mit ihren Mietverhaeltnissen. */
export type EinheitFuerGarage = {
  id: string;
  nutzungsart?: string | null;
  mietverhaeltnisse: readonly MietverhaeltnisFuerGarage[];
};

/** Ein gelesener, noch nicht uebernommener Vertrag einer Wohnung im selben Haus. */
export type OffenerWohnungsvertrag = { id: string; mieter: readonly Namensteile[] };

/** Mit welchem Mietverhaeltnis eine Garage verbunden wird. */
export type Garagenverbindung =
  /** Genau ein passendes: vorgeschlagen, bestaetigt mit der Uebernahme. */
  | { art: 'verbunden'; mietverhaeltnis_id: string; einheit_id: string }
  /** Mehrere passende: keines vorbelegt, der Vermieter waehlt. */
  | { art: 'mehrere'; kandidaten: { mietverhaeltnis_id: string; einheit_id: string }[] }
  /** Keines, aber der Vertrag einer Wohnung desselben Mieters liegt noch unuebernommen da. */
  | { art: 'wartet'; vertrag_id: string }
  /** Keines: die Garage entsteht ohne Verbindung (Punkt 5). */
  | { art: 'keine' };

/**
 * Ob eine Person vom Garagenvertrag derselbe Mieter ist wie eine am
 * Mietverhaeltnis. Der Familienname gleich, der Vorname gleich, als
 * Anfangsbuchstabe oder gar nicht (Lasse, Frage 24); Vor- und Familienname in
 * beiden Reihenfolgen, weil `nameTrifft` den Familiennamen an jeder Stelle
 * sucht (ADR 0341, Offene Punkte).
 */
function derselbe(garage: readonly Namensteile[], mietverhaeltnis: readonly Namensteile[]): boolean {
  return garage.some((g) => {
    const blatt = `${g.vorname ?? ''} ${g.nachname ?? ''}`.trim();
    return blatt !== '' && mietverhaeltnis.some((m) => nameTrifft(blatt, m) !== null);
  });
}

/** Ob sich zwei Mietzeiten beruehren. Eine Garage kann vor der Wohnung beginnen (Frage 27). */
function beruehrt(a: { beginn: string | null; ende: string | null }, b: { beginn: string; ende: string | null }): boolean {
  return (a.ende === null || b.beginn <= a.ende) && (b.ende === null || a.beginn === null || b.ende >= a.beginn);
}

/**
 * Mit welchem Mietverhaeltnis der Garagenvertrag verbunden wird. ADR 0346,
 * Punkte 4 und 5. Rein.
 *
 * Gesucht wird unter den Mietverhaeltnissen der Wohnungen im selben Haus,
 * nie unter Garagen, deren Mietzeit die der Garage beruehrt und deren Mieter
 * derselbe ist. Passt keines, aber ein noch nicht uebernommener Vertrag einer
 * Wohnung desselben Mieters, wartet die Garage auf ihn.
 */
export function verbindungDerGarage(a: {
  mieter: readonly Namensteile[];
  mietzeit: { beginn: string | null; ende: string | null };
  einheiten: readonly EinheitFuerGarage[];
  offeneVertraege: readonly OffenerWohnungsvertrag[];
}): Garagenverbindung {
  const kandidaten = ohneGaragen(a.einheiten).flatMap((e) => e.mietverhaeltnisse
    .filter((m) => beruehrt(a.mietzeit, m) && derselbe(a.mieter, m.mieter))
    .map((m) => ({ mietverhaeltnis_id: m.id, einheit_id: e.id })));
  if (kandidaten.length === 1) return { art: 'verbunden', ...kandidaten[0] };
  if (kandidaten.length > 1) return { art: 'mehrere', kandidaten };
  const offen = a.offeneVertraege.find((v) => derselbe(a.mieter, v.mieter));
  return offen ? { art: 'wartet', vertrag_id: offen.id } : { art: 'keine' };
}

/** Was die Pruefseite zu einem Garagenvertrag schickt. */
export type Garageneingabe = {
  /** Das Mietverhaeltnis der Wohnung, mit dem die Garage verbunden wird; null: keines. */
  verbunden_mit?: string | null;
  /** Die Betriebskostenpauschale im Monat in Cent; null oder 0: in der Miete enthalten. */
  betriebskostenpauschale_cent?: number | null;
};

/**
 * Die Form der Angaben zur Garage. Rein. Wortlaut offen (Meldungsdurchsicht):
 * die Saetze sind Platzhalter.
 */
export function garagenmaengel(garage: unknown, garagenvertrag: boolean): string[] {
  if (garage === undefined || garage === null) return [];
  if (typeof garage !== 'object' || Array.isArray(garage)) return ['Die Angaben zur Garage haben nicht die erwartete Form.'];
  if (!garagenvertrag) return ['Angaben zur Garage gibt es nur bei einem Vertrag über eine Garage.'];
  const g = garage as Record<string, unknown>;
  const gefunden: string[] = [];
  if (g.verbunden_mit !== undefined && g.verbunden_mit !== null && typeof g.verbunden_mit !== 'string') {
    gefunden.push('Die Verbindung der Garage nennt kein Mietverhältnis.');
  }
  const p = g.betriebskostenpauschale_cent;
  if (p !== undefined && p !== null && !(typeof p === 'number' && Number.isSafeInteger(p) && p >= 0)) {
    gefunden.push('Die Betriebskostenpauschale ist kein Betrag in Euro ab 0,00 €.');
  }
  return gefunden;
}

/**
 * Das Mietverhaeltnis eines Garagenvertrags, wie es angelegt wird. Rein.
 *
 * Keine Vorauszahlung und keine Personenzahl (Punkt 2): was der Vertrag als
 * Betriebskosten nennt, ist die Pauschale, und sie steht als Sache neben der
 * Kaltmiete, ab Beginn (Punkt 3). Null oder 0: in der Miete enthalten.
 */
export function alsGaragenmietverhaeltnis<M extends {
  beginn: string;
  vorauszahlungen: readonly unknown[];
  personenzahlen: readonly unknown[];
  mietsachen?: readonly { art_code: string; bezeichnung?: string | null; betraege: readonly { gueltig_ab: string; betrag_cent: number }[] }[];
}>(mv: M, pauschaleCent: number | null | undefined): M {
  const pauschale = typeof pauschaleCent === 'number' && pauschaleCent > 0
    ? [{ art_code: GARAGENPAUSCHALE.code, bezeichnung: null, betraege: [{ gueltig_ab: mv.beginn, betrag_cent: pauschaleCent }] }]
    : [];
  return {
    ...mv,
    vorauszahlungen: [],
    personenzahlen: [],
    mietsachen: [...(mv.mietsachen ?? []).filter((s) => s.art_code !== GARAGENPAUSCHALE.code), ...pauschale],
  };
}

/** Ob ein gelesener Vertrag ein Vertrag ueber eine Garage ist (die Nutzung `garage`, ADR 0346, Punkt 1). */
export function istGaragenvertrag(felder: { nutzungsart?: { wert: unknown } | null }): boolean {
  return felder.nutzungsart?.wert === 'garage';
}

/**
 * Der Bestand, wie ihn die Suche nach der Einheit eines Vertrags sieht. Rein.
 *
 * Ein Vertrag ueber eine Garage sucht nur unter den Garagen, ein Vertrag
 * ueber eine Wohnung nur unter den uebrigen: sonst schluege ein Wohnungsvertrag
 * die Garage desselben Mieters als seine Wohnung vor oder hielte ihr
 * Mietverhaeltnis fuer ein zweites laufendes (Durchsicht vom 2026-10-12).
 *
 * **Seit dem 2026-10-26 je Nutzung** (Issue #1322, ADR 0223, Folgen): ist die
 * Nutzung gelesen, `wohnen` oder `gewerbe`, sucht der Vertrag nur unter den
 * Einheiten derselben Nutzung. Im Testlauf vom 2026-10-22 fragte die Wohnung
 * im EG rechts, ob sie die Gewerbeeinheit daneben sei, weil deren Lage sich
 * nicht vergleichen liess. Eine Einheit ohne Nutzung gilt als Wohnung, wie sie
 * angelegt wird. Ohne gelesene Nutzung bleibt es bei Garage gegen den Rest;
 * ist sie falsch gelesen, waehlt der Vermieter die Einheit von Hand.
 */
export function bestandFuerVertrag<E extends { nutzungsart?: string | null }, O extends { einheiten: E[] }>(
  objekte: readonly O[],
  garagenvertrag: boolean,
  nutzung: unknown = null,
): O[] {
  const gleicheNutzung = nutzung === 'wohnen' || nutzung === 'gewerbe'
    ? (e: E) => (e.nutzungsart ?? 'wohnen') === nutzung : null;
  return objekte.map((o) => ({
    ...o,
    einheiten: garagenvertrag ? o.einheiten.filter(istGarage)
      : gleicheNutzung !== null ? o.einheiten.filter(gleicheNutzung) : ohneGaragen(o.einheiten),
  }));
}

/** Eine Garage, die mit einem Mietverhaeltnis verbunden ist. */
export type VerbundeneGarage = { id: string; verbunden_mit: string; beginn: string; ende: string | null };

/**
 * Welche verbundenen Garagen zu fragen sind, weil ihre Wohnung endet. ADR 0346,
 * Punkt 6. Rein.
 *
 * Gefragt wird, wenn ein Mietverhaeltnis ein Ende bekommt oder ein frueheres
 * als bisher, und eine Garage daran haengt, die spaeter oder gar nicht endet.
 * Die Garage endet nicht von selbst; ob sie mitendet, sagt der Vermieter.
 * Eine Garage, die erst nach dem Ende beginnt, ist nicht zu fragen: sie kann
 * dort nicht enden.
 */
export function garagenAmEnde(
  aenderungen: readonly { mietverhaeltnis_id: string; ende_alt: string | null; ende_neu: string | null }[],
  garagen: readonly VerbundeneGarage[],
): { mietverhaeltnis_id: string; garage_id: string; ende: string }[] {
  return aenderungen.flatMap((a) => {
    const ende = a.ende_neu;
    if (ende === null || (a.ende_alt !== null && a.ende_alt <= ende)) return [];
    return garagen
      .filter((g) => g.verbunden_mit === a.mietverhaeltnis_id && g.beginn <= ende && (g.ende === null || g.ende > ende))
      .map((g) => ({ mietverhaeltnis_id: a.mietverhaeltnis_id, garage_id: g.id, ende }));
  });
}
