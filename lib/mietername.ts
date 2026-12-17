// Der Name des Mieters vom Blatt findet die Wohnung. ADR 0324, Issue #685.
//
// Bis zum 2026-10-07 las kein Fragebogen den Namen des Mieters von einer
// Messdienstabrechnung oder einer eigenen Abrechnung (ADR 0040). Im Testlauf
// vom 2026-10-06 stand er auf dem Blatt, die Wohnung war an der Bezeichnung
// nicht zu erkennen, und der Vermieter tippte ab, was gelesen war. Seitdem
// wird er gelesen und hier mit den Mietern der Mietverhaeltnisse verglichen.
//
// **Der Name ordnet nur zu, er wird nirgends abgelegt.** Diese Datei bekommt
// ihn aus der Lesung und gibt eine Wohnung zurueck, nie den Namen.
//
// **Verglichen wird streng**, weil die Zuordnung ohne sichtbaren Grund
// vorbelegt dasteht (ADR 0324, Punkt 7): ganze Woerter, kein Lesefehler,
// nie ein Teilwort. "Mai" ist nicht "Maier", "Meier" nicht "Meier-Schulz".
// Gleich, in welcher Reihenfolge Vor- und Familienname stehen, gleich, ob
// Umlaute ausgeschrieben sind ("Mueller") oder ihre Punkte verloren haben
// ("Muller"), und jede Person fuer sich, wenn mehrere dastehen.
//
// Rein: kein Netz, keine Datenbank, keine Uhr, kein Modell (Regel 3).

import { gleicherName } from './beleg/personen.ts';
import { KEIN_NAME, type Namensteile } from './mietanpassung.ts';
import type { Wohnungserkennung } from './vertrag.ts';
import { widersprechenEindeutig, zerlegeLage } from './beleg/wiedererkennung.ts';

/** Ein Mietverhaeltnis, so viel wie der Vergleich braucht. */
export type MietverhaeltnisMitMietern = {
  id: string;
  einheit_id: string;
  beginn: string;
  ende: string | null;
  mieter: readonly Namensteile[];
};

/**
 * Wie gut ein Name vom Blatt zu einem Mieter passt.
 *
 * - `voll`: der Familienname und ein Vorname (oder sein Anfangsbuchstabe).
 * - `familienname`: nur der Familienname, weil das Blatt oder der Bestand
 *   keinen Vornamen nennt. Nennen beide einen und passt keiner, passt der
 *   Name nicht (Durchsicht vom 2026-10-07): "Hans Beispielmann" ist nicht
 *   "Erika Beispielmann".
 */
export type Namenstreffer = 'voll' | 'familienname';

/**
 * Die Woerter eines Namens vom Blatt. Getrennt an Leerraum und Satzzeichen,
 * nicht am Bindestrich: "Meier-Schulz" bleibt ein Wort. Anreden und
 * Bindewoerter ("Herrn", "Frau", "u.", "und", "Familie") zaehlen nicht, und
 * ein Wort ohne Buchstaben (eine Nutzernummer) auch nicht.
 */
function woerter(text: string): string[] {
  return text.split(/[\s.,;:&+/()]+/)
    .filter((w) => w !== '' && /\p{L}/u.test(w) && !KEIN_NAME.has(w.toLowerCase()) && !KEIN_VORNAME.has(w.toLowerCase()));
}

/** Woerter, die in einer Zeile des Messdienstes neben dem Namen stehen koennen und kein Vorname sind. */
const KEIN_VORNAME: ReadonlySet<string> = new Set(['nutzer', 'mieter', 'wohnung', 'whg', 'nr']);

/**
 * Die Personen eines Namens vom Blatt, je ihre Woerter. Getrennt an "/" und
 * ";": "Musterfrau / Beispielmann" sind zwei Personen, "Otto und Erika
 * Beispielmann" ist eine Familie mit zwei Vornamen.
 */
function personen(n: NameVomBlatt): string[][] {
  const teile = typeof n === 'string' ? n.split(/[/;]+/) : [alsText(n)];
  return teile.map(woerter).filter((w) => w.length > 0);
}

/** Was vom Blatt kommt: ein Name als Zeichenkette oder getrennt in Vor- und Familienname. */
export type NameVomBlatt = string | Namensteile;

function alsText(n: NameVomBlatt): string {
  return typeof n === 'string' ? n : `${n.vorname ?? ''} ${n.nachname ?? ''}`;
}

/**
 * Ob `ganz` als eine Folge ganzer Woerter in `w` steht: ein Wort oder zwei,
 * drei hintereinander ("Meier Schulz" fuer "Meier-Schulz"). Gleich nach
 * `gleicherName`: Gross und Klein, Umlaute und ihre Umschreibung, Bindestrich
 * und Leerraum zaehlen nicht, ein Lesefehler schon.
 */
function stehtAlsGanzes(ganz: string, w: readonly string[]): boolean {
  return stelle(ganz, w) !== null;
}

/** Wo `ganz` in `w` steht, als Anfang und Laenge, oder null. Wie `stehtAlsGanzes`. */
function stelle(ganz: string, w: readonly string[]): { i: number; k: number } | null {
  for (let i = 0; i < w.length; i += 1) {
    for (let k = 1; k <= 3 && i + k <= w.length; k += 1) {
      if (gleicherName(w.slice(i, i + k).join(' '), ganz)) return { i, k };
    }
  }
  return null;
}

/**
 * Wie gut ein Name vom Blatt zu einem Mieter passt, oder null. Rein.
 *
 * Der Familienname des Mieters muss ganz dastehen. Was bei derselben Person
 * daneben steht, ist ihr Vorname. Steht keiner da, oder kennt der Bestand
 * keinen, ist es `familienname`. Passt einer -- ganz, eines seiner Woerter
 * oder der Anfangsbuchstabe ("H. Mustermann") --, ist es `voll`. Sonst ist es
 * eine andere Person (Durchsicht vom 2026-10-07).
 */
export function nameTrifft(blatt: NameVomBlatt, mieter: Namensteile): Namenstreffer | null {
  const nachname = (mieter.nachname ?? '').trim();
  if (nachname === '') return null;
  const vorname = (mieter.vorname ?? '').trim();
  let beste: Namenstreffer | null = null;
  for (const w of personen(blatt)) {
    const s = stelle(nachname, w);
    if (s === null) continue;
    const daneben = [...w.slice(0, s.i), ...w.slice(s.i + s.k)];
    if (daneben.length === 0 || vorname === '') {
      beste = beste ?? 'familienname';
      continue;
    }
    const teile = woerter(vorname).filter((t) => t.length > 1);
    const anfang = vorname[0].toLowerCase();
    const passt = stehtAlsGanzes(vorname, daneben)
      || teile.some((t) => daneben.some((x) => x.length > 1 && gleicherName(x, t)))
      || daneben.some((x) => x.length === 1 && x.toLowerCase() === anfang);
    if (passt) return 'voll';
  }
  return beste;
}

/**
 * Ob ein Mietverhaeltnis im Zeitraum laeuft. Ohne Zeitraum zaehlt nur eines,
 * das nicht beendet ist: ein Vormieter mit demselben Namen soll nicht ohne
 * Zeitraum eine Wohnung finden (Durchsicht vom 2026-10-07).
 */
export function laeuftIm(m: MietverhaeltnisMitMietern, zeitraum: { von: string | null; bis: string | null }): boolean {
  if (zeitraum.von === null && zeitraum.bis === null) return m.ende === null;
  if (zeitraum.bis !== null && m.beginn > zeitraum.bis) return false;
  if (zeitraum.von !== null && m.ende !== null && m.ende < zeitraum.von) return false;
  return true;
}

/** Welche Wohnung ein Name findet, mit den Mietverhaeltnissen darin, die passen. */
export type Namenswohnung = { einheit_id: string; mietverhaeltnisse: string[] };

/**
 * Welche Wohnung die Namen vom Blatt finden, oder null. Rein. ADR 0324,
 * Punkt 4.
 *
 * Verglichen wird mit den Mietern der Mietverhaeltnisse, die im Zeitraum des
 * Blattes laufen. Gezaehlt werden Wohnungen, nicht Mietverhaeltnisse: zwei
 * Vertraege desselben Mieters in derselben Wohnung finden dieselbe Wohnung.
 *
 * 1. Passt bei Mietverhaeltnissen genau einer Wohnung Familien- und Vorname
 *    (`voll`), ist es diese.
 * 2. Passt der volle Name nirgends, aber der Familienname bei genau einer
 *    Wohnung, ist es diese.
 * 3. Sonst keine: derselbe Name in zwei Wohnungen ist eine Frage, keine
 *    Antwort.
 */
export function wohnungUeberNamen(
  namen: readonly NameVomBlatt[],
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[],
  zeitraum: { von: string | null; bis: string | null },
): Namenswohnung | null {
  const blatt = namen.filter((n) => woerter(alsText(n)).length > 0);
  if (blatt.length === 0) return null;
  const im = mietverhaeltnisse.filter((m) => laeuftIm(m, zeitraum));

  const staerke = (m: MietverhaeltnisMitMietern): Namenstreffer | null => {
    let beste: Namenstreffer | null = null;
    for (const n of blatt) {
      for (const p of m.mieter) {
        const t = nameTrifft(n, p);
        if (t === 'voll') return 'voll';
        if (t !== null) beste = t;
      }
    }
    return beste;
  };
  const bewertet = im.map((m) => ({ m, t: staerke(m) }));
  const eine = (treffer: readonly { m: MietverhaeltnisMitMietern }[]): Namenswohnung | null => {
    const wohnungen = [...new Set(treffer.map((x) => x.m.einheit_id))];
    if (wohnungen.length !== 1) return null;
    return { einheit_id: wohnungen[0], mietverhaeltnisse: treffer.map((x) => x.m.id) };
  };
  const voll = bewertet.filter((x) => x.t === 'voll');
  if (voll.length > 0) return eine(voll);
  return eine(bewertet.filter((x) => x.t !== null));
}

// --- Die Wohnung einer Zeile -------------------------------------------------

/** Woran eine Wohnung zugeordnet ist. ADR 0324, Punkt 7: geliefert, nicht gezeigt. */
export type Zuordnungsgrund = 'bezeichnung' | 'name' | 'einzelblatt';

export type Wohnungszuordnung =
  | { einheit_id: string; grund: Zuordnungsgrund }
  | { einheit_id: null; grund: null; widerspruch: { bezeichnung: string | null; name: string } | null };

/**
 * Welche Wohnung eine Zeile bekommt, aus den drei Zeichen. Rein. ADR 0324,
 * Punkte 4 bis 6.
 *
 * - Die Bezeichnung, wenn die eine Regel fuer die Wohnung sie **sicher**
 *   erkennt (ADR 0294) und der Name auf dieselbe oder auf keine zeigt.
 * - Zeigt der Name auf eine andere, keine: zwei Zeichen gegen einander sind
 *   eine Frage (`widerspruch` nennt beide Wohnungen).
 * - Sonst der Name, auch wenn die Bezeichnung nicht passt -- ausser die
 *   gelesene Lage widerspricht der Wohnung des Namens eindeutig
 *   (`lageWiderspricht`, `widersprechenEindeutig` aus #740): dann keine,
 *   und `widerspruch` nennt sie (Durchsicht vom 2026-10-07).
 * - Sonst die eine vermietete Wohnung eines Einzelblattes, wenn der Aufrufer
 *   sie nennt.
 */
export function ordneWohnungZu(
  erkennung: Pick<Wohnungserkennung, 'antwort' | 'kandidat'>,
  ueberName: string | null,
  einzelblatt: string | null,
  lageWiderspricht: (einheitId: string) => boolean = () => false,
): Wohnungszuordnung {
  const sicher = erkennung.antwort === 'sicher' ? erkennung.kandidat : null;
  if (sicher !== null) {
    if (ueberName !== null && ueberName !== sicher) {
      return { einheit_id: null, grund: null, widerspruch: { bezeichnung: sicher, name: ueberName } };
    }
    return { einheit_id: sicher, grund: 'bezeichnung' };
  }
  if (ueberName !== null) {
    if (lageWiderspricht(ueberName)) return { einheit_id: null, grund: null, widerspruch: { bezeichnung: null, name: ueberName } };
    return { einheit_id: ueberName, grund: 'name' };
  }
  if (einzelblatt !== null) return { einheit_id: einzelblatt, grund: 'einzelblatt' };
  return { einheit_id: null, grund: null, widerspruch: null };
}

/**
 * Die eine vermietete Wohnung eines Hauses im Zeitraum, oder null. Rein.
 * ADR 0324, Punkt 6. Vermietet heisst: ein Mietverhaeltnis laeuft im
 * Zeitraum. Nur unter den Wohnungen, die der Aufrufer kennt.
 */
export function einzigeVermietete(
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[],
  wohnungen: readonly { id: string }[],
  zeitraum: { von: string | null; bis: string | null },
): string | null {
  const bekannt = new Set(wohnungen.map((w) => w.id));
  const vermietet = [...new Set(mietverhaeltnisse.filter((m) => laeuftIm(m, zeitraum)).map((m) => m.einheit_id))]
    .filter((id) => bekannt.has(id));
  return vermietet.length === 1 ? vermietet[0] : null;
}

/**
 * Das Mietverhaeltnis, das im Zeitraum in einer Wohnung laeuft, oder null,
 * wenn es keines oder mehrere sind. Rein. Fuer die Vorauszahlung aus der
 * eigenen Abrechnung (ADR 0325, Punkt 4). Passen mehrere, entscheidet der
 * Name, wenn er genau eines davon trifft.
 */
export function mietverhaeltnisImZeitraum(
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[],
  einheitId: string,
  zeitraum: { von: string | null; bis: string | null },
  namen: readonly NameVomBlatt[] = [],
): MietverhaeltnisMitMietern | null {
  if (zeitraum.von === null || zeitraum.bis === null) return null;
  const im = mietverhaeltnisse.filter((m) => m.einheit_id === einheitId && laeuftIm(m, zeitraum));
  if (im.length === 1) return im[0];
  if (im.length === 0 || namen.length === 0) return null;
  const ueberName = wohnungUeberNamen(namen, im, zeitraum);
  if (ueberName === null || ueberName.mietverhaeltnisse.length !== 1) return null;
  return im.find((m) => m.id === ueberName.mietverhaeltnisse[0]) ?? null;
}

/**
 * Ob die gelesene Bezeichnung der Lage einer Wohnung eindeutig widerspricht.
 * Rein. Beide Lagen muessen lesbar sein; eine Nutzernummer davor zaehlt nicht
 * ("5-DG rechts"). Fuer `ordneWohnungZu` (Durchsicht vom 2026-10-07).
 */
export function lageWiderspricht(
  gelesen: string | null | undefined,
  wohnung: { bezeichnung: string; etage?: string | null } | undefined,
): boolean {
  if (wohnung === undefined) return false;
  const ohneNummer = /^\s*\d+\s*[-\u2013]\s*(\p{L}.*)$/u.exec(gelesen ?? '')?.[1] ?? gelesen;
  const a = zerlegeLage(ohneNummer, null);
  const b = zerlegeLage(wohnung.bezeichnung, wohnung.etage ?? null);
  return a !== null && b !== null && widersprechenEindeutig(a, b);
}

/**
 * Ob einer der Namen ueberhaupt zu einem Mieter passt, der im Zeitraum
 * wohnt, gleich in welcher Wohnung. Rein. Ohne Treffer gilt die Regel des
 * Einzelblattes nicht (Durchsicht vom 2026-10-07): das Blatt kann an den
 * Eigentuemer gehen, der selbst im Haus wohnt.
 */
export function trifftEinenMieter(
  namen: readonly NameVomBlatt[],
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[],
  zeitraum: { von: string | null; bis: string | null },
): boolean {
  return mietverhaeltnisse.filter((m) => laeuftIm(m, zeitraum))
    .some((m) => namen.some((n) => m.mieter.some((p) => nameTrifft(n, p) !== null)));
}
